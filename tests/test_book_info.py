"""The tools `book_info` and `set_user_name` (spec #136, ticket #223).

`book_info` gives the facts of the book to the page "Allgemein". `set_user_name`
saves the name of the user in ~/.beancount/config.json. Each test has its own HOME
(conftest.py), so the settings file is a temporary file.
"""
from __future__ import annotations

import json
import shutil
from pathlib import Path

import pytest

FIXTURE = Path(__file__).resolve().parent / "fixtures" / "book_private"


@pytest.fixture
def fixture_book(tmp_path, server):
    """A copy of the fixture book without git history, saved as the book location."""
    root = tmp_path / "book_private"
    shutil.copytree(FIXTURE, root)
    server.set_book_location(str(root))
    return root


def _config(server) -> dict:
    return json.loads(server.config_path().read_text(encoding="utf-8"))


# ----------------------------------------------------------------- book_info ---
def test_book_info_gives_each_fact_of_the_fixture_book(server, fixture_book):
    info = server.book_info()
    assert info.title == "Haushalt Max Muster"
    assert info.location == str(fixture_book.resolve())
    assert info.locationSource == "config"
    assert info.currency == "EUR"
    # 14 accounts opened in accounts.beancount, the Sparbuch closed in 2025; auto_accounts
    # opens the accounts that a transaction uses without an open entry.
    from beancount import loader
    from beancount.core import data
    entries, _, _ = loader.load_file(str(fixture_book / "main.beancount"))
    opened = {e.account for e in entries if isinstance(e, data.Open)}
    closed = {e.account for e in entries if isinstance(e, data.Close)}
    dates = sorted(e.date for e in entries if isinstance(e, data.Transaction))
    assert closed == {"Assets:Bank:Musterbank:Sparbuch"}
    assert info.accounts == len(opened) - 1
    assert info.transactions == len(dates) > 0
    assert info.firstDate == dates[0].isoformat()
    assert info.lastDate == dates[-1].isoformat()
    # The fixture is a copy without git history.
    assert info.lastChange is None
    assert info.user is None


def test_book_info_gives_the_time_of_the_last_commit(book):
    info = book.book_info()
    assert info.title == "Test"
    assert info.transactions == 0
    assert info.firstDate is None and info.lastDate is None
    assert info.lastChange is not None
    assert info.lastChange[:10] == book.history(1).split()[1]
    assert "T" in info.lastChange


def test_book_info_location_source_default(book, isolated_home):
    info = book.book_info()
    assert info.locationSource == "default"
    assert info.location == str((isolated_home / ".beancount" / "main").resolve())


def test_book_info_location_source_config(server, fixture_book):
    assert server.book_info().locationSource == "config"


def test_book_info_location_source_env(server, fixture_book, monkeypatch, tmp_path):
    other = tmp_path / "env_book"
    shutil.copytree(FIXTURE, other)
    monkeypatch.setenv("BEANCOUNT_BOOK", str(other))
    info = server.book_info()
    assert info.locationSource == "env"
    assert info.location == str(other.resolve())


def test_book_info_without_a_book_is_an_error(server):
    with pytest.raises(Exception, match="No book"):
        server.book_info()


def test_book_info_without_a_title_gives_null(server, tmp_path):
    root = tmp_path / "untitled"
    shutil.copytree(FIXTURE, root)
    main = root / "main.beancount"
    main.write_text(main.read_text().replace('option "title" "Haushalt Max Muster"\n', ""))
    server.set_book_location(str(root))
    assert server.book_info().title is None


def test_book_info_gives_the_saved_user_name(server, fixture_book):
    server.set_user_name("Sam")
    assert server.book_info().user == "Sam"


# ------------------------------------------------------------- set_user_name ---
def test_set_user_name_writes_the_key_user_and_keeps_the_key_book(server, fixture_book):
    book_before = _config(server)["book"]
    server.set_user_name("  Alex   Muster ")
    config = _config(server)
    assert config["user"] == "Alex Muster"
    assert config["book"] == book_before


def test_set_user_name_without_a_saved_location_writes_only_the_user(server):
    server.set_user_name("Alex")
    assert _config(server) == {"user": "Alex"}


def test_set_user_name_with_an_empty_name_removes_the_key(server, fixture_book):
    server.set_user_name("Alex")
    server.set_user_name("  ")
    config = _config(server)
    assert "user" not in config
    assert config["book"] == str(fixture_book)
    assert server.book_info().user is None


def test_set_user_name_does_not_change_the_book(server, book):
    before = book.history(5)
    server.set_user_name("Alex")
    assert book.history(5) == before


# ------------------------------------------------------------------ allowlist ---
def test_book_info_is_an_http_tool_and_set_user_name_is_not(server):
    assert server.book_info in server.HTTP_TOOLS
    assert server.set_user_name not in server.HTTP_TOOLS


def test_set_user_name_is_a_write_tool_and_book_info_reads(server):
    import asyncio
    tools = {tool.name: tool for tool in asyncio.run(server.mcp.list_tools())}
    assert tools["book_info"].annotations.readOnlyHint is True
    assert tools["set_user_name"].annotations.readOnlyHint is False
