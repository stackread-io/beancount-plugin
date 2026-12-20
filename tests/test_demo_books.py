"""The Testbücher in plugin/mcp/beancount_mcp/demo/ (spec #48, ticket #51).

The tests loop over each directory of demo/. A new Testbuch is checked without
a change of this file.
"""
from __future__ import annotations

import fnmatch
import functools
import importlib.util
import os
import re
import subprocess
import sys
import tomllib
from datetime import date
from pathlib import Path
from unittest import mock

import pytest
from beancount import loader
from beancount.core import data

from beancount_mcp import charts

ROOT = Path(__file__).resolve().parents[1]
PACKAGE = ROOT / "plugin" / "mcp" / "beancount_mcp"
DEMO = PACKAGE / "demo"
BOOKS = sorted(p.name for p in DEMO.iterdir() if p.is_dir() and p.name != "__pycache__")
NO_CACHE = {"BEANCOUNT_DISABLE_LOAD_CACHE": "1"}  # no pickle next to the package data

_TOOL = ROOT / "tools" / "generate_demo_book.py"
_spec = importlib.util.spec_from_file_location("generate_demo_book", _TOOL)
gen = importlib.util.module_from_spec(_spec)
sys.modules[_spec.name] = gen  # the dataclass of the tool needs its module
_spec.loader.exec_module(gen)


@functools.cache
def load(book: str):
    with mock.patch.dict(os.environ, NO_CACHE):
        return loader.load_file(str(DEMO / book / "main.beancount"))


def test_there_is_a_testbuch():
    assert "small-business" in BOOKS
    assert "private" in BOOKS


@pytest.mark.parametrize("book", BOOKS)
def test_bean_check_passes(book):
    proc = subprocess.run(
        ["bean-check", str(DEMO / book / "main.beancount")],
        capture_output=True, text=True, env={**os.environ, **NO_CACHE},
    )
    assert proc.returncode == 0, proc.stderr or proc.stdout


@pytest.mark.parametrize("book", BOOKS)
def test_the_period_is_jaenner_2025_to_november_2026(book):
    entries, _, _ = load(book)
    days = [e.date for e in entries if isinstance(e, data.Transaction)]
    assert min(days) >= date(2025, 1, 1)
    assert max(days) <= date(2026, 11, 30)
    months = {(d.year, d.month) for d in days}
    assert (2025, 1) in months and (2026, 11) in months
    assert len(months) == 23  # each month has transactions


@pytest.mark.parametrize("book", BOOKS)
def test_the_accounts_are_german(book):
    entries, _, _ = load(book)
    opened = [e.account for e in entries if isinstance(e, data.Open)]
    assert any(a.startswith("Income:") for a in opened)
    assert any(a.startswith("Expenses:") for a in opened)
    # The words of the English chart that the German chart does not use.
    english = {c for a, _ in charts._EN for c in a.split(":")[1:]}
    german = {c for a, _ in charts._DE_AT + gen.SMALL_BUSINESS_CHART for c in a.split(":")[1:]}
    for account in opened:
        words = set(account.split(":")[1:]) & (english - german)
        assert not words, f"{account}: English {sorted(words)}"


@pytest.mark.parametrize("book", BOOKS)
def test_the_file_layout_is_the_layout_of_ledger_init(book):
    files = sorted(p.name for p in (DEMO / book).iterdir())
    assert files == sorted([
        "main.beancount", "accounts.beancount", "transactions.beancount",
        "prices.beancount", "rules.beancount",
    ])


@pytest.mark.parametrize("book", BOOKS)
def test_the_wheel_contains_the_testbuch(book):
    pyproject = tomllib.loads((ROOT / "plugin" / "pyproject.toml").read_text(encoding="utf-8"))
    globs = pyproject["tool"]["setuptools"]["package-data"]["beancount_mcp"]
    for path in (DEMO / book).iterdir():
        # The parts of a glob match the parts of the path one by one, like
        # setuptools: "*" does not match "/".
        relative = path.relative_to(PACKAGE).parts
        assert any(
            len(g.split("/")) == len(relative)
            and all(fnmatch.fnmatchcase(part, pattern) for part, pattern in zip(relative, g.split("/")))
            for g in globs
        ), "/".join(relative)


def test_the_small_business_book_opens_the_small_business_chart():
    entries, _, _ = load("small-business")
    opened = {e.account for e in entries if isinstance(e, data.Open)}
    assert opened == {a for a, _ in gen.SMALL_BUSINESS_CHART} | {"Equity:Opening-Balances"}


def test_the_private_book_opens_the_private_chart():
    assert gen.PRIVATE_CHART is charts.CHARTS[charts.TARGET_GROUPS["private"]]
    entries, _, _ = load("private")
    opened = {e.account for e in entries if isinstance(e, data.Open)}
    assert opened == {a for a, _ in gen.PRIVATE_CHART} | {"Equity:Opening-Balances"}
    used = {p.account for e in entries if isinstance(e, data.Transaction) for p in e.postings}
    assert used <= opened


@pytest.mark.parametrize("account", [gen.GIRO, gen.SAVINGS])
def test_the_private_book_asserts_the_bank_balances_each_month(account):
    entries, _, _ = load("private")
    firsts = {e.date for e in entries if isinstance(e, data.Balance) and e.account == account}
    assert len(firsts) == 22 and all(d.day == 1 for d in firsts)
    assert all(e.amount.number >= 0 for e in entries
               if isinstance(e, data.Balance) and e.account == account)


def test_the_private_book_has_each_kind_of_entry_in_each_month():
    entries, _, _ = load("private")
    monthly = {
        "Income:Gehalt:Laufend", "Expenses:Wohnen:Miete", "Expenses:Wohnen:Energie:Strom",
        "Expenses:Wohnen:Energie:Gas", "Expenses:Wohnen:ORF-Beitrag",
        "Expenses:Kommunikation:Telekom", "Expenses:Kommunikation:Abos-Mitgliedschaften",
        "Expenses:Versicherungen", "Expenses:Nahrung:Lebensmittel-Drogerie",
        "Expenses:Verkehr:Mobilitaet", "Expenses:Gastro:Essen-Lieferdienst",
        "Expenses:Finanzen:Kreditzinsen", "Liabilities:Bank:Kredit",
        "Expenses:Kinder:Betreuung-Schule",
    }
    to_savings = {
        (e.date.year, e.date.month) for e in entries
        if isinstance(e, data.Transaction) and any(
            p.account == gen.SAVINGS and p.units.number > 0 for p in e.postings)
        and any(p.account == gen.GIRO and p.units.number < 0 for p in e.postings)
    }
    assert len(to_savings) == 23  # a transfer to the savings account in each month
    by_month: dict[tuple[int, int], set[str]] = {}
    for e in entries:
        if isinstance(e, data.Transaction) and e.date > date(2025, 1, 1):
            by_month.setdefault((e.date.year, e.date.month), set()).update(
                p.account for p in e.postings)
    for month, accounts in sorted(by_month.items()):
        assert monthly <= accounts, f"{month}: missing {sorted(monthly - accounts)}"
    # The bill of the card from the second month on; the Sonderzahlungen two times a year.
    narrations = [e.narration for e in entries if isinstance(e, data.Transaction)]
    assert narrations.count("Kreditkartenabrechnung") == 22
    assert narrations.count("Urlaubszuschuss") == 4  # two adults, two years
    assert narrations.count("Weihnachtsremuneration") == 4
    assert any(p.account == "Expenses:Freizeit:Reisen-Urlaub"
               for t in entries if isinstance(t, data.Transaction) for p in t.postings)


@pytest.mark.parametrize("target_group", sorted(gen.GENERATORS))
def test_the_generator_output_equals_the_committed_files(target_group, tmp_path):
    out = tmp_path / "out"
    gen.write(target_group, out)
    made = {p.name: p.read_bytes() for p in out.iterdir()}
    committed = {p.name: p.read_bytes() for p in (DEMO / target_group).iterdir()}
    assert made.keys() == committed.keys()
    for name in made:
        assert made[name] == committed[name], (
            f"{name} differs. Run: uv run --project plugin python "
            f"tools/generate_demo_book.py {target_group}"
        )


# A month, a quarter or a year (Q40, Q41). create_demo_book shifts the dates by
# whole months, so such a text would name another month or year than the date.
MONTHS = (
    "Jänner", "Januar", "Februar", "März", "April", "Mai", "Juni",
    "Juli", "August", "September", "Oktober", "November", "Dezember",
)  # L-1: write "Jänner". The test also finds "Januar".
MONTH_ABBREVIATIONS = (
    "Jän", "Jan", "Feb", "Mär", "Apr", "Jun", "Jul", "Aug", "Sep", "Sept", "Okt", "Nov", "Dez",
)
_PERIOD_RE = re.compile(
    r"\b(?:" + "|".join(MONTHS) + r")(?=\d|\b)"  # month names, also "Jänner2025"
    r"|\b(?:" + "|".join(MONTH_ABBREVIATIONS) + r")\b"  # "Jän", "Okt."
    r"|\bQuartal|\bQ[1-4]\b"  # quarters
    r"|\b(?:0?[1-9]|1[0-2])[-./](?:19|20)?\d{2}\b"  # 01/2025, 1.2025, 01-2025, 01/25
    r"|(?<!\d)(?:19|20)\d{2}(?!\d)",  # a year: "2025", "2026-042", "Rechnung2025" (Q41)
    re.IGNORECASE,
)


@pytest.mark.parametrize("text", [
    "Büromiete Jänner 2025", "Miete januar", "Beiträge 2. Quartal 2025", "Abrechnung Q3",
    "Handy 01/2025", "Handy 1.2025", "Handy 01-2025", "Handy 01/25", "Internet 2025-01",
    "Grundumlage 2025", "Rechnung 2026-042 Projektarbeit", "Steuererklärung 2024",
    "Kontoführung März", "Miete Jänner2025", "Kartenpreis Okt. 2025", "Abo Jän",
])
def test_the_period_pattern_finds_a_month_or_a_quarter(text):
    assert _PERIOD_RE.search(text)


@pytest.mark.parametrize("text", [
    "Büromiete", "Rechnung 042 Projektarbeit", "Grundumlage", "Beratung 12 Stunden",
    "Rechnung 12025", "1800 Kilometer",
    "Maibaum", "Märzmiete", "Junior-Beratung", "Nächtigung Dienstreise, 2 Nächte",
])
def test_the_period_pattern_keeps_other_texts(text):
    assert not _PERIOD_RE.search(text)


@pytest.mark.parametrize("book", BOOKS)
def test_no_payee_and_no_narration_names_a_month_or_a_year(book):
    entries, _, _ = load(book)
    found = [
        f"{e.date} {text!r}"
        for e in entries if isinstance(e, data.Transaction)
        for text in (e.payee or "", e.narration or "")
        if _PERIOD_RE.search(text)
    ]
    assert not found, f"{len(found)} texts name a month, a quarter or a year: {found[:5]}"
