"""The arithmetic of the goal "pay off debts by a date" (spec #134, Q10, Q14, Q19).

Pure functions: no access to files and no import of the book. The caller reads
the book and gives the numbers (``debt_plan_book``).

``usual_month`` is the average of the last complete months for each category.
``plan_debt_payoff`` finds the smallest payment of a month that pays all debts
by the month of the goal, and the amount of each category for each month.

Each amount is a ``Decimal`` in cents. A value that is not a whole cent is
rounded half up one time, where it is calculated: the average of a category,
the interest of a month. The largest part of a source is rounded down to a
cent. So each sum is exact:
the payments of a debt are its balance plus its interest, to the cent.

The messages of ``PlanError`` are UI text for the end user: German (Austria),
amounts as "1.234,56 €", months as "Jänner 2027" (CR-5, CR-6, F-9).
"""
from __future__ import annotations

import datetime
from dataclasses import dataclass
from decimal import ROUND_CEILING, ROUND_DOWN, ROUND_HALF_UP, Decimal
from typing import Annotated, Iterable, Literal

from pydantic import BaseModel, ConfigDict, Field

USUAL_MONTHS = 3  # a usual month is the average of the last 3 complete months (Q10)
MAX_MONTHS = 600  # a plan that needs more than 50 years is not a plan
STEP = Decimal(10)  # the payment of a month grows in steps of 10
CENT = Decimal("0.01")
ZERO = Decimal(0)

NBSP = " "
MONTH_NAMES = (
    "Jänner", "Februar", "März", "April", "Mai", "Juni", "Juli", "August",
    "September", "Oktober", "November", "Dezember",
)

Order = Literal["highest_rate", "smallest_balance"]
Kind = Literal["income", "expense", "saving", "debt"]
Month = Annotated[str, Field(pattern=r"^\d{4}-(0[1-9]|1[0-2])$", description="A month: YYYY-MM.")]
Amount = Annotated[Decimal, Field(description="An amount in the currency of the book.")]


class PlanError(ValueError):
    """A refusal, with a message for the end user. No plan is calculated."""


# ----------------------------------------------------------------- contract --
class _Model(BaseModel):
    model_config = ConfigDict(extra="forbid")


class Category(_Model):
    """One category in a usual month."""

    account: str
    name: str = Field(description="The short name of the account.")
    kind: Kind = Field(
        description='"income", "expense", "saving" (a transfer to a saving account) '
        'or "debt" (a payment to a debt).'
    )
    amount: Amount = Field(description="The average of a month, 0 or more.")
    booked_months: int = Field(description="The number of the months with a booked amount.")


class UsualMonth(_Model):
    """The average of the last complete months of the book (Q10)."""

    months: list[Month] = Field(description="The complete months of the average, oldest first.")
    categories: list[Category] = Field(
        description="Each category with a booked amount in each of the months."
    )
    not_each_month: list[Category] = Field(
        description="Each category with a booked amount in some of the months, not in each "
        "one. They are not in `income` and not in `expenses` (Q19)."
    )
    income: Amount = Field(description="The sum of the income categories.")
    expenses: Amount = Field(description="The sum of all other categories.")


class Debt(_Model):
    """One debt, as `list_debts` gives it."""

    account: str
    name: str
    balance: Amount = Field(description="The amount owed at the start of the plan, above 0.")
    interest_rate: Decimal = Field(description="The interest rate of a year in percent.")
    minimum_payment: Amount = Field(description="The minimum payment of a month.")


class Sources(_Model):
    """The sources of extra money that the end user allowed, each with its largest part."""

    surplus_share: int = Field(
        default=0, ge=0, le=100,
        description="The largest part of the surplus (income minus expenses) in percent.",
    )
    saving_share: int = Field(
        default=0, ge=0, le=100,
        description="The largest part of the saving amount in percent.",
    )
    variable_share: int = Field(
        default=0, ge=0, le=100,
        description="The largest part of the variable expenses in percent.",
    )
    variable_accounts: list[str] = Field(
        default_factory=list, description="The expense categories that are variable."
    )


class DebtMonth(_Model):
    """One debt in one month of the plan."""

    interest: Amount = Field(description="The interest of the month: balance × rate / 12.")
    payment: Amount = Field(description="The payment of the month, with the interest.")
    balance: Amount = Field(description="The balance at the end of the month.")


class DebtPath(_Model):
    """One debt for each month of the plan."""

    account: str
    name: str
    balance: Amount = Field(description="The balance at the start of the plan.")
    interest_rate: Decimal
    minimum_payment: Amount
    paid_off_month: Month = Field(description="The month of the last payment.")
    payments_total: Amount = Field(description="The sum of all payments: balance plus interest.")
    interest_total: Amount
    months: dict[Month, DebtMonth]


class SourceAmount(_Model):
    """A part of the extra amount and where it comes from."""

    kind: Literal["surplus", "saving", "variable"]
    label: str = Field(description="The German name of the source.")
    amount: Amount = Field(description="The amount of a month from this source.")


class DebtPlan(_Model):
    """The plan for the goal "pay off debts by a date"."""

    reachable: bool = Field(
        description="False: the allowed amounts do not pay all debts by `wanted_month`."
    )
    first_month: Month
    wanted_month: Month = Field(description="The month of the goal that the end user wanted.")
    goal_month: Month = Field(
        description="The month in which the plan pays the last debt. Not reachable: the "
        "earliest possible month."
    )
    months: list[Month] = Field(description="Each month of the plan, from first_month to goal_month.")
    order: Order
    payment: Amount = Field(
        description="The sum of the debt payments of a month. The last month can have less."
    )
    usual_payment: Amount = Field(description="The debt payments of a usual month.")
    extra: Amount = Field(description="`payment` minus `usual_payment`, 0 or more.")
    sources: list[SourceAmount] = Field(description="Where the extra amount comes from.")
    interest_total: Amount = Field(description="The interest of all debts until the goal.")
    debts: list[DebtPath] = Field(description="Each debt, in the order of the payments.")
    usual_month: UsualMonth
    amounts: dict[str, dict[Month, Amount]] = Field(
        description="The amount of each category for each month of the plan. It has the "
        "form of `amounts` of `save_plan_proposal`."
    )
    currency: str = "EUR"
    message: str = Field(default="", description="A summary in German for the end user.")


@dataclass(frozen=True)
class Booking:
    """One booked amount of a category: positive in the direction of its kind."""

    month: str  # YYYY-MM
    account: str
    kind: str  # a value of Kind
    amount: Decimal


# ------------------------------------------------------------------- format --
def cents(number: Decimal) -> Decimal:
    """``number`` as whole cents, rounded half up."""
    return number.quantize(CENT, rounding=ROUND_HALF_UP)


def format_amount(number: Decimal, currency: str = "EUR") -> str:
    """"1.234,56 €", a negative value with "−" (F-1, F-2, F-7); the ISO code for a different currency (F-6)."""
    value = cents(abs(number))
    text = f"{value:,.2f}".replace(",", " ").replace(".", ",").replace(" ", ".")
    sign = "−" if number < 0 and value else ""
    return f"{sign}{text}{NBSP}{'€' if currency == 'EUR' else currency}"


def format_whole_amount(number: Decimal, currency: str = "EUR") -> str:
    """"1.235 €": whole euros, rounded half up, for a summary (F-5); the ISO code for a different currency (F-6)."""
    value = abs(number).quantize(Decimal(1), rounding=ROUND_HALF_UP)
    text = f"{value:,.0f}".replace(",", ".")
    sign = "−" if number < 0 and value else ""
    return f"{sign}{text}{NBSP}{'€' if currency == 'EUR' else currency}"


def format_month(month: str) -> str:
    """"2027-01" as "Jänner 2027" (F-9, F-10)."""
    year, number = month.split("-")
    return f"{MONTH_NAMES[int(number) - 1]} {year}"


def short_name(account: str) -> str:
    """The last part of an account name (F-12)."""
    return account.rsplit(":", 1)[-1]


# ------------------------------------------------------------------- months --
def add_months(month: str, count: int) -> str:
    index = int(month[:4]) * 12 + int(month[5:]) - 1 + count
    return f"{index // 12:04d}-{index % 12 + 1:02d}"


def months_between(first: str, last: str) -> int:
    """The number of months from ``first`` to ``last``: 0 for the same month."""
    return (int(last[:4]) - int(first[:4])) * 12 + int(last[5:]) - int(first[5:])


def complete_months(today: datetime.date, first: datetime.date | None) -> tuple[str, ...]:
    """The last complete months before ``today``, at most 3, not before the month of ``first``.

    ``first`` is the date of the first transaction of the book. ``None``: the
    book has no transaction, and no month is complete.
    """
    if first is None:
        return ()
    months = []
    month = f"{today:%Y-%m}"
    for _ in range(USUAL_MONTHS):
        month = add_months(month, -1)
        if month < f"{first:%Y-%m}":
            break
        months.append(month)
    return tuple(reversed(months))


# -------------------------------------------------------------- usual month --
def usual_month(bookings: Iterable[Booking], months: Iterable[str]) -> UsualMonth:
    """The average of ``months`` for each category (Q10).

    A category with a booking in some of the months and not in each one is
    "not each month": it is in ``not_each_month`` and in no sum (Q19). A
    booking of a different month does not count.
    """
    months = sorted(set(months))
    by_account: dict[tuple[str, str], dict[str, Decimal]] = {}
    for booking in bookings:
        if booking.month in months:
            by_month = by_account.setdefault((booking.account, booking.kind), {})
            by_month[booking.month] = by_month.get(booking.month, ZERO) + booking.amount

    regular: list[Category] = []
    irregular: list[Category] = []
    for (account, kind), by_month in sorted(by_account.items()):
        category = Category(
            account=account,
            name=short_name(account),
            kind=kind,
            # A month with more refunds than expenses does not make a plan amount below 0.
            amount=max(ZERO, cents(sum(by_month.values(), ZERO) / len(months))),
            booked_months=len(by_month),
        )
        (regular if len(by_month) == len(months) else irregular).append(category)
    return UsualMonth(
        months=months,
        categories=regular,
        not_each_month=irregular,
        income=sum((c.amount for c in regular if c.kind == "income"), ZERO),
        expenses=sum((c.amount for c in regular if c.kind != "income"), ZERO),
    )


# ---------------------------------------------------------------- simulation --
def payoff_order(debts: list[Debt], order: Order) -> list[Debt]:
    """The debts in the order in which they get the rest of the payment."""
    if order == "smallest_balance":
        return sorted(debts, key=lambda d: (d.balance, -d.interest_rate, d.account))
    return sorted(debts, key=lambda d: (-d.interest_rate, d.balance, d.account))


def simulate(debts: list[Debt], payment: Decimal) -> list[list[DebtMonth]] | None:
    """Pay ``payment`` each month until each debt is 0. ``debts`` is in the order of the rest.

    Each month: the interest of a debt is its balance × rate / 12. Each debt
    gets its minimum payment. The rest goes to the first debt of the order
    that still owes an amount. Returns the months of each debt, or ``None`` if
    ``payment`` does not pay the debts in ``MAX_MONTHS`` months.
    """
    balances = [debt.balance for debt in debts]
    paths: list[list[DebtMonth]] = [[] for _ in debts]
    for _ in range(MAX_MONTHS):
        if not any(balances):
            return paths
        left = payment
        interest, paid = [], []
        for i, debt in enumerate(debts):
            interest.append(cents(balances[i] * debt.interest_rate / 1200))
            balances[i] += interest[i]
            paid.append(min(balances[i], debt.minimum_payment, left))
            balances[i] -= paid[i]
            left -= paid[i]
        for i in range(len(debts)):
            rest = min(balances[i], left)
            paid[i] += rest
            balances[i] -= rest
            left -= rest
        for i in range(len(debts)):
            paths[i].append(DebtMonth(interest=interest[i], payment=paid[i], balance=balances[i]))
    return paths if not any(balances) else None


def _length(paths: list[list[DebtMonth]] | None) -> int:
    return MAX_MONTHS + 1 if paths is None else len(paths[0])


def _ceil(number: Decimal) -> Decimal:
    return number.to_integral_value(rounding=ROUND_CEILING)


def _smallest_payment(debts: list[Debt], lowest: Decimal, capacity: Decimal, wanted: int) -> Decimal:
    """The smallest payment that pays the debts in ``wanted`` months, or ``capacity``.

    The payments on trial are ``lowest`` rounded up to a step of 10, then each
    next step of 10, and ``capacity`` as the largest one. A larger payment
    never needs more months, so a binary search finds the payment.
    """
    base = _ceil(lowest / STEP) * STEP
    if base >= capacity:
        return capacity
    steps = int(_ceil((capacity - base) / STEP))  # the last step is the capacity

    def at(step: int) -> Decimal:
        return min(capacity, base + STEP * step)

    low, high = 0, steps
    while low < high:
        middle = (low + high) // 2
        if _length(simulate(debts, at(middle))) <= wanted:
            high = middle
        else:
            low = middle + 1
    return at(low)


# ---------------------------------------------------------------------- plan --
def _part(amount: Decimal, share: int) -> Decimal:
    """``share`` percent of ``amount``, rounded down to a cent."""
    return (amount * share / 100).quantize(CENT, rounding=ROUND_DOWN)


def _spread(total: Decimal, amounts: dict[str, Decimal]) -> dict[str, Decimal]:
    """Split ``total`` over the accounts in proportion to their amounts, exact to the cent."""
    whole = sum(amounts.values(), ZERO)
    if total <= 0 or whole <= 0:
        return {account: ZERO for account in amounts}
    cuts = {
        account: (total * amount / whole).quantize(CENT, rounding=ROUND_DOWN)
        for account, amount in amounts.items()
    }
    open_cents = int((total - sum(cuts.values(), ZERO)) / CENT)
    for account in sorted(amounts, key=lambda a: (-amounts[a], a)):
        if open_cents <= 0:
            break
        if cuts[account] < amounts[account]:
            cuts[account] += CENT
            open_cents -= 1
    return cuts


def _advice(sources: Sources) -> str:
    """What the end user can do when the allowed amounts are too small (CR-5, E-14)."""
    more = [
        name for name, share in (
            ("vom Überschuss", sources.surplus_share),
            ("vom Sparbetrag", sources.saving_share),
            ("von den variablen Ausgaben", sources.variable_share),
        ) if share < 100
    ]
    if not more:
        return (
            "Der Plan verwendet schon den ganzen Überschuss, den ganzen Sparbetrag und alle "
            "variablen Ausgaben. Senk andere Ausgaben oder vereinbar niedrigere Raten mit "
            "der Bank."
        )
    names = more[0] if len(more) == 1 else ", ".join(more[:-1]) + " oder " + more[-1]
    return f"Erlaub dem Plan einen größeren Anteil {names}."


def _names(debts: list[Debt]) -> str:
    return ", ".join(f"{debt.name} ({debt.account})" for debt in debts)


def plan_debt_payoff(
    first_month: str,
    wanted_month: str,
    usual: UsualMonth,
    debts: list[Debt],
    order: Order = "highest_rate",
    sources: Sources | None = None,
    currency: str = "EUR",
) -> DebtPlan:
    """The plan that pays ``debts`` by ``wanted_month``, or by the earliest possible month.

    The payment of a month is the smallest amount, in steps of 10, that
    reaches the goal in time. It is never more than the usual month allows:
    the debt payments of the usual month, plus the allowed part of the
    surplus, of the saving amount and of the variable expenses. If that amount
    does not reach the goal in time, ``reachable`` is false, ``goal_month`` is
    the earliest month that all of that amount reaches, and the payment is the
    smallest one that reaches this month.
    """
    sources = sources or Sources()

    def money(number: Decimal) -> str:
        return format_amount(number, currency)

    if wanted_month < first_month:
        raise PlanError(
            f"Der Monat des Ziels ({format_month(wanted_month)}) liegt vor dem ersten Monat des "
            f"Plans ({format_month(first_month)}). Nenn einen Monat ab {format_month(first_month)}."
        )
    if not debts:
        raise PlanError(
            "Keine Schulden gefunden. Kein Schuldenkonto hat einen offenen Betrag. "
            "Ein Schuldenplan braucht mindestens 1 Schuld."
        )
    wrong = [d for d in debts if d.balance <= 0 or d.interest_rate < 0 or d.minimum_payment < 0]
    if wrong:
        raise PlanError(
            ("Diese Schuld hat" if len(wrong) == 1 else "Diese Schulden haben")
            + f" einen Wert unter 0 oder keinen offenen Betrag: {_names(wrong)}. "
            "Prüf den Saldo, den Zinssatz und die Mindestrate mit list_debts und korrigier "
            "die Werte mit set_debt_data."
        )
    if not usual.months:
        raise PlanError(
            "Das Haushaltsbuch hat noch keinen vollen Monat mit Buchungen. Ein Plan rechnet mit "
            "dem Durchschnitt der letzten vollen Monate. Buch zuerst mindestens 1 vollen Monat."
        )

    debts = payoff_order([debt.model_copy(update={"balance": cents(debt.balance),
                                                  "minimum_payment": cents(debt.minimum_payment)})
                          for debt in debts], order)
    debt_accounts = {debt.account for debt in debts}
    rows = {category.account: category for category in usual.categories}

    unknown = sorted(
        account for account in set(sources.variable_accounts)
        if account not in rows or rows[account].kind != "expense"
    )
    if unknown:
        names = ", ".join(f"„{account}“" for account in unknown)
        one = len(unknown) == 1
        raise PlanError(
            (f"{names} ist keine Ausgaben-Kategorie des üblichen Monats. " if one else
             f"Diese Konten sind keine Ausgaben-Kategorien des üblichen Monats: {names}. ")
            + "Eine variable Ausgabe braucht einen gebuchten Betrag in jedem Monat des "
            f"Durchschnitts. Entferne {'dieses Konto' if one else 'diese Konten'} aus den "
            "variablen Ausgaben."
        )

    saving = {c.account: c.amount for c in usual.categories if c.kind == "saving"}
    variable = {account: rows[account].amount for account in sorted(set(sources.variable_accounts))}
    usual_payment = sum((rows[a].amount for a in debt_accounts if a in rows), ZERO)
    surplus = usual.income - usual.expenses
    # A usual month that spends more than its income has a surplus below 0.
    # The plan must cover it first: the expenses of a plan month are never
    # more than the income of the usual month.
    from_surplus = _part(surplus, sources.surplus_share) if surplus > 0 else surplus
    from_saving = _part(sum(saving.values(), ZERO), sources.saving_share)
    from_variable = _part(sum(variable.values(), ZERO), sources.variable_share)
    capacity = usual_payment + from_surplus + from_saving + from_variable

    minimums = sum((debt.minimum_payment for debt in debts), ZERO)
    if capacity < minimums or capacity <= 0:
        raise PlanError(
            f"Die Mindestraten aller Schulden sind zusammen {money(minimums)} pro Monat. "
            f"Der übliche Monat hat dafür {money(max(ZERO, capacity))}: Einnahmen "
            f"{money(usual.income)}, Ausgaben {money(usual.expenses)}, davon Raten "
            f"{money(usual_payment)}. {_advice(sources)}"
        )

    wanted = months_between(first_month, wanted_month) + 1
    # The earliest month is the month that all of the allowed amount reaches.
    # A goal before it is not reachable: then the plan is the plan for the
    # earliest month, with the smallest payment that reaches it.
    earliest = _length(simulate(debts, capacity))
    if earliest > MAX_MONTHS:
        first_interest = sum((cents(d.balance * d.interest_rate / 1200) for d in debts), ZERO)
        raise PlanError(
            f"Mit {money(capacity)} pro Monat sind die Schulden nach {MAX_MONTHS // 12} Jahren "
            f"nicht bezahlt. Die Zinsen des ersten Monats sind {money(first_interest)}. "
            f"{_advice(sources)}"
        )
    payment = cents(_smallest_payment(debts, minimums, capacity, max(wanted, earliest)))
    paths = simulate(debts, payment)
    length = len(paths[0])
    months = [add_months(first_month, i) for i in range(length)]

    # Where the payment comes from: the usual payments, then the surplus,
    # then the saving amount, then the variable expenses.
    open_amount = max(ZERO, payment - usual_payment - min(surplus, ZERO))
    taken: list[SourceAmount] = []

    def take(kind: str, label: str, available: Decimal) -> Decimal:
        nonlocal open_amount
        amount = min(open_amount, max(ZERO, available))
        if amount > 0:
            taken.append(SourceAmount(kind=kind, label=label, amount=amount))
        open_amount -= amount
        return amount

    take("surplus", "Überschuss", from_surplus)
    saving_cuts = _spread(take("saving", "Sparbetrag", from_saving), saving)
    variable_cuts = _spread(take("variable", "Variable Ausgaben", from_variable), variable)

    amounts: dict[str, dict[str, Decimal]] = {}
    for category in usual.categories:
        if category.account in debt_accounts:
            continue
        amount = (
            category.amount
            - saving_cuts.get(category.account, ZERO)
            - variable_cuts.get(category.account, ZERO)
        )
        amounts[category.account] = {month: amount for month in months}
    debt_paths = []
    for debt, path in zip(debts, paths):
        by_month = dict(zip(months, path))
        amounts[debt.account] = {month: item.payment for month, item in by_month.items()}
        last = max(i for i, item in enumerate(path) if item.payment > 0 or i == 0)
        debt_paths.append(DebtPath(
            account=debt.account,
            name=debt.name,
            balance=debt.balance,
            interest_rate=debt.interest_rate,
            minimum_payment=debt.minimum_payment,
            paid_off_month=months[last],
            payments_total=sum((item.payment for item in path), ZERO),
            interest_total=sum((item.interest for item in path), ZERO),
            months=by_month,
        ))

    plan = DebtPlan(
        reachable=length <= wanted,
        first_month=first_month,
        wanted_month=wanted_month,
        goal_month=months[-1],
        months=months,
        order=order,
        payment=payment,
        usual_payment=usual_payment,
        extra=cents(max(ZERO, payment - usual_payment)),
        sources=taken,
        interest_total=sum((path.interest_total for path in debt_paths), ZERO),
        debts=debt_paths,
        usual_month=usual,
        amounts=amounts,
        currency=currency,
    )
    plan.message = _message(plan)
    return plan


def _message(plan: DebtPlan) -> str:
    # F-5: a summary has whole euros. The page of a draft shows the same values in whole euros,
    # so the chat and the page show one value with one precision.
    def money(number: Decimal) -> str:
        return format_whole_amount(number, plan.currency)

    goal = format_month(plan.goal_month)
    if plan.reachable:
        first = f"Ziel erreichbar: Die letzte Schuld ist im {goal} bezahlt."
    else:
        first = (
            f"Ziel bis {format_month(plan.wanted_month)} nicht erreichbar. "
            f"Frühester Monat: {goal}."
        )
    if plan.extra > 0 and sum((source.amount for source in plan.sources), ZERO) != plan.extra:
        # The usual month spends more than its income: the sources also cover that amount.
        extra = f", das sind {money(plan.extra)} mehr als im üblichen Monat"
    elif plan.extra > 0:
        sources = ", ".join(f"{source.label} {money(source.amount)}" for source in plan.sources)
        extra = f", das sind {money(plan.extra)} mehr als im üblichen Monat ({sources})"
    else:
        extra = ""
    return (
        f"{first} Der Plan gilt ab {format_month(plan.first_month)}. "
        f"Raten pro Monat: {money(plan.payment)}{extra}. "
        f"Zinsen bis zum Ziel: {money(plan.interest_total)}."
    )
