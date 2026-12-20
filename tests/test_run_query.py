"""The read tool run_query runs only one BQL statement that reads the book (ticket #429).

bean-query's shell also runs its own commands: ".output FILE" writes a file, and a
text that starts with "-" reaches its argument parser. run_query refuses such a text
before the query child starts. Each child process of the ledger gets no stdin of the
server.
"""
from __future__ import annotations

import subprocess
import sys

import pytest

from beancount_mcp import ledger as ledger_mod
from beancount_mcp.ledger import LedgerError

OPEN = "2026-01-01 open Assets:Giro EUR\n2026-01-01 open Expenses:Food"
TRANSACTION = """\
2026-02-03 * "Supermarkt" "Einkauf"
  Expenses:Food   12.50 EUR
  Assets:Giro    -12.50 EUR"""


@pytest.fixture
def filled(book):
    assert book.open_accounts(OPEN).startswith("Committed")
    assert book.add_transactions(TRANSACTION).startswith("Committed")
    return book


@pytest.fixture
def no_child(monkeypatch):
    """Fail the test if the ledger starts a child process."""
    def refuse(*args, **kwargs):
        raise AssertionError(f"a child process started: {args}")
    monkeypatch.setattr(ledger_mod.subprocess, "run", refuse)
    monkeypatch.setattr(ledger_mod.subprocess, "Popen", refuse)


@pytest.mark.parametrize("bql", [
    "SELECT account, sum(position) GROUP BY account ORDER BY account",
    "select account where account ~ 'Expenses'",
    "  SELECT date, narration;  ",
    "SELECT narration WHERE narration = 'a;b'",
    "BALANCES",
    "JOURNAL 'Assets:Giro'",
    "PRINT",
])
def test_run_query_runs_a_statement_that_reads_the_book(filled, bql):
    result = filled.run_query(bql)
    assert result == "(no rows)" or result.startswith("[")


def test_run_query_keeps_its_output_format(filled):
    result = filled.run_query("SELECT account, sum(position) AS balance GROUP BY account ORDER BY account")
    assert '"account": "Assets:Giro"' in result
    assert '"balance": "-12.50 EUR"' in result


def test_run_query_refuses_a_shell_command_and_writes_no_file(filled, tmp_path):
    target = tmp_path / "out.csv"
    with pytest.raises(LedgerError) as refused:
        filled.run_query(f".output {target} SELECT account")
    assert not target.exists()
    message = str(refused.value)
    assert message.startswith("The query did not run.")
    assert "'.output'" in message
    assert "SELECT, BALANCES, JOURNAL or PRINT" in message
    assert "for example: SELECT" in message


@pytest.mark.parametrize("bql", [
    ".output /dev/null",
    "   .run all",
    "run all",
    "set format text",
    "help",
    "?",
    "!ls",
    "CREATE TABLE t USING 'csv:/etc/passwd'",
    "INSERT INTO t VALUES (1)",
    "EXPLAIN SELECT 1",
    "",
    "   ",
])
def test_run_query_refuses_a_text_that_is_not_a_read_statement(filled, no_child, bql):
    with pytest.raises(LedgerError, match="The query did not run"):
        filled.run_query(bql)


@pytest.mark.parametrize("bql", ["-o out.csv SELECT account", "--help", "-"])
def test_run_query_refuses_an_option_at_once(filled, no_child, bql):
    with pytest.raises(LedgerError, match="The query did not run"):
        filled.run_query(bql)


@pytest.mark.parametrize("bql", [
    "SELECT account; SELECT date",
    "SELECT account;\nSELECT date",
    "SELECT account ; .output out.csv",
])
def test_run_query_refuses_a_second_statement(filled, no_child, bql):
    with pytest.raises(LedgerError, match="second statement after ';'"):
        filled.run_query(bql)


def test_a_semicolon_in_a_string_or_a_comment_is_not_a_second_statement():
    assert not ledger_mod._second_statement("SELECT 'a;b'")
    assert not ledger_mod._second_statement('SELECT "a;b"')
    assert not ledger_mod._second_statement("SELECT 'it''s; here'")
    assert not ledger_mod._second_statement("SELECT 1 /* a; b */")
    assert not ledger_mod._second_statement("SELECT 1;")
    assert ledger_mod._second_statement("SELECT 'a'; SELECT 2")


def test_the_query_child_takes_an_option_as_query_text(filled, tmp_path):
    # The second guard: even past _check_bql, bean-query takes "-o ..." as the
    # text of the query, not as its option for an output file. Its shell runs
    # nothing for a text that starts with "-".
    main = str(filled._require(filled._book()).main)
    work = tmp_path / "work"
    work.mkdir()
    proc = subprocess.run(
        ledger_mod._query_argv(main, "-o out.csv SELECT account"),
        cwd=work, capture_output=True, text=True, stdin=subprocess.DEVNULL, timeout=120,
    )
    assert proc.stdout == ""
    assert list(work.iterdir()) == []


def test_each_child_process_of_the_ledger_gets_no_stdin(filled, monkeypatch):
    calls = []
    real_run = subprocess.run

    def spy(*args, **kwargs):
        calls.append(kwargs)
        return real_run(*args, **kwargs)

    monkeypatch.setattr(ledger_mod.subprocess, "run", spy)
    book = filled._require(filled._book())
    book.query("SELECT account")
    book._run(sys.executable, "-c", "pass")
    assert len(calls) == 2
    assert all(kw.get("stdin") is subprocess.DEVNULL for kw in calls)
