"""Import proposals are categorised by rules first, then by the book's history.

Overrides at commit still win. The summary says per payee where its account
came from, and counts the rows per source.
"""
from __future__ import annotations

import json

from beancount_mcp import rules
from beancount_mcp.ledger import Ledger
from test_smoke import EMPLOYER, SHOP, STATEMENT

OPEN = """\
2020-01-01 open Assets:Giro EUR
2020-01-01 open Expenses:Food
2020-01-01 open Expenses:Household
2020-01-01 open Expenses:Bakery
2020-01-01 open Income:Salary"""


def history_txn(date: str, account: str, iban: str = SHOP) -> str:
    return (
        f'{date} * "Shop GmbH" "Einkauf"\n'
        f'  counterparty-iban: "{iban}"\n'
        f"  Assets:Giro  -10.00 EUR\n"
        f"  {account}  10.00 EUR"
    )


def add_rules(book, isolated_home, *lines: str) -> None:
    root = isolated_home / ".beancount" / "main"
    with open(root / rules.RULES_FILE, "a") as fh:
        fh.write("".join(line + "\n" for line in lines))
    ledger = Ledger(root)
    ledger._git("add", rules.RULES_FILE)
    ledger._git("commit", "-q", "-m", "rules")


def propose(book) -> dict:
    return json.loads(book.propose_transactions(content=STATEMENT, account="Assets:Giro"))


def payees(summary) -> dict:
    return {p["payee"]: p for p in summary["payees"]}


def commit(book, summary, overrides=None) -> dict:
    return json.loads(book.commit_proposal(
        summary["proposal_id"], json.dumps(overrides or {}), open_new_accounts=True,
    ))


def setup(book, isolated_home, *history: str, rule_lines=()):
    assert book.open_accounts(OPEN).startswith("Committed")
    if history:
        assert book.add_transactions("\n\n".join(history)).startswith("Committed")
    if rule_lines:
        add_rules(book, isolated_home, *rule_lines)


def test_history_and_rules_fill_in_the_accounts(book, isolated_home):
    setup(
        book, isolated_home,
        history_txn("2026-01-05", "Expenses:Food"),
        rule_lines=['2026-01-01 custom "rule" "text" "baeckerei" Expenses:Bakery'],
    )
    summary = propose(book)
    p = payees(summary)
    assert p[SHOP]["category"] == {"account": "Expenses:Food", "source": "history", "basis": "iban", "seen": 1}
    assert p["BAECKEREI"]["category"]["account"] == "Expenses:Bakery"
    assert p["BAECKEREI"]["category"]["source"] == "rule"
    assert p["BAECKEREI"]["category"]["rule"].endswith(f"{rules.RULES_FILE}:6")
    assert p[EMPLOYER]["category"] == {"account": "Income:Unclassified", "source": "none"}
    assert summary["categorised"] == {"rule": 1, "history": 2, "ambiguous": 0, "none": 1}

    result = commit(book, summary)
    assert result["written"] == 4
    assert result["still_unclassified"] == 1
    assert result["categorised_by"] == {"rule": 1, "history": 2, "override": 0, "none": 1}
    ledger = book.get_ledger()
    assert ledger.count("Expenses:Food") == 4  # open + history + 2 imported rows
    assert ledger.count("Expenses:Bakery") == 3  # open + the rule + 1 imported row


def test_a_rule_beats_history(book, isolated_home):
    setup(
        book, isolated_home,
        history_txn("2026-01-05", "Expenses:Food"),
        rule_lines=[f'2026-01-01 custom "rule" "iban" "{SHOP}" Expenses:Household'],
    )
    category = payees(propose(book))[SHOP]["category"]
    assert category["account"] == "Expenses:Household" and category["source"] == "rule"


def test_overrides_beat_rules_and_history(book, isolated_home):
    setup(
        book, isolated_home,
        history_txn("2026-01-05", "Expenses:Food"),
        rule_lines=['2026-01-01 custom "rule" "text" "baeckerei" Expenses:Bakery'],
    )
    summary = propose(book)
    result = commit(book, summary, {"payees": {SHOP: "Expenses:Household", "BAECKEREI": "Expenses:Food"}})
    assert result["categorised_by"] == {"rule": 0, "history": 0, "override": 3, "none": 1}
    ledger = book.get_ledger()
    assert "Expenses:Household" in ledger.split("SHOP SAGT DANKE 4711")[1]


def test_ambiguous_history_is_reported_and_not_guessed(book, isolated_home):
    setup(
        book, isolated_home,
        history_txn("2026-01-05", "Expenses:Food"),
        history_txn("2026-01-06", "Expenses:Household"),
        history_txn("2026-01-07", "Expenses:Food"),
    )
    summary = propose(book)
    category = payees(summary)[SHOP]["category"]
    assert category == {
        "account": "Expenses:Unclassified", "source": "ambiguous", "basis": "iban",
        "alternatives": {"Expenses:Food": 2, "Expenses:Household": 1},
    }
    assert summary["categorised"]["ambiguous"] == 2
    assert commit(book, summary)["still_unclassified"] == 4


def test_a_broken_rule_is_named_in_the_notes(book, isolated_home):
    setup(book, isolated_home, rule_lines=['2026-01-01 custom "rule" "payee" "SHOP" Expenses:Unopened'])
    summary = propose(book)
    assert any("Expenses:Unopened" in note and "not open" in note for note in summary["notes"])
    assert payees(summary)[SHOP]["category"]["source"] == "none"


def test_a_book_without_rules_or_history_still_imports(book):
    book.open_accounts(OPEN)
    summary = propose(book)
    assert summary["categorised"] == {"rule": 0, "history": 0, "ambiguous": 0, "none": 4}
    assert commit(book, summary)["still_unclassified"] == 4
