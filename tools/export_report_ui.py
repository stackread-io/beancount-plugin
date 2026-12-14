"""Export a local Beancount book for the page "Bericht" of plugin/ui.

Run it on your own computer. The tool only reads the book. It writes one JSON file:

    uv run --project plugin python tools/export_report_ui.py \\
        ~/path/to/main.beancount --account Assets:Bank:Giro

The default output is plugin/ui/src/data/local.json. Git ignores that file. The app
"Haushaltsbuch" (plugin/ui) shows it in place of the demo household. Never commit the file: it
holds real payees and amounts. The tool refuses an output file in a git repository that git does
not ignore.

The file has the shape of the type `Book` in plugin/ui/src/report/types.ts:

- year, today: `--year` and `--today`. Default for today: the date of the last transaction of the
  bank account that is not after the current date. Default for the year: the year of today. For a
  past year, today is after the year, so each month of the year is complete.
- transactions: one item for each posting on another account in a transaction of the bank account,
  from 1 January of the year to today. The tool cuts each account to `--depth` levels (default 3:
  Expenses:Wohnen:Miete). The amount is positive in the direction of the category: an expense for
  an expense category, an income for an income category. A refund is negative. A rounding posting
  (Expenses:Rounding) goes to the largest other posting of its transaction.
- categories: one item for each account with a transaction, a budget or a schedule.
  Income accounts have the kind "income" and the group "Einnahmen". All other accounts have the
  kind "expense". Their group is "Sparen und Kredit" for Assets, Liabilities and Equity accounts,
  "Fixkosten" for an Expenses account with a schedule and "Variabel" for each other account. The
  metadata `gruppe:` on the open directive of an expense account sets a different group.
- budget: 12 values for each category from the entries
  `2026-01-01 custom "plan" Expenses:Lebensmittel "2026-03" 400 EUR` of the year. If the year has
  no such entry, each month gets the monthly average of the year before.
- schedules: the entries `2026-01-01 custom "schedule" Expenses:Wohnen:Miete 1150.00 EUR` with the
  metadata `payee:`, `day:`, `months: "1,4,7,10"` and `year:` (a single payment). Defaults: the
  last part of the account, the day of the entry, each month. A later entry for the same account
  and payee replaces the earlier entry. If the book has no such entry, the
  tool finds monthly payments: one payment of the same category and payee in each of the last 4
  complete months, each amount within 10 % of their median.
- notes: the entries
  `2026-03-31 custom "variance-note" Expenses:Lebensmittel "2026-03" "Familienfeier"` of the year.
- openingBalance: the balance of the bank account on 1 January of the year. An opening entry of
  the year counts into it: each Equity posting before the first other transaction of the bank
  account. Each later Equity posting (a private withdrawal) is a transaction of a category.
- overdraftLimit: 0 or a negative amount, from the metadata `rahmen:` on the open directive of the
  bank account, else from `--overdraft`, else 0.
- entries: one item for each transaction, `balance`, `note`, `document`, `open` and `close` of the
  book, in the order of the dates. The list has all years and all accounts: `--year`, `--today`
  and `--depth` do not change it. The tool does not write `pad`, `custom`, `query`, `price` and
  `commodity`, and not a transaction with the flag "P": Beancount makes it for a `pad`. Each item
  has an id (a hash of the entry: it stays the same until the entry changes), the date, the type, the payee and a text: the narration of a transaction,
  the comment of a `note`, the file name of a `document` without its folder, else "". A
  transaction has its flag: "*", or "!" for each other flag. `postings` has each posting of a
  transaction with the full account, the units and their currency, with the sign of the book. A
  `balance` has one posting with the amount of the check. Each other type has one posting with
  only the account.
- events: one item for each `event` of the book with the date, the type and the description.
- accounts: one item for each account with an `open` directive, except Equity, in the order of
  the account names. The list has all years, as `entries`. Each item has the full account, the
  type (`assets`, `liabilities`, `income` or `expenses`, from the first part of the name; the
  options `name_assets` and so on of the book give the names), the date of `open` and of `close`
  (else null), the balance and the units. The balance is the sum of each posting up to the end of
  today, also the postings that Beancount makes for a `pad`, with the sign of the book. It is in
  the operating currency of the book (default EUR). A position in another currency counts at the
  last `price` of the book on or before today. The balance is null when a position has no price.
  `units` has each position that is not in the operating currency, with its amount and currency,
  else an empty list.

The tool converts a currency only for the balance of `accounts`. For the report data
(transactions, categories, budget), it leaves out each posting that is not in the currency of the
bank account and prints a note. A posting of `entries` keeps its currency. The tool prints a note
for each default that it used.
"""
from __future__ import annotations

import argparse
import datetime as dt
import json
import statistics
import subprocess
import sys
from collections import defaultdict
from dataclasses import dataclass, field
from decimal import Decimal
from pathlib import Path

from beancount import loader
from beancount.core import compare, convert, data, flags, prices

_ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(_ROOT / "plugin" / "mcp"))
from beancount_mcp.ledger import ROUNDING_ACCOUNT  # noqa: E402

DEFAULT_OUT = _ROOT / "plugin" / "ui" / "src" / "data" / "local.json"

INCOME_GROUP = "Einnahmen"
FIXED_GROUP = "Fixkosten"
VARIABLE_GROUP = "Variabel"
SAVINGS_GROUP = "Sparen und Kredit"
# The groups that `gruppe:` can set. The key is the text in the book.
EXPENSE_GROUPS = {
    FIXED_GROUP: FIXED_GROUP,
    VARIABLE_GROUP: VARIABLE_GROUP,
    SAVINGS_GROUP: SAVINGS_GROUP,
    "Sparen & Kredit": SAVINGS_GROUP,
}
# A found monthly payment: each amount is within this part of the median.
TOLERANCE = Decimal("0.10")
# A found monthly payment: one payment in each of this number of complete months.
MONTHS_TO_FIND = 4


class ExportError(Exception):
    """The export cannot be written. The text tells the cause and what to do."""


@dataclass
class Flow:
    """One posting on another account in a transaction of the bank account."""

    date: dt.date
    account: str
    payee: str
    # The change of the bank balance: positive for money that comes in.
    change: Decimal


@dataclass
class Export:
    book: dict
    notes: list[str] = field(default_factory=list)


def cut(account: str, depth: int) -> str:
    """The first `depth` levels of an account."""
    return ":".join(account.split(":")[:depth])


def euro(value: Decimal) -> float:
    return float(round(value, 2))


def is_equity(account: str) -> bool:
    return account.split(":")[0] == "Equity"


def is_income(account: str) -> bool:
    return account.split(":")[0] == "Income"


def amount_of(flow: Flow) -> Decimal:
    """The amount in the direction of the category: positive for an expense or an income."""
    return flow.change if is_income(flow.account) else -flow.change


def _plain(value):
    """The value of one item of a custom entry."""
    return getattr(value, "value", value)


def parse_month(text, year: int) -> int | None:
    """"2026-03" gives 3 for the year 2026 and None for another year."""
    parts = str(text).split("-")
    if len(parts) != 2 or not all(part.isdigit() for part in parts) or not 1 <= int(parts[1]) <= 12:
        raise ValueError(f'the month "{text}" does not have the form YYYY-MM')
    return int(parts[1]) if int(parts[0]) == year else None


def parse_months(text) -> list[int]:
    """"1,4,7,10" gives [1, 4, 7, 10]. None gives each month."""
    if text is None:
        return list(range(1, 13))
    parts = [part.strip() for part in str(text).replace(";", ",").split(",") if part.strip()]
    if not parts or not all(part.isdigit() and 1 <= int(part) <= 12 for part in parts):
        raise ValueError(f'the months "{text}" are not numbers from 1 to 12')
    return sorted({int(part) for part in parts})


def _meta(entry, *names):
    """The first metadata value of an entry with one of the names."""
    meta = entry.meta or {}
    for name in names:
        if meta.get(name) is not None:
            return meta[name]
    return None


def bank_flows(entries, bank: str, depth: int, currency: str, notes: list[str]) -> list[Flow]:
    """One flow for each posting on another account in a transaction of the bank account."""
    flows: list[Flow] = []
    for entry in entries:
        if not isinstance(entry, data.Transaction) or all(p.account != bank for p in entry.postings):
            continue
        payee = (entry.payee or entry.narration or "").strip()
        others: list[list] = []
        rounding = Decimal(0)
        for posting in entry.postings:
            if posting.account == bank:
                continue
            weight = convert.get_weight(posting)
            if weight.currency != currency:
                notes.append(
                    f"{entry.date}: left out a posting on {posting.account} in {weight.currency}. "
                    f"The export has only {currency} and does not convert."
                )
            elif posting.account == ROUNDING_ACCOUNT:
                rounding += weight.number
            else:
                others.append([posting.account, weight.number])
        if others and rounding:
            max(others, key=lambda item: abs(item[1]))[1] += rounding
        for account, number in others:
            # A sub-account of the bank account keeps one level more than the bank account.
            levels = max(depth, len(bank.split(":")) + 1) if account.startswith(bank + ":") else depth
            flows.append(Flow(entry.date, cut(account, levels), payee, -number))
    return flows


def bank_balance(entries, bank: str, currency: str, before: dt.date) -> Decimal:
    """The balance of the bank account at the start of the day `before`."""
    total = Decimal(0)
    for entry in entries:
        if isinstance(entry, data.Transaction) and entry.date < before:
            for posting in entry.postings:
                if posting.account == bank and posting.units.currency == currency:
                    total += posting.units.number
    return total


def complete_months(today: dt.date, count: int) -> list[tuple[int, int]]:
    """The `count` months before the month of `today`, as (year, month)."""
    months = []
    year, month = today.year, today.month
    for _ in range(count):
        year, month = (year, month - 1) if month > 1 else (year - 1, 12)
        months.append((year, month))
    return months


def split_opening(flows: list[Flow]) -> tuple[list[Flow], list[Flow]]:
    """The opening entries and the other flows, both in the order of their dates.

    An opening entry is an Equity flow before the first flow on another account.
    """
    flows = sorted(flows, key=lambda flow: flow.date)
    first = next((index for index, flow in enumerate(flows) if not is_equity(flow.account)), len(flows))
    return flows[:first], flows[first:]


def find_schedules(flows: list[Flow], today: dt.date) -> list[dict]:
    """Monthly payments: one payment of a category and payee in each of the last complete months."""
    months = set(complete_months(today, MONTHS_TO_FIND))
    found: dict[tuple[str, str], dict[tuple[int, int], list[Flow]]] = defaultdict(lambda: defaultdict(list))
    for flow in flows:
        key = (flow.date.year, flow.date.month)
        if key in months:
            found[(flow.account, flow.payee)][key].append(flow)
    schedules = []
    for (account, payee), by_month in sorted(found.items()):
        if len(by_month) != MONTHS_TO_FIND or any(len(items) != 1 for items in by_month.values()):
            continue
        payments = [items[0] for items in by_month.values()]
        amounts = [amount_of(payment) for payment in payments]
        median = statistics.median(amounts)
        if median <= 0 or any(abs(amount - median) > TOLERANCE * median for amount in amounts):
            continue
        schedules.append({
            "account": account,
            "payee": payee,
            "amount": euro(median),
            "day": int(statistics.median_low(payment.date.day for payment in payments)),
            "months": list(range(1, 13)),
        })
    return schedules


def read_custom(entries, year: int, depth: int, notes: list[str]):
    """The budget, the schedules and the notes of the custom entries of the book."""
    budget: dict[str, list[Decimal]] = {}
    schedules: list[dict] = []
    book_notes: list[dict] = []
    for entry in entries:
        if not isinstance(entry, data.Custom) or entry.type not in ("plan", "schedule", "variance-note"):
            continue
        values = [_plain(value) for value in entry.values]
        try:
            if not values or not isinstance(values[0], str):
                raise ValueError("the first value is not an account")
            account = cut(values[0], depth)
            if entry.type == "plan":
                month = parse_month(values[1], year)
                if month is not None:
                    budget.setdefault(account, [Decimal(0)] * 12)[month - 1] += abs(values[2].number)
            elif entry.type == "schedule":
                day = int(_meta(entry, "day", "tag") or entry.date.day)
                if not 1 <= day <= 31:
                    raise ValueError(f"the day {day} is not from 1 to 31")
                schedule = {
                    "account": account,
                    "payee": str(_meta(entry, "payee", "empfaenger") or account.split(":")[-1]),
                    "amount": euro(abs(values[1].number)),
                    "day": day,
                    "months": parse_months(_meta(entry, "months", "monate")),
                }
                only_year = _meta(entry, "year", "jahr")
                if only_year is not None:
                    schedule["year"] = int(only_year)
                # A later entry for the same account and payee replaces the earlier entry.
                schedules = [
                    item for item in schedules
                    if (item["account"], item["payee"]) != (schedule["account"], schedule["payee"])
                ]
                schedules.append(schedule)
            else:
                month = parse_month(values[1], year)
                if month is not None:
                    book_notes.append({"account": account, "month": month, "text": str(values[2])})
        except (ValueError, AttributeError, TypeError, IndexError, ArithmeticError) as error:
            notes.append(f'{entry.date}: left out a custom "{entry.type}" entry: {error}.')
    return budget, schedules, book_notes


def average_budget(flows: list[Flow], year: int) -> dict[str, list[Decimal]]:
    """For each category, 12 times the monthly average of the year before `year`."""
    totals: dict[str, Decimal] = defaultdict(Decimal)
    for flow in flows:
        if flow.date.year == year - 1:
            totals[flow.account] += amount_of(flow)
    return {account: [total / 12] * 12 for account, total in totals.items() if total > 0}


def labels_of(accounts: list[str]) -> dict[str, str]:
    """The last part of each account, or the last two parts when two accounts end the same."""
    last = [account.split(":")[-1] for account in accounts]
    return {
        account: name if last.count(name) == 1 else " ".join(account.split(":")[-2:])
        for account, name in zip(accounts, last)
    }


# The entries of the book that the app shows, with their type in the data.
ENTRY_TYPES = {
    data.Transaction: "transaction",
    data.Balance: "balance",
    data.Note: "note",
    data.Document: "document",
    data.Open: "open",
    data.Close: "close",
}
# The flag of the transaction that Beancount makes for a `pad`.
PAD_FLAG = flags.FLAG_PADDING


def number(value: Decimal) -> float:
    """A number of units. Not rounded: a unit of a fund can have more than 2 decimal places."""
    return float(value)


def _postings(entry) -> list[dict]:
    """The postings of one entry: each posting of a transaction, else the account of the entry."""
    if isinstance(entry, data.Transaction):
        return [
            {"account": posting.account, "amount": number(posting.units.number),
             "currency": posting.units.currency}
            for posting in entry.postings
        ]
    if isinstance(entry, data.Balance):
        return [{"account": entry.account, "amount": number(entry.amount.number),
                 "currency": entry.amount.currency}]
    return [{"account": entry.account}]


def book_entries(entries, notes: list[str]) -> list[dict]:
    """One item for each transaction, balance, note, document, open and close of the book."""
    items: list[dict] = []
    ids: dict[str, int] = defaultdict(int)
    other_flags = 0
    for entry in entries:
        kind = ENTRY_TYPES.get(type(entry))
        if kind is None or (kind == "transaction" and entry.flag == PAD_FLAG):
            continue
        # The same entry twice in the book has the same hash: the second id gets a number.
        # The hash of a document uses the file name without its folder: the id stays the same when
        # the book moves to another folder.
        hashed = entry._replace(filename=Path(entry.filename).name) if kind == "document" else entry
        key = compare.hash_entry(hashed, exclude_meta=True)[:12]
        ids[key] += 1
        item = {
            "id": key if ids[key] == 1 else f"{key}-{ids[key]}",
            "date": entry.date.isoformat(),
            "type": kind,
        }
        text = ""
        if kind == "transaction":
            other_flags += entry.flag not in ("*", "!")
            item["flag"] = "*" if entry.flag == "*" else "!"
            text = entry.narration or ""
        elif kind == "note":
            text = entry.comment or ""
        elif kind == "document":
            text = Path(entry.filename).name
        item["payee"] = (getattr(entry, "payee", None) or "").strip()
        item["text"] = text.strip()
        item["postings"] = _postings(entry)
        items.append(item)
    if other_flags:
        notes.append(f'{other_flags} transaction(s) have a flag that is not "*" or "!". The export gives them "!".')
    return items


def book_events(entries) -> list[dict]:
    """One item for each event of the book."""
    return [
        {"date": entry.date.isoformat(), "type": entry.type, "description": entry.description}
        for entry in entries
        if isinstance(entry, data.Event)
    ]


# The first part of an account name, as the option of the book that names it, and its type in the
# data. Equity is not in the list: the app does not show it (spec #133, Q2).
ACCOUNT_TYPES = {
    "name_assets": "assets",
    "name_liabilities": "liabilities",
    "name_income": "income",
    "name_expenses": "expenses",
}


def book_accounts(entries, options: dict, today: dt.date, currency: str) -> list[dict]:
    """One item for each opened account that is not Equity, with its balance at the end of today."""
    types = {options.get(option, option[5:].capitalize()): kind for option, kind in ACCOUNT_TYPES.items()}
    closed = {entry.account: entry.date for entry in entries if isinstance(entry, data.Close)}
    price_map = prices.build_price_map(entries)
    # The units of each account and currency. The transactions that Beancount makes for a `pad`
    # count too: the balance of a padded account is right.
    held: dict[str, dict[str, Decimal]] = defaultdict(lambda: defaultdict(Decimal))
    for entry in entries:
        if isinstance(entry, data.Transaction) and entry.date <= today:
            for posting in entry.postings:
                held[posting.account][posting.units.currency] += posting.units.number

    items: list[dict] = []
    opened = sorted((entry for entry in entries if isinstance(entry, data.Open)), key=lambda entry: entry.account)
    for entry in opened:
        kind = types.get(entry.account.split(":")[0])
        if kind is None:
            continue
        balance: Decimal | None = Decimal(0)
        units: list[dict] = []
        for unit, amount in sorted(held[entry.account].items()):
            if amount == 0:
                continue
            if unit == currency:
                balance = None if balance is None else balance + amount
                continue
            units.append({"amount": number(amount), "currency": unit})
            _date, rate = prices.get_price(price_map, (unit, currency), today)
            balance = None if balance is None or rate is None else balance + amount * rate
        items.append({
            "account": entry.account,
            "type": kind,
            "open": entry.date.isoformat(),
            "close": closed[entry.account].isoformat() if entry.account in closed else None,
            # `+ 0.0` turns -0.0 into 0.0.
            "balance": None if balance is None else euro(balance) + 0.0,
            "units": units,
        })
    return items


def export(path: str | Path, bank: str, *, year: int | None = None, today: dt.date | None = None,
           depth: int = 3, overdraft: Decimal | None = None) -> Export:
    """Read the book and give the data of the report as a dict in the shape of the type `Book`."""
    entries, errors, _options = loader.load_file(str(path))
    notes = [f"Beancount reports an error in the book: {error.message}" for error in errors[:5]]
    if len(errors) > 5:
        notes.append(f"Beancount reports {len(errors) - 5} more errors in the book.")

    opens = {entry.account: entry for entry in entries if isinstance(entry, data.Open)}
    if bank not in opens:
        raise ExportError(f"The book has no account {bank}. Give the bank account with --account.")
    if depth < 1:
        raise ExportError("--depth must be 1 or more.")
    currencies = opens[bank].currencies or _options.get("operating_currency") or ["EUR"]
    currency = currencies[0]

    opening_flows, flows = split_opening(bank_flows(entries, bank, depth, currency, notes))
    if today is None:
        current = dt.date.today()
        # For a past year, today is after the year: each month of the year is complete.
        booked = [flow.date for flow in flows if flow.date <= current]
        today = max(booked, default=current)
    if year is None:
        year = today.year
    start = dt.date(year, 1, 1)
    booked_flows = [flow for flow in flows if start <= flow.date <= today and flow.date.year == year]

    late_opening = [flow for flow in opening_flows if flow.date >= start]
    opening = bank_balance(entries, bank, currency, start) + sum((flow.change for flow in late_opening), Decimal(0))
    if late_opening:
        notes.append(f"{len(late_opening)} opening entry(s) after 1 January {year} count into the opening balance.")

    budget, schedules, book_notes = read_custom(entries, year, depth, notes)
    if not budget:
        budget = average_budget(flows, year)
        notes.append(
            f'The book has no custom "plan" entry for {year}. '
            + (f"The budget is the monthly average of {year - 1}." if budget
               else f"It has no transaction in {year - 1}, so the report has no budget.")
        )
    if not schedules:
        schedules = find_schedules(flows, today)
        notes.append(
            f'The book has no custom "schedule" entry. The tool found {len(schedules)} monthly '
            f"payment(s) in the last {MONTHS_TO_FIND} complete months."
        )

    accounts = sorted(
        {flow.account for flow in booked_flows} | set(budget) | {schedule["account"] for schedule in schedules}
    )
    with_schedule = {schedule["account"] for schedule in schedules}
    labels = labels_of(accounts)

    def group_of(account: str) -> str:
        if is_income(account):
            return INCOME_GROUP
        own = (getattr(opens.get(account), "meta", None) or {}).get("gruppe")
        if own in EXPENSE_GROUPS:
            return EXPENSE_GROUPS[own]
        if account.split(":")[0] in ("Assets", "Liabilities", "Equity"):
            return SAVINGS_GROUP
        return FIXED_GROUP if account in with_schedule else VARIABLE_GROUP

    limit = (opens[bank].meta or {}).get("rahmen")
    if limit is None:
        limit = overdraft if overdraft is not None else Decimal(0)
    try:
        limit = -abs(Decimal(str(limit)))
    except ArithmeticError:
        raise ExportError(f'The metadata rahmen: "{limit}" of {bank} is not a number.') from None

    book = {
        "year": year,
        "today": today.isoformat(),
        "openingBalance": euro(opening),
        "overdraftLimit": euro(limit) + 0.0,
        "categories": [
            {
                "account": account,
                "label": labels[account],
                "kind": "income" if is_income(account) else "expense",
                "group": group_of(account),
                "budget": [euro(value) for value in budget.get(account, [Decimal(0)] * 12)],
            }
            for account in accounts
        ],
        "transactions": [
            {
                "date": flow.date.isoformat(),
                "account": flow.account,
                "payee": flow.payee,
                "amount": euro(amount_of(flow)),
            }
            for flow in booked_flows
        ],
        "schedules": schedules,
        "notes": book_notes,
        "entries": book_entries(entries, notes),
        "events": book_events(entries),
        "accounts": book_accounts(entries, _options, today, (_options.get("operating_currency") or ["EUR"])[0]),
    }
    return Export(book, notes)


def git_ignores(out: Path) -> bool:
    """True if the file is outside a git work tree, or git ignores it."""
    out = out.resolve()
    anchor = out.parent
    while not anchor.exists():
        anchor = anchor.parent
    inside = subprocess.run(
        ["git", "-C", str(anchor), "rev-parse", "--is-inside-work-tree"], capture_output=True, text=True
    )
    if inside.returncode != 0 or inside.stdout.strip() != "true":
        return True
    return subprocess.run(["git", "-C", str(anchor), "check-ignore", "-q", str(out)]).returncode == 0


def write(result: Export, out: Path) -> None:
    """Write the book as JSON. Refuse a file that git does not ignore."""
    if not git_ignores(out):
        raise ExportError(
            f"{out}: git does not ignore this file. The export holds real book data. "
            f"Use the default file or a file outside the repository."
        )
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(result.book, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    parser.add_argument("book", help="the main .beancount file of the book")
    parser.add_argument("--account", required=True, help="the bank account, for example Assets:Bank:Giro")
    parser.add_argument("--year", type=int, help="default: the year of --today")
    parser.add_argument("--today", type=dt.date.fromisoformat,
                        help="YYYY-MM-DD, the last booked day; default: the last transaction of the bank account")
    parser.add_argument("--depth", type=int, default=3, help="cut each account to this number of levels (default: 3)")
    parser.add_argument("--overdraft", type=Decimal,
                        help="the overdraft limit, if the bank account has no metadata rahmen: (default: 0)")
    parser.add_argument("--out", type=Path, default=DEFAULT_OUT, help=f"the output file (default: {DEFAULT_OUT})")
    args = parser.parse_args(argv)

    if not Path(args.book).is_file():
        print(f"{args.book}: the file does not exist.", file=sys.stderr)
        return 1
    try:
        result = export(args.book, args.account, year=args.year, today=args.today, depth=args.depth,
                        overdraft=args.overdraft)
        write(result, args.out)
    except ExportError as error:
        print(error, file=sys.stderr)
        return 1
    book = result.book
    print(
        f"{args.out}: {book['year']}, booked until {book['today']}, {len(book['transactions'])} transactions, "
        f"{len(book['categories'])} categories, {len(book['schedules'])} schedules, {len(book['notes'])} notes, "
        f"{len(book['entries'])} entries, {len(book['events'])} events, {len(book['accounts'])} accounts"
    )
    for note in result.notes:
        print(f"  Note: {note}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
