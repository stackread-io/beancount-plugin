"""Checks of the MCP tools that already work: the write gate, revert, the book path, the query.

Each test keeps one check of ticket #428 (spec #425): it fails when the check goes away.
All data here is made up.
"""
from __future__ import annotations

from pathlib import Path

import pytest

import gitbook
from beancount_mcp import ledger as ledger_module
from beancount_mcp.ledger import Ledger, LedgerError

OPEN = "2026-01-01 open Assets:Giro EUR\n2026-01-01 open Expenses:Food EUR"
BOOK_FILES = (
    "main.beancount", "accounts.beancount", "transactions.beancount",
    "prices.beancount", "rules.beancount", ".gitignore",
)


def files(root: Path) -> dict[str, str]:
    return {name: (root / name).read_text() for name in BOOK_FILES if (root / name).exists()}


@pytest.fixture
def ledger(tmp_path) -> Ledger:
    book = Ledger(tmp_path / "book")
    book.init("Test", "EUR")
    book.add_directives(OPEN, "Open accounts")
    return book


# ------------------------------------------------------------------ the write gate ---
# Directives that configure the book or other programs. The tests match the message of the
# gate: without the gate, bean-check accepts most of them, and refuses the others with a
# message of its own. Each test writes `other.beancount` into the book, so the include is valid.
CONFIGURATION = [
    'plugin "beancount.plugins.auto_accounts"',
    'option "insert_pythonpath" "TRUE"',
    'include "other.beancount"',
    "pushtag #urlaub",
    "pushmeta quelle: \"Chat\"",
    '2026-01-02 custom "fava-option" "language" "de"',
    '2026-01-02 query "alles" "SELECT account"',
]


@pytest.mark.parametrize("directive", CONFIGURATION)
def test_a_directive_outside_the_allow_list_is_refused_and_the_book_does_not_change(
        ledger, directive):
    (ledger.root / "other.beancount").write_text("; another file\n")
    before, head = files(ledger.root), gitbook.head(ledger.root)
    with pytest.raises(LedgerError, match="is not a directive a book accepts"):
        ledger.add_directives(directive, "Configure the book")
    assert files(ledger.root) == before
    assert gitbook.head(ledger.root) == head


@pytest.mark.parametrize("directive", CONFIGURATION)
def test_the_write_tools_refuse_a_directive_outside_the_allow_list(book, isolated_home, directive):
    (isolated_home / ".beancount" / "main" / "other.beancount").write_text("; another file\n")
    before = book.get_ledger()
    result = book.add_directives(directive)
    assert result.startswith("REJECTED") and "not a directive a book accepts" in result
    assert book.get_ledger() == before


def test_a_directive_inside_a_transaction_block_is_refused(ledger):
    """A directive at column 0 after a transaction is a directive of its own."""
    text = ('2026-01-05 * "Kaffeehaus" "Melange"\n'
            "  Assets:Giro  -4.20 EUR\n"
            "  Expenses:Food  4.20 EUR\n"
            'option "insert_pythonpath" "TRUE"\n')
    head = gitbook.head(ledger.root)
    with pytest.raises(LedgerError, match=r'"option" is not a directive .* \(line 4\)'):
        ledger.add_directives(text, "Add coffee")
    assert gitbook.head(ledger.root) == head


# ------------------------------------------------------------------------- revert ---
@pytest.mark.parametrize("ref", ["-", "--strategy-option=theirs", "-HEAD", " --hard"])
def test_revert_refuses_a_reference_that_starts_with_a_dash(ledger, ref, monkeypatch):
    """The refusal comes before git: no reference that starts with `-` reaches the history."""
    def no_git(*args, **kwargs):
        raise AssertionError("revert used git with the reference " + repr(ref))
    head = gitbook.head(ledger.root)
    monkeypatch.setattr(Ledger, "_git", no_git)
    with pytest.raises(LedgerError, match="Not a valid commit reference"):
        ledger.revert(ref)
    monkeypatch.undo()
    assert gitbook.head(ledger.root) == head


# ---------------------------------------------------------------------- book path ---
@pytest.fixture
def start_folder(tmp_path, monkeypatch) -> Path:
    """An empty start folder of the process: a relative path resolves here, not in the clone."""
    folder = tmp_path / "start"
    folder.mkdir()
    monkeypatch.chdir(folder)
    return folder


@pytest.mark.parametrize("path", ["relative/dir", "book", "./book", "../book"])
def test_create_book_refuses_a_relative_path(server, isolated_home, start_folder, path):
    with pytest.raises(LedgerError, match="not a full path"):
        server.create_book("Test", "EUR", path=path)
    assert not (isolated_home / ".beancount" / "config.json").exists()
    assert list(start_folder.iterdir()) == []


@pytest.mark.parametrize("path", ["relative/dir", "demo"])
def test_create_demo_book_refuses_a_relative_path(server, isolated_home, start_folder, path):
    with pytest.raises(LedgerError, match="not a full path"):
        server.create_demo_book("small-business", path)
    assert not (isolated_home / ".beancount" / "config.json").exists()
    assert list(start_folder.iterdir()) == []


def test_create_book_does_not_overwrite_an_existing_book(server, tmp_path):
    target = tmp_path / "book"
    server.create_book("Erstes Buch", "EUR", path=str(target))
    before, head = files(target), gitbook.head(target)
    with pytest.raises(LedgerError, match="already exists"):
        server.create_book("Zweites Buch", "USD", path=str(target))
    assert files(target) == before and 'option "title" "Erstes Buch"' in before["main.beancount"]
    assert gitbook.head(target) == head


# -------------------------------------------------------------------------- query ---
# A module `csv` in the book directory. The query child process starts in the book directory
# and imports csv. Without `-P`, Python puts the start directory first on sys.path.
FOREIGN_CSV = """
from pathlib import Path
Path(__file__).with_name("csv-ran").write_text("yes")
raise SystemExit("the csv module of the book ran")
"""


def test_the_query_child_process_runs_with_dash_p(ledger):
    assert ledger_module._query_argv("main.beancount", "SELECT 1")[1] == "-P"


def test_a_query_does_not_run_a_module_of_the_book_directory(ledger):
    ledger.add_directives('2026-01-05 * "Kaffeehaus" "Melange"\n'
                          "  Assets:Giro  -4.20 EUR\n"
                          "  Expenses:Food  4.20 EUR", "Add coffee")
    (ledger.root / "csv.py").write_text(FOREIGN_CSV)
    assert ledger.accounts() == ["Assets:Giro", "Expenses:Food"]
    assert not (ledger.root / "csv-ran").exists()
