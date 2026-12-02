"""Acceptance test: how well do rules and history categorise YOUR book?

Run it on YOUR computer. It only reads the book; nothing is written.

    uv run --project plugin python tools/acceptance_categories.py \\
        ~/path/to/main.beancount --account Assets:Bank:Giro \\
        --exclude Expenses:Sonstiges:Zu-pruefen

It walks the bank account's transactions in date order, the way the plugin is
used: for each transaction it proposes an account from the rules in the book
and from the transactions BEFORE it, compares that with the account the
transaction really has, and then learns the transaction. The first months are
a warm-up (learned, not scored).

Scored: a transaction with exactly one other account (rounding aside), no
`!` flag, not on a placeholder (Unclassified) and not on an --exclude account.
Outcomes: correct, wrong, ambiguous (history had several accounts), none.

Passes when correct >= --min-correct and wrong <= --max-wrong (shares of the
scored transactions). Exit code 0 on pass, 1 otherwise.
"""
from __future__ import annotations

import argparse
import sys
from collections import Counter
from dataclasses import dataclass, field
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "plugin" / "mcp"))
from beancount_mcp import history, rules  # noqa: E402
from beancount_mcp.importing import (  # noqa: E402
    COUNTERPARTY_IBAN_KEY,
    EXPENSE_PLACEHOLDER,
    INCOME_PLACEHOLDER,
    normalise_iban,
)
from beancount_mcp.ledger import ROUNDING_ACCOUNT  # noqa: E402

WRONG_LIMIT = 20


@dataclass
class Tally:
    correct: int = 0
    wrong: int = 0
    ambiguous: int = 0
    none: int = 0
    by_source: Counter = field(default_factory=Counter)

    @property
    def scored(self) -> int:
        return self.correct + self.wrong + self.ambiguous + self.none

    def share(self, n: int) -> float:
        return n / self.scored if self.scored else 0.0


@dataclass
class Report:
    total: Tally = field(default_factory=Tally)
    months: dict[str, Tally] = field(default_factory=dict)
    warmup: int = 0
    not_scored: int = 0
    wrong: list[dict] = field(default_factory=list)
    wrong_by_pair: Counter = field(default_factory=Counter)
    rule_problems: list[str] = field(default_factory=list)

    def passed(self, min_correct: float, max_wrong: float) -> bool:
        t = self.total
        return t.scored > 0 and t.share(t.correct) >= min_correct and t.share(t.wrong) <= max_wrong


def _add_months(date, months: int) -> str:
    y, m = date.year, date.month + months
    y, m = y + (m - 1) // 12, (m - 1) % 12 + 1
    return f"{y:04d}-{m:02d}-01"


def run(main, account: str, warmup_months: int = 3, exclude=frozenset()) -> Report:
    from beancount import loader
    from beancount.core import data

    entries, _errors, _options = loader.load_file(str(main))
    ruleset = rules.from_entries(entries)
    hist = history.History()
    report = Report(rule_problems=list(ruleset.problems))
    skip = {EXPENSE_PLACEHOLDER, INCOME_PLACEHOLDER} | set(exclude)
    start = None
    for entry in entries:
        if not isinstance(entry, data.Transaction):
            continue
        accounts = {p.account for p in entry.postings}
        if account not in accounts:
            continue
        others = accounts - {account, ROUNDING_ACCOUNT}
        if entry.flag == "!" or len(others) != 1 or next(iter(others)) in skip:
            report.not_scored += 1
            continue
        actual = next(iter(others))
        iban = normalise_iban(str((entry.meta or {}).get(COUNTERPARTY_IBAN_KEY, "")))
        payee, narration = entry.payee or "", entry.narration or ""
        name = payee or narration
        if start is None:
            start = _add_months(entry.date, warmup_months)
        if str(entry.date) < start:
            report.warmup += 1
            hist.teach(actual, iban, name)
            continue

        month = report.months.setdefault(str(entry.date)[:7], Tally())
        rule = ruleset.match(counterparty_iban=iban, payee=payee, narration=narration)
        if rule is not None:
            proposed, source = rule.account, "rule"
        else:
            s = hist.suggest(counterparty_iban=iban, payee=payee, narration=narration)
            if s is None:
                proposed, source = None, "none"
            elif s.ambiguous:
                proposed, source = None, "ambiguous"
            else:
                proposed, source = s.account, "history"
        for tally in (report.total, month):
            if source == "none":
                tally.none += 1
            elif source == "ambiguous":
                tally.ambiguous += 1
            else:
                tally.by_source[source] += 1
                if proposed == actual:
                    tally.correct += 1
                else:
                    tally.wrong += 1
        if proposed is not None and proposed != actual:
            report.wrong_by_pair[(name[:40], proposed, actual)] += 1
            if len(report.wrong) < WRONG_LIMIT:
                report.wrong.append({"date": str(entry.date), "payee": name[:40],
                                     "proposed": proposed, "actual": actual, "source": source})
        hist.teach(actual, iban, name)
    return report


def _pct(t: Tally, n: int) -> str:
    return f"{100 * t.share(n):5.1f} %"


def main(argv=None) -> int:
    parser = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    parser.add_argument("book", help="the book's main .beancount file")
    parser.add_argument("--account", required=True, help="the bank account, e.g. Assets:Bank:Giro")
    parser.add_argument("--exclude", action="append", default=[],
                        help="an account that is not a real category (repeatable)")
    parser.add_argument("--warmup-months", type=int, default=3)
    parser.add_argument("--min-correct", type=float, default=0.85)
    parser.add_argument("--max-wrong", type=float, default=0.01)
    args = parser.parse_args(argv)

    report = run(Path(args.book).expanduser(), args.account, args.warmup_months, set(args.exclude))
    t = report.total
    print(f"Account: {args.account}")
    print(f"Warm-up (learned, not scored): {report.warmup}; not scorable: {report.not_scored}")
    for problem in report.rule_problems:
        print(f"Rule problem: {problem}")
    print("\nMonth     scored  correct  wrong  ambiguous  none")
    for month, m in sorted(report.months.items()):
        print(f"{month}  {m.scored:6d}  {_pct(m, m.correct)}  {m.wrong:5d}  {m.ambiguous:9d}  {m.none:4d}")
    print(f"\nTotal scored: {t.scored}")
    print(f"  correct   {t.correct:5d}  {_pct(t, t.correct)}   (by source: {dict(t.by_source)})")
    print(f"  wrong     {t.wrong:5d}  {_pct(t, t.wrong)}")
    print(f"  ambiguous {t.ambiguous:5d}  {_pct(t, t.ambiguous)}")
    print(f"  none      {t.none:5d}  {_pct(t, t.none)}")
    if report.wrong_by_pair:
        print("\nMost frequent wrong proposals (payee: proposed -> actual):")
        for (payee, proposed, actual), n in report.wrong_by_pair.most_common(WRONG_LIMIT):
            print(f"  {n:3d}x  {payee}: {proposed} -> {actual}")
    ok = report.passed(args.min_correct, args.max_wrong)
    print(f"\nCriterion: correct >= {args.min_correct:.0%}, wrong <= {args.max_wrong:.0%}")
    print("Acceptance test PASSED." if ok else "Acceptance test FAILED.")
    return 0 if ok else 1


if __name__ == "__main__":
    sys.exit(main())
