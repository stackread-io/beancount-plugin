"""Books for the tests of the report: tests/test_report_book.py and tests/test_export_report_ui.py.

Each book is written here. It has only invented payees and amounts.
"""
from __future__ import annotations

import datetime as dt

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


def monthly(year: int, months, day: int, payee: str, account: str, amount: str, bank: str = BANK) -> str:
    return "".join(txn(f"{year}-{month:02d}-{day:02d}", payee, account, amount, bank) for month in months)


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


# The result of the tool `report_book` for this book is the contract fixture of the page:
# plugin/ui/src/test/report_book.json. tests/test_report_book.py compares the file with the
# tool. plugin/ui/src/report/localBook.test.ts reads the file with the reader of the page.
CONTRACT_YEAR = 2026
CONTRACT_CURRENT = dt.date(2026, 12, 13)


def contract_book() -> str:
    return household(PLAN + SCHEDULES + NOTES)


if __name__ == "__main__":
    # Write the contract fixture again after a change of the models of reportbook.py:
    #     uv run --project plugin python tests/report_books.py
    import json
    import tempfile
    from pathlib import Path

    from beancount_mcp import reportbook

    out = Path(__file__).resolve().parents[1] / "plugin" / "ui" / "src" / "test" / "report_book.json"
    with tempfile.TemporaryDirectory() as directory:
        main = Path(directory) / "main.beancount"
        main.write_text(contract_book(), encoding="utf-8")
        book = reportbook.build(main, year=CONTRACT_YEAR, current=CONTRACT_CURRENT).book
    out.write_text(json.dumps(book.model_dump(), ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print(f"Wrote {out}")
