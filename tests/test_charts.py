"""Starter charts of accounts: de-AT, en and one for each target group."""
from __future__ import annotations

import pytest

from beancount_mcp import charts
from beancount_mcp.ledger import LedgerError


@pytest.mark.parametrize("language", charts.LANGUAGES)
def test_a_chart_opens_in_a_new_book(book, language):
    text = book.starter_chart(language, "EUR")
    assert book.open_accounts(text).startswith("Committed")


@pytest.mark.parametrize("chart", list(charts.CHARTS))
def test_bank_accounts_are_pinned_and_categories_are_not(chart):
    lines = charts._render(chart, "CHF", frozenset()).splitlines()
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


# ------------------------------------------------------- target groups ------
def test_small_business_chart_opens_in_a_new_book(book):
    text = book.starter_chart(target_group="small-business", currency="EUR")
    assert book.open_accounts(text).startswith("Committed")
    # Each account is open now, so a second call leaves each one out.
    assert book.starter_chart(target_group="small-business", currency="EUR") == ""


def test_small_business_chart_is_an_einnahmen_ausgaben_rechnung():
    text = charts.render_for_target_group("small-business", "EUR")
    for account in (
        "Assets:Bank:Geschaeftskonto",
        "Income:Leistungen",
        "Expenses:Sozialversicherung:SVS",
        "Expenses:Abschreibung:GWG",
        "Equity:Privat:Entnahmen",
    ):
        assert f" {account}" in text
    # Kleinunternehmerregelung: no Vorsteuer; only the reverse charge.
    assert "Vorsteuer" not in text
    assert [line for line in text.splitlines() if "Umsatzsteuer" in line] == [
        "1970-01-01 open Liabilities:Finanzamt:Umsatzsteuer-Reverse-Charge EUR"
    ]


def test_private_is_the_de_at_household_chart(book):
    assert book.starter_chart(target_group="private") == book.starter_chart("de-AT", "EUR")


@pytest.mark.parametrize("target_group", ["project-manager", "freelancer"])
def test_a_target_group_without_a_chart_is_refused(book, target_group):
    with pytest.raises(LedgerError, match="small-business, private") as info:
        book.starter_chart(target_group=target_group)
    assert target_group in str(info.value) and "open_accounts" in str(info.value)


def test_calls_without_target_group_are_unchanged(book):
    assert book.starter_chart() == charts.render("de-AT", "EUR")
    assert book.starter_chart("en", "USD") == charts.render("en", "USD")
