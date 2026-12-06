"""tools/rebuild_bank_account.py — a new book with the bank account re-imported."""
from __future__ import annotations

import importlib.util
import sys
from pathlib import Path

from test_bank_austria import ENERGY, OWN, ROWS, row, write_xls

_TOOL = Path(__file__).resolve().parents[1] / "tools" / "rebuild_bank_account.py"
_spec = importlib.util.spec_from_file_location("rebuild_bank_account", _TOOL)
rebuild = importlib.util.module_from_spec(_spec)
sys.modules[_spec.name] = rebuild
_spec.loader.exec_module(rebuild)

GIRO = "Assets:Giro"

OLD = f"""\
option "title" "Old"
option "operating_currency" "EUR"
option "render_commas" "TRUE"

2020-01-01 open Equity:Opening-Balances
2020-01-01 open Assets:Giro EUR
  iban: "{OWN}"
2020-01-01 open Assets:Depot
2020-01-01 open Expenses:Food
2020-01-01 open Expenses:Energy
2020-01-01 open Expenses:Rent
2020-01-01 open Expenses:Other
2020-01-01 open Income:Salary

2026-02-28 * "Opening balance"
  Assets:Giro  1000.00 EUR
  Equity:Opening-Balances

2026-03-01 * "BILLA DANKT" "Einkauf"
  Assets:Giro  -54.20 EUR
  Expenses:Food

2026-03-02 ! "Wien Energie GmbH" "Strom"
  Assets:Giro  -63.50 EUR
  Expenses:Energy

2026-03-05 * "Employer GmbH" "Gehalt"
  Assets:Giro  3000.00 EUR
  Income:Salary

2026-03-06 * "Hausverwaltung Muster" "Miete und Betriebskosten"
  Assets:Giro  -850.00 EUR
  Expenses:Rent  800.00 EUR
  Expenses:Other  50.00 EUR

2026-03-10 * "Depot" "Kauf"
  Assets:Depot  1 VWRL {{100.00 EUR}}
  Equity:Opening-Balances

2026-03-15 custom "fava-option" "language" "de"

2026-03-20 * "Row from a PDF"
  Assets:Giro  -12.34 EUR
  Expenses:Other

2026-04-01 balance Assets:Giro  3019.96 EUR
"""


def setup(tmp_path, rows):
    old = tmp_path / "old" / "main.beancount"
    old.parent.mkdir()
    old.write_text(OLD)
    export = write_xls(tmp_path / f"Umsatzliste-{OWN}.xls", rows=rows)
    return old, export


def test_rebuild_carries_categories_and_keeps_the_rest(tmp_path, isolated_home):
    old, export = setup(tmp_path, ROWS[:4])
    new = tmp_path / "new"
    report = rebuild.run(old, new, GIRO, [export])

    assert report.ok and report.balance_diffs == []
    assert report.carried == 3  # card, direct debit, salary
    assert report.kept_split == 1  # the rent transaction, split over two accounts
    assert {k["payee"] for k in report.kept_old} == {
        "Opening balance", "Row from a PDF", "Hausverwaltung Muster"}
    assert report.unmatched_rows == []

    ledger = (new / "transactions.beancount").read_text()
    assert f'counterparty-iban: "{ENERGY}"' in ledger  # from the re-import
    assert "Expenses:Energy" in ledger and "Expenses:Food" in ledger
    migrated = (new / rebuild.MIGRATED_FILE).read_text()
    assert "fava-option" in migrated and "Row from a PDF" in migrated
    assert "balance Assets:Giro" in migrated
    assert 'option "render_commas" "TRUE"' in (new / "main.beancount").read_text()
    # The plugin's book location is not changed without --switch.
    assert not (isolated_home / ".beancount" / "config.json").exists()


def test_an_export_row_missing_in_the_old_book_is_reported(tmp_path, isolated_home):
    extra = row("2026-03-12", "MCDONALDS155 2360", -11.8)
    old, export = setup(tmp_path, ROWS[:4] + [extra])
    report = rebuild.run(old, tmp_path / "new", GIRO, [export])
    assert not report.ok
    assert [u["amount"] for u in report.unmatched_rows] == ["-11.80"]
    assert any(d.startswith("Assets:Giro") for d in report.balance_diffs)
    assert "Balance failed" in report.balance_error  # the old assertion catches it


def test_rules_go_into_the_rules_file(tmp_path, isolated_home):
    old, export = setup(tmp_path, ROWS[:4])
    old.write_text(OLD + '\n2026-03-30 custom "rule" "payee" "BILLA" Expenses:Food\n')
    new = tmp_path / "new"
    report = rebuild.run(old, new, GIRO, [export])

    assert report.ok
    assert 'custom "rule" "payee" "BILLA" Expenses:Food' in (new / "rules.beancount").read_text()
    assert 'custom "rule"' not in (new / rebuild.MIGRATED_FILE).read_text()


def test_balance_of_a_counter_account_waits_for_the_import(tmp_path, isolated_home):
    # Like a transfer to savings or a loan payment: the other account has its
    # own balance assertion, which only holds once the row is re-imported.
    old, export = setup(tmp_path, ROWS[:4])
    old.write_text(OLD + "\n2026-04-01 balance Income:Salary  -3000.00 EUR\n")
    new = tmp_path / "new"
    report = rebuild.run(old, new, GIRO, [export])

    assert report.ok and report.balance_diffs == [] and report.balance_error == ""
    assert "balance Income:Salary" in (new / rebuild.MIGRATED_FILE).read_text()


def test_a_book_is_never_overwritten(tmp_path):
    old, export = setup(tmp_path, ROWS[:4])
    (tmp_path / "new").mkdir()
    (tmp_path / "new" / "main.beancount").write_text("")
    try:
        rebuild.run(old, tmp_path / "new", GIRO, [export])
    except SystemExit as exc:
        assert "already has a book" in str(exc)
    else:
        raise AssertionError("expected a refusal")
