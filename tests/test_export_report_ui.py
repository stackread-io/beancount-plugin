"""tools/export_report_ui.py: the export of a local book for the page "Bericht" of plugin/ui.

Each book of these tests is written in the test. It has only invented payees and amounts.
"""
from __future__ import annotations

import datetime as dt
import importlib.util
import json
import subprocess
import sys
from decimal import Decimal
from pathlib import Path

import pytest

_ROOT = Path(__file__).resolve().parents[1]
_TOOL = _ROOT / "tools" / "export_report_ui.py"
_spec = importlib.util.spec_from_file_location("export_report_ui", _TOOL)
tool = importlib.util.module_from_spec(_spec)
sys.modules[_spec.name] = tool  # dataclasses read the module of a class from sys.modules
_spec.loader.exec_module(tool)

BANK = "Assets:Bank:Giro"
TODAY = dt.date(2026, 11, 18)

ACCOUNTS = """\
option "title" "Haushalt Beispiel"
option "operating_currency" "EUR"

2024-01-01 open Assets:Bank:Giro EUR
2024-01-01 open Assets:Sparkonto EUR
2024-01-01 open Equity:Opening-Balances
2024-01-01 open Income:Gehalt
2024-01-01 open Expenses:Wohnen:Miete
2024-01-01 open Expenses:Wohnen:Energie:Strom
2024-01-01 open Expenses:Lebensmittel
2024-01-01 open Expenses:Freizeit
2024-01-01 open Expenses:Reisen
2024-01-01 open Expenses:Rounding
"""


def txn(date: str, payee: str, account: str, amount: str, bank: str = BANK) -> str:
    """One payment from the bank account to `account`. A negative amount is money that comes in."""
    return f'{date} * "{payee}" ""\n  {account}  {amount} EUR\n  {bank}\n\n'


def monthly(year: int, months, day: int, payee: str, account: str, amount: str) -> str:
    return "".join(txn(f"{year}-{month:02d}-{day:02d}", payee, account, amount) for month in months)


def household(extra: str = "") -> str:
    """A book with the years 2025 and 2026, booked until 18 November 2026."""
    return (
        ACCOUNTS
        + txn("2025-01-01", "Eröffnung", "Equity:Opening-Balances", "-1000.00")
        + monthly(2025, range(1, 13), 28, "Arbeitgeber GmbH", "Income:Gehalt", "-2000.00")
        + monthly(2025, range(1, 13), 3, "Hausverwaltung", "Expenses:Wohnen:Miete", "900.00")
        + monthly(2025, range(1, 13), 12, "Supermarkt Nord", "Expenses:Lebensmittel", "300.00")
        + monthly(2026, range(1, 11), 28, "Arbeitgeber GmbH", "Income:Gehalt", "-2100.00")
        + monthly(2026, range(1, 12), 3, "Hausverwaltung", "Expenses:Wohnen:Miete", "950.00")
        + monthly(2026, range(1, 12), 20, "Stadtwerke", "Expenses:Wohnen:Energie:Strom", "80.00")
        + monthly(2026, range(1, 12), 12, "Supermarkt Nord", "Expenses:Lebensmittel", "310.00")
        + txn("2026-10-17", "Supermarkt Nord", "Expenses:Lebensmittel", "45.50")
        + monthly(2026, range(1, 12), 2, "Sparkonto", "Assets:Sparkonto", "200.00")
        + txn("2026-11-18", "Kino", "Expenses:Freizeit", "24.00")
        + txn("2026-11-25", "Gasthaus", "Expenses:Freizeit", "60.00")
        + extra
    )


PLAN = """\
2026-01-01 custom "plan" Expenses:Lebensmittel "2026-03" 400 EUR
2026-01-01 custom "plan" Expenses:Lebensmittel "2026-04" 420.50 EUR
2026-01-01 custom "plan" Expenses:Lebensmittel "2026-04" 10 EUR
2026-01-01 custom "plan" Expenses:Wohnen:Energie:Strom "2026-01" 85 EUR
2026-01-01 custom "plan" Income:Gehalt "2026-01" 2100 EUR
2025-01-01 custom "plan" Expenses:Freizeit "2025-05" 99 EUR
2026-01-01 custom "plan" Expenses:Reisen "2026-13" 50 EUR
"""

SCHEDULES = """\
2026-01-03 custom "schedule" Expenses:Wohnen:Miete 950.00 EUR
  payee: "Hausverwaltung"
2026-01-01 custom "schedule" Expenses:Reisen 600 EUR
  payee: "Reisebüro"
  day: 15
  months: "7"
  year: 2026
2026-01-01 custom "schedule" Expenses:Wohnen:Energie:Strom 240 EUR
  tag: 20
  monate: "1,4,7,10"
"""

NOTES = """\
2026-10-31 custom "variance-note" Expenses:Lebensmittel "2026-10" "Familienfeier mit 20 Gästen"
2025-10-31 custom "variance-note" Expenses:Lebensmittel "2025-10" "Note of another year"
"""


@pytest.fixture
def write_book(tmp_path):
    def _write(text: str) -> Path:
        path = tmp_path / "book" / "main.beancount"
        path.parent.mkdir(exist_ok=True)
        path.write_text(text, encoding="utf-8")
        return path

    return _write


def run(path: Path, **options):
    options.setdefault("today", TODAY)
    return tool.export(path, BANK, **options)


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
    book = tool.export(write_book(text), BANK).book
    assert (book["year"], book["today"]) == (2025, "2025-04-07")


def test_past_year_keeps_today_after_the_year(write_book):
    """Each month of a past year is complete: today is not in the year."""
    book = tool.export(write_book(household()), BANK, year=2025).book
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
    with pytest.raises(tool.ExportError, match="Assets:Bank:Andere"):
        tool.export(write_book(household()), "Assets:Bank:Andere", today=TODAY)


# ---- JSON shape and the file ------------------------------------------------


def test_json_shape_is_the_type_book(write_book, tmp_path):
    """The keys and the value types of plugin/ui/src/report/types.ts."""
    out = tmp_path / "out" / "local.json"
    code = tool.main([str(write_book(household(PLAN + SCHEDULES + NOTES))), "--account", BANK,
                      "--today", "2026-11-18", "--out", str(out)])
    assert code == 0
    book = json.loads(out.read_text(encoding="utf-8"))
    assert list(book) == ["year", "today", "openingBalance", "overdraftLimit", "categories", "transactions",
                          "schedules", "notes"]
    assert isinstance(book["year"], int)
    assert dt.date.fromisoformat(book["today"]) == TODAY
    assert isinstance(book["openingBalance"], float) and isinstance(book["overdraftLimit"], float)
    assert book["overdraftLimit"] <= 0
    for item in book["categories"]:
        assert set(item) == {"account", "label", "kind", "group", "budget"}
        assert item["kind"] in ("income", "expense")
        assert item["group"] in ("Einnahmen", "Fixkosten", "Variabel", "Sparen und Kredit")
        assert (item["group"] == "Einnahmen") == (item["kind"] == "income")
        assert len(item["budget"]) == 12 and all(value >= 0 for value in item["budget"])
    accounts = {item["account"] for item in book["categories"]}
    for item in book["transactions"]:
        assert set(item) == {"date", "account", "payee", "amount"}
        assert dt.date.fromisoformat(item["date"]).year == 2026
        assert item["account"] in accounts
        assert isinstance(item["amount"], float)
    for item in book["schedules"]:
        assert set(item) - {"year"} == {"account", "payee", "amount", "day", "months"}
        assert item["account"] in accounts and item["amount"] > 0
        assert 1 <= item["day"] <= 31 and all(1 <= month <= 12 for month in item["months"])
    for item in book["notes"]:
        assert set(item) == {"account", "month", "text"}
    # The file keeps umlauts as text.
    assert "Reisebüro" in out.read_text(encoding="utf-8")


def test_git_ignores_the_default_output_file():
    """`git status --short --ignored` shows plugin/ui/src/data/local.json as ignored after an export."""
    assert tool.DEFAULT_OUT == _ROOT / "plugin" / "ui" / "src" / "data" / "local.json"
    ignored = subprocess.run(["git", "-C", str(_ROOT), "check-ignore", "-q", str(tool.DEFAULT_OUT)])
    assert ignored.returncode == 0
    assert tool.git_ignores(tool.DEFAULT_OUT)


def test_refuses_an_output_file_that_git_does_not_ignore(write_book, capsys):
    out = _ROOT / "tests" / "local.json"
    code = tool.main([str(write_book(household())), "--account", BANK, "--today", "2026-11-18", "--out", str(out)])
    assert code == 1
    assert not out.exists()
    assert "git does not ignore this file" in capsys.readouterr().err


def test_missing_book_file_is_an_error(tmp_path, capsys):
    code = tool.main([str(tmp_path / "none.beancount"), "--account", BANK])
    assert code == 1
    assert "does not exist" in capsys.readouterr().err
