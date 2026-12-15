"""Plan drafts in the working state of a book: save_plan_proposal,
list_plan_drafts, get_plan_draft, delete_plan_draft (ticket #183)."""
from __future__ import annotations

import datetime
import json
from decimal import Decimal

import pytest

from beancount_mcp import plans
from beancount_mcp.ledger import Ledger, LedgerError

import gitbook

TODAY = datetime.date(2026, 12, 13)

OPEN = """\
2020-01-01 open Assets:Giro EUR
2020-01-01 open Liabilities:Kredit EUR
2020-01-01 open Expenses:Wohnen:Miete
2020-01-01 open Expenses:Lebensmittel
2020-01-01 open Income:Gehalt
2020-01-01 open Income:Bonus"""

# Gehalt in each of the 3 complete months before TODAY, Bonus only in one.
TRANSACTIONS = """\
2026-09-01 * "Gehalt"
  Assets:Giro   2400.00 EUR
  Income:Gehalt
2026-10-01 * "Gehalt"
  Assets:Giro   2400.00 EUR
  Income:Gehalt
2026-11-01 * "Gehalt"
  Assets:Giro   2700.00 EUR
  Income:Gehalt
2026-11-15 * "Bonus"
  Assets:Giro   900.00 EUR
  Income:Bonus
2026-12-01 * "Gehalt"
  Assets:Giro   9999.00 EUR
  Income:Gehalt"""


def proposal(**changes) -> dict:
    base = {
        "goal_kind": "schulden",
        "goal_text": "Ich will in 2 Jahren schuldenfrei sein.",
        "first_month": "2027-01",
        "goal_month": "2028-12",
        "reachable": True,
        "amounts": {
            "Expenses:Wohnen:Miete": {"2027-01": "950.00", "2027-02": "950.00"},
            "Liabilities:Kredit": {"2027-01": "400.00", "2027-02": "400.00"},
            "Income:Gehalt": {"2027-01": "2500.00"},
        },
    }
    base.update(changes)
    return base


@pytest.fixture
def root(book, isolated_home):
    assert book.open_accounts(OPEN).startswith("Committed")
    assert book.add_transactions(TRANSACTIONS).startswith("Committed")
    return isolated_home / ".beancount" / "main"


@pytest.fixture
def ledger(root):
    return Ledger(root)


def save(ledger, prop=None, answer="Mit 400,00 € pro Monat bist du im Dezember 2028 schuldenfrei.",
         draft_id="", name="Schuldenfrei in 2 Jahren", today=TODAY) -> str:
    return plans.save_proposal(ledger, prop or proposal(), answer, draft_id, name, today=today)


def only_id(ledger) -> str:
    (draft,) = plans.list_drafts(ledger).drafts
    return draft.id


# ---- the store --------------------------------------------------------------
def test_a_proposal_on_a_new_draft_is_listed_and_the_book_does_not_change(ledger, root):
    head = gitbook.head(root)
    message = save(ledger)

    (draft,) = plans.list_drafts(ledger).drafts
    assert draft.name == "Schuldenfrei in 2 Jahren"
    assert draft.state == "vorschlag"
    assert draft.proposal.amounts["Liabilities:Kredit"]["2027-02"] == Decimal("400.00")
    assert [(m.author, m.text) for m in draft.messages] == [
        ("claude", "Mit 400,00 € pro Monat bist du im Dezember 2028 schuldenfrei.")
    ]
    assert (root / ".plugin" / "plans" / f"{draft.id}.json").exists()
    assert gitbook.is_clean(root)  # `git status` shows no change
    assert gitbook.head(root) == head  # a new book has the ignore rule: no commit
    assert message == (
        f"Vorschlag im Entwurf „Schuldenfrei in 2 Jahren“ gespeichert (Kennung {draft.id}). "
        "Der Plan gilt ab Jänner 2027. Monat des Ziels: Dezember 2028."
    )


def test_a_new_book_ignores_the_working_state(root):
    assert ".plugin/" in (root / ".gitignore").read_text().splitlines()


def test_the_file_of_a_draft_is_the_model(ledger, root):
    save(ledger)
    draft_id = only_id(ledger)
    stored = json.loads((root / ".plugin" / "plans" / f"{draft_id}.json").read_text("utf-8"))
    assert set(stored) == {"id", "name", "state", "messages", "proposal"}
    assert stored["proposal"]["amounts"]["Expenses:Wohnen:Miete"] == {
        "2027-01": "950.00", "2027-02": "950.00",
    }
    assert plans.PlanDraft.model_validate(stored) == plans.get_draft(ledger, draft_id)


def test_a_second_proposal_on_a_draft_keeps_the_chat(ledger):
    save(ledger)
    draft_id = only_id(ledger)
    save(ledger, proposal(goal_month="2028-06"), answer="Neuer Vorschlag.", draft_id=draft_id, name="")

    draft = plans.get_draft(ledger, draft_id)
    assert draft.name == "Schuldenfrei in 2 Jahren"
    assert draft.proposal.goal_month == "2028-06"
    assert [m.text for m in draft.messages][-1] == "Neuer Vorschlag."
    assert len(draft.messages) == 2


def test_a_book_from_before_gets_the_ignore_rule_in_one_commit_of_its_own(ledger, root):
    # A book that existed before this ticket: its .gitignore has no rule for .plugin/.
    (root / ".gitignore").write_text("*.xlsx\n*.html\n__pycache__/\n*.picklecache\n")
    gitbook.commit(root, [".gitignore"], "Old ignore rules")
    commits = len(gitbook.subjects(root))

    save(ledger)

    assert gitbook.subjects(root)[0] == "Ignore the working state of the plugin (.plugin/)"
    assert len(gitbook.subjects(root)) == commits + 1
    assert (root / ".gitignore").read_text().splitlines()[-1] == ".plugin/"
    assert gitbook.is_clean(root)
    assert not any(path.startswith(".plugin") for path in gitbook.tracked(root))

    save(ledger, name="Urlaub im Sommer 2027")  # the second write makes no commit
    assert len(gitbook.subjects(root)) == commits + 1


def test_a_refused_proposal_does_not_change_an_old_book(ledger, root):
    (root / ".gitignore").write_text("*.xlsx\n")
    gitbook.commit(root, [".gitignore"], "Old ignore rules")
    head = gitbook.head(root)
    with pytest.raises(LedgerError):
        save(ledger, proposal(amounts={"Expenses:Urlaub": {"2027-01": "10"}}))
    assert gitbook.head(root) == head
    assert not (root / ".plugin").exists()


def test_delete_removes_one_draft_and_keeps_the_other(ledger, root):
    save(ledger, name="Schuldenfrei in 2 Jahren")
    save(ledger, name="Urlaub im Sommer 2027")
    first, second = plans.list_drafts(ledger).drafts
    kept = (root / ".plugin" / "plans" / f"{second.id}.json").read_bytes()

    assert plans.delete_draft(ledger, first.id).result == "Entwurf „Schuldenfrei in 2 Jahren“ gelöscht."

    assert plans.list_drafts(ledger).drafts == [second]
    assert (root / ".plugin" / "plans" / f"{second.id}.json").read_bytes() == kept
    assert gitbook.is_clean(root)


@pytest.mark.parametrize("draft_id", ["nope", "../../main", "", "A B"])
def test_an_unknown_draft_is_refused_with_its_id(ledger, draft_id):
    for call in (plans.get_draft, plans.delete_draft):
        with pytest.raises(LedgerError, match="keinen Entwurf mit der Kennung"):
            call(ledger, draft_id)
    with pytest.raises(LedgerError, match="keinen Entwurf mit der Kennung"):
        save(ledger, draft_id=draft_id or "x1")


def test_a_book_without_drafts_lists_none(ledger):
    assert plans.list_drafts(ledger).drafts == []


# ---- the checks -------------------------------------------------------------
def refused(ledger, prop, **kwargs) -> str:
    with pytest.raises(LedgerError) as error:
        save(ledger, prop, **kwargs)
    assert plans.list_drafts(ledger).drafts == []
    text = str(error.value)
    assert text.startswith("Der Vorschlag ist nicht gespeichert.")
    return text


def test_an_account_that_the_book_does_not_have_is_refused_by_name(ledger):
    text = refused(ledger, proposal(amounts={"Expenses:Urlaub": {"2027-01": "100.00"}}))
    assert "Das Haushaltsbuch hat das Konto „Expenses:Urlaub“ nicht." in text
    assert "leg das Konto zuerst an" in text


def test_an_amount_below_zero_is_refused(ledger):
    text = refused(ledger, proposal(amounts={"Expenses:Wohnen:Miete": {"2027-01": "-50"}}))
    assert "Der Betrag für „Miete“ im Jänner 2027 ist −50,00 €." in text
    assert "Ändere den Betrag." in text


def test_a_month_before_the_first_month_is_refused(ledger):
    text = refused(ledger, proposal(amounts={"Expenses:Wohnen:Miete": {"2026-12": "950"}}))
    assert "„Miete“ hat einen Betrag für Dezember 2026. Der Plan beginnt erst im Jänner 2027." in text

    text = refused(ledger, proposal(goal_month="2026-11"))
    assert "Der Monat des Ziels (November 2026) liegt vor dem ersten Monat des Plans" in text


def test_expenses_above_the_income_of_a_usual_month_are_refused(ledger):
    # Usual month: Gehalt (2400 + 2400 + 2700) / 3 = 2500. Bonus is not in each month (Q19).
    amounts = {
        "Expenses:Wohnen:Miete": {"2027-01": "950.00", "2027-02": "2000.00"},
        "Liabilities:Kredit": {"2027-01": "400.00", "2027-02": "734.56"},
        "Income:Gehalt": {"2027-01": "9000.00"},  # income of the plan is not an expense
    }
    text = refused(ledger, proposal(amounts=amounts))
    assert (
        "Im Februar 2027 plant der Vorschlag Ausgaben von 2.734,56 €. Die Einnahmen eines "
        "üblichen Monats sind 2.500,00 € (Durchschnitt September–November 2026). "
        "Senke die Beträge dieses Monats um 234,56 €."
    ) in text

    amounts["Liabilities:Kredit"]["2027-02"] = "500.00"  # exactly the income: stored
    save(ledger, proposal(amounts=amounts))


def test_more_months_above_the_income_are_counted(ledger):
    months = {"2027-01": "2600", "2027-02": "2600"}
    text = refused(ledger, proposal(amounts={"Expenses:Lebensmittel": dict(months)}))
    assert "Das gilt auch für 1 weiteren Monat. Plane in keinem Monat mehr als 2.500,00\u00a0€." in text
    months["2027-03"] = "2600"
    text = refused(ledger, proposal(amounts={"Expenses:Lebensmittel": months}))
    assert "Das gilt auch für 2 weitere Monate." in text


def test_a_book_without_income_gets_a_message_of_its_own(ledger):
    text = refused(ledger, proposal(), today=datetime.date(2026, 9, 20))
    assert "Das Haushaltsbuch hat keine regelmäßigen Einnahmen (noch kein voller Monat mit Buchungen)." in text
    assert "Senke" not in text


def test_a_file_with_the_id_of_a_different_draft_is_refused(ledger, root):
    save(ledger)
    draft_id = only_id(ledger)
    folder = root / ".plugin" / "plans"
    (folder / "copy.json").write_text((folder / f"{draft_id}.json").read_text("utf-8"), "utf-8")
    with pytest.raises(LedgerError, match="kein lesbarer Entwurf"):
        plans.delete_draft(ledger, "copy")
    assert (folder / f"{draft_id}.json").exists()


def test_a_failed_commit_of_the_ignore_rule_leaves_the_book_as_it_was(ledger, root, monkeypatch):
    (root / ".gitignore").write_text("*.xlsx\n")
    gitbook.commit(root, [".gitignore"], "Old ignore rules")

    def fail(*_args, **_kwargs):
        raise LedgerError("no commit")

    monkeypatch.setattr(Ledger, "_commit", fail)
    with pytest.raises(LedgerError, match="no commit"):
        save(ledger)
    assert (root / ".gitignore").read_text() == "*.xlsx\n"
    assert gitbook.is_clean(root)


def test_each_problem_is_in_one_message(ledger):
    text = refused(ledger, proposal(amounts={
        "Expenses:Urlaub": {"2026-12": "-1"},
        "Expenses:Lebensmittel": {"2027-01": "3000"},
    }))
    assert len(text.splitlines()) == 5


@pytest.mark.parametrize(
    ("change", "field", "what"),
    [
        ({"first_month": "2027-13"}, "first_month", "hat nicht die erwartete Form"),
        ({"amounts": {"Expenses:Lebensmittel": {"Jänner": "1"}}}, "amounts.Expenses:Lebensmittel.Jänner", "hat nicht"),
        ({"amounts": {"Expenses:Lebensmittel": {"2027-01": "viel"}}}, "amounts.Expenses:Lebensmittel.2027-01", "hat nicht"),
        ({"extra": 1}, "extra", "hat nicht"),
    ],
)
def test_a_proposal_with_a_wrong_form_is_refused(ledger, change, field, what):
    text = refused(ledger, proposal(**change))
    assert f"Das Feld „{field}“ {what}" in text


def test_a_missing_field_and_a_missing_text_are_refused(ledger):
    prop = proposal()
    del prop["goal_month"]
    assert "Das Feld „goal_month“ fehlt." in refused(ledger, prop)
    assert "Der Antworttext fehlt." in refused(ledger, proposal(), answer=" ")
    assert "braucht einen Namen" in refused(ledger, proposal(), name="")


def test_the_usual_month_of_a_young_book_uses_the_months_that_exist(ledger):
    book = plans.read_book(ledger, datetime.date(2026, 10, 20))
    assert book.usual_months == ("2026-09",)
    assert book.usual_income == Decimal("2400.00")
    assert plans.read_book(ledger, datetime.date(2026, 9, 20)).usual_months == ()
    assert plans.read_book(ledger, datetime.date(2026, 9, 20)).usual_income == 0


def test_the_book_of_the_check(ledger):
    book = plans.read_book(ledger, TODAY)
    assert book.currency == "EUR"
    assert "Liabilities:Kredit" in book.accounts and "Expenses:Urlaub" not in book.accounts
    assert book.usual_months == ("2026-09", "2026-10", "2026-11")
    assert book.usual_income == Decimal("2500.00")


# ---- formats ----------------------------------------------------------------
@pytest.mark.parametrize(
    ("number", "currency", "text"),
    [
        ("1234.56", "EUR", "1.234,56 €"),
        ("-1234567.5", "EUR", "−1.234.567,50 €"),
        ("0", "EUR", "0,00 €"),
        ("-0.001", "EUR", "0,00 €"),
        ("12", "USD", "12,00 USD"),
    ],
)
def test_amounts_have_the_format_of_the_standard(number, currency, text):
    assert plans.format_amount(Decimal(number), currency) == text


def test_months_have_austrian_names():
    assert plans.format_month("2027-01") == "Jänner 2027"
    assert plans._period(("2026-12", "2027-01")) == "Durchschnitt Dezember 2026–Jänner 2027"
    assert plans._period(("2026-11",)) == "Durchschnitt aus November 2026"


# ---- the tools --------------------------------------------------------------
def test_the_four_tools_work_on_a_book(book, root):
    import asyncio

    def call(tool, **arguments):
        return asyncio.run(book.mcp.call_tool(tool, arguments))

    _content, saved = call(
        "save_plan_proposal",
        proposal=proposal(), answer="Der Vorschlag.", name="Schuldenfrei in 2 Jahren",
    )
    assert saved["result"].startswith("Vorschlag im Entwurf „Schuldenfrei in 2 Jahren“ gespeichert")

    _content, listed = call("list_plan_drafts")
    (draft,) = listed["drafts"]
    assert draft["state"] == "vorschlag" and draft["proposal"]["reachable"] is True

    _content, read = call("get_plan_draft", draft_id=draft["id"])
    assert read == draft

    _content, deleted = call("delete_plan_draft", draft_id=draft["id"])
    assert deleted["result"] == "Entwurf „Schuldenfrei in 2 Jahren“ gelöscht."
    assert call("list_plan_drafts")[1] == {"drafts": []}
    assert gitbook.is_clean(root)


def test_the_read_tools_publish_the_model_as_their_contract(server):
    import asyncio

    tools = {tool.name: tool for tool in asyncio.run(server.mcp.list_tools())}
    assert "proposal" in tools["get_plan_draft"].outputSchema["properties"]
    assert "drafts" in tools["list_plan_drafts"].outputSchema["properties"]
    for name in ("list_plan_drafts", "get_plan_draft", "save_plan_proposal", "delete_plan_draft"):
        assert tools[name].description.strip()


# ---- the fields of ticket #191: what the page of a draft shows ---------------
DEBT_PATH = {
    "account": "Liabilities:Kredit", "name": "Kredit", "balance": "800.00",
    "interest_rate": "6", "minimum_payment": "150.00", "paid_off_month": "2027-02",
    "payments_total": "806.00", "interest_total": "6.00",
    "months": {
        "2027-01": {"interest": "4.00", "payment": "400.00", "balance": "404.00"},
        "2027-02": {"interest": "2.00", "payment": "406.00", "balance": "0.00"},
    },
}


def test_a_proposal_keeps_the_data_of_a_debt_plan(ledger):
    save(ledger, proposal(wanted_month="2028-12", payment="400.00", interest_total="6.00",
                          debts=[DEBT_PATH]))
    stored = plans.list_drafts(ledger).drafts[0].proposal
    assert (stored.wanted_month, stored.payment, stored.interest_total) == (
        "2028-12", Decimal("400.00"), Decimal("6.00"))
    (debt,) = stored.debts
    assert debt.months["2027-02"].balance == Decimal("0.00")
    assert debt.paid_off_month == "2027-02"


def test_a_proposal_without_the_new_fields_is_still_a_proposal(ledger):
    # A draft that an older version stored has only the first 6 fields (spec #71, Q24).
    stored = plans.Proposal.model_validate(proposal())
    assert (stored.wanted_month, stored.payment, stored.interest_total, stored.debts) == (
        None, None, None, None)
    assert plans.check_proposal(stored, plans.read_book(ledger, TODAY)) == []


def test_a_goal_that_is_not_reachable_needs_the_wanted_month(ledger):
    text = refused(ledger, proposal(reachable=False))
    assert "Der Vorschlag erreicht das Ziel nicht, und der gewünschte Monat fehlt." in text
    assert "„wanted_month“" in text
    assert save(ledger, proposal(reachable=False, wanted_month="2027-03")).startswith("Vorschlag")


def test_a_debt_on_an_account_that_the_book_does_not_have_is_refused(ledger):
    text = refused(ledger, proposal(debts=[{**DEBT_PATH, "account": "Liabilities:Auto"}]))
    assert "Das Haushaltsbuch hat das Konto „Liabilities:Auto“ nicht." in text
