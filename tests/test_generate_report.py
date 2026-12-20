"""The tool `generate_report`: the Excel workbook of the book (spec #71, Q13).

The HTML format is gone. The page "Bericht" in the browser (`open_ui`) replaces it.
"""
from __future__ import annotations

from pathlib import Path

import pytest
from openpyxl import load_workbook

OPEN = """2026-01-01 open Assets:Bank:Giro EUR
2026-01-01 open Income:Gehalt EUR
2026-01-01 open Expenses:Lebensmittel EUR
"""

TRANSACTIONS = """2026-02-01 * "Arbeitgeber" "Gehalt"
  Assets:Bank:Giro   2000.00 EUR
  Income:Gehalt     -2000.00 EUR

2026-02-03 ! "BILLA" "Einkauf"
  Expenses:Lebensmittel   45.50 EUR
  Assets:Bank:Giro       -45.50 EUR
"""


@pytest.fixture
def filled(book):
    book.open_accounts(OPEN)
    book.add_transactions(TRANSACTIONS)
    return book


def rows(sheet) -> dict:
    """The value of the last column for each label in column A."""
    return {row[0]: row[-1] for row in sheet.iter_rows(min_row=5, values_only=True) if row[0]}


def test_xlsx_writes_the_workbook_with_the_figures_of_the_book(filled):
    answer = filled.generate_report("xlsx", "2026-12-31")
    path = Path(answer.removeprefix("Report written to "))
    assert path.name == "report-2026-12-31.xlsx" and path.parent.name == "reports"
    workbook = load_workbook(path)
    assert workbook.sheetnames == ["Balance sheet", "Income statement", "Transactions", "To check"]
    balance = rows(workbook["Balance sheet"])
    assert balance["Assets:Bank:Giro"] == 1954.50
    assert balance["Total assets"] == 1954.50
    assert balance["Total liabilities and equity"] == 1954.50
    income = workbook["Income statement"]
    figures = {row[0]: row[1] for row in income.iter_rows(min_row=5, values_only=True) if row[0]}
    assert figures["Total income"] == 2000.00
    assert figures["Total expenses"] == 45.50
    assert figures["Profit for the period"] == 1954.50
    assert workbook["Transactions"].max_row == 4 + 4  # 4 postings under the header row
    check = list(workbook["To check"].iter_rows(min_row=5, values_only=True))
    assert [row[1] for row in check] == ["BILLA"]


def test_xlsx_is_the_default_and_excel_is_a_second_name(filled):
    assert filled.generate_report().endswith("report-latest.xlsx")
    assert filled.generate_report("Excel").endswith("report-latest.xlsx")


@pytest.mark.parametrize("name", ["html", "HTML", "htm"])
def test_html_gives_an_error_that_names_open_ui_and_xlsx(filled, name):
    with pytest.raises(filled.LedgerError) as error:
        filled.generate_report(name)
    assert "open_ui" in str(error.value) and "xlsx" in str(error.value)
    assert not (filled._book().root / "reports").exists()  # the tool wrote no file


def test_an_unknown_format_gives_an_error_that_names_open_ui_and_xlsx(filled):
    with pytest.raises(filled.LedgerError, match="'pdf' does not exist") as error:
        filled.generate_report("pdf")
    assert "open_ui" in str(error.value) and "xlsx" in str(error.value)


def test_no_module_of_the_server_has_the_html_report():
    from beancount_mcp import reporting

    assert not hasattr(reporting, "generate_html") and not hasattr(reporting, "render_html")


FORMULA_TEXT = """2026-03-01 ! "=1+1" "@SUM(A1)"
  Expenses:Lebensmittel   10.00 EUR
  Assets:Bank:Giro       -10.00 EUR

2026-03-02 * "+HYPERLINK(1)" "-2+3"
  Expenses:Lebensmittel   5.00 EUR
  Assets:Bank:Giro       -5.00 EUR
"""


def test_xlsx_writes_book_text_that_looks_like_a_formula_as_text(filled):
    filled.add_transactions(FORMULA_TEXT)
    path = Path(filled.generate_report("xlsx", "2026-12-31").removeprefix("Report written to "))
    workbook = load_workbook(path)
    cells = [cell for sheet in workbook.worksheets for row in sheet.iter_rows() for cell in row
             if cell.value is not None]
    assert [cell.coordinate for cell in cells if cell.data_type == "f"] == []
    texts = {cell.value: cell.data_type for cell in cells if isinstance(cell.value, str)}
    for value in ("=1+1", "@SUM(A1)", "+HYPERLINK(1)", "-2+3"):
        assert texts[value] == "s", value
    check = list(workbook["To check"].iter_rows(min_row=5, values_only=True))
    assert check[1][1:3] == ("=1+1", "@SUM(A1)")
