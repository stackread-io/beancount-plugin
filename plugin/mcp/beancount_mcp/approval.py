"""The approval of a plan draft: the draft becomes the budget of the book.

An approval writes the proposal of a draft into ``plan.beancount`` of the book
(spec #134, Q7; ADR 0013), in one commit::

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
months as "Jänner 2027", a date in a sentence as "13. Dezember 2026" (CR-1, CR-5, F-8).
"""
from __future__ import annotations

import datetime
import hashlib
import json
import re
from decimal import Decimal
from pathlib import Path

from pydantic import Field, ValidationError

from . import plans
from .debt_plan import DebtPath
from .ledger import PLAN_FILE, WORKING_STATE_DIR, Ledger, LedgerError
from .plans import MONTHS, Account, Month, format_month
from .rules import quote

GOAL_TYPE = "plan-goal"
PLAN_TYPE = "plan"
# The approved proposal of each approval, by its commit, in the working state (ADR 0013). The
# page "Aktiver Plan" reads the debts and the payment from it: the book has only the amounts.
APPROVED_DIR = "approved"
# The subject of the commit of an approval, and the line of git in the commit of a revert.
_APPROVE_SUBJECT = 'Approve the plan "'
_REVERT_SUBJECT = 'Revert "'
_REVERTS_RE = re.compile(r"^This reverts commit ([0-9a-f]{7,40})", re.MULTILINE)
_SHORT = 7
PLAN_FILE_HEADER = (
    "; The approved plan of this book: the budget of each category and month.\n"
    "; The plugin writes this file when you approve a draft of a plan.\n"
    ";   2026-12-13 custom \"plan-goal\" \"<goal>\"\n"
    ";   2027-01-01 custom \"plan\" Expenses:Category \"2027-01\" 400.00 EUR\n"
)
_NOT_APPROVED = "Der Entwurf ist nicht freigegeben."
_MONTH_RE = re.compile(r"(\d{4})-(\d{1,2})\Z")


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
    # The fields below came with ticket #192. The page "Aktiver Plan" needs them.
    commit: str | None = Field(
        default=None,
        description="The commit of the approval. `revert` of it is the undo. null: the "
        "history of the book does not have it.",
    )
    wanted_month: Month | None = Field(
        default=None, description="The month of the goal that the end user wanted."
    )
    payment: Decimal | None = Field(
        default=None, description="A debt plan: the sum of the debt payments of a month."
    )
    interest_total: Decimal | None = Field(
        default=None, description="A debt plan: the interest of all debts until the goal."
    )
    debts: list[DebtPath] | None = Field(
        default=None,
        description="A debt plan: each debt with its balance for each month of the plan, as "
        "the approved proposal had it. null: the working state does not have the proposal.",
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
    preview_id: str | None = Field(
        default=None, description="The id of the preview. The second call needs it."
    )
    draft_id: str
    name: str
    first_month: Month
    last_month: Month = Field(description="The last month that has an amount.")
    goal_month: Month
    categories: int = Field(description="The count of accounts under Expenses or Income with an amount.")
    accounts: int = Field(description="The count of the other accounts with an amount, for example a debt.")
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
    # The reader of the report accepts "2027-1": read a month as it does.
    match = _MONTH_RE.match(month)
    if not match or not 1 <= int(match.group(2)) <= 12 or not isinstance(amount, Decimal):
        return None
    return account, f"{match.group(1)}-{int(match.group(2)):02d}", abs(amount)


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
    plan.commit = _approval_commit(ledger)
    if plan.commit:
        _add_details(plan, ledger)
    return ActivePlanResult(
        plan=plan,
        message=(
            f"Aktiver Plan: „{plan.name}“, freigegeben am {format_date(plan.approved)}. "
            f"Er gilt ab {format_month(plan.first_month)}. "
            f"Monat des Ziels: {format_month(plan.goal_month)}."
        ),
    )


def _approval_commit(ledger: Ledger) -> str | None:
    """The short hash of the newest approval that no revert undid, or None.

    The history is read newest first. A revert undoes the commit that its
    message names; a revert of a revert brings that commit back.
    """
    undone: set[str] = set()
    for sha, message in ledger.commit_messages():
        if any(sha.startswith(prefix) for prefix in undone):
            continue
        reverted = _REVERTS_RE.search(message) if message.startswith(_REVERT_SUBJECT) else None
        if reverted:
            undone.add(reverted.group(1))
        elif message.startswith(_APPROVE_SUBJECT):
            return sha[:_SHORT]
    return None


_NOT_UNDONE = "Nicht rückgängig gemacht."


def approval_to_undo(ledger: Ledger, commit: str) -> str:
    """The full hash of ``commit`` when it is the commit of an approval, or the commit of
    the revert of an approval.

    The page "Haushaltsbuch" can undo only an approval (ticket #435). The toast after the
    undo has "Rückgängig machen" too: it reverts the revert, and the plan is the budget
    again (``plugin/ui/src/plan/PlanActions.tsx``). Refuse every other commit with a
    LedgerError. ``revert`` in the chat does not use this check.
    """
    found = ledger.commit_subject(commit)
    if found is None:
        raise LedgerError(
            f"{_NOT_UNDONE} Das Haushaltsbuch hat keinen gespeicherten Stand {commit.strip()}. "
            "Lade die Seite neu und versuch es noch einmal."
        )
    sha, subject = found
    if not subject.startswith((_APPROVE_SUBJECT, _REVERT_SUBJECT + _APPROVE_SUBJECT)):
        raise LedgerError(
            f"{_NOT_UNDONE} Der gespeicherte Stand {sha[:_SHORT]} ist keine Freigabe eines Plans. "
            "Hier machst du nur eine Freigabe rückgängig. "
            f"Andere Änderungen machst du im Chat mit /beancount:undo {sha[:_SHORT]} rückgängig."
        )
    return sha


def approved_path(ledger: Ledger, commit: str) -> Path:
    return ledger.root / WORKING_STATE_DIR / APPROVED_DIR / f"{commit}.json"


def _keep_proposal(ledger: Ledger, commit: str, proposal: plans.Proposal) -> None:
    """Store the approved proposal by its commit. One step: a stopped write leaves no file."""
    path = approved_path(ledger, commit)
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_name(f".{path.name}.tmp")
    try:
        tmp.write_text(proposal.model_dump_json(indent=1) + "\n", encoding="utf-8")
        tmp.replace(path)
    finally:
        tmp.unlink(missing_ok=True)


def _add_details(plan: ActivePlan, ledger: Ledger) -> None:
    """The debts and the payment of the approved proposal, if the working state has it."""
    path = approved_path(ledger, plan.commit)
    try:
        proposal = plans.Proposal.model_validate_json(path.read_text(encoding="utf-8"))
    except (OSError, ValidationError, ValueError):
        return  # no copy, or a copy that a person changed: the plan shows without them
    if (proposal.first_month, proposal.goal_month) != (plan.first_month, plan.goal_month):
        return
    plan.wanted_month = proposal.wanted_month
    plan.payment = proposal.payment
    plan.interest_total = proposal.interest_total
    plan.debts = proposal.debts


def format_date(date: datetime.date) -> str:
    """A date in a sentence: "13. Dezember 2026" (F-8, F-9)."""
    return f"{date.day}. {MONTHS[date.month - 1]} {date.year}"


# ---------------------------------------------------------------- approve ----
def approve(
    ledger: Ledger, draft_id: str, preview_id: str = "", *, today: datetime.date | None = None
) -> PlanApproval:
    """Preview the approval of a draft, or write it with the ``preview_id``.

    Without ``preview_id``: the preview. It changes nothing and returns the id.
    With the id of the preview: the write, one commit of the book. The write
    is refused if the draft or ``plan.beancount`` changed after the preview
    (FL-6: write only what the user confirmed). After the write, the draft is
    deleted from the working state.
    """
    today = today or datetime.date.today()
    preview_id = preview_id.strip()
    if not preview_id:
        path = ledger.root / PLAN_FILE
        return _prepare(ledger, draft_id, today, path.read_text() if path.exists() else None)[2]

    state: dict = {}

    def compose(old: str | None) -> str:
        # Inside the write lock: the draft and the book that the checks read
        # are the draft and the book that the commit changes.
        state["draft"], text, state["result"] = _prepare(ledger, draft_id, today, old)
        if state["result"].preview_id != preview_id:
            raise LedgerError(
                f"{_NOT_APPROVED} Die Vorschau {preview_id} gilt nicht mehr: Der Entwurf oder der "
                "Plan des Haushaltsbuchs hat sich nach der Vorschau geändert. "
                "Lies die neue Vorschau und gib den Entwurf dann frei."
            )
        return text

    name = plans.get_draft(ledger, draft_id).name
    commit = ledger.edit_plan(compose, f'Approve the plan "{_one_line(name)}"')
    draft, result = state["draft"], state["result"]
    note = ""
    try:
        _keep_proposal(ledger, commit.commit, draft.proposal)
    except OSError:
        pass  # the plan is in the book; the page shows it without the debts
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
            "Die Freigabe ändert nur die Datei plan.beancount. Öffne die genannte Datei in "
            f'einem Texteditor, lösch die Zeilen mit custom "plan" ab '
            f"{format_month(proposal.first_month)} und gib den Entwurf noch einmal frei."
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
        categories=sum(1 for a in proposal.amounts if _is_category(a)),
        accounts=sum(1 for a in proposal.amounts if not _is_category(a)),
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
    if text == old:
        raise LedgerError(
            f"{_NOT_APPROVED} Der Plan „{draft.name}“ ist schon das Budget des Haushaltsbuchs. "
            "Die Freigabe ändert nichts. Lösch den Entwurf, wenn du ihn nicht mehr brauchst."
        )
    # The id binds the write to this preview: the same draft and the same old plan.
    seen = json.dumps([draft.model_dump(mode="json", include={"name", "proposal"}), old],
                      sort_keys=True, ensure_ascii=False)
    result.preview_id = "pln_" + hashlib.sha256(seen.encode("utf-8")).hexdigest()[:12]
    return draft, text, result


def _is_category(account: str) -> bool:
    """The glossary: a "Kategorie" is an account under Expenses or Income."""
    return account.startswith(("Expenses:", "Income:"))


def _counts(result: PlanApproval) -> str:
    parts = []
    if result.categories:
        parts.append("1 Kategorie" if result.categories == 1 else f"{result.categories} Kategorien")
    if result.accounts:
        parts.append("1 Konto" if result.accounts == 1 else f"{result.accounts} Konten")
    months = "1 Monat" if result.months == 1 else f"{result.months} Monate"
    return f"{' und '.join(parts)}, {months}"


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
            # The metadata of the entry: the indented lines below it, also
            # after an empty line. `end` is the first line of the next entry.
            end = number
            while end < len(lines) and (lines[end][:1] in (" ", "\t") or not lines[end].strip()):
                end += 1
            while end > number and not lines[end - 1].strip():
                end -= 1  # empty lines before the next entry stay
            drop.update(range(number, end + 1))
    return [line for number, line in enumerate(lines, start=1) if number not in drop]
