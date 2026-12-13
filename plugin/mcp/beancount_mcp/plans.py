"""Plan drafts kept in the working state of a book.

A draft is a way to a goal that the end user did not approve yet: the chat
with Claude and, after Claude calculated, a proposal with an amount for each
category and month (spec #134, ADR 0011). Each draft is one JSON file::

    <book>/.plugin/plans/<id>.json

The folder ``.plugin/`` is outside the history of the book: the ``.gitignore``
of the book names it, so a draft never shows in ``git status`` and never
changes a report. ``PlanDraft`` is the contract of the file and of the tools
that read it (spec #71, Q24).

The messages of this module are UI text for the end user: German (Austria),
amounts as "1.234,56 €", months as "Jänner 2027" (CR-1, CR-5, CR-6).
"""
from __future__ import annotations

import datetime
import json
import os
import re
import secrets
from dataclasses import dataclass
from decimal import Decimal
from pathlib import Path
from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field, ValidationError

from .ledger import WORKING_STATE_DIR, Ledger, LedgerError

PLANS_DIR = "plans"
USUAL_MONTHS = 3  # a usual month is the average of the last 3 complete months (Q10)
MAX_ANSWERS = 3  # a question of Claude has at most 3 answers (V-16)

MONTHS = (
    "Jänner", "Februar", "März", "April", "Mai", "Juni", "Juli", "August",
    "September", "Oktober", "November", "Dezember",
)

_ID_RE = re.compile(r"[a-z0-9][a-z0-9-]{0,39}\Z")
_NOT_STORED = "Der Vorschlag ist nicht gespeichert."

Month = Annotated[str, Field(pattern=r"^\d{4}-(0[1-9]|1[0-2])$", description="A month: YYYY-MM.")]
Account = Annotated[str, Field(min_length=1, description="The full name of an account of the book.")]


# --------------------------------------------------------------- contract ----
class _Model(BaseModel):
    model_config = ConfigDict(extra="forbid")


class Message(_Model):
    """One message of the chat of a draft."""

    author: Literal["du", "claude"] = Field(description='"du": the end user. "claude": Claude.')
    time: datetime.datetime = Field(description="When the message was stored, with the time zone.")
    text: str = Field(min_length=1)
    answers: list[str] | None = Field(
        default=None,
        max_length=MAX_ANSWERS,
        description="The answers of a question of Claude, the recommended answer first.",
    )


class Proposal(_Model):
    """The plan that Claude proposes for the goal of a draft."""

    goal_kind: str = Field(min_length=1, description='The kind of goal, for example "schulden".')
    goal_text: str = Field(min_length=1, description="The goal in the words of the end user.")
    first_month: Month = Field(description="The first month of the plan.")
    goal_month: Month = Field(description="The month in which the plan reaches the goal.")
    reachable: bool = Field(description="False: the numbers do not reach the goal by the wanted month.")
    amounts: dict[Account, dict[Month, Decimal]] = Field(
        description="The amount of each account and month, in the currency of the book, 0 or more."
    )


class PlanDraft(_Model):
    """A draft of a plan: the chat and, if Claude calculated, the proposal."""

    id: str
    name: str = Field(min_length=1)
    state: Literal["wartet", "rechnet", "frage", "vorschlag"] = Field(
        description=(
            '"wartet": a message waits for Claude. "rechnet": Claude works on it. '
            '"frage": Claude asked a question. "vorschlag": the draft has a proposal.'
        )
    )
    messages: list[Message] = Field(default_factory=list)
    proposal: Proposal | None = None


class PlanDrafts(_Model):
    """All drafts of a book."""

    drafts: list[PlanDraft]


# ------------------------------------------------------------- formatting ----
def format_amount(number: Decimal, currency: str = "EUR") -> str:
    """"1.234,56 €", a negative value with "−" (F-1, F-2), another currency as its code (F-6)."""
    cents = abs(number).quantize(Decimal("0.01"))
    whole, _, fraction = f"{cents:f}".partition(".")
    groups = f"{int(whole):,}".replace(",", ".")
    sign = "−" if number < 0 and cents else ""
    unit = "€" if currency == "EUR" else currency
    return f"{sign}{groups},{fraction} {unit}"


def format_month(month: str) -> str:
    """"2027-01" as "Jänner 2027" (F-9, F-10)."""
    year, number = month.split("-")
    return f"{MONTHS[int(number) - 1]} {year}"


def short_name(account: str) -> str:
    """The last part of an account name: "Expenses:Wohnen:Miete" as "Miete" (F-12)."""
    return account.rsplit(":", 1)[-1]


# ------------------------------------------------------------------ store ----
def plans_dir(ledger: Ledger) -> Path:
    return ledger.root / WORKING_STATE_DIR / PLANS_DIR


def _path(ledger: Ledger, draft_id: str) -> Path:
    # The ID becomes a file name: refuse everything that could leave the folder.
    if not _ID_RE.match(draft_id or ""):
        raise _no_draft(draft_id)
    return plans_dir(ledger) / f"{draft_id}.json"


def _no_draft(draft_id: str) -> LedgerError:
    return LedgerError(
        f"Das Haushaltsbuch hat keinen Entwurf mit der Kennung „{draft_id}“. "
        "Lies die Liste der Entwürfe und verwende eine Kennung aus der Liste."
    )


def _read(path: Path) -> PlanDraft:
    try:
        draft = PlanDraft.model_validate_json(path.read_text(encoding="utf-8"))
        # The file name is the ID. A copied or edited file must not make a
        # tool write or delete the file of a different draft.
        if draft.id != path.stem:
            raise ValueError("the id is not the file name")
        return draft
    except (ValidationError, ValueError) as exc:
        raise LedgerError(
            f"Die Datei {path} ist kein lesbarer Entwurf. "
            "Stell die Datei aus einer Sicherung wieder her oder lösch sie."
        ) from exc


def _write(path: Path, draft: PlanDraft) -> None:
    """Replace the file in one step, so a stopped write leaves the old draft."""
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_name(f".{path.name}.tmp")
    try:
        with open(tmp, "w", encoding="utf-8") as fh:
            fh.write(json.dumps(draft.model_dump(mode="json"), ensure_ascii=False, indent=1) + "\n")
            fh.flush()
            os.fsync(fh.fileno())
        os.replace(tmp, path)
    finally:
        tmp.unlink(missing_ok=True)


def list_drafts(ledger: Ledger) -> PlanDrafts:
    """All drafts of the book, in the order of their names."""
    folder = plans_dir(ledger)
    drafts = [_read(path) for path in sorted(folder.glob("*.json"))] if folder.is_dir() else []
    return PlanDrafts(drafts=sorted(drafts, key=lambda d: (d.name.casefold(), d.id)))


def get_draft(ledger: Ledger, draft_id: str) -> PlanDraft:
    path = _path(ledger, draft_id.strip())
    if not path.exists():
        raise _no_draft(draft_id)
    return _read(path)


def delete_draft(ledger: Ledger, draft_id: str) -> str:
    with ledger.write_lock():
        draft = get_draft(ledger, draft_id)
        _path(ledger, draft.id).unlink()
    return f"Entwurf „{draft.name}“ gelöscht."


def save_proposal(
    ledger: Ledger,
    proposal: dict,
    answer: str,
    draft_id: str = "",
    name: str = "",
    *,
    today: datetime.date | None = None,
    now: datetime.datetime | None = None,
) -> str:
    """Check ``proposal`` and store it with the answer text of Claude.

    With ``draft_id``: on that draft. Without: on a new draft with ``name``.
    A proposal with a problem is refused, and no file changes.
    """
    answer, draft_id, name = answer.strip(), draft_id.strip(), name.strip()
    if not answer:
        raise LedgerError(
            f"{_NOT_STORED} Der Antworttext fehlt. Schreib 1 bis 3 Sätze, die den Vorschlag erklären."
        )
    if not draft_id and not name:
        raise LedgerError(
            f"{_NOT_STORED} Ein neuer Entwurf braucht einen Namen. "
            "Gib einen kurzen Namen an, zum Beispiel „Schuldenfrei in 2 Jahren“."
        )
    checked = _parse(proposal)
    book = read_book(ledger, today or datetime.date.today())
    problems = check_proposal(checked, book)
    if problems:
        raise LedgerError("\n".join([_NOT_STORED, *problems]))

    if draft_id:
        get_draft(ledger, draft_id)  # refuse an unknown draft before the book changes
    # An existing book gets the ignore rule before the first file of the
    # working state, so the book never shows the file as a change. Outside the
    # lock below: the lock of a book is not reentrant.
    ledger.ignore_working_state()
    with ledger.write_lock():
        if draft_id:
            draft = get_draft(ledger, draft_id)
            if name:
                draft.name = name
        else:
            draft = PlanDraft(id=_new_id(ledger), name=name, state="vorschlag")
        draft.proposal = checked
        draft.state = "vorschlag"
        draft.messages.append(
            Message(author="claude", time=now or _now(), text=answer)
        )
        _write(_path(ledger, draft.id), draft)
    return (
        f"Vorschlag im Entwurf „{draft.name}“ gespeichert (Kennung {draft.id}). "
        f"Der Plan gilt ab {format_month(checked.first_month)}. "
        f"Monat des Ziels: {format_month(checked.goal_month)}."
    )


def _now() -> datetime.datetime:
    return datetime.datetime.now().astimezone().replace(microsecond=0)


def _new_id(ledger: Ledger) -> str:
    while True:
        draft_id = secrets.token_hex(4)
        if not _path(ledger, draft_id).exists():
            return draft_id


def _parse(proposal: dict) -> Proposal:
    try:
        return Proposal.model_validate(proposal)
    except ValidationError as exc:
        fields = []
        for error in exc.errors():
            # pydantic marks a wrong key of a mapping with "[key]": not a part of the name.
            where = ".".join(str(part) for part in error["loc"] if part != "[key]") or "proposal"
            what = "fehlt" if error["type"] == "missing" else "hat nicht die erwartete Form"
            line = f"Das Feld „{where}“ {what}."
            if line not in fields:
                fields.append(line)
        raise LedgerError(
            "\n".join([
                _NOT_STORED,
                *fields,
                "Ein Monat hat die Form JJJJ-MM, ein Betrag ist eine Zahl. "
                "Korrigier die Felder und speicher den Vorschlag noch einmal.",
            ])
        ) from None


# ----------------------------------------------------------------- checks ----
@dataclass(frozen=True)
class Book:
    """What the check of a proposal needs from the book."""

    accounts: frozenset[str]  # each open account
    currency: str
    usual_income: Decimal  # the income of a usual month
    usual_months: tuple[str, ...]  # the complete months behind it, oldest first


def check_proposal(proposal: Proposal, book: Book) -> list[str]:
    """The problems of a proposal, each with its repair (CR-5). Empty: the proposal is correct."""
    problems: list[str] = []
    first = proposal.first_month

    if proposal.goal_month < first:
        problems.append(
            f"Der Monat des Ziels ({format_month(proposal.goal_month)}) liegt vor dem ersten Monat "
            f"des Plans ({format_month(first)}). Ändere einen der 2 Monate."
        )
    for account in sorted(a for a in proposal.amounts if a not in book.accounts):
        problems.append(
            f"Das Haushaltsbuch hat das Konto „{account}“ nicht. "
            "Verwende ein Konto aus dem Kontenplan oder leg das Konto zuerst an."
        )

    expenses: dict[str, Decimal] = {}
    for account, months in sorted(proposal.amounts.items()):
        label = short_name(account)
        for month, amount in sorted(months.items()):
            if amount < 0:
                problems.append(
                    f"Der Betrag für „{label}“ im {format_month(month)} ist "
                    f"{format_amount(amount, book.currency)}. Ein Betrag im Plan ist 0 oder mehr. "
                    "Ändere den Betrag."
                )
            if month < first:
                problems.append(
                    f"„{label}“ hat einen Betrag für {format_month(month)}. Der Plan beginnt erst im "
                    f"{format_month(first)}. Entferne den Betrag oder ändere den ersten Monat."
                )
            if not account.startswith("Income:") and amount > 0:
                expenses[month] = expenses.get(month, Decimal(0)) + amount

    over = {month: total for month, total in expenses.items() if total > book.usual_income}
    if over and book.usual_income <= 0:
        # Without an income, "lower the amounts" is no repair: tell the cause.
        problems.append(
            "Das Haushaltsbuch hat keine regelmäßigen Einnahmen "
            f"({_period(book.usual_months)}). Ohne Einnahmen kann der Plan keine Ausgaben prüfen. "
            "Buch zuerst die Einnahmen von mindestens 1 vollen Monat."
        )
    elif over:
        month = min(over)
        income = format_amount(book.usual_income, book.currency)
        problems.append(
            f"Im {format_month(month)} plant der Vorschlag Ausgaben von "
            f"{format_amount(over[month], book.currency)}. Die Einnahmen eines üblichen Monats sind "
            f"{income} ({_period(book.usual_months)}). Senke die Beträge dieses Monats um "
            f"{format_amount(over[month] - book.usual_income, book.currency)}."
            + _more_months(len(over) - 1, income)
        )
    return problems


def _more_months(count: int, income: str) -> str:
    if count < 1:
        return ""
    months = "1 weiteren Monat" if count == 1 else f"{count} weitere Monate"
    return f" Das gilt auch für {months}. Plane in keinem Monat mehr als {income}."


def _period(months: tuple[str, ...]) -> str:
    if not months:
        return "noch kein voller Monat mit Buchungen"
    if len(months) == 1:
        return f"Durchschnitt aus {format_month(months[0])}"
    first, last = months[0], months[-1]
    if first[:4] == last[:4]:
        return f"Durchschnitt {MONTHS[int(first[5:]) - 1]}–{format_month(last)}"
    return f"Durchschnitt {format_month(first)}–{format_month(last)}"


def read_book(ledger: Ledger, today: datetime.date) -> Book:
    """Read the open accounts, the currency and the income of a usual month.

    A usual month is the average of the last 3 complete months before
    ``today`` (Q10). A book with fewer complete months uses the months that it
    has. An income category that has a booked amount in some of these months
    and not in each one is outside the sum (Q19).
    """
    from beancount import loader
    from beancount.core import data

    entries, _errors, options = loader.load_file(str(ledger.main))
    currencies = options.get("operating_currency") or []
    currency = currencies[0] if currencies else "USD"

    closed = {e.account for e in entries if isinstance(e, data.Close)}
    accounts = frozenset(
        e.account for e in entries if isinstance(e, data.Open) and e.account not in closed
    )

    transactions = [e for e in entries if isinstance(e, data.Transaction)]
    months = _usual_months(today, min((t.date for t in transactions), default=None))
    income: dict[str, dict[str, Decimal]] = {}  # account -> month -> amount
    for txn in transactions:
        month = f"{txn.date:%Y-%m}"
        if month not in months:
            continue
        for posting in txn.postings:
            units = posting.units
            if posting.account.startswith("Income:") and units and units.currency == currency:
                by_month = income.setdefault(posting.account, {})
                by_month[month] = by_month.get(month, Decimal(0)) - units.number
    regular = [by_month for by_month in income.values() if len(by_month) == len(months)]
    total = sum((sum(by_month.values()) for by_month in regular), Decimal(0))
    usual = (total / len(months)).quantize(Decimal("0.01")) if months else Decimal(0)
    return Book(accounts=accounts, currency=currency, usual_income=usual, usual_months=months)


def _usual_months(today: datetime.date, first: datetime.date | None) -> tuple[str, ...]:
    """The last complete months before ``today``, at most 3, not before the first transaction."""
    if first is None:
        return ()
    months = []
    year, month = today.year, today.month
    for _ in range(USUAL_MONTHS):
        year, month = (year, month - 1) if month > 1 else (year - 1, 12)
        if (year, month) < (first.year, first.month):
            break
        months.append(f"{year:04d}-{month:02d}")
    return tuple(reversed(months))
