"""beancount_mcp/reportbook.py: the book of the report for the page "Bericht" of plugin/ui.

The tool `report_book` and the command tools/export_report_ui.py call `reportbook.build()`.
The books are in tests/report_books.py.
"""
from __future__ import annotations

import datetime as dt
import json
from decimal import Decimal
from pathlib import Path
from types import SimpleNamespace

import pytest

from beancount_mcp import reportbook
from report_books import (ACCOUNTS, BANK, CONTRACT_CURRENT, CONTRACT_YEAR, NOTES, PLAN, SCHEDULES, TODAY,
                          contract_book, household, monthly, txn)


@pytest.fixture
def write_book(tmp_path):
    def _write(text: str) -> Path:
        path = tmp_path / "book" / "main.beancount"
        path.parent.mkdir(exist_ok=True)
        path.write_text(text, encoding="utf-8")
        return path

    return _write


def run(path: Path, bank: str = BANK, **options):
    """The result of `build()`: `book` is the content of the file local.json, as a dict."""
    options.setdefault("today", TODAY)
    result = reportbook.build(path, bank, **options)
    return SimpleNamespace(book=result.file_content(), notes=result.notes, model=result.book)


def category(book: dict, account: str) -> dict:
    return next(item for item in book["categories"] if item["account"] == account)


# ---- budget -----------------------------------------------------------------


def test_budget_from_custom_plan(write_book):
    result = run(write_book(household(PLAN)))
    book = result.book
    # Two entries of one month add up. An entry of another year does not count.
    assert category(book, "Expenses:Lebensmittel")["budget"] == [0, 0, 400.0, 430.5, 0, 0, 0, 0, 0, 0, 0, 0]
    assert category(book, "Income:Gehalt")["budget"] == [2100.0] + [0] * 11
    # The account is cut to 3 levels.
    assert category(book, "Expenses:Wohnen:Energie")["budget"] == [85.0] + [0] * 11
    assert category(book, "Expenses:Freizeit")["budget"] == [0] * 12
    # With a plan, a category without an entry has no average of the last year.
    assert category(book, "Expenses:Wohnen:Miete")["budget"] == [0] * 12
    # A month that is not a month is left out with a note.
    assert any('custom "plan"' in note and "2026-13" in note for note in result.notes)
    assert not any("monthly average" in note for note in result.notes)


def test_budget_falls_back_to_the_monthly_average_of_the_last_year(write_book):
    extra = txn("2025-06-10", "Modehaus", "Expenses:Freizeit", "50.00") + txn(
        "2025-07-10", "Modehaus", "Expenses:Freizeit", "-50.00"
    )
    result = run(write_book(household(extra)))
    book = result.book
    assert category(book, "Expenses:Wohnen:Miete")["budget"] == [900.0] * 12
    assert category(book, "Expenses:Lebensmittel")["budget"] == [300.0] * 12
    assert category(book, "Income:Gehalt")["budget"] == [2000.0] * 12
    # No transaction in the last year, or a sum of 0: no budget.
    assert category(book, "Assets:Sparkonto")["budget"] == [0] * 12
    assert category(book, "Expenses:Freizeit")["budget"] == [0] * 12
    assert any("monthly average of 2025" in note for note in result.notes)


def test_no_budget_without_a_plan_and_without_a_last_year(write_book):
    text = ACCOUNTS + txn("2026-02-03", "Hausverwaltung", "Expenses:Wohnen:Miete", "950.00")
    result = run(write_book(text))
    assert category(result.book, "Expenses:Wohnen:Miete")["budget"] == [0] * 12
    assert any("no budget" in note for note in result.notes)


# ---- schedules --------------------------------------------------------------


def test_schedules_from_custom_schedule(write_book):
    result = run(write_book(household(SCHEDULES)))
    assert result.book["schedules"] == [
        {"account": "Expenses:Reisen", "payee": "Reisebüro", "amount": 600.0, "day": 15, "months": [7],
         "year": 2026},
        {"account": "Expenses:Wohnen:Energie", "payee": "Energie", "amount": 240.0, "day": 20,
         "months": [1, 4, 7, 10]},
        # Without "day", the day is the day of the entry. Without "months", each month.
        {"account": "Expenses:Wohnen:Miete", "payee": "Hausverwaltung", "amount": 950.0, "day": 3,
         "months": list(range(1, 13))},
    ]
    # A category with a schedule and without a transaction is in the book.
    assert category(result.book, "Expenses:Reisen")["group"] == "Fixkosten"
    assert not any("monthly payment" in note for note in result.notes)


def test_a_schedule_with_wrong_months_is_left_out(write_book):
    bad = '2026-01-01 custom "schedule" Expenses:Reisen 600 EUR\n  months: "0,13"\n'
    result = run(write_book(household(SCHEDULES + bad)))
    assert len(result.book["schedules"]) == 3
    assert any('custom "schedule"' in note and "0,13" in note for note in result.notes)


def test_schedules_are_found_in_the_last_4_complete_months(write_book):
    # Complete months before 18 November 2026: Juli, August, September, Oktober.
    extra = (
        monthly(2026, (7, 8, 9, 10), 5, "Fitnessstudio", "Expenses:Freizeit", "39.90")
        # Only 3 of the 4 months: not a schedule.
        + monthly(2026, (8, 9, 10), 9, "Streamingdienst", "Expenses:Freizeit", "12.00")
        # The amounts differ by more than 10 %: not a schedule.
        + txn("2026-07-06", "Tankstelle Süd", "Expenses:Reisen", "40.00")
        + txn("2026-08-06", "Tankstelle Süd", "Expenses:Reisen", "70.00")
        + txn("2026-09-06", "Tankstelle Süd", "Expenses:Reisen", "55.00")
        + txn("2026-10-06", "Tankstelle Süd", "Expenses:Reisen", "90.00")
    )
    result = run(write_book(household(extra)))
    found = {(item["account"], item["payee"]): item for item in result.book["schedules"]}
    assert set(found) == {
        ("Assets:Sparkonto", "Sparkonto"),
        ("Expenses:Freizeit", "Fitnessstudio"),
        ("Expenses:Wohnen:Energie", "Stadtwerke"),
        ("Expenses:Wohnen:Miete", "Hausverwaltung"),
        ("Income:Gehalt", "Arbeitgeber GmbH"),
    }
    # "Supermarkt Nord" has two payments in Oktober, so it is not a schedule.
    assert found[("Expenses:Wohnen:Miete", "Hausverwaltung")] == {
        "account": "Expenses:Wohnen:Miete", "payee": "Hausverwaltung", "amount": 950.0, "day": 3,
        "months": list(range(1, 13)),
    }
    assert found[("Income:Gehalt", "Arbeitgeber GmbH")]["amount"] == 2100.0
    assert any("found 5 monthly payment(s)" in note for note in result.notes)


# ---- notes ------------------------------------------------------------------


def test_notes_from_custom_variance_note(write_book):
    result = run(write_book(household(NOTES)))
    assert result.book["notes"] == [
        {"account": "Expenses:Lebensmittel", "month": 10, "text": "Familienfeier mit 20 Gästen"}
    ]


# ---- transactions, categories, balance -------------------------------------


def test_transactions_of_the_year_up_to_today(write_book):
    book = run(write_book(household())).book
    dates = [item["date"] for item in book["transactions"]]
    assert dates == sorted(dates)
    assert dates[0] == "2026-01-02" and dates[-1] == "2026-11-18"
    assert {"date": "2026-11-18", "account": "Expenses:Freizeit", "payee": "Kino", "amount": 24.0} in book[
        "transactions"
    ]
    # Income is positive in its direction, and so is a transfer to the savings account.
    assert {"date": "2026-01-28", "account": "Income:Gehalt", "payee": "Arbeitgeber GmbH", "amount": 2100.0} in book[
        "transactions"
    ]
    assert {"date": "2026-01-02", "account": "Assets:Sparkonto", "payee": "Sparkonto", "amount": 200.0} in book[
        "transactions"
    ]
    assert book["year"] == 2026 and book["today"] == "2026-11-18"


def test_refund_is_negative_and_rounding_goes_to_the_largest_posting(write_book):
    extra = (
        txn("2026-11-05", "Modehaus", "Expenses:Freizeit", "-30.00")
        + '2026-11-06 * "Gasthaus" ""\n'
        "  Expenses:Freizeit   41.98 EUR\n"
        "  Expenses:Rounding    0.02 EUR\n"
        "  Assets:Bank:Giro   -42.00 EUR\n\n"
    )
    book = run(write_book(household(extra))).book
    amounts = {item["payee"]: item["amount"] for item in book["transactions"] if item["date"] in ("2026-11-05", "2026-11-06")}
    assert amounts == {"Modehaus": -30.0, "Gasthaus": 42.0}
    assert all(item["account"] != "Expenses:Rounding" for item in book["categories"])


def test_categories_have_kind_group_and_label(write_book):
    opens = '2024-01-01 open Expenses:Kinder:Betreuung\n  gruppe: "Fixkosten"\n2024-01-01 open Expenses:Auto:Betreuung\n'
    extra = (
        opens
        + txn("2026-05-05", "Kindergarten", "Expenses:Kinder:Betreuung", "210.00")
        + txn("2026-05-06", "Werkstatt", "Expenses:Auto:Betreuung", "120.00")
    )
    book = run(write_book(household(SCHEDULES + extra))).book
    by_account = {item["account"]: item for item in book["categories"]}
    assert [item["account"] for item in book["categories"]] == sorted(by_account)
    assert by_account["Income:Gehalt"] | {"budget": None} == {
        "account": "Income:Gehalt", "label": "Gehalt", "kind": "income", "group": "Einnahmen", "budget": None,
    }
    assert (by_account["Expenses:Wohnen:Miete"]["kind"], by_account["Expenses:Wohnen:Miete"]["group"]) == (
        "expense", "Fixkosten",
    )
    assert by_account["Expenses:Lebensmittel"]["group"] == "Variabel"
    assert (by_account["Assets:Sparkonto"]["kind"], by_account["Assets:Sparkonto"]["group"]) == (
        "expense", "Sparen und Kredit",
    )
    # The metadata "gruppe" of the open directive sets the group.
    assert by_account["Expenses:Kinder:Betreuung"]["group"] == "Fixkosten"
    # Two accounts with the same last part get the last two parts as their label.
    assert by_account["Expenses:Kinder:Betreuung"]["label"] == "Kinder Betreuung"
    assert by_account["Expenses:Auto:Betreuung"]["label"] == "Auto Betreuung"
    assert by_account["Expenses:Wohnen:Energie"]["label"] == "Energie"


def test_opening_balance_and_overdraft_limit(write_book):
    path = write_book(household())
    book = run(path).book
    # 2025: 1.000 + 12 × (2.000 − 900 − 300) = 10.600.
    assert book["openingBalance"] == 10600.0
    assert book["overdraftLimit"] == 0.0
    assert run(path, overdraft=Decimal("1500")).book["overdraftLimit"] == -1500.0

    with_limit = household().replace("open Assets:Bank:Giro EUR\n", 'open Assets:Bank:Giro EUR\n  rahmen: 2000\n')
    assert run(write_book(with_limit), overdraft=Decimal("1500")).book["overdraftLimit"] == -2000.0


def test_opening_entry_of_the_year_counts_into_the_opening_balance(write_book):
    text = (
        ACCOUNTS
        + "2024-01-01 open Equity:Privat:Entnahmen\n"
        + txn("2026-02-01", "Eröffnung", "Equity:Opening-Balances", "-750.00")
        + txn("2026-02-03", "Hausverwaltung", "Expenses:Wohnen:Miete", "950.00")
        + txn("2026-02-10", "Privatentnahme", "Equity:Privat:Entnahmen", "100.00")
    )
    result = run(write_book(text))
    assert result.book["openingBalance"] == 750.0
    # An Equity posting after the first other transaction is a transaction of a category.
    assert [(item["payee"], item["amount"]) for item in result.book["transactions"]] == [
        ("Hausverwaltung", 950.0), ("Privatentnahme", 100.0),
    ]
    assert category(result.book, "Equity:Privat:Entnahmen")["group"] == "Sparen und Kredit"
    assert any("opening entry" in note for note in result.notes)


def test_posting_in_another_currency_is_left_out(write_book):
    extra = (
        "2024-01-01 open Assets:Depot USD\n"
        '2026-03-03 * "Broker" ""\n  Assets:Depot  100.00 USD\n  Assets:Bank:Giro  -100.00 USD\n\n'
    )
    result = run(write_book(household(extra)))
    assert all(item["account"] != "Assets:Depot" for item in result.book["categories"])
    assert any("USD" in note and "does not convert" in note for note in result.notes)


def test_today_defaults_to_the_last_transaction_of_the_bank_account(write_book):
    text = ACCOUNTS + txn("2025-03-03", "Hausverwaltung", "Expenses:Wohnen:Miete", "900.00") + txn(
        "2025-04-07", "Hausverwaltung", "Expenses:Wohnen:Miete", "900.00"
    )
    book = run(write_book(text), today=None, current=dt.date(2026, 12, 13)).book
    assert (book["year"], book["today"]) == (2025, "2025-04-07")


def test_past_year_keeps_today_after_the_year(write_book):
    """Each month of a past year is complete: today is not in the year."""
    book = run(write_book(household()), today=None, year=2025).book
    assert book["year"] == 2025
    assert book["today"] > "2025-12-31"
    dates = [item["date"] for item in book["transactions"]]
    assert dates[0] == "2025-01-03" and dates[-1] == "2025-12-28"


def test_sub_account_of_the_bank_account_is_not_the_bank_account(write_book):
    extra = "2024-01-01 open Assets:Bank:Giro:Unterkonto EUR\n" + txn(
        "2026-05-05", "Unterkonto", "Assets:Bank:Giro:Unterkonto", "200.00"
    )
    book = run(write_book(household(extra))).book
    assert category(book, "Assets:Bank:Giro:Unterkonto")["label"] == "Unterkonto"
    assert all(item["account"] != BANK for item in book["categories"])


def test_later_schedule_replaces_the_earlier_schedule(write_book):
    later = '2026-06-03 custom "schedule" Expenses:Wohnen:Miete 990.00 EUR\n  payee: "Hausverwaltung"\n'
    schedules = run(write_book(household(SCHEDULES + later))).book["schedules"]
    rent = [item for item in schedules if item["account"] == "Expenses:Wohnen:Miete"]
    assert [item["amount"] for item in rent] == [990.0]
    assert len(schedules) == 3


def test_unknown_bank_account_is_an_error(write_book):
    with pytest.raises(reportbook.ReportBookError, match="Assets:Bank:Andere"):
        reportbook.build(write_book(household()), "Assets:Bank:Andere", today=TODAY)


# ---- the default bank account -------------------------------------------------


def test_the_default_bank_account_has_the_most_transactions_of_the_year(write_book):
    """Assets:Sparkonto has 11 transactions in 2026, Assets:Bank:Giro has each transaction."""
    result = run(write_book(household()), bank="")
    assert result.model.account == BANK
    assert any(BANK in note and "most transactions" in note for note in result.notes)
    assert result.book == run(write_book(household())).book


def test_the_default_bank_account_follows_the_year(write_book):
    extra = "2024-01-01 open Assets:Bank:Alt EUR\n" + monthly(
        2024, range(1, 4), 5, "Supermarkt Nord", "Expenses:Lebensmittel", "50.00", bank="Assets:Bank:Alt")
    path = write_book(household(extra))
    assert run(path, bank="", today=None, year=2024).model.account == "Assets:Bank:Alt"
    assert run(path, bank="", today=None).model.account == BANK
    # 2023 has no transaction: the account with the most transactions of all years.
    assert run(path, bank="", today=None, year=2023).model.account == BANK


def test_the_default_bank_account_does_not_count_a_transaction_after_the_current_date(write_book):
    """Assets:Sparkonto has 7 planned transactions after the current date, Giro has 3 booked ones."""
    text = (ACCOUNTS + monthly(2026, range(1, 4), 3, "Hausverwaltung", "Expenses:Wohnen:Miete", "950.00")
            + monthly(2026, range(6, 13), 2, "Sparen", "Expenses:Freizeit", "50.00", bank="Assets:Sparkonto"))
    book = run(write_book(text), bank="", today=None, current=dt.date(2026, 4, 10)).model
    assert (book.account, book.year, book.today) == (BANK, 2026, "2026-03-03")
    assert len(book.transactions) == 3


def test_the_default_bank_account_stays_at_the_start_of_a_year(write_book):
    """Giro has 12 transactions in 2025. A different account has the one transaction of 2026."""
    text = (ACCOUNTS + monthly(2025, range(1, 13), 3, "Hausverwaltung", "Expenses:Wohnen:Miete", "900.00")
            + txn("2026-01-05", "Sparen", "Expenses:Freizeit", "50.00", bank="Assets:Sparkonto"))
    book = run(write_book(text), bank="", today=None, current=dt.date(2026, 1, 10)).model
    assert (book.account, book.year) == (BANK, 2025)
    # With the year 2026, the account with the most transactions of 2026.
    assert run(write_book(text), bank="", today=None, year=2026,
               current=dt.date(2026, 1, 10)).model.account == "Assets:Sparkonto"


def test_the_default_bank_account_has_an_open_entry(write_book):
    text = ACCOUNTS.replace("2024-01-01 open Assets:Bank:Giro EUR\n", "") + txn(
        "2026-02-03", "Hausverwaltung", "Expenses:Wohnen:Miete", "950.00")
    with pytest.raises(reportbook.ReportBookError, match="no transaction on an Assets account"):
        reportbook.build(write_book(text))


def test_two_accounts_with_the_same_number_give_the_first_in_alphabetical_order(write_book):
    text = (ACCOUNTS + "2024-01-01 open Assets:Bank:Anderes EUR\n"
            + txn("2026-02-03", "Hausverwaltung", "Expenses:Wohnen:Miete", "950.00")
            + txn("2026-02-04", "Supermarkt Nord", "Expenses:Lebensmittel", "20.00", bank="Assets:Bank:Anderes"))
    assert run(write_book(text), bank="").model.account == "Assets:Bank:Anderes"


def test_a_book_without_a_transaction_on_an_assets_account_is_an_error(write_book):
    with pytest.raises(reportbook.ReportBookError, match="no transaction on an Assets account"):
        reportbook.build(write_book(ACCOUNTS))


def test_a_book_without_a_budget_and_without_a_schedule_gives_the_defaults(write_book):
    text = ACCOUNTS + txn("2026-02-03", "Hausverwaltung", "Expenses:Wohnen:Miete", "950.00")
    book = run(write_book(text), bank="").model
    assert book.schedules == [] and book.notes == []
    assert [category.budget for category in book.categories] == [[0.0] * 12]


# ---- the models and the tool report_book ----------------------------------------


def test_the_result_has_the_bank_account_and_null_for_a_schedule_of_each_year(write_book):
    book = run(write_book(household(SCHEDULES))).model
    assert book.account == BANK
    assert {schedule.year for schedule in book.schedules} == {None, 2026}
    # The file local.json has no bank account and no empty year.
    content = run(write_book(household(SCHEDULES))).book
    assert "account" not in content
    assert [("year" in schedule) for schedule in content["schedules"]].count(True) == 1


@pytest.fixture
def current_book(tmp_path, monkeypatch):
    """Write a text as the current book of the server."""
    def _write(text: str) -> Path:
        directory = tmp_path / "current"
        directory.mkdir(exist_ok=True)
        (directory / "main.beancount").write_text(text, encoding="utf-8")
        monkeypatch.setenv("BEANCOUNT_BOOK", str(directory))
        return directory

    return _write


def test_report_book_on_the_testbuch_names_the_account_and_a_year_with_transactions(server, isolated_home):
    server._create_demo_book("small-business", str(isolated_home / "testbuch"))
    book = server.report_book()
    assert book.account == "Assets:Bank:Geschaeftskonto"
    assert book.transactions
    assert {item.date[:4] for item in book.transactions} == {str(book.year)}
    assert dt.date.fromisoformat(book.today).year == book.year
    assert any(sum(category.budget) > 0 for category in book.categories)


def test_report_book_takes_a_year_and_an_account(server, current_book):
    current_book(contract_book())
    book = server.report_book(year=2025, account="Assets:Sparkonto")
    assert (book.account, book.year) == ("Assets:Sparkonto", 2025)
    assert book.transactions == []


def test_report_book_tells_the_cause_of_each_error(server, current_book, isolated_home):
    with pytest.raises(server.LedgerError, match="No book at"):
        server.report_book()
    current_book(ACCOUNTS)
    with pytest.raises(server.LedgerError, match="no transaction on an Assets account"):
        server.report_book()
    current_book(contract_book())
    with pytest.raises(server.LedgerError, match="no account Assets:Bank:Andere"):
        server.report_book(account="Assets:Bank:Andere")
    with pytest.raises(server.LedgerError, match="year=26"):
        server.report_book(year=26)


def test_the_contract_fixture_of_the_page_is_the_result_of_the_tool(write_book):
    """plugin/ui/src/test/report_book.json: the page reads it in localBook.test.ts (one contract)."""
    fixture = Path(__file__).resolve().parents[1] / "plugin" / "ui" / "src" / "test" / "report_book.json"
    book = reportbook.build(write_book(contract_book()), year=CONTRACT_YEAR, current=CONTRACT_CURRENT).book
    assert json.loads(fixture.read_text(encoding="utf-8")) == book.model_dump(), (
        "Run: uv run --project plugin python tests/report_books.py")
    assert any(schedule.year is None for schedule in book.schedules)
    assert any(schedule.year is not None for schedule in book.schedules)
