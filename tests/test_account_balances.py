"""The balances of the accounts for the page of a plan draft (ticket #191, spec #134)."""
from datetime import date
from decimal import Decimal

import pytest

from beancount_mcp import account_balances
from beancount_mcp.ledger import Ledger

import gitbook

OPEN = """\
2020-01-01 open Assets:Bank:Giro EUR
2020-01-01 open Assets:Sparkonto EUR
2020-01-01 open Assets:Reise:Konto USD
2020-01-01 open Assets:Leer EUR
2020-01-01 open Assets:Alt EUR
2020-01-01 open Assets:Firma:Konto EUR
2020-01-01 open Liabilities:Kredit EUR
2020-01-01 open Liabilities:Karte:Konto EUR
2020-01-01 open Expenses:Miete
2020-01-01 open Income:Gehalt
2020-01-01 open Equity:Anfang"""

BOOKED = """\
2026-01-01 * "Anfang"
  Assets:Bank:Giro       1000.00 EUR
  Assets:Sparkonto        500.00 EUR
  Assets:Reise:Konto      200.00 USD
  Assets:Alt               10.00 EUR
  Assets:Firma:Konto       70.00 EUR
  Liabilities:Kredit    -7400.00 EUR
  Liabilities:Karte:Konto -260.50 EUR
  Equity:Anfang
2026-02-01 * "Miete"
  Expenses:Miete          900.00 EUR
  Assets:Bank:Giro
2026-02-02 * "Alt leeren"
  Assets:Alt              -10.00 EUR
  Assets:Bank:Giro
2026-12-20 * "Gehalt nach dem Stichtag"
  Assets:Bank:Giro       2500.00 EUR
  Income:Gehalt"""

TODAY = date(2026, 12, 13)


@pytest.fixture
def root(book, isolated_home):
    assert book.open_accounts(OPEN).startswith("Committed")
    assert book.add_transactions(BOOKED).startswith("Committed")
    assert book.add_directives("2026-03-01 close Assets:Alt").startswith("Committed")
    return isolated_home / ".beancount" / "main"


def test_each_open_asset_and_liability_account_has_its_balance_of_today(root):
    result = account_balances.list_balances(Ledger(root), TODAY)
    assert (result.as_of, result.currency) == ("2026-12-13", "EUR")
    assert [(a.account, a.kind, a.balance) for a in result.accounts] == [
        ("Assets:Bank:Giro", "asset", Decimal("110.00")),
        ("Assets:Firma:Konto", "asset", Decimal("70.00")),
        ("Assets:Leer", "asset", Decimal("0.00")),
        ("Assets:Sparkonto", "asset", Decimal("500.00")),
        # The sign of the book: a debt is below 0.
        ("Liabilities:Karte:Konto", "liability", Decimal("-260.50")),
        ("Liabilities:Kredit", "liability", Decimal("-7400.00")),
    ]


def test_an_account_in_a_different_currency_and_a_closed_account_are_not_listed(root):
    accounts = {a.account for a in account_balances.list_balances(Ledger(root), TODAY).accounts}
    assert "Assets:Reise:Konto" not in accounts  # only USD: the page does not convert
    assert "Assets:Alt" not in accounts  # closed
    assert not accounts & {"Expenses:Miete", "Income:Gehalt", "Equity:Anfang"}


def test_two_accounts_with_the_same_last_part_get_a_longer_name(root):
    names = {a.account: a.name for a in account_balances.list_balances(Ledger(root), TODAY).accounts}
    assert names["Assets:Bank:Giro"] == "Giro"
    assert names["Assets:Firma:Konto"] == "Firma Konto"
    assert names["Liabilities:Karte:Konto"] == "Karte Konto"


def test_the_server_tool_returns_the_model_and_writes_nothing(book, root):
    head = gitbook.head(root)
    result = book.account_balances()
    assert isinstance(result, account_balances.AccountBalances)
    assert {a.account for a in result.accounts} >= {"Assets:Bank:Giro", "Liabilities:Kredit"}
    assert gitbook.head(root) == head and gitbook.is_clean(root)
