"""Writing rules: add_rule, list_rules, remove_rule, and remember at commit."""
from __future__ import annotations

import json

import pytest

from beancount_mcp import rules
from beancount_mcp.ledger import LedgerError

import gitbook
from test_smoke import EMPLOYER, SHOP, STATEMENT

OPEN = """\
2020-01-01 open Assets:Giro EUR
2020-01-01 open Expenses:Food
2020-01-01 open Expenses:Household
2020-01-01 open Expenses:Bakery
2020-01-01 open Income:Salary"""


@pytest.fixture
def root(book, isolated_home):
    assert book.open_accounts(OPEN).startswith("Committed")
    return isolated_home / ".beancount" / "main"


def head(root) -> str:
    return gitbook.head(root)


def rule_lines(root) -> list[str]:
    return [
        line for line in (root / rules.RULES_FILE).read_text().splitlines()
        if line and not line.startswith(";")
    ]


def listed(book) -> list[dict]:
    return book.list_rules().model_dump()["rules"]


def test_add_rule_writes_and_commits(book, root):
    out = json.loads(book.add_rule("payee", "BILLA|HOFER", "Expenses:Food"))
    assert out["commit"] and out["added"] == 1
    assert rule_lines(root) == [
        f'{out["date"]} custom "rule" "payee" "BILLA|HOFER" Expenses:Food'
    ]
    assert gitbook.is_clean(root)
    assert [(r["kind"], r["pattern"], r["account"]) for r in listed(book)] == [
        ("payee", "BILLA|HOFER", "Expenses:Food")
    ]


def test_an_iban_rule_is_stored_normalised(book, root):
    spaced = " ".join(SHOP[i:i + 4] for i in range(0, len(SHOP), 4)).lower()
    book.add_rule("iban", spaced, "Expenses:Food")
    assert f'"iban" "{SHOP}"' in rule_lines(root)[0]


@pytest.mark.parametrize(
    "kind, pattern, account, message",
    [
        ("payee", "BILLA", "Expenses:Unopened", "not open"),
        ("payee", "BILLA(", "Expenses:Food", "not a valid pattern"),
        ("iban", "AT00 1234", "Expenses:Food", "not a valid IBAN"),
        ("colour", "red", "Expenses:Food", "unknown kind"),
        ("payee", "BILLA", "food", "not an account"),
        ("payee", "  ", "Expenses:Food", "empty pattern"),
        ("payee", "A\nB", "Expenses:Food", "one line"),
    ],
)
def test_a_bad_rule_is_refused_and_nothing_written(book, root, kind, pattern, account, message):
    before = head(root)
    with pytest.raises(LedgerError, match=message):
        book.add_rule(kind, pattern, account)
    assert head(root) == before
    assert rule_lines(root) == []


def test_same_pattern_again_replaces_the_rule(book, root):
    book.add_rule("payee", "BILLA", "Expenses:Food")
    book.add_rule("payee", "BILLA", "Expenses:Household")
    assert len(rule_lines(root)) == 1
    assert rule_lines(root)[0].endswith("Expenses:Household")


def test_the_same_rule_twice_changes_nothing(book, root):
    book.add_rule("payee", "BILLA", "Expenses:Food")
    before = head(root)
    out = json.loads(book.add_rule("payee", "BILLA", "Expenses:Food"))
    assert out["added"] == 0 and head(root) == before


def test_backslashes_and_quotes_survive(book, root):
    pattern = 'SHOP\\s+"\\d+"'
    book.add_rule("payee", pattern, "Expenses:Food")
    assert [r["pattern"] for r in listed(book)] == [pattern]
    ruleset = rules.load(root / "main.beancount")
    assert ruleset.match(payee='SHOP  "42"').account == "Expenses:Food"


def test_remove_rule(book, root):
    book.add_rule("payee", "BILLA", "Expenses:Food")
    book.add_rule("payee", "HOFER", "Expenses:Food")
    out = json.loads(book.remove_rule("payee", "BILLA"))
    assert out["removed"] == 1 and out["commit"]
    assert [r["pattern"] for r in listed(book)] == ["HOFER"]


def test_remove_an_unknown_rule_is_refused(book, root):
    with pytest.raises(LedgerError, match="No rule"):
        book.remove_rule("payee", "NOPE")


def test_a_rule_outside_the_rules_file_is_not_removed(book, root):
    with open(root / "accounts.beancount", "a") as fh:
        fh.write('2026-01-01 custom "rule" "payee" "BILLA" Expenses:Food\n')
    gitbook.commit_all(root, "hand-written rule")
    with pytest.raises(LedgerError, match="accounts.beancount"):
        book.remove_rule("payee", "BILLA")


def test_an_old_book_gets_the_rules_file_and_its_include(book, root):
    # A book made before rules existed: no rules.beancount, no include.
    main = root / "main.beancount"
    main.write_text(main.read_text().replace(f'include "{rules.RULES_FILE}"\n', ""))
    (root / rules.RULES_FILE).unlink()
    gitbook.commit_all(root, "old book")

    status = book.list_rules()
    assert status.rules_file.model_dump() == {"exists": False, "included": False}

    out = json.loads(book.add_rule("payee", "BILLA", "Expenses:Food"))
    assert out["created_rules_file"] and out["added_include"]
    assert f'include "{rules.RULES_FILE}"' in main.read_text()
    assert book.list_rules().rules_file.model_dump() == {"exists": True, "included": True}
    assert gitbook.is_clean(root)


def test_list_rules_reports_problems(book, root):
    with open(root / rules.RULES_FILE, "a") as fh:
        fh.write('2026-01-01 custom "rule" "payee" "X" Expenses:Unopened\n')
    status = book.list_rules()
    assert status.rules == [] and "not open" in status.problems[0]


@pytest.mark.parametrize(
    "line, kind, pattern, account, reason",
    [
        ('"payee" "X" Expenses:Unopened', "payee", "X", "Expenses:Unopened", "account_not_open"),
        ('"payee" "X(" Expenses:Food', "payee", "X(", "Expenses:Food", "bad_pattern"),
        ('"payee" "" Expenses:Food', "payee", "", "Expenses:Food", "bad_pattern"),
        ('"iban" "AT00 1234" Expenses:Food', "iban", "AT00 1234", "Expenses:Food", "bad_iban"),
        ('"colour" "red" Expenses:Food', "colour", "red", "Expenses:Food", "unknown_kind"),
        ('"payee" "X" "Expenses:Food"', "payee", "X", "Expenses:Food", "bad_account"),
        ('"payee" "X"', "payee", "X", "", "other"),
        ('"payee" Expenses:Food Expenses:Food', "payee", "", "Expenses:Food", "bad_pattern"),
        ('Expenses:Food "X" Expenses:Food', "", "X", "Expenses:Food", "unknown_kind"),
    ],
)
def test_list_rules_gives_each_skipped_rule_with_a_reason(
        book, root, line, kind, pattern, account, reason):
    book.add_rule("payee", "BILLA", "Expenses:Food")
    with open(root / rules.RULES_FILE, "a") as fh:
        fh.write(f"2026-01-01 custom \"rule\" {line}\n")
    status = book.list_rules()
    assert [r.pattern for r in status.rules] == ["BILLA"]
    assert len(status.problems) == 1
    [skipped] = status.skipped
    assert skipped.model_dump() == {
        "where": f"{root / rules.RULES_FILE}:{skipped.where.rsplit(':', 1)[1]}",
        "kind": kind, "pattern": pattern, "account": account, "reason": reason,
    }


def test_list_rules_is_a_typed_result_of_the_tool(server):
    """The page reads the result of list_rules as structured content (ADR 0010, Q24)."""
    import asyncio

    [tool] = [t for t in asyncio.run(server.mcp.list_tools()) if t.name == "list_rules"]
    assert tool.outputSchema["title"] == "RuleList"
    assert set(tool.outputSchema["properties"]) == {"rules_file", "rules", "problems", "skipped"}


def test_a_payee_rule_matches_the_payee_key(book, root):
    book.add_rule("payee", "^BILLA DANKT$", "Expenses:Food")
    ruleset = rules.load(root / "main.beancount")
    assert ruleset.match(payee="BILLA DANKT 4711").account == "Expenses:Food"


# ------------------------------------------------------------ remember ---
def propose(book) -> dict:
    return json.loads(book.propose_transactions(content=STATEMENT, account="Assets:Giro"))


def test_commit_can_remember_the_chosen_accounts_as_rules(book, root):
    summary = propose(book)
    overrides = {"payees": {SHOP: "Expenses:Food", "BAECKEREI": "Expenses:Bakery", EMPLOYER: "skip"}}
    result = json.loads(book.commit_proposal(
        summary["proposal_id"], json.dumps(overrides), remember=True,
    ))
    assert result["written"] == 3
    assert result["remembered"]["added"] == 2 and result["remembered"]["commit"]
    assert sorted((r["kind"], r["pattern"], r["account"]) for r in listed(book)) == [
        ("iban", SHOP, "Expenses:Food"),
        ("payee", "^BAECKEREI$", "Expenses:Bakery"),
    ]
    assert gitbook.is_clean(root)


def test_without_remember_no_rules_are_written(book, root):
    summary = propose(book)
    result = json.loads(book.commit_proposal(
        summary["proposal_id"], json.dumps({"payees": {SHOP: "Expenses:Food"}}),
        open_new_accounts=True,
    ))
    assert "remembered" not in result
    assert listed(book) == []


def test_remembered_rules_categorise_the_next_import(book, root):
    summary = propose(book)
    book.commit_proposal(
        summary["proposal_id"],
        json.dumps({"payees": {"BAECKEREI": "Expenses:Bakery"}}),
        open_new_accounts=True, remember=True,
    )
    # Same counterparty in a later statement: a rule now, not a guess.
    later = STATEMENT.replace("08.03.26", "08.04.26").replace("01.03.26", "01.04.26") \
        .replace("03.03.26", "03.04.26").replace("05.03.26", "05.04.26")
    again = json.loads(book.propose_transactions(content=later, account="Assets:Giro"))
    category = {p["payee"]: p for p in again["payees"]}["BAECKEREI"]["category"]
    assert category["source"] == "rule" and category["account"] == "Expenses:Bakery"
