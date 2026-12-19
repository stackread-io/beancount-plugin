"""The Bank Austria importer on a synthetic export.

tests/fixtures/bank_austria/ holds 200 rows of synthetic data that
tools/generate_bank_austria_fixture.py makes with a fixed seed. The layout and
the kinds of booking follow the real "Umsatzliste" export. No value comes from
a real export. test_fixture_is_the_output_of_the_script fails when the
committed files differ from the output of the script.
"""
from __future__ import annotations

import json
import subprocess
import sys
from decimal import Decimal
from pathlib import Path

import pytest

from beancount_importers import bank_austria as ba
from beancount_importers.common import normalise_iban

FIXTURE = Path(__file__).parent / "fixtures" / "bank_austria"
XLS = FIXTURE / "sample.xls"
JSONL = FIXTURE / "rows.jsonl"
SCRIPT = Path(__file__).resolve().parents[1] / "tools" / "generate_bank_austria_fixture.py"


@pytest.fixture(scope="module")
def result():
    return ba.read_rows(XLS.read_bytes())


@pytest.fixture(scope="module")
def jsonl_rows():
    lines = JSONL.read_text(encoding="utf-8").splitlines()
    header = json.loads(lines[0])["header"]
    return header, [json.loads(line)["cells"] for line in lines[1:]]


def test_fixture_is_the_output_of_the_script():
    run = subprocess.run([sys.executable, str(SCRIPT), "--check"], capture_output=True, text=True)
    assert run.returncode == 0, run.stdout + run.stderr


def test_check_fails_when_a_byte_differs(tmp_path):
    for name in ("rows.jsonl", "sample.xls"):
        (tmp_path / name).write_bytes((FIXTURE / name).read_bytes())
    changed = (tmp_path / "rows.jsonl").read_bytes().replace(b"KONTOPAKET", b"KONTOPAKEX", 1)
    (tmp_path / "rows.jsonl").write_bytes(changed)
    run = subprocess.run([sys.executable, str(SCRIPT), "--check", "--out", str(tmp_path)],
                         capture_output=True, text=True)
    assert run.returncode == 1
    assert "rows.jsonl" in run.stdout and "sample.xls" not in run.stdout


def test_cells_are_numbers_or_text(jsonl_rows):
    header, rows = jsonl_rows
    assert len(header) == 17
    numbers = {header.index(h) for h in ("Buchungsdatum", "Valutadatum", "Betrag")}
    for cells in rows:
        assert len(cells) == 17
        for i, value in enumerate(cells):
            assert isinstance(value, float if i in numbers else str), (header[i], value)


def test_every_row_is_read(result, jsonl_rows):
    _, rows = jsonl_rows
    assert ba.matches(XLS.read_bytes())
    assert len(result.rows) == len(rows) == 200
    assert result.skipped == []


def test_xls_and_jsonl_hold_the_same_amounts(result, jsonl_rows):
    header, rows = jsonl_rows
    betrag = header.index("Betrag")
    from_jsonl = sorted(Decimal(repr(r[betrag])).quantize(Decimal("0.01")) for r in rows)
    assert sorted(r.amount for r in result.rows) == from_jsonl


def test_own_iban_is_found_and_never_a_counterparty(result):
    assert result.own_iban
    assert "both account columns" in result.own_iban_source
    assert all(r.counterparty_iban != result.own_iban for r in result.rows)


def test_counterparty_ibans_are_valid(result):
    ibans = [r.counterparty_iban for r in result.rows if r.counterparty_iban]
    assert ibans
    assert all(normalise_iban(i) == i for i in ibans)


def test_every_row_has_a_payee_without_card_noise(result):
    for r in result.rows:
        assert r.counterparty, r.narration
        assert not r.counterparty.startswith(("POS ", "E-COMM ", "ATM ", "AUTOMAT ")), r.counterparty
        assert "SPESEN:" not in r.counterparty
        assert "DA-NR" not in r.counterparty


def test_payees_have_no_leftover_text(result):
    # Patterns that came up in the real exports and are cleaned away.
    import re
    for r in result.rows:
        p = r.counterparty
        assert not p.startswith("'") and not p[:1].isdigit(), p
        assert not re.search(r"[A-Z]{2}\d{2}[A-Z0-9]{8,}", p), p  # an IBAN
        assert "Ref:" not in p, p


def test_pseudonyms_stay_distinct(result):
    people = {r.counterparty for r in result.rows if r.counterparty.startswith("Person")}
    assert "Person" not in people  # a pseudonym that lost its letters


def test_direct_debits_get_the_creditor_iban(result):
    debits = [r for r in result.rows if r.narration.upper().startswith("SEPA LASTSCHRIFT") and r.amount < 0]
    assert debits
    with_iban = [r for r in debits if r.counterparty_iban]
    assert with_iban  # the creditor's IBAN, not lost to the direction rule
    assert all(r.counterparty_iban != result.own_iban for r in debits)


def test_dates_and_currency(result):
    assert all(len(r.date) == 10 and r.date[4] == "-" for r in result.rows)
    assert {r.currency for r in result.rows} <= {"EUR"}


def test_import_commit_and_reimport(book, tmp_path):
    path = tmp_path / XLS.name
    path.write_bytes(XLS.read_bytes())
    book.add_directives("2020-01-01 open Assets:Giro EUR", "Open account")
    summary = json.loads(book.propose_transactions(file_path=str(path), account="Assets:Giro"))
    assert summary["mapping"]["bank"] == "Bank Austria"
    assert summary["counts"]["proposed"] == 200

    result = json.loads(book.commit_proposal(summary["proposal_id"], open_new_accounts=True))
    assert result["written"] == 200  # bean-check accepted every entry

    again = json.loads(book.propose_transactions(file_path=str(path), account="Assets:Giro"))
    assert again["counts"]["skipped_as_already_imported"] == 200
    assert again["counts"]["proposed"] == 0
