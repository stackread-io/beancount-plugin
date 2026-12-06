"""Rebuild a book with one bank account re-imported from its exports.

The old book is only read. A NEW book is made in an empty directory:

    uv run --project plugin python tools/rebuild_bank_account.py \\
        --old-book ~/path/to/old/main.beancount --new-dir ~/path/to/new-book \\
        --account Assets:Bank:Giro ~/path/to/exports/*.xls

1. The exports are imported through the plugin (propose_transactions with
   file_path), so every row gets its import-id and, where the export has one,
   its counterparty-iban.
2. Each imported row takes the account of the matching transaction in the old
   book: same date and amount on the bank account; with several candidates the
   same payee wins; then up to --days days apart with the same payee. A row
   without a match stays on Unclassified and is listed.
3. Everything else of the old book is copied unchanged into
   `migrated.beancount`: other accounts, prices, custom entries, and the bank
   account's transactions that no export contains (opening balance, rows from
   a PDF). Categorisation rules go into `rules.beancount`. An old transaction that a row matches but that is split over
   several accounts is copied as it is, and the row is skipped.
4. The balance and pad entries of the bank account and of the accounts on the
   other side of the re-imported rows (a transfer to savings, a loan payment)
   are written last, so bean-check verifies them after the import.
5. Every account's final balance is compared with the old book.

The book location setting is not changed unless --switch is given.
"""
from __future__ import annotations

import argparse
import contextlib
import json
import os
import sys
from collections import defaultdict
from dataclasses import dataclass, field
from datetime import date as Date, timedelta
from decimal import Decimal
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "plugin" / "mcp"))
from beancount_mcp import proposals, server  # noqa: E402
from beancount_mcp.ledger import ROUNDING_ACCOUNT, RULES_FILE, Ledger, LedgerError  # noqa: E402

MIGRATED_FILE = "migrated.beancount"


@dataclass
class Report:
    new_book: str = ""
    imported: int = 0
    carried: int = 0
    kept_split: int = 0
    unmatched_rows: list[dict] = field(default_factory=list)
    kept_old: list[dict] = field(default_factory=list)
    balance_diffs: list[str] = field(default_factory=list)
    bank_diff: bool = False
    balance_error: str = ""
    commits: list[str] = field(default_factory=list)

    @property
    def ok(self) -> bool:
        """The bank account matches the old book. Category differences are
        expected for rows without a match (they are on Unclassified)."""
        return not self.bank_diff


@contextlib.contextmanager
def _book_at(path: Path):
    old = os.environ.get("BEANCOUNT_BOOK")
    os.environ["BEANCOUNT_BOOK"] = str(path)
    try:
        yield
    finally:
        if old is None:
            os.environ.pop("BEANCOUNT_BOOK", None)
        else:
            os.environ["BEANCOUNT_BOOK"] = old


def _load(main: Path):
    from beancount import loader

    entries, errors, options = loader.load_file(str(main))
    if errors:
        raise SystemExit(f"The book {main} has {len(errors)} error(s); fix them first: {errors[0]}")
    return entries, options


def _real(entry) -> bool:
    """Not an entry the loader made up (pad transactions, auto-opens)."""
    filename = str((entry.meta or {}).get("filename", ""))
    return not filename.startswith("<") and getattr(entry, "flag", None) != "P"


def _name(text: str) -> str:
    return proposals.payee_key(text or "")


def _category(txn, account: str):
    """The one other account of a simple transaction, else None (a split)."""
    others = {p.account for p in txn.postings} - {account, ROUNDING_ACCOUNT}
    return next(iter(others)) if len(others) == 1 else None


def _match(rows: list[dict], old_txns: list, account: str, days: int):
    """{import_id: old transaction} — each old transaction is used once."""
    by_key = defaultdict(list)
    for txn in old_txns:
        amount = sum(p.units.number for p in txn.postings if p.account == account)
        by_key[(txn.date, amount)].append(txn)
    used: set[int] = set()
    matched: dict[str, object] = {}

    def take(candidates, row):
        free = [t for t in candidates if id(t) not in used]
        same = [t for t in free if _name(t.payee or t.narration) == _name(row["payee"] or row["narration"])]
        pick = (same or free)[:1]
        if pick:
            used.add(id(pick[0]))
            matched[row["import_id"]] = pick[0]

    for row in rows:  # exact date first
        take(by_key.get((Date.fromisoformat(row["date"]), Decimal(row["amount"])), []), row)
    for row in rows:  # then nearby dates, same payee only
        if row["import_id"] in matched:
            continue
        day = Date.fromisoformat(row["date"])
        for delta in range(1, days + 1):
            for d in (day - timedelta(delta), day + timedelta(delta)):
                cands = [t for t in by_key.get((d, Decimal(row["amount"])), [])
                         if _name(t.payee or t.narration) == _name(row["payee"] or row["narration"])]
                take(cands, row)
                if row["import_id"] in matched:
                    break
            if row["import_id"] in matched:
                break
    return matched


def _balances(entries) -> dict[tuple[str, str], Decimal]:
    from beancount.core import data

    totals: dict[tuple[str, str], Decimal] = defaultdict(Decimal)
    for entry in entries:
        if isinstance(entry, data.Transaction):
            for p in entry.postings:
                totals[(p.account, p.units.currency)] += p.units.number
    return {k: v for k, v in totals.items() if v != 0}


def run(old_main: Path, new_dir: Path, account: str, files: list[Path],
        days: int = 3, switch: bool = False) -> Report:
    from beancount.core import data
    from beancount.parser import printer

    old_main, new_dir = old_main.expanduser().resolve(), new_dir.expanduser().resolve()
    if (new_dir / "main.beancount").exists():
        raise SystemExit(f"{new_dir} already has a book. Choose an empty directory.")
    entries, options = _load(old_main)
    report = Report(new_book=str(new_dir))
    currency = (options.get("operating_currency") or ["EUR"])[0]
    title = f"{options.get('title') or 'Book'} (re-imported)"

    with _book_at(new_dir):
        # Ledger.init, not create_book: create_book also saves the book location.
        ledger = Ledger(new_dir)
        report.commits.append(ledger.init(title, currency).commit)

        # 1. Propose every export. Rows in several exports are kept once.
        proposal_ids, rows, seen = [], [], set()
        for path in files:
            summary = json.loads(server.propose_transactions(file_path=str(path), account=account))
            proposal_ids.append(summary["proposal_id"])
            for row in proposals.load_proposal(new_dir, summary["proposal_id"])["result"]["proposed"]:
                if row["import_id"] not in seen:
                    seen.add(row["import_id"])
                    rows.append(row)

        # 2. Match rows to the old bank transactions.
        old_bank = [e for e in entries if isinstance(e, data.Transaction) and _real(e)
                    and any(p.account == account for p in e.postings)]
        matched = _match(rows, old_bank, account, days)
        replaced = {id(t) for t in matched.values() if _category(t, account)}
        matched_ids = {id(t) for t in matched.values()}
        old_bank_ids = {id(t) for t in old_bank}
        # Until the rows are imported, the accounts on the other side of the
        # replaced transactions (a transfer to savings, a loan payment) miss
        # those postings, so their balance/pad entries wait as well.
        waiting = {account} | {_category(t, account) for t in matched.values()
                               if id(t) in replaced}

        # 3. Copy the rest of the old book; balance/pad entries of `waiting` wait.
        new_opens = {e.account for e in _load(new_dir / "main.beancount")[0] if isinstance(e, data.Open)}
        copied, deferred, rule_entries = [], [], []
        for entry in entries:
            if not _real(entry) or id(entry) in replaced:
                continue
            if isinstance(entry, data.Custom) and entry.type == "rule":
                rule_entries.append(entry)  # into rules.beancount, where new rules go
                continue
            if isinstance(entry, data.Open) and entry.account in new_opens:
                continue
            if isinstance(entry, (data.Balance, data.Pad)) and entry.account in waiting:
                deferred.append(entry)
                continue
            if id(entry) in old_bank_ids:
                report.kept_old.append({"date": str(entry.date), "payee": entry.payee or entry.narration,
                                        "split": id(entry) in matched_ids})
            copied.append(entry)
        report.kept_split = sum(1 for k in report.kept_old if k["split"])
        text = "".join(printer.format_entry(e) + "\n" for e in copied)
        migrated = new_dir / MIGRATED_FILE
        migrated.write_text(f"; Copied from {old_main.name} by tools/rebuild_bank_account.py\n\n" + text)
        main = new_dir / "main.beancount"
        present = main.read_text()
        old_options = [line for line in old_main.read_text().splitlines()
                       if line.startswith(("option ", "plugin "))
                       and " ".join(line.split()[:2]) not in present]
        main.write_text(main.read_text() + "".join(line + "\n" for line in old_options)
                        + f'include "{MIGRATED_FILE}"\n')
        if rule_entries:
            rules_file = new_dir / RULES_FILE
            rules_file.write_text(rules_file.read_text()
                                  + "".join(printer.format_entry(e) for e in rule_entries))
        ledger.validate()
        report.commits.append(ledger._commit(
            f"Copy {len(copied) + len(rule_entries)} entries from the old book",
            ["main.beancount", MIGRATED_FILE, RULES_FILE]).commit)

        # 4. Commit the imports with the carried-over accounts.
        for proposal_id in proposal_ids:
            record = proposals.load_proposal(new_dir, proposal_id)
            overrides = {}
            for row in record["result"]["proposed"]:
                old = matched.get(row["import_id"])
                if old is None:
                    continue
                category = _category(old, account)
                overrides[row["import_id"]] = category or proposals.SKIP
            try:
                result = json.loads(server.commit_proposal(
                    proposal_id, json.dumps({"rows": overrides}), open_new_accounts=True))
            except Exception as exc:  # every row already in the book
                if "Nothing to write" in str(exc):
                    continue
                raise
            report.imported += result["written"]
            report.commits.append(result["commit"])
        report.carried = sum(
            1 for r in rows
            if r["import_id"] in matched and _category(matched[r["import_id"]], account)
        )
        report.unmatched_rows = [
            {"date": r["date"], "amount": r["amount"], "payee": r["payee"] or r["narration"][:40]}
            for r in rows if r["import_id"] not in matched
        ]

        # 5. The held-back balance assertions, last.
        if deferred:
            before = migrated.read_text()
            migrated.write_text(
                before + "\n; Balance and pad entries of the bank account and its counter-accounts\n\n"
                + "".join(printer.format_entry(e) + "\n" for e in deferred))
            try:
                ledger.validate()
            except LedgerError as exc:
                migrated.write_text(before)  # the book stays valid, without them
                report.balance_error = str(exc)
                report.bank_diff = True
            else:
                report.commits.append(ledger._commit(
                    f"Add {len(deferred)} held-back balance entries", [MIGRATED_FILE]).commit)

        # 6. Compare every account with the old book.
        old_bal, new_bal = _balances(entries), _balances(_load(main)[0])
        for key in sorted(set(old_bal) | set(new_bal)):
            a, b = old_bal.get(key, Decimal(0)), new_bal.get(key, Decimal(0))
            if a != b:
                report.balance_diffs.append(f"{key[0]} {key[1]}: old {a} new {b}")
                report.bank_diff = report.bank_diff or key[0] == account

    if switch and report.ok:
        server.set_book_location(str(new_dir))
    return report


def main(argv=None) -> int:
    parser = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    parser.add_argument("files", nargs="+", type=Path, help="the bank exports")
    parser.add_argument("--old-book", required=True, type=Path)
    parser.add_argument("--new-dir", required=True, type=Path)
    parser.add_argument("--account", required=True)
    parser.add_argument("--days", type=int, default=3)
    parser.add_argument("--switch", action="store_true",
                        help="make the new book the plugin's book when everything matches")
    args = parser.parse_args(argv)
    r = run(args.old_book, args.new_dir, args.account, args.files, args.days, args.switch)
    print(f"New book: {r.new_book}")
    print(f"Imported rows: {r.imported}; account carried over from the old book: {r.carried}")
    print(f"Old bank transactions kept as they were: {len(r.kept_old)} "
          f"(of them split over several accounts: {r.kept_split})")
    for k in r.kept_old[:30]:
        print(f"  {k['date']}  {k['payee'][:50]}{'  (split)' if k['split'] else ''}")
    print(f"Imported rows without a match in the old book (on Unclassified): {len(r.unmatched_rows)}")
    for u in r.unmatched_rows[:30]:
        print(f"  {u['date']}  {u['amount']:>10}  {u['payee'][:50]}")
    print(f"Commits: {', '.join(r.commits)}")
    if r.balance_error:
        print("The held-back balance entries do not hold; they were NOT added:")
        print("  " + r.balance_error.replace("\n", "\n  ")[:3000])
    if r.balance_diffs:
        print("Balances that differ from the old book:")
        for d in r.balance_diffs[:40]:
            print(f"  {d}")
    if r.ok:
        print("The bank account matches the old book." + ("" if r.balance_diffs else
              " All other accounts match too."))
    else:
        print("Rebuild FAILED: the bank account differs from the old book.")
    if args.switch:
        print("Book location switched to the new book." if r.ok else "Book location NOT switched.")
    return 0 if r.ok else 1


if __name__ == "__main__":
    sys.exit(main())
