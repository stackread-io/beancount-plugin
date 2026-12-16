"""The approval of a plan draft and its undo: approve_plan, active_plan (ticket #186)."""
from __future__ import annotations

import asyncio
import datetime
import importlib.util
import sys
from decimal import Decimal
from pathlib import Path

import pytest

from beancount_mcp import approval, plans
from beancount_mcp.ledger import Ledger, LedgerError

import gitbook
from test_plan_drafts import OPEN, TODAY, TRANSACTIONS, proposal, save

# The report of the book: the logic of tools/export_report_ui.py is in reportbook since spec #71.
from beancount_mcp import reportbook as report

SECOND = {
    "goal_text": "Ich will in 1 Jahr schuldenfrei sein.",
    "first_month": "2027-02",
    "goal_month": "2027-12",
    "amounts": {
        "Expenses:Wohnen:Miete": {"2027-02": "900.00", "2027-03": "900.00"},
        "Liabilities:Kredit": {"2027-02": "600.00"},
    },
}


@pytest.fixture
def root(book, isolated_home):
    assert book.open_accounts(OPEN).startswith("Committed")
    assert book.add_transactions(TRANSACTIONS).startswith("Committed")
    return isolated_home / ".beancount" / "main"


@pytest.fixture
def ledger(root):
    return Ledger(root)


def new_draft(ledger, prop=None, name="Schuldenfrei in 2 Jahren", today=TODAY) -> str:
    before = {d.id for d in plans.list_drafts(ledger).drafts}
    save(ledger, prop, name=name, today=today)
    (draft_id,) = {d.id for d in plans.list_drafts(ledger).drafts} - before
    return draft_id


def approve(ledger, draft_id, today=TODAY) -> approval.PlanApproval:
    preview = approval.approve(ledger, draft_id, today=today)
    return approval.approve(ledger, draft_id, preview.preview_id, today=today)


def budget(root, account: str, year: int = 2027) -> list[float]:
    book = report.build(root / "main.beancount", "Assets:Giro", year=year, today=TODAY).book
    (category,) = [c for c in book.categories if c.account == account]
    return category.budget


def refused(ledger, draft_id, **kwargs) -> str:
    with pytest.raises(LedgerError) as error:
        approval.approve(ledger, draft_id, **{"today": TODAY, **kwargs})
    return str(error.value)


# ---- the preview ------------------------------------------------------------
def test_the_first_call_is_a_preview_and_changes_nothing(ledger, root):
    draft_id = new_draft(ledger)
    head = gitbook.head(root)

    preview = approval.approve(ledger, draft_id, today=TODAY)

    assert preview.written is False and preview.commit is None
    assert (preview.categories, preview.accounts, preview.months) == (2, 1, 2)
    assert preview.preview_id.startswith("pln_")
    assert (preview.first_month, preview.last_month) == ("2027-01", "2027-02")
    assert preview.replaces is None
    assert preview.message.splitlines() == [
        "Vorschau der Freigabe von „Schuldenfrei in 2 Jahren“. Das Haushaltsbuch ist noch nicht geändert.",
        "Ziel: Ich will in 2 Jahren schuldenfrei sein.",
        "Der Plan gilt ab Jänner 2027. Monat des Ziels: Dezember 2028.",
        "Budget: 2 Kategorien und 1 Konto, 2 Monate, bis Februar 2027.",
        "Das Haushaltsbuch hat noch keinen Plan. Die Freigabe ersetzt nichts.",
        "Nach der Freigabe ist der Entwurf gelöscht. Du kannst die Freigabe rückgängig machen.",
    ]
    assert gitbook.head(root) == head and gitbook.is_clean(root)
    assert not (root / "plan.beancount").exists()
    assert plans.get_draft(ledger, draft_id).proposal is not None


# ---- the approval -----------------------------------------------------------
def test_an_approval_is_one_commit_and_the_budget_of_the_report(ledger, root):
    draft_id = new_draft(ledger)
    commits = len(gitbook.subjects(root))

    result = approve(ledger, draft_id)

    subjects = gitbook.subjects(root)
    assert len(subjects) == commits + 1
    assert subjects[0] == 'Approve the plan "Schuldenfrei in 2 Jahren"'
    assert gitbook.is_clean(root)
    assert result.written is True and gitbook.head(root).startswith(result.commit)
    assert result.message == (
        "Plan „Schuldenfrei in 2 Jahren“ freigegeben: 2 Kategorien und 1 Konto, 2 Monate. "
        "Er ist ab Jänner 2027 das Budget des Haushaltsbuchs. "
        f"Änderung {result.commit}. Rückgängig machen: /beancount:undo {result.commit}."
    )
    # The reader of the report follows the include of plan.beancount.
    assert budget(root, "Expenses:Wohnen:Miete") == [950.0, 950.0] + [0] * 10
    assert budget(root, "Liabilities:Kredit") == [400.0, 400.0] + [0] * 10
    assert budget(root, "Income:Gehalt") == [2500.0] + [0] * 11
    # The draft is not in the working state any more.
    assert plans.list_drafts(ledger).drafts == []


def test_the_file_of_the_plan(ledger, root):
    approve(ledger, new_draft(ledger))

    assert 'include "plan.beancount"' in (root / "main.beancount").read_text().splitlines()
    text = (root / "plan.beancount").read_text()
    assert text.startswith(approval.PLAN_FILE_HEADER)
    assert text.split("\n\n", 1)[1].splitlines() == [
        '2026-12-13 custom "plan-goal" "Ich will in 2 Jahren schuldenfrei sein."',
        '  name: "Schuldenfrei in 2 Jahren"',
        '  goal-kind: "schulden"',
        '  first-month: "2027-01"',
        '  goal-month: "2028-12"',
        "  reachable: TRUE",
        '2027-01-01 custom "plan" Expenses:Wohnen:Miete "2027-01" 950.00 EUR',
        '2027-02-01 custom "plan" Expenses:Wohnen:Miete "2027-02" 950.00 EUR',
        '2027-01-01 custom "plan" Income:Gehalt "2027-01" 2500.00 EUR',
        '2027-01-01 custom "plan" Liabilities:Kredit "2027-01" 400.00 EUR',
        '2027-02-01 custom "plan" Liabilities:Kredit "2027-02" 400.00 EUR',
    ]
    ledger.validate()  # bean-check passes


def test_active_plan_returns_the_goal_the_dates_and_the_amounts(ledger):
    assert approval.active_plan(ledger).plan is None
    assert approval.active_plan(ledger).message == (
        "Kein Plan aktiv. Das Haushaltsbuch hat keinen freigegebenen Plan."
    )

    approve(ledger, new_draft(ledger))

    result = approval.active_plan(ledger)
    plan = result.plan
    assert plan.name == "Schuldenfrei in 2 Jahren"
    assert plan.goal_text == "Ich will in 2 Jahren schuldenfrei sein."
    assert (plan.goal_kind, plan.reachable, plan.currency) == ("schulden", True, "EUR")
    assert (plan.approved, plan.first_month, plan.goal_month) == (TODAY, "2027-01", "2028-12")
    assert plan.amounts == {
        "Expenses:Wohnen:Miete": {"2027-01": Decimal("950.00"), "2027-02": Decimal("950.00")},
        "Income:Gehalt": {"2027-01": Decimal("2500.00")},
        "Liabilities:Kredit": {"2027-01": Decimal("400.00"), "2027-02": Decimal("400.00")},
    }
    assert result.message == (
        "Aktiver Plan: „Schuldenfrei in 2 Jahren“, freigegeben am 13. Dezember 2026. "
        "Er gilt ab Jänner 2027. Monat des Ziels: Dezember 2028."
    )


def test_a_second_approval_replaces_the_plan_from_its_first_month(ledger, root):
    approve(ledger, new_draft(ledger))
    later = datetime.date(2027, 1, 20)
    second = new_draft(ledger, proposal(**SECOND), name="Schuldenfrei in 1 Jahr", today=later)

    preview = approval.approve(ledger, second, today=later)
    assert preview.replaces.name == "Schuldenfrei in 2 Jahren"
    assert (
        "Die Freigabe ersetzt den Plan „Schuldenfrei in 2 Jahren“ (freigegeben am 13. Dezember 2026) "
        "ab Februar 2027. Die Monate davor behalten ihre Beträge."
    ) in preview.message.splitlines()

    approve(ledger, second, today=later)

    plan = approval.active_plan(ledger).plan
    assert (plan.name, plan.approved, plan.first_month) == ("Schuldenfrei in 1 Jahr", later, "2027-02")
    assert plan.amounts == {
        "Expenses:Wohnen:Miete": {"2027-02": Decimal("900.00"), "2027-03": Decimal("900.00")},
        "Liabilities:Kredit": {"2027-02": Decimal("600.00")},
    }
    # Jänner keeps the entries of the first plan. From Februar the second plan applies.
    assert budget(root, "Expenses:Wohnen:Miete") == [950.0, 900.0, 900.0] + [0] * 9
    assert budget(root, "Liabilities:Kredit") == [400.0, 600.0] + [0] * 10
    assert budget(root, "Income:Gehalt") == [2500.0] + [0] * 11
    text = (root / "plan.beancount").read_text()
    goals = [line for line in text.splitlines() if 'custom "plan-goal"' in line and line[0] != ";"]
    assert goals == ['2027-01-20 custom "plan-goal" "Ich will in 1 Jahr schuldenfrei sein."']
    assert text.count("  name: ") == 1  # the metadata of the old goal is gone, too
    assert text.count('include "plan.beancount"') == 0
    assert (root / "main.beancount").read_text().count('include "plan.beancount"') == 1


def test_a_revert_of_the_approval_brings_back_the_state_before(ledger, root):
    main = (root / "main.beancount").read_text()
    first = approve(ledger, new_draft(ledger))
    budget_before = budget(root, "Expenses:Wohnen:Miete")
    plan_before = approval.active_plan(ledger)
    later = datetime.date(2027, 1, 20)
    second = approve(
        ledger, new_draft(ledger, proposal(**SECOND), name="Schuldenfrei in 1 Jahr", today=later),
        today=later,
    )

    ledger.revert(second.commit)
    assert approval.active_plan(ledger) == plan_before
    assert budget(root, "Expenses:Wohnen:Miete") == budget_before

    ledger.revert(first.commit)
    assert approval.active_plan(ledger).plan is None
    assert not (root / "plan.beancount").exists()
    assert (root / "main.beancount").read_text() == main
    assert gitbook.is_clean(root)


def test_active_plan_names_the_commit_of_the_approval_that_no_revert_undid(ledger, root):
    first = approve(ledger, new_draft(ledger))
    assert approval.active_plan(ledger).plan.commit == first.commit
    later = datetime.date(2027, 1, 20)
    second = approve(
        ledger, new_draft(ledger, proposal(**SECOND), name="Schuldenfrei in 1 Jahr", today=later),
        today=later,
    )
    assert approval.active_plan(ledger).plan.commit == second.commit

    undo = ledger.revert(second.commit)
    assert approval.active_plan(ledger).plan.commit == first.commit
    # A revert of the revert brings the second approval back.
    ledger.revert(undo.commit)
    assert approval.active_plan(ledger).plan.commit == second.commit



def test_a_plan_with_the_words_of_a_revert_in_its_name_is_no_revert(ledger):
    # Only a commit with the subject 'Revert "…"' undoes a commit.
    result = approve(ledger, new_draft(ledger, name="This reverts commit 1234567"))
    assert approval.active_plan(ledger).plan.commit == result.commit

DEBTS = [{
    "account": "Liabilities:Kredit", "name": "Kredit", "balance": "800.00",
    "interest_rate": "6", "minimum_payment": "100.00", "paid_off_month": "2027-02",
    "payments_total": "804.00", "interest_total": "4.00",
    "months": {
        "2027-01": {"interest": "4.00", "payment": "400.00", "balance": "404.00"},
        "2027-02": {"interest": "0.00", "payment": "404.00", "balance": "0.00"},
    },
}]


def test_active_plan_has_the_debts_of_the_approved_proposal(ledger, root):
    prop = proposal(payment="400.00", interest_total="4.00", debts=DEBTS)
    result = approve(ledger, new_draft(ledger, prop))

    plan = approval.active_plan(ledger).plan
    assert (plan.payment, plan.interest_total) == (Decimal("400.00"), Decimal("4.00"))
    assert [debt.account for debt in plan.debts] == ["Liabilities:Kredit"]
    assert plan.debts[0].months["2027-01"].balance == Decimal("404.00")
    # The copy is in the working state, outside the history of the book.
    assert approval.approved_path(ledger, result.commit).exists()
    assert gitbook.is_clean(root)


def test_active_plan_without_the_copy_of_the_proposal_has_no_debts(ledger):
    result = approve(ledger, new_draft(ledger, proposal(payment="400.00", debts=DEBTS)))
    approval.approved_path(ledger, result.commit).write_text("kein JSON", encoding="utf-8")

    plan = approval.active_plan(ledger).plan
    assert plan.commit == result.commit
    assert (plan.payment, plan.debts) == (None, None)


def test_lines_of_a_person_in_the_file_stay(ledger, root):
    approve(ledger, new_draft(ledger))
    path = root / "plan.beancount"
    path.write_text(path.read_text() + "; Notiz: mit der Bank besprochen\n")
    gitbook.commit(root, ["plan.beancount"], "A note")
    later = datetime.date(2027, 1, 20)

    approve(ledger, new_draft(ledger, proposal(**SECOND), today=later), today=later)

    text = path.read_text()
    assert "; Notiz: mit der Bank besprochen\n" in text
    assert '2027-01-01 custom "plan" Liabilities:Kredit "2027-01" 400.00 EUR\n' in text
    assert '"2027-02" 400.00' not in text


def test_a_goal_entry_with_an_empty_line_in_its_metadata_is_replaced_whole(ledger, root):
    approve(ledger, new_draft(ledger))
    path = root / "plan.beancount"
    path.write_text(path.read_text().replace('  goal-kind: "schulden"\n', '  goal-kind: "schulden"\n\n'))
    gitbook.commit(root, ["plan.beancount"], "An empty line")
    later = datetime.date(2027, 1, 20)

    approve(ledger, new_draft(ledger, proposal(**SECOND), today=later), today=later)

    text = path.read_text()
    assert text.count("  first-month: ") == 1 and text.count("  reachable: ") == 1
    ledger.validate()


# ---- the preview binds the write --------------------------------------------
def test_a_write_without_the_id_of_the_current_preview_is_refused(ledger, root):
    draft_id = new_draft(ledger)
    preview = approval.approve(ledger, draft_id, today=TODAY)
    head = gitbook.head(root)
    # Claude stores a different proposal after the preview.
    save(ledger, proposal(goal_month="2028-06"), draft_id=draft_id, name="")

    for stale in (preview.preview_id, "pln_000000000000"):
        with pytest.raises(LedgerError) as error:
            approval.approve(ledger, draft_id, stale, today=TODAY)
        assert str(error.value) == (
            f"Der Entwurf ist nicht freigegeben. Die Vorschau {stale} gilt nicht mehr: Der Entwurf "
            "oder der Plan des Haushaltsbuchs hat sich nach der Vorschau geändert. "
            "Lies die neue Vorschau und gib den Entwurf dann frei."
        )
    assert gitbook.head(root) == head and not (root / "plan.beancount").exists()
    assert plans.get_draft(ledger, draft_id).proposal.goal_month == "2028-06"


def test_the_same_plan_on_the_same_day_is_refused_and_makes_no_commit(ledger, root):
    approve(ledger, new_draft(ledger))
    head = gitbook.head(root)
    again = new_draft(ledger)

    assert refused(ledger, again) == (
        "Der Entwurf ist nicht freigegeben. Der Plan „Schuldenfrei in 2 Jahren“ ist schon das "
        "Budget des Haushaltsbuchs. Die Freigabe ändert nichts. Lösch den Entwurf, wenn du ihn "
        "nicht mehr brauchst."
    )
    assert gitbook.head(root) == head
    assert plans.get_draft(ledger, again).proposal is not None


def test_a_month_without_a_leading_zero_in_a_different_file_is_found(ledger, root):
    draft_id = new_draft(ledger)
    main = root / "main.beancount"
    main.write_text(main.read_text() + '2027-01-01 custom "plan" Expenses:Lebensmittel "2027-1" 300.00 EUR\n')
    gitbook.commit(root, ["main.beancount"], "A budget by hand")

    assert "main.beancount (1 Eintrag)" in refused(ledger, draft_id)


# ---- refusals ---------------------------------------------------------------
def test_a_first_month_that_is_not_after_the_current_month_is_refused(ledger, root):
    draft_id = new_draft(ledger)
    head = gitbook.head(root)

    for today in (datetime.date(2027, 1, 1), datetime.date(2027, 3, 5)):
        message = refused(ledger, draft_id, today=today)
        assert message.startswith(
            "Der Entwurf ist nicht freigegeben. Der Vorschlag beginnt im Jänner 2027. "
            "Ein Plan gilt ab dem Monat nach der Freigabe, also frühestens ab "
        )
        assert message.endswith("Frag Claude nach einem neuen Vorschlag.")
    assert "frühestens ab Februar 2027." in refused(ledger, draft_id, today=datetime.date(2027, 1, 31))
    # The preview refuses the same draft.
    with pytest.raises(LedgerError):
        approval.approve(ledger, draft_id, today=datetime.date(2027, 1, 1))
    assert gitbook.head(root) == head and gitbook.is_clean(root)
    assert plans.get_draft(ledger, draft_id).proposal is not None


def test_a_draft_without_a_proposal_and_an_unknown_draft_are_refused(ledger, root):
    draft_id = new_draft(ledger)
    path = root / ".plugin" / "plans" / f"{draft_id}.json"
    draft = plans.get_draft(ledger, draft_id)
    draft.proposal, draft.state = None, "wartet"
    plans._write(path, draft)

    assert refused(ledger, draft_id) == (
        "Der Entwurf ist nicht freigegeben. Der Entwurf „Schuldenfrei in 2 Jahren“ hat noch "
        "keinen Vorschlag. Frag Claude im Chat des Entwurfs nach einem Vorschlag."
    )
    assert "keinen Entwurf mit der Kennung „nope“" in refused(ledger, "nope")


def test_an_account_that_the_book_closed_after_the_proposal_is_refused(ledger, root, book):
    draft_id = new_draft(ledger)
    assert book.open_accounts("2026-12-10 close Expenses:Wohnen:Miete").startswith("Committed")
    head = gitbook.head(root)

    message = refused(ledger, draft_id)

    assert message.splitlines()[0] == (
        "Der Entwurf ist nicht freigegeben. Der Vorschlag passt nicht mehr zum Haushaltsbuch."
    )
    assert "Das Haushaltsbuch hat das Konto „Expenses:Wohnen:Miete“ nicht." in message
    assert gitbook.head(root) == head and not (root / "plan.beancount").exists()


def test_budget_entries_of_a_different_file_are_refused(ledger, root):
    draft_id = new_draft(ledger)
    main = root / "main.beancount"
    main.write_text(
        main.read_text()
        + '2026-12-01 custom "plan" Expenses:Lebensmittel "2026-12" 300.00 EUR\n'  # before: no problem
        + '2027-01-01 custom "plan" Expenses:Lebensmittel "2027-01" 300.00 EUR\n'
    )
    gitbook.commit(root, ["main.beancount"], "A budget by hand")
    head = gitbook.head(root)

    assert refused(ledger, draft_id) == (
        "Der Entwurf ist nicht freigegeben. Das Haushaltsbuch hat schon Budgetwerte ab Jänner 2027 "
        "außerhalb von plan.beancount: main.beancount (1 Eintrag). Die Freigabe ändert nur die "
        "Datei plan.beancount. Öffne die genannte Datei in einem Texteditor, lösch die Zeilen "
        'mit custom "plan" ab Jänner 2027 und gib den Entwurf noch einmal frei.'
    )
    assert gitbook.head(root) == head and gitbook.is_clean(root)


def test_a_failed_check_of_the_book_leaves_the_book_and_the_draft(ledger, root, monkeypatch):
    draft_id = new_draft(ledger)
    main = (root / "main.beancount").read_text()
    head = gitbook.head(root)

    def fail():
        raise LedgerError("bean-check says no")

    monkeypatch.setattr(ledger, "validate", fail)
    with pytest.raises(LedgerError, match="bean-check says no"):
        approve(ledger, draft_id)

    assert not (root / "plan.beancount").exists()
    assert (root / "main.beancount").read_text() == main
    assert gitbook.head(root) == head and gitbook.is_clean(root)
    assert plans.get_draft(ledger, draft_id).proposal is not None


def test_a_text_with_quotes_and_line_breaks_is_one_valid_entry(ledger):
    prop = proposal(goal_text='Ich will "frei" sein.\nBis 2028.')
    approve(ledger, new_draft(ledger, prop, name='Plan "A"'))

    plan = approval.active_plan(ledger).plan
    assert plan.goal_text == 'Ich will "frei" sein. Bis 2028.'
    assert plan.name == 'Plan "A"'


# ---- the tools --------------------------------------------------------------
def test_add_directives_still_refuses_a_custom_entry(book, root):
    head = gitbook.head(root)
    answer = book.add_directives(
        '2027-01-01 custom "plan" Expenses:Lebensmittel "2027-01" 400.00 EUR'
    )
    assert "custom" in answer and not answer.startswith("Committed")
    assert gitbook.head(root) == head


def test_the_tools_approve_read_and_undo(book, root, monkeypatch):
    def call(tool, **arguments):
        return asyncio.run(book.mcp.call_tool(tool, arguments))[1]

    class Today(datetime.date):
        @classmethod
        def today(cls):
            return TODAY

    monkeypatch.setattr(datetime, "date", Today)
    call("save_plan_proposal", proposal=proposal(), answer="Der Vorschlag.", name="Schuldenfrei")
    (draft,) = call("list_plan_drafts")["drafts"]
    assert call("active_plan")["plan"] is None

    preview = call("approve_plan", draft_id=draft["id"])
    assert preview["written"] is False and preview["commit"] is None
    assert call("active_plan")["plan"] is None

    result = call("approve_plan", draft_id=draft["id"], preview_id=preview["preview_id"])
    assert result["written"] is True
    assert call("active_plan")["plan"]["name"] == "Schuldenfrei"
    assert call("list_plan_drafts") == {"drafts": []}

    call("revert", commit=result["commit"])
    assert call("active_plan")["plan"] is None
    assert gitbook.is_clean(root)


def test_the_tools_publish_their_contract(server):
    tools = {tool.name: tool for tool in asyncio.run(server.mcp.list_tools())}
    assert tools["approve_plan"].annotations.readOnlyHint is False
    assert tools["approve_plan"].annotations.destructiveHint is True
    assert tools["active_plan"].annotations.readOnlyHint is True
    assert "commit" in tools["approve_plan"].outputSchema["properties"]
    assert "plan" in tools["active_plan"].outputSchema["properties"]
