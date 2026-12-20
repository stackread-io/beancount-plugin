"""Starter charts of accounts: the household charts de-AT and en."""
from __future__ import annotations

import pytest

from beancount_mcp import charts
from beancount_mcp.ledger import LedgerError


@pytest.mark.parametrize("language", charts.LANGUAGES)
def test_a_chart_opens_in_a_new_book(book, language):
    text = book.starter_chart(language, "EUR")
    assert book.open_accounts(text).startswith("Committed")


@pytest.mark.parametrize("language", charts.LANGUAGES)
def test_bank_accounts_are_pinned_and_categories_are_not(language):
    lines = charts.render(language, "CHF").splitlines()
    opens = [line for line in lines if " open " in line]
    for line in opens:
        account = line.split()[2]
        pinned = line.endswith(" CHF")
        assert pinned == account.startswith(("Assets:Bank", "Liabilities")), line


def test_de_at_has_the_household_terms():
    text = charts.render("de-AT", "EUR")
    for account in (
        "Assets:Vorsorge:Abfertigung",
        "Expenses:Kinder:Sparen",
        "Expenses:Finanzen:Kreditzinsen",
        "Liabilities:Bank:Kredit",
        "Income:Gehalt:Sonderzahlungen",
        "Expenses:Wohnen:Energie:Strom",
    ):
        assert f" {account}" in text


def test_unknown_language_and_bad_currency_are_refused(server):
    with pytest.raises(ValueError, match="de-AT"):
        charts.render("fr", "EUR")
    with pytest.raises(ValueError, match="currency"):
        charts.render("en", "eur")


def test_skip_accounts_already_open():
    text = charts.render("en", "EUR", skip={"Assets:Bank:Checking"})
    assert "Assets:Bank:Checking" not in text


def test_starter_chart_leaves_out_accounts_already_open(book):
    book.open_accounts("2020-01-01 open Assets:Bank:Giro EUR")
    text = book.starter_chart("de-AT", "EUR")
    assert "Assets:Bank:Giro" not in text and "Assets:Bank:Sparkonto" in text


def test_the_default_is_the_de_at_household_chart(book):
    assert book.starter_chart() == charts.render("de-AT", "EUR")
    assert book.starter_chart(currency="USD") == charts.render("de-AT", "USD")
    assert book.starter_chart("en", "USD") == charts.render("en", "USD")


def test_starter_chart_refuses_an_unknown_language(book):
    with pytest.raises(LedgerError, match="de-AT, en"):
        book.starter_chart("fr")
