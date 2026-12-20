"""The MCP tool create_demo_book (tickets #53, #422, spec #48 Q30, Q31, Q46, Q48)."""
from __future__ import annotations

import inspect
import os
import subprocess
from datetime import date
from pathlib import Path

import pytest

from beancount_mcp import demo_books
from beancount_mcp.ledger import LedgerError

import gitbook

TODAY = date(2027, 3, 15)


def _snapshot(root: Path) -> dict[str, bytes]:
    """Each file of a book with its content, .git included."""
    return {
        str(p.relative_to(root)): p.read_bytes()
        for p in sorted(root.rglob("*")) if p.is_file()
    }


@pytest.fixture
def own_book(server, tmp_path):
    """The own book of the user, at a saved location, with one commit."""
    root = tmp_path / "own"
    server.create_book("Eigenes Buch", "EUR", str(root))
    return root


# ---- dates ------------------------------------------------------------------
@pytest.mark.parametrize(
    ("day", "months", "expected"),
    [
        (date(2025, 1, 31), 1, date(2025, 2, 28)),
        (date(2024, 1, 31), 1, date(2024, 2, 29)),
        (date(2025, 3, 31), -1, date(2025, 2, 28)),
        (date(2025, 11, 30), 3, date(2026, 2, 28)),
        (date(2025, 12, 15), 1, date(2026, 1, 15)),
        (date(1970, 1, 1), 4, date(1970, 5, 1)),
    ],
)
def test_a_date_moves_by_whole_months(day, months, expected):
    assert demo_books.shift_date(day, months) == expected


def test_the_last_transaction_moves_into_the_last_full_month():
    assert demo_books.months_to_shift(date(2026, 11, 30), TODAY) == 3
    assert demo_books.months_to_shift(date(2026, 11, 30), date(2026, 12, 1)) == 0
    assert demo_books.months_to_shift(date(2026, 11, 30), date(2027, 1, 1)) == 1


def test_comment_lines_keep_their_dates():
    text = ";   2026-12-01 custom \"rule\"\n2025-01-31 * \"A\"\n"
    assert demo_books.shift_text(text, 1) == ";   2026-12-01 custom \"rule\"\n2025-02-28 * \"A\"\n"


# ---- the path of the end user ----------------------------------------------
def test_creates_a_checked_book_that_ends_in_the_last_full_month(server, tmp_path):
    target = tmp_path / "demo"
    result = server._create_demo_book(str(target), today=TODAY)

    proc = subprocess.run(["bean-check", str(target / "main.beancount")],
                          capture_output=True, text=True)
    assert proc.returncode == 0, proc.stderr or proc.stdout
    dates = demo_books.transaction_dates(
        p.read_text(encoding="utf-8") for p in target.glob("*.beancount")
    )
    assert (dates[-1].year, dates[-1].month) == (2027, 2)
    assert gitbook.subjects(target) == ["Create the Testbuch"]
    assert (target / ".gitignore").read_text().splitlines() == list(demo_books.GITIGNORE_LINES)
    assert gitbook.is_clean(target)
    assert f"It has {len(dates)} transactions from" in result
    assert "to 2027-02." in result


def test_the_location_points_to_the_testbuch(server, tmp_path):
    target = tmp_path / "demo"
    server._create_demo_book(str(target), today=TODAY)
    assert server.default_book_path() == target.resolve()
    assert "Testbuch Private" in server.book_status()


def test_the_default_directory_is_in_the_home_directory(server, isolated_home):
    result = server._create_demo_book(today=TODAY)
    expected = isolated_home / ".beancount" / "testbuch"
    assert (expected / "main.beancount").is_file()
    assert server.default_book_path() == expected.resolve()
    assert result.startswith(f"Created the Testbuch at {expected.resolve()} [commit ")


def test_the_tool_has_only_the_parameter_path(server):
    assert list(inspect.signature(server.create_demo_book).parameters) == ["path"]
    assert server.create_demo_book.__doc__.count("target group") == 0


def test_the_own_book_does_not_change(server, own_book, tmp_path):
    before = _snapshot(own_book)
    with pytest.raises(LedgerError):
        server._create_demo_book(str(own_book / "demo"), today=TODAY)
    with pytest.raises(LedgerError):
        server._create_demo_book(str(own_book), today=TODAY)
    server._create_demo_book(str(tmp_path / "demo"), today=TODAY)
    assert _snapshot(own_book) == before


# ---- refusals ----------------------------------------------------------------
def _refusal(server, *args) -> str:
    with pytest.raises(LedgerError) as info:
        server._create_demo_book(*args, today=TODAY)
    return str(info.value)


def test_refuses_a_path_inside_the_own_book(server, own_book):
    message = _refusal(server, str(own_book / "demo"))
    assert f"the directory is inside your book at {own_book}" in message
    assert not (own_book / "demo").exists()


def test_refuses_a_path_that_holds_the_own_book(server, tmp_path):
    root = tmp_path / "parent" / "own"
    server.create_book("Eigenes Buch", "EUR", str(root))
    message = _refusal(server, str(tmp_path / "parent"))
    assert f"your book at {root.resolve()} is inside the directory" in message


def test_refuses_a_path_below_a_file(server, tmp_path):
    (tmp_path / "file").write_text("x")
    message = _refusal(server, str(tmp_path / "file" / "demo"))
    assert message.startswith(f"Cannot write to {tmp_path / 'file' / 'demo'}.")


@pytest.mark.skipif(os.name != "posix" or os.geteuid() == 0,
                    reason="root can write to each directory")
def test_refuses_a_directory_without_write_permission(server, tmp_path):
    locked = tmp_path / "locked"
    locked.mkdir()
    locked.chmod(0o500)
    try:
        message = _refusal(server, str(locked / "demo"))
    finally:
        locked.chmod(0o700)
    assert message.startswith("Cannot write to")


def test_refuses_a_path_that_holds_a_book(server, tmp_path):
    other = tmp_path / "other"
    server.create_book("Anderes Buch", "EUR", str(other))
    server.set_book_location(str(tmp_path / "elsewhere"))
    message = _refusal(server, str(other))
    assert f"There is already a book at {other.resolve()}" in message
    assert f"`/beancount:location {other.resolve()}`" in message


def test_refuses_a_directory_that_is_not_empty(server, tmp_path):
    target = tmp_path / "demo"
    target.mkdir()
    (target / "notes.txt").write_text("mine")
    message = _refusal(server, str(target))
    assert "not empty" in message
    assert [p.name for p in target.iterdir()] == ["notes.txt"]


def test_a_refusal_keeps_the_saved_location(server, own_book, tmp_path):
    _refusal(server, str(own_book / "demo"))
    assert server.default_book_path() == own_book


def test_a_failed_check_leaves_nothing_behind(server, tmp_path, monkeypatch):
    def fail(self):
        raise LedgerError("bean-check failed: test")
    monkeypatch.setattr(demo_books.Ledger, "validate", fail)
    target = tmp_path / "new1" / "new2" / "demo"
    _refusal(server, str(target))
    assert not (tmp_path / "new1").exists()
