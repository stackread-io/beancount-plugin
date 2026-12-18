"""The tool `list_schedules` (spec #136, ticket #224).

The page "Daueraufträge" of plugin/ui reads the schedules of the book with it. The books are in
tests/report_books.py.
"""
from __future__ import annotations

import datetime as dt
from pathlib import Path

import pytest

from beancount_mcp import schedules
from report_books import ACCOUNTS, SCHEDULES, household

CURRENT = dt.date(2026, 12, 13)


@pytest.fixture
def write_book(tmp_path):
    def _write(text: str) -> Path:
        path = tmp_path / "book" / "main.beancount"
        path.parent.mkdir(exist_ok=True)
        path.write_text(text, encoding="utf-8")
        return path

    return _write


def test_schedules_of_the_book_have_the_source_book(write_book):
    result = schedules.listing(write_book(household(SCHEDULES)), current=CURRENT)
    assert result.today == "2026-11-25"
    by_payee = {item.payee: item for item in result.schedules}
    assert sorted(by_payee) == ["Energie", "Hausverwaltung", "Reisebüro"]
    assert {item.source for item in result.schedules} == {"book"}
    travel = by_payee["Reisebüro"]
    assert (travel.account, travel.amount, travel.day, travel.months, travel.year) == (
        "Expenses:Reisen", 600.0, 15, [7], 2026)
    assert by_payee["Hausverwaltung"].year is None
    # Only the transactions of the accounts of the schedules, from 1 January of the year of today.
    accounts = {item.account for item in result.transactions}
    assert accounts == {"Expenses:Wohnen:Miete", "Expenses:Wohnen:Energie"}
    assert min(item.date for item in result.transactions) >= "2026-01-01"
    assert max(item.date for item in result.transactions) <= result.today


def test_a_book_without_schedules_gives_the_found_monthly_payments(write_book):
    result = schedules.listing(write_book(household()), current=CURRENT)
    assert result.schedules, "the book has monthly payments in the last 4 complete months"
    assert {item.source for item in result.schedules} == {"found"}
    assert all(item.months == list(range(1, 13)) and item.year is None for item in result.schedules)
    assert ("Expenses:Wohnen:Miete", "Hausverwaltung") in {(item.account, item.payee) for item in result.schedules}


def test_a_book_without_a_bank_transaction_gives_its_schedules_without_transactions(write_book):
    result = schedules.listing(write_book(ACCOUNTS + SCHEDULES), current=CURRENT)
    assert result.today == "2026-12-13"
    assert [item.source for item in result.schedules] == ["book"] * 3
    assert result.transactions == []


def test_list_schedules_is_a_tool_of_the_browser_page(server):
    assert server.list_schedules in server.HTTP_TOOLS


def test_list_schedules_reads_the_book_of_the_plugin(book):
    result = book.list_schedules()
    assert result.schedules == []
    assert result.transactions == []
