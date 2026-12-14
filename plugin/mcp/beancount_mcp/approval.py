"""The approval of a plan draft: the draft becomes the budget of the book.

An approval writes the proposal of a draft into ``plan.beancount`` of the book
(spec #134, Q7; ADR 0011), in one commit::

    2026-12-13 custom "plan-goal" "Ich will in 2 Jahren schuldenfrei sein."
      name: "Schuldenfrei in 2 Jahren"
      goal-kind: "schulden"
      first-month: "2027-01"
      goal-month: "2028-12"
      reachable: TRUE
    2027-01-01 custom "plan" Expenses:Wohnen:Miete "2027-01" 950.00 EUR

The date of the ``plan-goal`` entry is the date of the approval. Each ``plan``
entry has the first day of its month as its date. The report and the forecast
read the ``plan`` entries as the budget (``tools/export_report_ui.py``).

One plan is active. An approval replaces the ``plan-goal`` entry and the
``plan`` entries from the first month of the new plan. The entries of the
months before stay. The undo of an approval is ``revert`` of its commit.

The messages of this module are UI text for the end user: German (Austria),
months as "Jänner 2027", dates as "13.12.2026" (CR-1, CR-5, CR-6).
"""
from __future__ import annotations

import datetime
import re
from decimal import Decimal
from pathlib import Path

from pydantic import Field

from . import plans
from .ledger import PLAN_FILE, Ledger, LedgerError
from .plans import Account, Month, format_month
from .rules import quote

GOAL_TYPE = "plan-goal"
PLAN_TYPE = "plan"
PLAN_FILE_HEADER = (
    "; The approved plan of this book: the budget of each category and month.\n"
    "; The plugin writes this file when you approve a draft of a plan.\n"
    ";   2026-12-13 custom \"plan-goal\" \"<goal>\"\n"
    ";   2027-01-01 custom \"plan\" Expenses:Category \"2027-01\" 400.00 EUR\n"
)
_NOT_APPROVED = "Der Entwurf ist nicht freigegeben."
_MONTH_RE = re.compile(r"\d{4}-(0[1-9]|1[0-2])\Z")


# --------------------------------------------------------------- contract ----
class ActivePlan(plans._Model):
    """The plan that is the budget of the book."""

    name: str = Field(description="The name of the draft that the user approved.")
    goal_kind: str
    goal_text: str = Field(description="The goal in the words of the end user.")
    approved: datetime.date = Field(description="The date of the approval.")
    first_month: Month = Field(description="The first month of the plan.")
    goal_month: Month = Field(description="The month in which the plan reaches the goal.")
    reachable: bool
    currency: str
    amounts: dict[Account, dict[Month, Decimal]] = Field(
        description="The budget of each account and month, from first_month."
    )


class ActivePlanResult(plans._Model):
    """The active plan of a book, or none."""

    plan: ActivePlan | None = Field(description="null: the book has no active plan.")
    message: str = Field(description="One German line for the user.")


class ReplacedPlan(plans._Model):
    name: str
    approved: datetime.date


class PlanApproval(plans._Model):
    """The preview of an approval (written: false) or its result (written: true)."""

    written: bool = Field(description="false: a preview, the book did not change.")
    message: str = Field(description="German text for the user.")
    draft_id: str
    name: str
    first_month: Month
    last_month: Month = Field(description="The last month that has an amount.")
    goal_month: Month
    accounts: int = Field(description="The count of categories and accounts with an amount.")
    months: int = Field(description="The count of months with an amount.")
    replaces: ReplacedPlan | None = Field(
        default=None, description="The active plan that this approval replaces, or null."
    )
    commit: str | None = Field(
        default=None, description="The commit of the approval. `revert` of it is the undo."
    )


# ------------------------------------------------------------------- read ----
def _plain(value):
    return getattr(value, "value", value)


def _load(ledger: Ledger):
    from beancount import loader
    from beancount.core import data

    entries, _errors, options = loader.load_file(str(ledger.main))
    currencies = options.get("operating_currency") or []
    customs = [e for e in entries if isinstance(e, data.Custom)]
    return customs, (currencies[0] if currencies else "USD")


def _plan_values(entry) -> tuple[str, str, Decimal] | None:
    """(account, month, amount) of a ``plan`` entry, or None for a different form."""
    values = [_plain(v) for v in entry.values]
    try:
        account, month, amount = str(values[0]), str(values[1]), values[2].number
    except (IndexError, AttributeError):
        return None
    if not _MONTH_RE.match(month) or not isinstance(amount, Decimal):
        return None
    return account, month, abs(amount)


def _goal(customs) -> ActivePlan | None:
    """The last ``plan-goal`` entry of the book, without the amounts."""
    goals = [e for e in customs if e.type == GOAL_TYPE]
    for entry in reversed(goals):  # the loader sorts by date, then by line
        meta = entry.meta
        try:
            return ActivePlan(
                name=str(meta["name"]),
                goal_kind=str(meta["goal-kind"]),
                goal_text=str(_plain(entry.values[0])),
                approved=entry.date,
                first_month=str(meta["first-month"]),
                goal_month=str(meta["goal-month"]),
                reachable=bool(meta["reachable"]),
                currency="",
                amounts={},
            )
        except (KeyError, IndexError, ValueError):
            continue  # an entry that a person changed: not a plan of this tool
    return None


def active_plan(ledger: Ledger) -> ActivePlanResult:
    """The approved plan of the book: the goal, the dates and the amounts."""
    customs, currency = _load(ledger)
    plan = _goal(customs)
    if plan is None:
        return ActivePlanResult(
            plan=None,
            message="Kein Plan aktiv. Das Haushaltsbuch hat keinen freigegebenen Plan.",
        )
    plan.currency = currency
    for entry in customs:
        values = _plan_values(entry) if entry.type == PLAN_TYPE else None
        if values and values[1] >= plan.first_month:
            account, month, amount = values
            by_month = plan.amounts.setdefault(account, {})
            by_month[month] = by_month.get(month, Decimal(0)) + amount
    return ActivePlanResult(
        plan=plan,
        message=(
            f"Aktiver Plan: „{plan.name}“, freigegeben am {format_date(plan.approved)}. "
            f"Er gilt ab {format_month(plan.first_month)}. "
            f"Monat des Ziels: {format_month(plan.goal_month)}."
        ),
    )


def format_date(date: datetime.date) -> str:
    """"13.12.2026" (F-8)."""
    return f"{date:%d.%m.%Y}"


# ---------------------------------------------------------------- approve ----
def approve(
    ledger: Ledger, draft_id: str, confirm: bool = False, *, today: datetime.date | None = None
) -> PlanApproval:
    """Preview the approval of a draft, or write it with ``confirm``.

    The preview changes nothing. The write is one commit of the book. After
    the write, the draft is deleted from the working state.
    """
    today = today or datetime.date.today()
    if not confirm:
        return _prepare(ledger, draft_id, today, None)[2]

    state: dict = {}

    def compose(old: str | None) -> str:
        # Inside the write lock: the draft and the book that the checks read
        # are the draft and the book that the commit changes.
        state["draft"], text, state["result"] = _prepare(ledger, draft_id, today, old)
        return text

    name = plans.get_draft(ledger, draft_id).name
    commit = ledger.edit_plan(compose, f'Approve the plan "{_one_line(name)}"')
    draft, result = state["draft"], state["result"]
    note = ""
    try:
        plans.delete_draft(ledger, draft.id)
    except (LedgerError, OSError):
        # The plan is in the book. A draft that stays is no reason for an error.
        note = f" Der Entwurf ist noch da. Lösch ihn mit der Kennung {draft.id}."
    result.written = True
    result.commit = commit.commit
    result.message = (
        f"Plan „{draft.name}“ freigegeben: {_counts(result)}. "
        f"Er ist ab {format_month(result.first_month)} das Budget des Haushaltsbuchs. "
        f"Änderung {commit.commit}. Rückgängig machen: /beancount:undo {commit.commit}.{note}"
    )
    return result


def _prepare(
    ledger: Ledger, draft_id: str, today: datetime.date, old: str | None
) -> tuple[plans.PlanDraft, str, PlanApproval]:
    """Check the draft against the book. Return the draft, the new text of
    ``plan.beancount`` and the preview. Refuse with a LedgerError."""
    draft = plans.get_draft(ledger, draft_id)
    proposal = draft.proposal
    if proposal is None:
        raise LedgerError(
            f"{_NOT_APPROVED} Der Entwurf „{draft.name}“ hat noch keinen Vorschlag. "
            "Frag Claude im Chat des Entwurfs nach einem Vorschlag."
        )
    current = f"{today:%Y-%m}"
    if proposal.first_month <= current:
        raise LedgerError(
            f"{_NOT_APPROVED} Der Vorschlag beginnt im {format_month(proposal.first_month)}. "
            f"Ein Plan gilt ab dem Monat nach der Freigabe, also frühestens ab "
            f"{format_month(_next_month(current))}. Frag Claude nach einem neuen Vorschlag."
        )
    months = sorted({month for by_month in proposal.amounts.values() for month in by_month})
    if not months:
        raise LedgerError(
            f"{_NOT_APPROVED} Der Vorschlag hat keinen Betrag. "
            "Frag Claude nach einem neuen Vorschlag."
        )
    problems = plans.check_proposal(proposal, plans.read_book(ledger, today))
    if problems:
        raise LedgerError("\n".join([
            f"{_NOT_APPROVED} Der Vorschlag passt nicht mehr zum Haushaltsbuch.",
            *problems,
            "Frag Claude nach einem neuen Vorschlag.",
        ]))

    customs, currency = _load(ledger)
    plan_path = (ledger.root / PLAN_FILE).resolve()
    elsewhere: dict[str, int] = {}
    for entry in customs:
        values = _plan_values(entry) if entry.type == PLAN_TYPE else None
        path = Path(entry.meta.get("filename", "")).resolve()
        if values and values[1] >= proposal.first_month and path != plan_path:
            elsewhere[path.name] = elsewhere.get(path.name, 0) + 1
    if elsewhere:
        # The report adds the entries of all files. The approval changes only
        # plan.beancount, so entries of a different file would count twice.
        files = ", ".join(
            f"{name} ({count} {'Eintrag' if count == 1 else 'Einträge'})"
            for name, count in sorted(elsewhere.items())
        )
        raise LedgerError(
            f"{_NOT_APPROVED} Das Haushaltsbuch hat schon Budgetwerte ab "
            f"{format_month(proposal.first_month)} außerhalb von {PLAN_FILE}: {files}. "
            "Die Freigabe ändert nur die Datei plan.beancount. Entferne die Einträge "
            f'custom "plan" ab {format_month(proposal.first_month)} aus der genannten Datei '
            "und gib den Entwurf noch einmal frei."
        )

    before = _goal(customs)
    result = PlanApproval(
        written=False,
        message="",
        draft_id=draft.id,
        name=draft.name,
        first_month=proposal.first_month,
        last_month=months[-1],
        goal_month=proposal.goal_month,
        accounts=len(proposal.amounts),
        months=len(months),
        replaces=ReplacedPlan(name=before.name, approved=before.approved) if before else None,
    )
    if before:
        replaces = (
            f"Die Freigabe ersetzt den Plan „{before.name}“ (freigegeben am "
            f"{format_date(before.approved)}) ab {format_month(proposal.first_month)}. "
            "Die Monate davor behalten ihre Beträge."
        )
    else:
        replaces = "Das Haushaltsbuch hat noch keinen Plan. Die Freigabe ersetzt nichts."
    result.message = "\n".join([
        f"Vorschau der Freigabe von „{draft.name}“. Das Haushaltsbuch ist noch nicht geändert.",
        f"Ziel: {proposal.goal_text}",
        f"Der Plan gilt ab {format_month(proposal.first_month)}. "
        f"Monat des Ziels: {format_month(proposal.goal_month)}.",
        f"Budget: {_counts(result)}, bis {format_month(months[-1])}.",
        replaces,
        "Nach der Freigabe ist der Entwurf gelöscht. Du kannst die Freigabe rückgängig machen.",
    ])
    text = _compose(old, draft, proposal, currency, today)
    return draft, text, result


def _counts(result: PlanApproval) -> str:
    accounts = "1 Kategorie" if result.accounts == 1 else f"{result.accounts} Kategorien"
    months = "1 Monat" if result.months == 1 else f"{result.months} Monate"
    return f"{accounts}, {months}"


def _next_month(month: str) -> str:
    year, number = int(month[:4]), int(month[5:])
    return f"{year + 1:04d}-01" if number == 12 else f"{year:04d}-{number + 1:02d}"


def _one_line(text: str) -> str:
    return " ".join(text.split())


def _compose(
    old: str | None, draft: plans.PlanDraft, proposal: plans.Proposal, currency: str,
    today: datetime.date,
) -> str:
    """The new text of ``plan.beancount``: the kept lines and the new plan."""
    kept = _kept_lines(old, proposal.first_month) if old is not None else PLAN_FILE_HEADER.splitlines()
    while kept and not kept[-1].strip():
        kept.pop()
    lines = [
        *kept,
        "",
        f'{today:%Y-%m-%d} custom "{GOAL_TYPE}" {quote(_one_line(proposal.goal_text))}',
        f"  name: {quote(_one_line(draft.name))}",
        f"  goal-kind: {quote(_one_line(proposal.goal_kind))}",
        f"  first-month: {quote(proposal.first_month)}",
        f"  goal-month: {quote(proposal.goal_month)}",
        f"  reachable: {'TRUE' if proposal.reachable else 'FALSE'}",
    ]
    for account, by_month in sorted(proposal.amounts.items()):
        for month, amount in sorted(by_month.items()):
            lines.append(
                f'{month}-01 custom "{PLAN_TYPE}" {account} {quote(month)} {amount:f} {currency}'
            )
    return "\n".join(lines) + "\n"


def _kept_lines(old: str, first_month: str) -> list[str]:
    """The lines of the old file without the plan that the approval replaces:
    each ``plan-goal`` entry and each ``plan`` entry from ``first_month``."""
    from beancount.core import data
    from beancount.parser import parser

    entries, _errors, _options = parser.parse_string(old)
    lines = old.splitlines()
    drop: set[int] = set()
    for entry in entries:
        if not isinstance(entry, data.Custom):
            continue
        values = _plan_values(entry) if entry.type == PLAN_TYPE else None
        if entry.type == GOAL_TYPE or (values and values[1] >= first_month):
            number = entry.meta["lineno"]
            drop.add(number)
            # The metadata of the entry: the indented lines directly below it.
            while number < len(lines) and lines[number][:1] in (" ", "\t") and lines[number].strip():
                number += 1
                drop.add(number)
    return [line for number, line in enumerate(lines, start=1) if number not in drop]
