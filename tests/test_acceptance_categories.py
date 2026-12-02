"""tools/acceptance_categories.py — category proposals measured against a book."""
from __future__ import annotations

import importlib.util
import sys
from pathlib import Path

_TOOL = Path(__file__).resolve().parents[1] / "tools" / "acceptance_categories.py"
_spec = importlib.util.spec_from_file_location("acceptance_categories", _TOOL)
acc = importlib.util.module_from_spec(_spec)
sys.modules[_spec.name] = acc
_spec.loader.exec_module(acc)

GIRO = "Assets:Giro"
IBAN = "AT611904300234573201"

HEADER = """\
2020-01-01 open Assets:Giro EUR
2020-01-01 open Expenses:Food
2020-01-01 open Expenses:Energy
2020-01-01 open Expenses:Check
2020-01-01 open Expenses:Unclassified
2026-01-01 custom "rule" "payee" "BAKERY" Expenses:Food
"""


def txn(date, payee, other, iban="", flag="*"):
    meta = f'\n  counterparty-iban: "{iban}"' if iban else ""
    return f'{date} {flag} "{payee}" "{payee}"{meta}\n  {GIRO}  -10.00 EUR\n  {other}\n'


def run(tmp_path, *txns, **kw):
    main = tmp_path / "main.beancount"
    main.write_text(HEADER + "\n".join(txns))
    return acc.run(main, GIRO, **kw)


def test_walk_forward_counts_each_outcome(tmp_path):
    report = run(
        tmp_path,
        txn("2026-01-05", "SHOP", "Expenses:Food"),        # warm-up: taught only
        txn("2026-02-05", "SHOP", "Expenses:Food"),        # history: correct
        txn("2026-02-06", "SHOP", "Expenses:Energy"),      # history: wrong
        txn("2026-02-07", "SHOP", "Expenses:Food"),        # now ambiguous
        txn("2026-02-08", "BAKERY 12", "Expenses:Energy"), # rule: wrong
        txn("2026-02-09", "NEW", "Expenses:Food"),         # none
        txn("2026-02-10", "POWER", "Expenses:Energy", IBAN),  # none, then taught by IBAN
        txn("2026-02-11", "POWER AG", "Expenses:Energy", IBAN),  # history by iban: correct
        txn("2026-02-12", "X", "Expenses:Unclassified"),   # not scorable
        txn("2026-02-13", "Y", "Expenses:Food", flag="!"), # not scorable
        txn("2026-02-14", "Z", "Expenses:Check"),          # excluded
        warmup_months=1, exclude={"Expenses:Check"},
    )
    t = report.total
    assert (t.correct, t.wrong, t.ambiguous, t.none) == (2, 2, 1, 2)
    assert report.warmup == 1 and report.not_scored == 3
    assert t.by_source == {"history": 3, "rule": 1}
    assert report.months["2026-02"].scored == 7
    assert [(w["payee"], w["proposed"], w["actual"], w["source"]) for w in report.wrong] == [
        ("SHOP", "Expenses:Food", "Expenses:Energy", "history"),
        ("BAKERY 12", "Expenses:Food", "Expenses:Energy", "rule"),
    ]


def test_verdict_uses_the_thresholds(tmp_path):
    report = run(
        tmp_path,
        txn("2026-01-05", "SHOP", "Expenses:Food"),
        txn("2026-02-05", "SHOP", "Expenses:Food"),
        warmup_months=1,
    )
    assert report.total.correct == 1 and report.passed(0.85, 0.01)
    report.total.wrong = 1
    assert not report.passed(0.85, 0.01)
