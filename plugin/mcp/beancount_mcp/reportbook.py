"""The book of the report: the result of the tool `report_book`.

The pages "Übersicht" and "Jahresbericht" of the browser page (plugin/ui) read this result (ADR 0011,
layer L2).
The command tools/export_report_ui.py calls the same function and writes the result as a file.
The Pydantic models are the contract with the page: tools/gen_ui_types.py writes the
TypeScript types from them. Add a field for a new need. Do not change a field.

`build()` reads the book and gives one year of one bank account:

- account: the bank account. Default: the open Assets account with the most transactions of the
  year. Without a year, the 12 months up to the last transaction on an Assets account count.
  A transaction after the current date does not count. Two accounts with the same number: the
  first in alphabetical order. See `default_bank()`.
- year, today: default for today: the date of the last transaction of the bank account that is
  not after the current date. Default for the year: the year of today. For a past year, today is
  after the year, so each month of the year is complete.
- transactions: one item for each posting on another account in a transaction of the bank
  account, from 1 January of the year to today. The function cuts each account to `depth` levels
  (default 3: Expenses:Wohnen:Miete). The amount is positive in the direction of the category: an
  expense for an expense category, an income for an income category. A refund is negative. A
  rounding posting (Expenses:Rounding) goes to the largest other posting of its transaction.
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
  function finds monthly payments: one payment of the same category and payee in each of the last
  4 complete months, each amount within 10 % of their median.
- notes: the entries
  `2026-03-31 custom "variance-note" Expenses:Lebensmittel "2026-03" "Familienfeier"` of the year.
- openingBalance: the balance of the bank account on 1 January of the year. An opening entry of
  the year counts into it: each Equity posting before the first other transaction of the bank
  account. Each later Equity posting (a private withdrawal) is a transaction of a category.
- overdraftLimit: 0 or a negative amount, from the metadata `rahmen:` on the open directive of the
  bank account, else from `overdraft`, else 0.

The function does not convert currencies. It leaves out each posting that is not in the currency
of the bank account and gives a note. It gives a note for each default that it used.
"""
from __future__ import annotations

import datetime as dt
import statistics
from collections import defaultdict
from dataclasses import dataclass, field
from decimal import Decimal
from pathlib import Path
from typing import Literal

from pydantic import BaseModel, Field

from .ledger import ROUNDING_ACCOUNT, LedgerError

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
# The root of the accounts that can be the default bank account. The module uses the default
# root names of Beancount (Assets, Liabilities, Equity, Income): a book with the options
# name_assets and so on is not covered.
ASSETS = "Assets"
# A found monthly payment: each amount is within this part of the median.
TOLERANCE = Decimal("0.10")
# A found monthly payment: one payment in each of this number of complete months.
MONTHS_TO_FIND = 4


class ReportBookError(LedgerError):
    """The function cannot give the book of the report. The text tells the cause and what to do."""


class ReportCategory(BaseModel):
    """One category of the report: an account with a group and a budget."""

    account: str = Field(
        description="The Beancount account, for example \"Expenses:Wohnen:Miete\". It is the "
                    "key of the category.")
    label: str = Field(description="The short name that the report shows, for example \"Miete\".")
    kind: Literal["expense", "income"] = Field(
        description="`expense`: money that leaves the household. `income`: money that comes in.")
    group: Literal["Einnahmen", "Fixkosten", "Variabel", "Sparen und Kredit"] = Field(
        description="The group of the category in the year grid.")
    budget: list[float] = Field(
        description="The budget of each month, January to December: 12 positive amounts. "
                    "0 means no budget.")


class ReportTransaction(BaseModel):
    """One posting on a category in a transaction of the bank account."""

    date: str = Field(description="The date, as an ISO date.")
    account: str = Field(description="The account of the category.")
    payee: str = Field(description="The payee, or the narration when the transaction has no payee.")
    amount: float = Field(
        description="A positive amount. The kind of the category gives the direction. A refund "
                    "is negative.")


class ReportSchedule(BaseModel):
    """A payment that comes back on a day of some months."""

    account: str = Field(description="The account of the category.")
    payee: str = Field(description="The payee.")
    amount: float = Field(description="A positive amount.")
    day: int = Field(description="The day of the month, 1 to 31.")
    months: list[int] = Field(description="The months of the payment, 1 to 12.")
    year: int | None = Field(
        description="Only in this year: a single payment. Null for a payment of each year.")


class ReportNote(BaseModel):
    """The note of the user on the difference of one category in one month."""

    account: str = Field(description="The account of the category.")
    month: int = Field(description="The month, 1 to 12.")
    text: str = Field(description="The text of the note.")


class ReportBook(BaseModel):
    """The result of the tool `report_book`: one year of one bank account of the book."""

    account: str = Field(description="The bank account that the result is for.")
    year: int = Field(description="The year of the report.")
    today: str = Field(
        description="The ISO date of the last booked day. The transactions are complete up to "
                    "this day.")
    openingBalance: float = Field(
        description="The balance of the bank account on 1 January of `year`.")
    overdraftLimit: float = Field(
        description="The overdraft limit of the bank account: 0 or a negative amount.")
    categories: list[ReportCategory] = Field(
        description="One category for each account with a transaction, a budget or a schedule.")
    transactions: list[ReportTransaction] = Field(
        description="The transactions from 1 January of `year` to `today`.")
    schedules: list[ReportSchedule] = Field(description="The payments that come back.")
    notes: list[ReportNote] = Field(description="The notes of `year`.")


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
    """The book of the report, and a note for each default and each entry that was left out."""

    book: ReportBook
    notes: list[str] = field(default_factory=list)
    # True: the book has no `custom "schedule"` entry, and `find_schedules()` found the schedules.
    found_schedules: bool = False

    def file_content(self) -> dict:
        """The content of the file local.json: the book without the bank account.

        A schedule of each year has no key `year`.
        """
        content = self.book.model_dump(exclude={"account"})
        for schedule in content["schedules"]:
            if schedule["year"] is None:
                del schedule["year"]
        return content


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
    from beancount.core import convert, data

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
                    f"The report has only {currency} and does not convert."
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
    from beancount.core import data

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
    from beancount.core import data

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


def default_bank(entries, opens, year: int | None, current: dt.date) -> str | None:
    """The Assets account with the most transactions of the year, or None.

    Only an account with an open entry counts, and only a transaction that is not after
    `current`. Without `year`, the 12 months up to the last such transaction count: at the start
    of a year, the bank account of the year before stays. If no account has a transaction in
    that time, all transactions up to `current` count, then all transactions. Two accounts with
    the same number: the first in alphabetical order.
    """
    from beancount.core import data

    dated = [
        (entry.date, account)
        for entry in entries if isinstance(entry, data.Transaction)
        for account in sorted({p.account for p in entry.postings})
        if account.split(":")[0] == ASSETS and account in opens
    ]
    booked = [item for item in dated if item[0] <= current]
    if year is not None:
        of_year = [item for item in booked if item[0].year == year]
    elif booked:
        last = max(date for date, _account in booked)
        of_year = [item for item in booked if item[0] > last - dt.timedelta(days=365)]
    else:
        of_year = []
    for items in (of_year, booked, dated):
        if items:
            counts: dict[str, int] = defaultdict(int)
            for _date, account in items:
                counts[account] += 1
            return min(counts, key=lambda account: (-counts[account], account))
    return None


def build(path: str | Path, bank: str = "", *, year: int | None = None, today: dt.date | None = None,
          depth: int = 3, overdraft: Decimal | None = None, current: dt.date | None = None) -> Export:
    """Read the book and give the book of the report for one bank account and one year.

    `path` is the main file of the book. An empty `bank` gives the default bank account.
    `current` is the current date; the tests set it.
    """
    # The package loads beancount only when a tool needs it: the server starts fast.
    from beancount import loader
    from beancount.core import data

    entries, errors, _options = loader.load_file(str(path))
    notes = [f"Beancount reports an error in the book: {error.message}" for error in errors[:5]]
    if len(errors) > 5:
        notes.append(f"Beancount reports {len(errors) - 5} more errors in the book.")
    if current is None:
        current = dt.date.today()
    if depth < 1:
        raise ReportBookError("depth must be 1 or more.")

    opens = {entry.account: entry for entry in entries if isinstance(entry, data.Open)}
    bank = bank.strip()
    if not bank:
        found = default_bank(entries, opens, year, min(today, current) if today else current)
        if found is None:
            raise ReportBookError(
                f"The book has no transaction on an {ASSETS} account, so the report has no bank "
                f"account. Record a transaction or import a bank statement first.")
        bank = found
        notes.append(f"The bank account is {bank}: the {ASSETS} account with the most transactions.")
    if bank not in opens:
        raise ReportBookError(
            f"The book has no account {bank}. Give a bank account that the book opens, "
            f"for example Assets:Bank:Giro.")
    currencies = opens[bank].currencies or _options.get("operating_currency") or ["EUR"]
    currency = currencies[0]

    opening_flows, flows = split_opening(bank_flows(entries, bank, depth, currency, notes))
    if today is None:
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
    found_schedules = not schedules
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
        if account.split(":")[0] in (ASSETS, "Liabilities", "Equity"):
            return SAVINGS_GROUP
        return FIXED_GROUP if account in with_schedule else VARIABLE_GROUP

    limit = (opens[bank].meta or {}).get("rahmen")
    if limit is None:
        limit = overdraft if overdraft is not None else Decimal(0)
    try:
        limit = -abs(Decimal(str(limit)))
    except ArithmeticError:
        raise ReportBookError(f'The metadata rahmen: "{limit}" of {bank} is not a number.') from None

    book = ReportBook(
        account=bank,
        year=year,
        today=today.isoformat(),
        openingBalance=euro(opening),
        overdraftLimit=euro(limit) + 0.0,
        categories=[
            ReportCategory(
                account=account,
                label=labels[account],
                kind="income" if is_income(account) else "expense",
                group=group_of(account),
                budget=[euro(value) for value in budget.get(account, [Decimal(0)] * 12)],
            )
            for account in accounts
        ],
        transactions=[
            ReportTransaction(
                date=flow.date.isoformat(),
                account=flow.account,
                payee=flow.payee,
                amount=euro(amount_of(flow)),
            )
            for flow in booked_flows
        ],
        schedules=[ReportSchedule(**{"year": None, **schedule}) for schedule in schedules],
        notes=[ReportNote(**note) for note in book_notes],
    )
    return Export(book, notes, found_schedules)
