"""tools/export_report_ui.py: the command that writes a local book for the page "Bericht".

The command calls `reportbook.build()` (tests/test_report_book.py) and writes local.json.
The books are in tests/report_books.py.
"""
from __future__ import annotations

import datetime as dt
import importlib.util
import json
import subprocess
import sys
from pathlib import Path

import pytest

from report_books import BANK, NOTES, PLAN, SCHEDULES, TODAY, household

_ROOT = Path(__file__).resolve().parents[1]
_TOOL = _ROOT / "tools" / "export_report_ui.py"
_spec = importlib.util.spec_from_file_location("export_report_ui", _TOOL)
tool = importlib.util.module_from_spec(_spec)
sys.modules[_spec.name] = tool
_spec.loader.exec_module(tool)


@pytest.fixture
def write_book(tmp_path):
    def _write(text: str) -> Path:
        path = tmp_path / "book" / "main.beancount"
        path.parent.mkdir(exist_ok=True)
        path.write_text(text, encoding="utf-8")
        return path

    return _write


# ---- JSON shape and the file ------------------------------------------------


def test_json_shape_is_the_type_book(write_book, tmp_path):
    """The keys and the value types of plugin/ui/src/report/types.ts."""
    out = tmp_path / "out" / "local.json"
    code = tool.main([str(write_book(household(PLAN + SCHEDULES + NOTES))), "--account", BANK,
                      "--today", "2026-11-18", "--out", str(out)])
    assert code == 0
    book = json.loads(out.read_text(encoding="utf-8"))
    assert list(book) == ["year", "today", "openingBalance", "overdraftLimit", "categories", "transactions",
                          "schedules", "notes", "entries", "events", "accounts"]
    assert isinstance(book["year"], int)
    assert dt.date.fromisoformat(book["today"]) == TODAY
    assert isinstance(book["openingBalance"], float) and isinstance(book["overdraftLimit"], float)
    assert book["overdraftLimit"] <= 0
    for item in book["categories"]:
        assert set(item) == {"account", "label", "kind", "group", "budget"}
        assert item["kind"] in ("income", "expense")
        assert item["group"] in ("Einnahmen", "Fixkosten", "Variabel", "Sparen und Kredit")
        assert (item["group"] == "Einnahmen") == (item["kind"] == "income")
        assert len(item["budget"]) == 12 and all(value >= 0 for value in item["budget"])
    accounts = {item["account"] for item in book["categories"]}
    for item in book["transactions"]:
        assert set(item) == {"date", "account", "payee", "amount"}
        assert dt.date.fromisoformat(item["date"]).year == 2026
        assert item["account"] in accounts
        assert isinstance(item["amount"], float)
    for item in book["schedules"]:
        assert set(item) - {"year"} == {"account", "payee", "amount", "day", "months"}
        assert item["account"] in accounts and item["amount"] > 0
        assert 1 <= item["day"] <= 31 and all(1 <= month <= 12 for month in item["months"])
    for item in book["notes"]:
        assert set(item) == {"account", "month", "text"}
    assert len({item["id"] for item in book["entries"]}) == len(book["entries"])
    for item in book["entries"]:
        assert set(item) - {"flag"} == {"id", "date", "type", "payee", "text", "postings"}
        assert item["type"] in ("transaction", "balance", "note", "document", "open", "close")
        assert ("flag" in item) == (item["type"] == "transaction")
        dt.date.fromisoformat(item["date"])
        for posting in item["postings"]:
            assert set(posting) in ({"account"}, {"account", "amount", "currency"})
            assert isinstance(posting.get("amount", 0.0), float)
    for item in book["events"]:
        assert set(item) == {"date", "type", "description"}
    for item in book["accounts"]:
        assert set(item) == {"account", "type", "open", "close", "balance", "units"}
        assert item["type"] in ("assets", "liabilities", "income", "expenses")
        dt.date.fromisoformat(item["open"])
        assert item["close"] is None or dt.date.fromisoformat(item["close"])
        assert item["balance"] is None or isinstance(item["balance"], float)
        for unit in item["units"]:
            assert set(unit) == {"amount", "currency"} and isinstance(unit["amount"], float)
    # The file keeps umlauts as text.
    assert "Reisebüro" in out.read_text(encoding="utf-8")


def test_git_ignores_the_default_output_file():
    """`git status --short --ignored` shows plugin/ui/src/data/local.json as ignored after an export."""
    assert tool.DEFAULT_OUT == _ROOT / "plugin" / "ui" / "src" / "data" / "local.json"
    ignored = subprocess.run(["git", "-C", str(_ROOT), "check-ignore", "-q", str(tool.DEFAULT_OUT)])
    assert ignored.returncode == 0
    assert tool.git_ignores(tool.DEFAULT_OUT)


def test_refuses_an_output_file_that_git_does_not_ignore(write_book, capsys):
    out = _ROOT / "tests" / "local.json"
    code = tool.main([str(write_book(household())), "--account", BANK, "--today", "2026-11-18", "--out", str(out)])
    assert code == 1
    assert not out.exists()
    assert "git does not ignore this file" in capsys.readouterr().err


def test_missing_book_file_is_an_error(tmp_path, capsys):
    code = tool.main([str(tmp_path / "none.beancount"), "--account", BANK])
    assert code == 1
    assert "does not exist" in capsys.readouterr().err
