"""The read tool list_transactions: the transactions of the book as data."""
from __future__ import annotations

import pytest

from beancount_mcp.ledger import LedgerError

OPEN = """\
2020-01-01 open Assets:Giro EUR
2020-01-01 open Assets:Savings EUR
2020-01-01 open Assets:Travel USD
2020-01-01 open Expenses:Food
2020-01-01 open Expenses:Household
2020-01-01 open Income:Salary"""

TRANSACTIONS = """\
2026-10-05 * "Supermarkt Nord" "Wocheneinkauf" #haushalt #bar
  Expenses:Food       64.37 EUR
  Assets:Giro        -64.37 EUR

2026-11-02 ! "Unbekannt"
  Expenses:Household  12.00 EUR
  Assets:Giro

2026-12-01 * "Sparen"
  Assets:Savings     100.00 EUR
  Assets:Giro       -100.00 EUR

2026-12-03 * "Diner" "Lunch"
  Expenses:Food       20.00 USD
  Assets:Travel      -20.00 USD"""


@pytest.fixture
def filled(book):
    assert book.open_accounts(OPEN).startswith("Committed")
    assert book.add_transactions(TRANSACTIONS).startswith("Committed")
    return book


def listed(book, **arguments) -> list[dict]:
    return book.list_transactions(**arguments).model_dump()["transactions"]


def test_the_testbuch_has_the_count_of_run_query(server, isolated_home):
    server._create_demo_book("small-business", str(isolated_home / "testbuch"))
    result = server.list_transactions()
    rows = server._require(server._book()).query("SELECT DISTINCT id")
    assert len(result.transactions) == len(rows) > 0
    assert result.operating_currency == "EUR"


def test_a_transaction_has_its_values_and_its_postings(filled):
    first = listed(filled)[0]
    assert first["date"] == "2026-10-05"
    assert first["flag"] == "*"
    assert first["payee"] == "Supermarkt Nord"
    assert first["narration"] == "Wocheneinkauf"
    assert first["tags"] == ["bar", "haushalt"]
    assert first["postings"] == [
        {"account": "Expenses:Food", "amount": "64.37", "currency": "EUR"},
        {"account": "Assets:Giro", "amount": "-64.37", "currency": "EUR"},
    ]


def test_where_is_relative_to_the_directory_of_the_book(filled, isolated_home):
    for transaction in listed(filled):
        file, line = transaction["where"].rsplit(":", 1)
        assert not file.startswith("/") and str(isolated_home) not in file
        assert (isolated_home / ".beancount" / "main" / file).is_file()
        assert int(line) > 0


def test_a_transaction_with_only_a_narration_has_an_empty_payee(filled):
    second = listed(filled)[1]
    assert (second["flag"], second["payee"], second["narration"]) == ("!", "", "Unbekannt")
    # Beancount computes the amount that the book leaves out.
    assert second["postings"][1] == {"account": "Assets:Giro", "amount": "-12.00", "currency": "EUR"}


def test_a_posting_keeps_its_currency(filled):
    last = listed(filled)[-1]
    assert {posting["currency"] for posting in last["postings"]} == {"USD"}


def test_without_arguments_the_tool_gives_all_transactions_in_date_order(filled):
    dates = [transaction["date"] for transaction in listed(filled)]
    assert dates == ["2026-10-05", "2026-11-02", "2026-12-01", "2026-12-03"]


def test_the_period_includes_both_days(filled):
    dates = [t["date"] for t in listed(filled, date_from="2026-11-02", date_to="2026-12-01")]
    assert dates == ["2026-11-02", "2026-12-01"]
    assert [t["date"] for t in listed(filled, date_from="2026-12-02")] == ["2026-12-03"]
    assert [t["date"] for t in listed(filled, date_to="2026-10-05")] == ["2026-10-05"]


def test_an_id_stays_the_same_between_loads_and_after_a_change_of_the_book(filled):
    before = {t["id"]: t["date"] for t in listed(filled)}
    assert len(before) == 4
    assert {t["id"]: t["date"] for t in listed(filled)} == before
    assert filled.add_transactions(
        '2026-09-01 * "Bäckerei"\n  Expenses:Food  3.20 EUR\n  Assets:Giro'
    ).startswith("Committed")
    after = {t["id"]: t["date"] for t in listed(filled)}
    assert before.items() <= after.items() and len(after) == 5


def test_an_id_does_not_depend_on_the_period(filled):
    ids = {t["id"] for t in listed(filled)}
    assert {t["id"] for t in listed(filled, date_from="2026-12-01")} <= ids


def test_two_equal_transactions_get_different_ids(filled):
    twin = '2026-12-10 * "Kiosk"\n  Expenses:Food  2.00 EUR\n  Assets:Giro'
    assert filled.add_transactions(twin + "\n\n" + twin).startswith("Committed")
    ids = [t["id"] for t in listed(filled) if t["narration"] == "Kiosk"]
    assert len(ids) == 2 and ids[1] == ids[0] + "-2"


def test_a_book_without_transactions_gives_an_empty_list(book):
    result = book.list_transactions()
    assert result.transactions == [] and result.operating_currency == "EUR"


@pytest.mark.parametrize("arguments", [
    {"date_from": "01.12.2026"}, {"date_to": "2026-13-01"},
    {"date_from": "2026-12-02", "date_to": "2026-12-01"},
])
def test_a_wrong_period_is_an_error_that_tells_the_repair(filled, arguments):
    with pytest.raises(LedgerError, match="date"):
        filled.list_transactions(**arguments)


def test_without_a_book_the_tool_tells_to_create_one(server):
    with pytest.raises(LedgerError, match="No book"):
        server.list_transactions()
