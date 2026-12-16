"""Read the numbers of a debt plan from the book and calculate the plan.

The arithmetic is in ``debt_plan``: pure functions without the book. This
module reads what they need: the debts (``debts.list_debts``) and the booked
amounts of the last complete months. It writes nothing.

The messages are UI text for the end user: German (Austria) (CR-5).
"""
from __future__ import annotations

import re
from datetime import date
from decimal import Decimal

from . import debt_plan, debts
from .debt_plan import Booking, Debt, DebtPlan, PlanError, Sources, UsualMonth, format_month
from .ledger import LedgerError

_MONTH_RE = re.compile(r"^\d{4}-(0[1-9]|1[0-2])$")
_ORDERS = ("highest_rate", "smallest_balance")
_LABELS = {"interest_rate": "der Zinssatz", "minimum_payment": "die Mindestrate"}
NO_PLAN = "Das Plugin hat keinen Plan berechnet."


def _month(text: str, label: str) -> str:
    text = (text or "").strip()
    if not _MONTH_RE.match(text):
        raise LedgerError(
            f'"{text}" ist kein Monat für das Feld {label}. Gib den Monat in der Form JJJJ-MM '
            f"an, zum Beispiel 2028-12. {NO_PLAN}"
        )
    return text


def _share(value: int, label: str) -> int:
    if isinstance(value, bool) or not isinstance(value, int) or not 0 <= value <= 100:
        raise LedgerError(
            f'"{value}" ist kein Anteil für das Feld {label}. Gib eine ganze Zahl von 0 bis 100 '
            f"an: den größten Anteil in Prozent. {NO_PLAN}"
        )
    return value


def _debts(listed: dict, operating: str) -> list[Debt]:
    """The debts of ``list_debts`` as input of the plan. Refuses a debt that the plan cannot use."""
    rows = listed["debts"]
    missing = [row for row in rows if row["missing"]]
    if missing:
        parts = [
            f"Für {row['name']} ({row['account']}) "
            + ("fehlen " if len(row["missing"]) > 1 else "fehlt ")
            + " und ".join(_LABELS[field] for field in row["missing"]) + "."
            for row in missing
        ]
        raise LedgerError(
            " ".join(parts) + " Ein Plan braucht beide Werte für jede Schuld. Nenn Claude "
            f"die Werte. Claude trägt sie mit set_debt_data ein. {NO_PLAN}"
        )
    foreign = [row for row in rows if row["currency"] != operating or row.get("other_currencies")]
    if foreign:
        names = ", ".join(f"{row['name']} ({row['account']})" for row in foreign)
        start = (
            "Diese Schuld hat einen Betrag" if len(foreign) == 1 else "Diese Schulden haben Beträge"
        )
        raise LedgerError(
            f"{start} in einer anderen Währung als {operating}: {names}. "
            f"Ein Plan rechnet nur in der Währung des Haushaltsbuchs. {NO_PLAN}"
        )
    return [
        Debt(
            account=row["account"],
            name=row["name"],
            balance=Decimal(row["balance"]),
            interest_rate=Decimal(row["interest_rate"]),
            minimum_payment=Decimal(row["minimum_payment"]),
        )
        for row in rows
    ]


def _saving_accounts(book, accounts: list[str]) -> set[str]:
    accounts = {account.strip() for account in accounts if account.strip()}
    wrong = sorted(
        a for a in accounts
        if a not in book.opens or a in book.closed or not a.startswith("Assets:")
    )
    if wrong:
        names = ", ".join(f"„{account}“" for account in wrong)
        start = (
            f"{names} ist kein offenes Konto unter Assets." if len(wrong) == 1
            else f"Diese Konten sind keine offenen Konten unter Assets: {names}."
        )
        raise LedgerError(
            f"{start} Ein Sparkonto ist ein offenes Konto unter Assets. "
            f"Verwende ein Konto aus dem Kontenplan. {NO_PLAN}"
        )
    return accounts


def _bookings(book, debt_accounts: set[str], saving: set[str]) -> tuple[list[Booking], date | None]:
    """The booked amounts of the categories, and the date of the first transaction of the book.

    Income and expenses: each posting in the currency of the book. A debt: each
    payment to its account (a posting above 0). A saving account: each posting,
    so a month counts with its deposits minus its withdrawals. A transaction
    with an ``Equity`` posting, for example an opening balance, is no payment
    and no deposit.
    """
    bookings: list[Booking] = []
    first = None
    for entry in book.entries:
        if not isinstance(entry, book._transaction):
            continue
        first = entry.date if first is None else min(first, entry.date)
        month = f"{entry.date:%Y-%m}"
        opening = any(posting.account.startswith("Equity:") for posting in entry.postings)
        for posting in entry.postings:
            units, account = posting.units, posting.account
            if units is None or units.currency != book.operating:
                continue
            if account.startswith("Income:"):
                bookings.append(Booking(month, account, "income", -units.number))
            elif account.startswith("Expenses:"):
                bookings.append(Booking(month, account, "expense", units.number))
            elif opening:
                continue
            elif account in debt_accounts and units.number > 0:
                bookings.append(Booking(month, account, "debt", units.number))
            elif account in saving:
                bookings.append(Booking(month, account, "saving", units.number))
    return bookings, first


def usual(ledger, saving_accounts: list[str] | None = None, today: date | None = None) -> UsualMonth:
    """The usual month of the book, as a debt plan of today uses it. Writes nothing.

    A payment to an account of ``debts.list_debts`` is a ``debt`` category. A
    debt without an interest rate or a minimum payment counts too: the usual
    month needs only the account.
    """
    today = today or date.today()
    book = debts._Book(ledger)
    saving = _saving_accounts(book, saving_accounts or [])
    debt_accounts = {row["account"] for row in debts.list_debts(ledger, today)["debts"]}
    bookings, first = _bookings(book, debt_accounts, saving)
    return debt_plan.usual_month(bookings, debt_plan.complete_months(today, first))


def plan_payoff(
    ledger,
    goal_month: str,
    first_month: str = "",
    order: str = "highest_rate",
    surplus_share: int = 0,
    saving_share: int = 0,
    saving_accounts: list[str] | None = None,
    variable_share: int = 0,
    variable_accounts: list[str] | None = None,
    today: date | None = None,
) -> DebtPlan:
    """The debt plan of the book for ``goal_month``. Reads the book and writes nothing."""
    today = today or date.today()
    next_month = debt_plan.add_months(f"{today:%Y-%m}", 1)
    goal_month = _month(goal_month, "goal_month")
    first_month = _month(first_month, "first_month") if (first_month or "").strip() else next_month
    if first_month < next_month:
        raise LedgerError(
            f"Der erste Monat des Plans ({format_month(first_month)}) hat schon begonnen. Ein "
            f"Plan beginnt frühestens im Monat nach heute: {format_month(next_month)}. {NO_PLAN}"
        )
    if order not in _ORDERS:
        raise LedgerError(
            f'"{order}" ist keine Reihenfolge der Schulden. Verwende highest_rate (höchster '
            f"Zinssatz zuerst) oder smallest_balance (kleinster Saldo zuerst). {NO_PLAN}"
        )
    sources = Sources(
        surplus_share=_share(surplus_share, "surplus_share"),
        saving_share=_share(saving_share, "saving_share"),
        variable_share=_share(variable_share, "variable_share"),
        variable_accounts=[a.strip() for a in variable_accounts or [] if a.strip()],
    )

    book = debts._Book(ledger)
    plan_debts = _debts(debts.list_debts(ledger, today), book.operating)
    saving = _saving_accounts(book, saving_accounts or [])
    bookings, first = _bookings(book, {debt.account for debt in plan_debts}, saving)
    usual = debt_plan.usual_month(bookings, debt_plan.complete_months(today, first))
    try:
        return debt_plan.plan_debt_payoff(
            first_month, goal_month, usual, plan_debts, order, sources, book.operating
        )
    except PlanError as error:
        raise LedgerError(f"{error} {NO_PLAN}") from None
