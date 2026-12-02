"""Categorisation rules: `custom "rule"` entries in the book.

A rule maps a counterparty to an account:

    2026-12-01 custom "rule" "iban"  "AT61 1904 3002 3457 3201" Expenses:Wohnen:Energie
    2026-12-01 custom "rule" "payee" "BILLA|HOFER"              Expenses:Lebensmittel
    2026-12-01 custom "rule" "text"  "PAYPAL.*Steam"            Expenses:Freizeit:Spiele
"""
from __future__ import annotations

from pathlib import Path

import pytest

from beancount_mcp import rules
from beancount_mcp.ledger import Ledger

IBAN = "AT611904300234573201"
OTHER_IBAN = "DE89370400440532013000"

HEADER = """\
2020-01-01 open Expenses:Wohnen:Energie
2020-01-01 open Expenses:Lebensmittel
2020-01-01 open Expenses:Freizeit:Spiele
2020-01-01 open Expenses:Shopping
2020-01-01 open Income:Gehalt
"""


def write_book(tmp_path: Path, body: str) -> Path:
    main = tmp_path / "main.beancount"
    main.write_text(HEADER + body)
    return main


def test_rules_are_read_from_the_book(tmp_path):
    main = write_book(tmp_path, f"""
2026-12-01 custom "rule" "iban" "AT61 1904 3002 3457 3201" Expenses:Wohnen:Energie
2026-12-01 custom "rule" "payee" "BILLA|HOFER" Expenses:Lebensmittel
2026-12-01 custom "rule" "text" "PAYPAL.*Steam" Expenses:Freizeit:Spiele
""")
    ruleset = rules.load(main)
    assert ruleset.problems == []
    assert [(r.kind, r.pattern, r.account) for r in ruleset.rules] == [
        ("iban", IBAN, "Expenses:Wohnen:Energie"),
        ("payee", "BILLA|HOFER", "Expenses:Lebensmittel"),
        ("text", "PAYPAL.*Steam", "Expenses:Freizeit:Spiele"),
    ]
    assert ruleset.rules[0].where == f"{main}:7"


def test_iban_rule_matches_the_counterparty_iban(tmp_path):
    main = write_book(tmp_path, f'2026-12-01 custom "rule" "iban" "{IBAN}" Expenses:Wohnen:Energie\n')
    ruleset = rules.load(main)
    hit = ruleset.match(counterparty_iban="at61 1904 3002 3457 3201", payee="Wien Energie")
    assert hit is not None and hit.account == "Expenses:Wohnen:Energie"
    assert ruleset.match(counterparty_iban=OTHER_IBAN, payee="Wien Energie") is None
    assert ruleset.match(payee="Wien Energie") is None


def test_payee_rule_is_a_case_insensitive_search(tmp_path):
    main = write_book(tmp_path, '2026-12-01 custom "rule" "payee" "billa|hofer" Expenses:Lebensmittel\n')
    ruleset = rules.load(main)
    assert ruleset.match(payee="BILLA DANKT").account == "Expenses:Lebensmittel"
    assert ruleset.match(payee="HOFER DANKT 0815").account == "Expenses:Lebensmittel"
    assert ruleset.match(payee="BIPA DANKT") is None


def test_text_rule_searches_the_narration(tmp_path):
    main = write_book(tmp_path, '2026-12-01 custom "rule" "text" "paypal.*steam" Expenses:Freizeit:Spiele\n')
    ruleset = rules.load(main)
    hit = ruleset.match(payee="PayPal Europe", narration="PayPal Europe · 1234 Steam Purchase")
    assert hit.account == "Expenses:Freizeit:Spiele"
    assert ruleset.match(payee="PayPal Europe", narration="PayPal Europe · Zalando") is None


def test_text_beats_iban_beats_payee(tmp_path):
    main = write_book(tmp_path, f"""
2026-12-01 custom "rule" "payee" "PayPal" Expenses:Lebensmittel
2026-12-01 custom "rule" "iban" "{IBAN}" Expenses:Shopping
2026-12-01 custom "rule" "text" "Steam" Expenses:Freizeit:Spiele
""")
    ruleset = rules.load(main)
    assert ruleset.match(counterparty_iban=IBAN, payee="PayPal", narration="PayPal · Steam").account == "Expenses:Freizeit:Spiele"
    assert ruleset.match(counterparty_iban=IBAN, payee="PayPal", narration="PayPal · Zalando").account == "Expenses:Shopping"
    assert ruleset.match(payee="PayPal", narration="PayPal · Zalando").account == "Expenses:Lebensmittel"


def test_within_a_kind_the_newer_rule_wins(tmp_path):
    main = write_book(tmp_path, """
2026-12-05 custom "rule" "payee" "BILLA" Expenses:Shopping
2026-12-01 custom "rule" "payee" "BILLA" Expenses:Lebensmittel
2026-12-05 custom "rule" "payee" "BILLA DANKT" Expenses:Lebensmittel
""")
    ruleset = rules.load(main)
    # Same date: the later line wins. Older date loses whatever its position.
    assert ruleset.match(payee="BILLA DANKT").account == "Expenses:Lebensmittel"
    assert ruleset.match(payee="BILLA PLUS").account == "Expenses:Shopping"


@pytest.mark.parametrize(
    "line, problem",
    [
        ('custom "rule" "iban" "AT00 1234" Expenses:Shopping', "not a valid IBAN"),
        ('custom "rule" "payee" "BILLA(" Expenses:Shopping', "not a valid pattern"),
        ('custom "rule" "colour" "red" Expenses:Shopping', "unknown kind"),
        ('custom "rule" "payee" "BILLA"', "needs three values"),
        ('custom "rule" "payee" "BILLA" "Expenses:Shopping"', "not an account"),
        ('custom "rule" "payee" "BILLA" Expenses:Unopened', "not open"),
        ('custom "rule" "payee" "" Expenses:Shopping', "empty pattern"),
    ],
)
def test_a_broken_rule_is_skipped_and_reported(tmp_path, line, problem):
    main = write_book(tmp_path, f"""
2026-12-01 {line}
2026-12-01 custom "rule" "payee" "HOFER" Expenses:Lebensmittel
""")
    ruleset = rules.load(main)
    assert [r.pattern for r in ruleset.rules] == ["HOFER"]
    assert len(ruleset.problems) == 1
    assert problem in ruleset.problems[0]
    assert f"{main}:7" in ruleset.problems[0]


def test_other_custom_entries_are_ignored(tmp_path):
    main = write_book(tmp_path, '2026-12-01 custom "fava-option" "language" "de"\n')
    ruleset = rules.load(main)
    assert ruleset.rules == [] and ruleset.problems == []


def test_a_book_without_rules_matches_nothing(tmp_path):
    ruleset = rules.load(write_book(tmp_path, ""))
    assert ruleset.match(counterparty_iban=IBAN, payee="X", narration="Y") is None


def test_new_book_has_an_included_rules_file(book, isolated_home):
    root = isolated_home / ".beancount" / "main"
    assert (root / rules.RULES_FILE).exists()
    assert f'include "{rules.RULES_FILE}"' in (root / "main.beancount").read_text()
    tracked = Ledger(root)._git("ls-files").stdout.split()
    assert rules.RULES_FILE in tracked


def test_rules_in_the_rules_file_are_found(book, isolated_home):
    root = isolated_home / ".beancount" / "main"
    book.open_accounts("2020-01-01 open Expenses:Lebensmittel EUR")
    with open(root / rules.RULES_FILE, "a") as fh:
        fh.write('2026-12-01 custom "rule" "payee" "BILLA" Expenses:Lebensmittel\n')
    ruleset = rules.load(root / "main.beancount")
    assert ruleset.match(payee="BILLA DANKT").account == "Expenses:Lebensmittel"


def test_write_tools_still_refuse_custom_rule(book):
    result = book.add_directives(
        '2026-12-01 custom "rule" "payee" "BILLA" Expenses:Lebensmittel', "rule"
    )
    assert "custom" in str(result).lower() and "rejected" in str(result).lower()
