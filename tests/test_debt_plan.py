"""The arithmetic of a debt plan and the tool plan_debt_payoff (ticket #185, spec #134 Q10, Q14, Q19)."""
from __future__ import annotations

import ast
import datetime
import json
from decimal import Decimal as D
from pathlib import Path

import pytest

from beancount_mcp import debt_plan, debt_plan_book, plans
from beancount_mcp.debt_plan import Booking, Debt, PlanError, Sources
from beancount_mcp.ledger import Ledger, LedgerError

TODAY = datetime.date(2026, 12, 13)
MONTHS = ["2026-09", "2026-10", "2026-11"]
LOAN = "Liabilities:Kredit"
CARD = "Liabilities:Kreditkarte"
SAVING = "Assets:Sparkonto"
VARIABLE = ["Expenses:Freizeit", "Expenses:Lebensmittel"]
ALL = Sources(surplus_share=100, saving_share=50, variable_share=15, variable_accounts=VARIABLE)

# Category, kind, the booked amount of September, October and November 2026.
# None: no booking in that month.
BOOKED = [
    ("Income:Gehalt", "income", ("2800", "2800", "2800")),
    ("Income:Bonus", "income", (None, None, "900")),
    ("Expenses:Wohnen:Miete", "expense", ("950", "950", "950")),
    ("Expenses:Lebensmittel", "expense", ("420", "460", "440")),
    ("Expenses:Freizeit", "expense", ("180", "240", "210")),
    ("Expenses:Urlaub", "expense", (None, "600", None)),
    (SAVING, "saving", ("200", "200", "200")),
    (LOAN, "debt", ("150", "150", "150")),
    (CARD, "debt", ("50", "50", "50")),
]


def bookings() -> list[Booking]:
    return [
        Booking(month, account, kind, D(amount))
        for account, kind, amounts in BOOKED
        for month, amount in zip(MONTHS, amounts)
        if amount is not None
    ]


def two_debts() -> list[Debt]:
    return [
        Debt(account=LOAN, name="Kredit", balance=D("6000"), interest_rate=D("6"),
             minimum_payment=D("150")),
        Debt(account=CARD, name="Kreditkarte", balance=D("1800"), interest_rate=D("12"),
             minimum_payment=D("50")),
    ]


def plan(goal: str, sources: Sources = Sources(surplus_share=100), **more) -> debt_plan.DebtPlan:
    usual = debt_plan.usual_month(bookings(), MONTHS)
    return debt_plan.plan_debt_payoff("2027-01", goal, usual, two_debts(), sources=sources, **more)


def check_invariants(result: debt_plan.DebtPlan) -> None:
    """What is true for each plan (the acceptance criteria of ticket #185)."""
    income = result.usual_month.income
    for month in result.months:
        amounts = {account: by_month[month] for account, by_month in result.amounts.items()}
        assert all(amount >= 0 for amount in amounts.values())
        expenses = sum(a for account, a in amounts.items() if not account.startswith("Income:"))
        assert expenses <= income
        assert sum(debt.months[month].payment for debt in result.debts) <= result.payment
    for debt in result.debts:
        items = list(debt.months.values())
        assert list(debt.months) == result.months
        assert all(item.payment >= 0 and item.interest >= 0 and item.balance >= 0 for item in items)
        assert items[-1].balance == 0
        # To the cent: the payments of a debt are its balance plus its interest.
        assert sum(item.payment for item in items) == debt.balance + sum(i.interest for i in items)
        assert debt.payments_total == debt.balance + debt.interest_total
    assert sum(s.amount for s in result.sources) == result.extra


# -------------------------------------------------------------- usual month --
def test_usual_month_is_the_average_of_the_months():
    usual = debt_plan.usual_month(bookings(), MONTHS)
    assert usual.months == MONTHS
    amounts = {c.account: c.amount for c in usual.categories}
    assert amounts["Expenses:Lebensmittel"] == D("440.00")
    assert amounts["Expenses:Freizeit"] == D("210.00")
    assert usual.income == D("2800.00")
    assert usual.expenses == D("2000.00")  # 950 + 440 + 210 + 200 + 150 + 50


def test_a_category_that_is_not_each_month_is_in_no_sum():
    usual = debt_plan.usual_month(bookings(), MONTHS)
    assert {c.account: c.booked_months for c in usual.not_each_month} == {
        "Expenses:Urlaub": 1, "Income:Bonus": 1,
    }
    regular = {c.account for c in usual.categories}
    assert "Income:Bonus" not in regular and "Expenses:Urlaub" not in regular
    # With the bonus and the holiday, the sums are 3.100,00 and 2.200,00.
    assert usual.income == sum(c.amount for c in usual.categories if c.kind == "income") == D("2800.00")
    assert usual.expenses == sum(c.amount for c in usual.categories if c.kind != "income") == D("2000.00")
    result = plan("2028-12")
    assert "Income:Bonus" not in result.amounts and "Expenses:Urlaub" not in result.amounts


def test_usual_month_ignores_a_booking_of_a_different_month():
    more = bookings() + [Booking("2026-12", "Income:Gehalt", "income", D("9999"))]
    assert debt_plan.usual_month(more, MONTHS).income == D("2800.00")


def test_usual_month_rounds_an_average_half_up_to_the_cent():
    rows = [Booking(m, "Expenses:Strom", "expense", D(a)) for m, a in zip(MONTHS, ("10.00", "10.00", "10.01"))]
    assert debt_plan.usual_month(rows, MONTHS).expenses == D("10.00")
    rows = [Booking(m, "Expenses:Strom", "expense", D(a)) for m, a in zip(MONTHS[:2], ("10.00", "10.01"))]
    assert debt_plan.usual_month(rows, MONTHS[:2]).expenses == D("10.01")


@pytest.mark.parametrize("first, months", [
    (datetime.date(2020, 1, 1), ("2026-09", "2026-10", "2026-11")),
    (datetime.date(2026, 10, 20), ("2026-10", "2026-11")),
    (datetime.date(2026, 12, 1), ()),
    (None, ()),
])
def test_complete_months_are_the_months_that_exist(first, months):
    assert debt_plan.complete_months(TODAY, first) == months


def test_complete_months_cross_a_year():
    assert debt_plan.complete_months(datetime.date(2027, 2, 3), datetime.date(2020, 1, 1)) == (
        "2026-11", "2026-12", "2027-01",
    )


# ---------------------------------------------------------------- scenarios --
def test_scenario_reachable_in_24_months():
    result = plan("2028-12")
    assert result.reachable is True
    assert (result.first_month, result.goal_month, len(result.months)) == ("2027-01", "2028-12", 24)
    assert result.payment == D("350.00")
    assert (result.usual_payment, result.extra) == (D("200.00"), D("150.00"))
    assert [(s.kind, s.amount) for s in result.sources] == [("surplus", D("150.00"))]
    # 340,00 does not reach the goal: 350,00 is the smallest step of 10.
    assert len(debt_plan.simulate(debt_plan.payoff_order(two_debts(), "highest_rate"), D("340"))[0]) > 24
    check_invariants(result)
    assert result.message == (
        "Ziel erreichbar: Die letzte Schuld ist im Dezember 2028 bezahlt. Der Plan gilt ab "
        "Jänner 2027. Raten pro Monat: 350 €, das sind 150 € mehr als im üblichen "
        "Monat (Überschuss 150 €). Zinsen bis zum Ziel: 544 €."
    )


def test_scenario_reachable_in_18_months_with_a_larger_amount():
    result = plan("2028-06")
    assert result.reachable is True
    assert (result.goal_month, len(result.months)) == ("2028-06", 18)
    assert result.payment == D("460.00") > plan("2028-12").payment
    assert result.interest_total < plan("2028-12").interest_total
    check_invariants(result)


def test_scenario_not_reachable_in_3_months_gives_the_earliest_month_and_its_plan():
    result = plan("2027-03", ALL)
    assert result.reachable is False
    assert result.wanted_month == "2027-03"
    assert (result.goal_month, len(result.months)) == ("2027-07", 7)
    # The usual month allows 1.197,50: 200 + 800 surplus + 50 % of 200 + 15 % of 650 (97,50).
    # That reaches Juli 2027. The payment is the smallest step of 10 that also reaches it.
    order = debt_plan.payoff_order(two_debts(), "highest_rate")
    assert len(debt_plan.simulate(order, D("1197.50"))[0]) == 7
    assert len(debt_plan.simulate(order, result.payment)[0]) == 7
    assert len(debt_plan.simulate(order, result.payment - 10)[0]) == 8
    assert result.payment == D("1140.00")
    assert [(s.kind, s.amount) for s in result.sources] == [
        ("surplus", D("800.00")), ("saving", D("100.00")), ("variable", D("40.00")),
    ]
    assert result.amounts[SAVING]["2027-01"] == D("100.00")
    cut = sum(D(a) for a in ("210.00", "440.00")) - sum(result.amounts[a]["2027-01"] for a in VARIABLE)
    assert cut == D("40.00")
    assert result.amounts["Expenses:Wohnen:Miete"]["2027-07"] == D("950.00")
    check_invariants(result)
    assert result.message.startswith(
        "Ziel bis März 2027 nicht erreichbar. Frühester Monat: Juli 2027. "
    )


def test_the_first_2_months_by_hand():
    """Jänner: 1.800,00 × 12 % / 12 = 18,00 and 6.000,00 × 6 % / 12 = 30,00."""
    result = plan("2028-12")
    card, loan = result.debts  # the highest rate first
    assert (card.account, loan.account) == (CARD, LOAN)
    jan, feb = card.months["2027-01"], card.months["2027-02"]
    assert (jan.interest, jan.payment, jan.balance) == (D("18.00"), D("200.00"), D("1618.00"))
    # 1.618,00 × 12 % / 12 = 16,18; 1.618,00 + 16,18 − 200,00 = 1.434,18
    assert (feb.interest, feb.payment, feb.balance) == (D("16.18"), D("200.00"), D("1434.18"))
    jan, feb = loan.months["2027-01"], loan.months["2027-02"]
    assert (jan.interest, jan.payment, jan.balance) == (D("30.00"), D("150.00"), D("5880.00"))
    # 5.880,00 × 6 % / 12 = 29,40; 5.880,00 + 29,40 − 150,00 = 5.759,40
    assert (feb.interest, feb.payment, feb.balance) == (D("29.40"), D("150.00"), D("5759.40"))


def test_the_payment_of_a_paid_debt_goes_to_the_next_debt():
    result = plan("2028-12")
    card, loan = result.debts
    last = card.paid_off_month
    after = debt_plan.add_months(last, 1)
    assert card.months[after].payment == 0
    assert card.months[last].payment + loan.months[last].payment == D("350.00")
    assert loan.months[after].payment == D("350.00")


def test_order_smallest_balance_first():
    debts = [
        Debt(account=LOAN, name="Kredit", balance=D("900"), interest_rate=D("3"), minimum_payment=D("50")),
        Debt(account=CARD, name="Kreditkarte", balance=D("1800"), interest_rate=D("12"), minimum_payment=D("50")),
    ]
    usual = debt_plan.usual_month(bookings(), MONTHS)
    by_rate = debt_plan.plan_debt_payoff("2027-01", "2027-12", usual, debts, "highest_rate", ALL)
    by_balance = debt_plan.plan_debt_payoff("2027-01", "2027-12", usual, debts, "smallest_balance", ALL)
    assert [d.account for d in by_rate.debts] == [CARD, LOAN]
    assert [d.account for d in by_balance.debts] == [LOAN, CARD]
    assert by_balance.debts[0].months["2027-01"].payment > D("50.00")
    assert by_rate.interest_total <= by_balance.interest_total
    check_invariants(by_rate)
    check_invariants(by_balance)


def test_without_an_allowed_source_the_plan_keeps_the_usual_payments():
    result = plan("2028-12", Sources())
    assert result.reachable is False
    assert (result.payment, result.extra, result.sources) == (D("200.00"), D("0.00"), [])
    assert result.amounts[SAVING]["2027-01"] == D("200.00")
    check_invariants(result)


def test_a_usual_month_above_its_income_is_covered_first():
    rows = bookings() + [Booking(m, "Expenses:Auto", "expense", D("900")) for m in MONTHS]
    usual = debt_plan.usual_month(rows, MONTHS)
    assert usual.expenses - usual.income == D("100.00")
    with pytest.raises(PlanError, match="Mindestraten aller Schulden sind zusammen 200,00"):
        debt_plan.plan_debt_payoff("2027-01", "2040-12", usual, two_debts(), sources=Sources(surplus_share=100))
    result = debt_plan.plan_debt_payoff("2027-01", "2040-12", usual, two_debts(), sources=ALL)
    check_invariants_without_sources(result)
    # 100,00 of the saving amount covers the usual month. The payment stays 200,00.
    assert result.payment == D("200.00")
    assert result.amounts[SAVING]["2027-01"] == D("100.00")


def check_invariants_without_sources(result: debt_plan.DebtPlan) -> None:
    income = result.usual_month.income
    for month in result.months:
        amounts = [by_month[month] for account, by_month in result.amounts.items()
                   if not account.startswith("Income:")]
        assert min(amounts) >= 0 and sum(amounts) <= income


@pytest.mark.parametrize("goal", ["2027-01", "2027-06", "2028-01", "2029-12", "2035-12"])
@pytest.mark.parametrize("order", ["highest_rate", "smallest_balance"])
@pytest.mark.parametrize("sources", [Sources(), Sources(surplus_share=40), ALL])
def test_each_plan_keeps_the_invariants(goal, order, sources):
    check_invariants(plan(goal, sources, order=order))


def test_the_first_payment_on_trial_is_the_minimums_rounded_up_to_10():
    debts = [Debt(account=LOAN, name="Kredit", balance=D("300"), interest_rate=D("0"), minimum_payment=D("101.50"))]
    usual = debt_plan.usual_month(bookings(), MONTHS)
    result = debt_plan.plan_debt_payoff("2027-01", "2027-03", usual, debts, sources=Sources(surplus_share=100))
    assert (result.payment, len(result.months)) == (D("110.00"), 3)


def test_interest_free_debt_and_minimum_of_0():
    debts = [Debt(account=LOAN, name="Kredit", balance=D("1000.01"), interest_rate=D("0"), minimum_payment=D("0"))]
    usual = debt_plan.usual_month(bookings(), MONTHS)
    result = debt_plan.plan_debt_payoff("2027-01", "2027-10", usual, debts, sources=Sources(surplus_share=100))
    assert result.reachable is True and result.interest_total == 0
    assert result.debts[0].payments_total == D("1000.01")
    check_invariants(result)


# ------------------------------------------------------------------ refusals --
def test_refuses_a_goal_before_the_first_month():
    with pytest.raises(PlanError, match="liegt vor dem ersten Monat"):
        plan("2026-12")


def test_refuses_a_plan_without_debts_and_without_months():
    usual = debt_plan.usual_month(bookings(), MONTHS)
    with pytest.raises(PlanError, match="Keine Schulden gefunden"):
        debt_plan.plan_debt_payoff("2027-01", "2028-12", usual, [])
    with pytest.raises(PlanError, match="keinen vollen Monat"):
        debt_plan.plan_debt_payoff("2027-01", "2028-12", debt_plan.usual_month([], []), two_debts())


def test_refuses_a_variable_account_that_is_not_a_category_of_the_usual_month():
    with pytest.raises(PlanError, match="„Expenses:Urlaub“"):
        plan("2028-12", Sources(variable_share=10, variable_accounts=["Expenses:Urlaub"]))


def test_refuses_payments_that_never_pay_the_debt():
    debts = [Debt(account=LOAN, name="Kredit", balance=D("100000"), interest_rate=D("12"), minimum_payment=D("200"))]
    usual = debt_plan.usual_month(bookings(), MONTHS)
    with pytest.raises(PlanError) as error:
        debt_plan.plan_debt_payoff("2027-01", "2028-12", usual, debts, sources=Sources(surplus_share=100))
    assert str(error.value) == (
        "Mit 950,00\u00a0€ pro Monat sind die Schulden nach 50 Jahren nicht bezahlt. Die Zinsen "
        "des ersten Monats sind 1.000,00\u00a0€. Erlaub dem Plan einen größeren Anteil vom "
        "Sparbetrag oder von den variablen Ausgaben."
    )


def test_the_refusal_names_only_a_source_that_can_give_more():
    debts = [Debt(account=LOAN, name="Kredit", balance=D("100000"), interest_rate=D("1"), minimum_payment=D("5000"))]
    usual = debt_plan.usual_month(bookings(), MONTHS)
    with pytest.raises(PlanError, match="Erlaub dem Plan einen größeren Anteil vom Überschuss, vom Sparbetrag oder von den variablen Ausgaben\\.$"):
        debt_plan.plan_debt_payoff("2027-01", "2028-12", usual, debts)
    with pytest.raises(PlanError, match="verwendet schon den ganzen Überschuss"):
        debt_plan.plan_debt_payoff("2027-01", "2028-12", usual, debts, sources=ALL.model_copy(
            update={"saving_share": 100, "variable_share": 100}))


# ---------------------------------------------------------------- pure module --
def test_the_pure_module_imports_no_ledger_and_reads_no_file():
    source = Path(debt_plan.__file__).read_text(encoding="utf-8")
    tree = ast.parse(source)
    imported = set()
    for node in ast.walk(tree):
        if isinstance(node, ast.Import):
            imported.update(alias.name for alias in node.names)
        elif isinstance(node, ast.ImportFrom):
            # A relative import is an import of the package: the book is there.
            imported.add("." * node.level + (node.module or ""))
    assert imported == {"__future__", "datetime", "dataclasses", "decimal", "typing", "pydantic"}
    names = {node.id for node in ast.walk(tree) if isinstance(node, ast.Name)}
    assert not names & {"open", "Path", "os", "loader"}


# --------------------------------------------------------------------- tool --
OPEN = """\
2020-01-01 open Assets:Giro EUR
2020-01-01 open Assets:Sparkonto EUR
2020-01-01 open Liabilities:Kredit EUR
  zinssatz: 6
  mindestrate: 150.00
2020-01-01 open Liabilities:Kreditkarte EUR
  zinssatz: 12
  mindestrate: 50.00
2020-01-01 open Expenses:Wohnen:Miete
2020-01-01 open Expenses:Lebensmittel
2020-01-01 open Expenses:Freizeit
2020-01-01 open Expenses:Urlaub
2020-01-01 open Income:Gehalt
2020-01-01 open Income:Bonus
2020-01-01 open Equity:Anfang"""


def transactions() -> str:
    """The two debts of ``two_debts`` and the bookings of ``BOOKED``, as a book."""
    lines = [
        '2026-08-31 * "Stand der Schulden"',
        "  Liabilities:Kredit       -6450.00 EUR",
        "  Liabilities:Kreditkarte  -1950.00 EUR",
        "  Equity:Anfang",
    ]
    for account, kind, amounts in BOOKED:
        for month, amount in zip(MONTHS, amounts):
            if amount is None:
                continue
            sign = "-" if kind == "income" else ""
            lines += [f'{month}-05 * "{account.rsplit(":", 1)[-1]}"',
                      f"  {account}  {sign}{amount}.00 EUR", "  Assets:Giro"]
    # December is not a complete month: it is in no average.
    lines += ['2026-12-01 * "Gehalt"', "  Income:Gehalt  -9999.00 EUR", "  Assets:Giro"]
    return "\n".join(lines)


@pytest.fixture
def ledger(book, isolated_home):
    assert book.open_accounts(OPEN).startswith("Committed")
    assert book.add_transactions(transactions()).startswith("Committed")
    return Ledger(isolated_home / ".beancount" / "main")


def test_tool_plans_the_book_with_2_debts(ledger):
    result = debt_plan_book.plan_payoff(
        ledger, "2028-12", surplus_share=100, saving_accounts=[SAVING], today=TODAY
    )
    assert result == plan("2028-12")
    assert result.usual_month.months == MONTHS
    assert {c.account for c in result.usual_month.not_each_month} == {"Expenses:Urlaub", "Income:Bonus"}
    assert (result.first_month, result.goal_month, result.payment) == ("2027-01", "2028-12", D("350.00"))


def test_tool_counts_the_saving_amount_only_for_a_named_account(ledger):
    without = debt_plan_book.plan_payoff(ledger, "2028-12", today=TODAY)
    assert SAVING not in without.amounts
    named = debt_plan_book.plan_payoff(
        ledger, "2027-03", surplus_share=100, saving_share=50, saving_accounts=[SAVING],
        variable_share=15, variable_accounts=VARIABLE, today=TODAY,
    )
    assert named == plan("2027-03", ALL)


def test_the_plan_of_the_tool_passes_the_check_of_a_proposal(ledger):
    result = debt_plan_book.plan_payoff(
        ledger, "2027-03", surplus_share=100, saving_share=50, saving_accounts=[SAVING],
        variable_share=15, variable_accounts=VARIABLE, today=TODAY,
    )
    proposal = plans.Proposal(
        goal_kind="schulden", goal_text="Ich will schuldenfrei sein.",
        first_month=result.first_month, goal_month=result.goal_month,
        reachable=result.reachable, amounts=result.amounts,
        # The fields of ticket #191: the page of the draft shows them.
        wanted_month=result.wanted_month, payment=result.payment,
        interest_total=result.interest_total, debts=result.debts,
    )
    book = plans.read_book(ledger, TODAY)
    assert book.usual_income == result.usual_month.income
    assert plans.check_proposal(proposal, book) == []


def test_server_tool_returns_the_plan_and_writes_nothing(book, ledger, monkeypatch):
    import gitbook

    class Today(datetime.date):
        @classmethod
        def today(cls):
            return TODAY

    monkeypatch.setattr(debt_plan_book, "date", Today)
    head = gitbook.head(ledger.root)
    result = book.plan_debt_payoff("2028-12", surplus_share=100)
    data = json.loads(result.model_dump_json())
    assert data["reachable"] is True and data["goal_month"] == "2028-12"
    assert data["payment"] == "350.00"
    assert data["amounts"][CARD]["2027-01"] == "200.00"
    assert data["debts"][0]["months"]["2027-02"] == {
        "interest": "16.18", "payment": "200.00", "balance": "1434.18",
    }
    assert gitbook.head(ledger.root) == head and gitbook.is_clean(ledger.root)


def test_tool_refuses_a_debt_without_a_rate_or_a_minimum_payment(book, isolated_home):
    assert book.open_accounts(
        OPEN.replace("  zinssatz: 6\n", "").replace("  mindestrate: 50.00\n", "")
    ).startswith("Committed")
    assert book.add_transactions(transactions()).startswith("Committed")
    with pytest.raises(LedgerError) as error:
        debt_plan_book.plan_payoff(Ledger(isolated_home / ".beancount" / "main"), "2028-12", today=TODAY)
    message = str(error.value)
    assert "Für Kredit (Liabilities:Kredit) fehlt der Zinssatz." in message
    assert "Für Kreditkarte (Liabilities:Kreditkarte) fehlt die Mindestrate." in message
    assert "set_debt_data" in message
    assert message.endswith("Das Plugin hat keinen Plan berechnet.")


@pytest.mark.parametrize("arguments, text", [
    ({"goal_month": "12/2028"}, "ist kein Monat für das Feld goal_month"),
    ({"goal_month": "2028-12", "first_month": "2026-12"}, "hat schon begonnen"),
    ({"goal_month": "2028-12", "order": "random"}, "ist keine Reihenfolge der Schulden"),
    ({"goal_month": "2028-12", "saving_share": 101}, "ist kein Anteil für das Feld saving_share"),
    ({"goal_month": "2028-12", "saving_accounts": ["Expenses:Urlaub"]}, "„Expenses:Urlaub“ ist kein offenes Konto unter Assets"),
    ({"goal_month": "2028-12", "variable_accounts": ["Expenses:Nichts"]}, "„Expenses:Nichts“ ist keine Ausgaben-Kategorie"),
])
def test_tool_refuses_a_wrong_input(ledger, arguments, text):
    with pytest.raises(LedgerError, match=text):
        debt_plan_book.plan_payoff(ledger, today=TODAY, **arguments)


def test_an_opening_balance_is_no_deposit_and_no_payment(book, ledger):
    assert book.add_transactions(
        '2026-09-01 * "Anfangsbestand"\n'
        "  Assets:Sparkonto        6000.00 EUR\n"
        "  Liabilities:Kredit       300.00 EUR\n"
        "  Equity:Anfang\n"
        '2026-09-02 * "Kredit erhöht"\n'
        "  Liabilities:Kredit      -300.00 EUR\n"
        "  Assets:Giro\n"
    ).startswith("Committed")
    result = debt_plan_book.plan_payoff(
        ledger, "2028-12", surplus_share=100, saving_accounts=[SAVING], today=TODAY
    )
    amounts = {c.account: c.amount for c in result.usual_month.categories}
    assert (amounts[SAVING], amounts[LOAN]) == (D("200.00"), D("150.00"))


def test_tool_refuses_a_book_without_debts(book, isolated_home):
    with pytest.raises(LedgerError, match="Keine Schulden gefunden"):
        debt_plan_book.plan_payoff(Ledger(isolated_home / ".beancount" / "main"), "2028-12", today=TODAY)


# ---------------------------------------- the read tools of the page (#191) --
def test_usual_month_of_the_book_is_the_usual_month_of_the_plan(ledger):
    result = debt_plan_book.plan_payoff(
        ledger, "2028-12", surplus_share=100, saving_accounts=[SAVING], today=TODAY
    )
    assert debt_plan_book.usual(ledger, [SAVING], today=TODAY) == result.usual_month


def test_usual_month_counts_a_saving_account_only_when_it_is_named(ledger):
    usual = debt_plan_book.usual(ledger, today=TODAY)
    kinds = {category.account: category.kind for category in usual.categories}
    assert SAVING not in kinds
    assert kinds["Liabilities:Kredit"] == "debt" and kinds["Income:Gehalt"] == "income"
    named = debt_plan_book.usual(ledger, [SAVING], today=TODAY)
    assert {c.account: c.kind for c in named.categories}[SAVING] == "saving"


def test_usual_month_needs_no_data_of_a_debt(book, isolated_home):
    # A debt without an interest rate is a debt for the usual month: the page shows it.
    opens = OPEN.replace("  zinssatz: 12\n", "").replace("  mindestrate: 50.00\n", "")
    assert book.open_accounts(opens).startswith("Committed")
    assert book.add_transactions(transactions()).startswith("Committed")
    usual = debt_plan_book.usual(Ledger(isolated_home / ".beancount" / "main"), today=TODAY)
    assert {c.account: c.kind for c in usual.categories}["Liabilities:Kreditkarte"] == "debt"


def test_usual_month_refuses_a_saving_account_that_is_not_open(ledger):
    with pytest.raises(LedgerError, match="kein offenes Konto unter Assets"):
        debt_plan_book.usual(ledger, ["Assets:Gibt:Es:Nicht"], today=TODAY)


def test_server_tool_usual_month_returns_the_model(book, ledger):
    result = book.usual_month([SAVING])
    assert isinstance(result, debt_plan.UsualMonth)
    assert SAVING in {category.account for category in result.categories}


@pytest.mark.parametrize("number, currency, text", [
    (D("543.69"), "EUR", "544 €"), (D("1234.50"), "EUR", "1.235 €"), (D("0.40"), "EUR", "0 €"),
    (D("-12.5"), "EUR", "−13 €"), (D("-0.4"), "EUR", "0 €"), (D("20"), "USD", "20 USD"),
])
def test_a_summary_has_whole_euros(number, currency, text):
    # F-5: the message of a plan is a summary. F-7: a no-break space before the unit.
    assert debt_plan.format_whole_amount(number, currency) == text.replace(" ", "\u00a0")
