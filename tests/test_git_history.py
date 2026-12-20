"""The history of a book without the git program (ticket #93, spec #92 Q12).

dulwich reads and writes the .git folder of a book. These tests check the undo,
the rollback, the timeout, a computer without git, and that a book made by the
git program keeps the same history format.
"""
from __future__ import annotations

import os
import shutil
import subprocess
import threading
from pathlib import Path

import pytest

import gitbook
from beancount_mcp import ledger as ledger_module
from beancount_mcp.ledger import Ledger, LedgerError, LedgerTimeoutError

OPEN = "2026-01-01 open Assets:Giro EUR\n2026-01-01 open Expenses:Food EUR"
COFFEE = (
    '2026-01-05 * "Kaffeehaus" "Melange"\n'
    "  Assets:Giro  -4.20 EUR\n"
    "  Expenses:Food  4.20 EUR"
)
BOOK_FILES = (
    "main.beancount", "accounts.beancount", "transactions.beancount",
    "prices.beancount", "rules.beancount", ".gitignore",
)
AUTHOR = "beancount-plugin <beancount-plugin@localhost>"


def files(root: Path) -> dict[str, str]:
    return {name: (root / name).read_text() for name in BOOK_FILES if (root / name).exists()}


def bean_check(root: Path) -> subprocess.CompletedProcess:
    return subprocess.run(
        [shutil.which("bean-check"), str(root / "main.beancount")],
        capture_output=True, text=True,
    )


@pytest.fixture
def ledger(tmp_path) -> Ledger:
    book = Ledger(tmp_path / "book")
    book.init("Test", "EUR")
    book.add_directives(OPEN, "Open accounts")
    return book


def test_add_and_revert_restores_the_book(ledger):
    before = files(ledger.root)
    added = ledger.add_directives(COFFEE, "Add coffee")
    assert "Kaffeehaus" in (ledger.root / "transactions.beancount").read_text()

    result = ledger.revert(added.commit)

    assert files(ledger.root) == before
    assert bean_check(ledger.root).returncode == 0
    assert gitbook.is_clean(ledger.root)
    assert result.message == f"Revert {added.commit}"
    history = ledger.history(3)
    assert [h["message"] for h in history] == [
        'Revert "Add coffee"', "Add coffee", "Open accounts",
    ]
    assert history[0]["commit"] == result.commit == gitbook.head(ledger.root)[:7]


def test_a_rejected_write_leaves_tree_and_history_unchanged(ledger):
    before = files(ledger.root)
    head = gitbook.head(ledger.root)
    with pytest.raises(LedgerError, match="bean-check failed"):
        ledger.add_directives(
            '2026-01-06 * "Shop"\n  Assets:Unknown  -1.00 EUR\n  Expenses:Food  1.00 EUR',
            "Bad write",
        )
    assert files(ledger.root) == before
    assert gitbook.head(ledger.root) == head
    assert gitbook.is_clean(ledger.root)


def test_a_failed_commit_rolls_back(ledger, monkeypatch):
    before = files(ledger.root)
    head = gitbook.head(ledger.root)

    def broken(*args, **kwargs):
        raise OSError("disk full")

    monkeypatch.setattr(ledger_module.porcelain, "commit", broken)
    with pytest.raises(LedgerError, match="git commit failed: disk full"):
        ledger.add_directives(COFFEE, "Add coffee")
    assert files(ledger.root) == before
    assert gitbook.head(ledger.root) == head


def test_a_failed_revert_commit_rolls_back(ledger, monkeypatch):
    added = ledger.add_directives(COFFEE, "Add coffee")
    before = files(ledger.root)
    head = gitbook.head(ledger.root)

    def broken(*args, **kwargs):
        raise OSError("disk full")

    monkeypatch.setattr(ledger_module.porcelain, "commit", broken)
    with pytest.raises(LedgerError, match="git revert failed: disk full"):
        ledger.revert(added.commit)
    assert files(ledger.root) == before
    assert gitbook.head(ledger.root) == head
    assert gitbook.is_clean(ledger.root)


def test_a_failed_revert_commit_keeps_the_changes_that_are_not_committed(ledger, monkeypatch):
    # Ticket #435: the rollback after a failed commit gives back only the files of the revert.
    added = ledger.add_directives(COFFEE, "Add coffee")
    transactions = (ledger.root / "transactions.beancount").read_text()
    prices = ledger.root / "prices.beancount"
    edited = prices.read_text() + "; an edit outside the plugin\n"
    prices.write_text(edited)
    head = gitbook.head(ledger.root)

    def broken(*args, **kwargs):
        raise OSError("disk full")

    monkeypatch.setattr(ledger_module.porcelain, "commit", broken)
    with pytest.raises(LedgerError, match="git revert failed: disk full"):
        ledger.revert(added.commit)
    assert prices.read_text() == edited
    assert (ledger.root / "transactions.beancount").read_text() == transactions
    assert gitbook.head(ledger.root) == head
    status = subprocess.run(["git", "-C", str(ledger.root), "status", "--porcelain"],
                            capture_output=True, text=True, check=True).stdout
    assert status.splitlines() == [" M prices.beancount"]


def test_a_revert_that_breaks_the_book_is_undone(ledger):
    # Reverting the commit that opened the accounts leaves a transaction on an
    # account that is not open: bean-check fails, the revert commit goes away.
    opened = ledger.history(1)[0]["commit"]
    ledger.add_directives(COFFEE, "Add coffee")
    before = files(ledger.root)
    head = gitbook.head(ledger.root)
    with pytest.raises(LedgerError, match="bean-check failed"):
        ledger.revert(opened)
    assert files(ledger.root) == before
    assert gitbook.head(ledger.root) == head
    assert gitbook.is_clean(ledger.root)


def test_a_revert_that_breaks_the_book_keeps_the_changes_that_are_not_committed(ledger):
    # Ticket #435: the rollback of a revert that fails bean-check gives back only the files of
    # the revert. A reset --hard removed each uncommitted change in the book folder.
    opened = ledger.history(1)[0]["commit"]
    ledger.add_directives(COFFEE, "Add coffee")
    prices = ledger.root / "prices.beancount"
    edited = prices.read_text() + "; an edit outside the plugin\n"
    prices.write_text(edited)
    note = ledger.root / "notiz.txt"
    note.write_text("not in the book\n")
    accounts = (ledger.root / "accounts.beancount").read_text()
    head = gitbook.head(ledger.root)
    with pytest.raises(LedgerError, match="bean-check failed"):
        ledger.revert(opened)
    assert prices.read_text() == edited
    assert note.read_text() == "not in the book\n"
    assert (ledger.root / "accounts.beancount").read_text() == accounts
    assert gitbook.head(ledger.root) == head
    # The index is the index of HEAD: the next write does not commit the revert.
    status = subprocess.run(["git", "-C", str(ledger.root), "status", "--porcelain"],
                            capture_output=True, text=True, check=True).stdout
    assert sorted(status.splitlines()) == [" M prices.beancount", "?? notiz.txt"]


def test_commit_subject_gives_the_full_hash_and_the_subject(ledger):
    added = ledger.add_directives(COFFEE, "Add coffee")
    sha, subject = ledger.commit_subject(added.commit)
    assert sha.startswith(added.commit) and len(sha) == 40
    assert subject == "Add coffee"
    assert ledger.commit_subject("HEAD") == (sha, "Add coffee")
    for ref in ("", "-x", "nothere", "abcdef0"):
        assert ledger.commit_subject(ref) is None


def test_a_conflicting_revert_changes_nothing(ledger):
    first = ledger.add_directives(COFFEE, "Add coffee")
    ledger.add_directives(COFFEE.replace("4.20", "3.90"), "Add more coffee")
    before = files(ledger.root)
    head = gitbook.head(ledger.root)
    with pytest.raises(LedgerError, match=f"Cannot revert {first.commit} cleanly"):
        ledger.revert(first.commit)
    assert files(ledger.root) == before
    assert gitbook.head(ledger.root) == head


def test_a_revert_keeps_a_change_that_is_not_committed(ledger):
    added = ledger.add_directives(COFFEE, "Add coffee")
    path = ledger.root / "transactions.beancount"
    edited = path.read_text() + "; an edit outside the plugin\n"
    path.write_text(edited)
    head = gitbook.head(ledger.root)
    with pytest.raises(LedgerError, match="Cannot revert"):
        ledger.revert(added.commit)
    assert path.read_text() == edited
    assert gitbook.head(ledger.root) == head


@pytest.mark.parametrize("ref", ["", "  ", "--strategy-option=theirs", "nothere", "abcdef0"])
def test_unknown_references_are_refused(ledger, ref):
    head = gitbook.head(ledger.root)
    with pytest.raises(LedgerError):
        ledger.revert(ref)
    assert gitbook.head(ledger.root) == head


def test_revert_takes_head_and_its_ancestors(ledger):
    ledger.add_directives(COFFEE, "Add coffee")
    ledger.add_directives("2026-01-06 open Assets:Cash EUR", "Open cash")
    ledger.revert("HEAD~1")
    assert "Kaffeehaus" not in (ledger.root / "transactions.beancount").read_text()
    assert "Assets:Cash" in (ledger.root / "accounts.beancount").read_text()


def test_commit_message_is_stored_as_git_commit_m_stores_it(ledger):
    ledger.add_directives(COFFEE, "Add coffee  \n\n\n\nsecond paragraph\n\n")
    with ledger_module.Repo(str(ledger.root)) as repo:
        assert repo[repo.head()].message == b"Add coffee\n\nsecond paragraph\n"


def test_a_stalled_git_operation_times_out(ledger, monkeypatch):
    monkeypatch.setattr(ledger_module, "GIT_TIMEOUT", 0.2)
    release = threading.Event()
    try:
        with pytest.raises(LedgerTimeoutError, match="`git log` did not finish within 0.2s"):
            ledger._git(lambda repo: release.wait(5), "log")
        # While the stalled operation runs, the next one on the book is refused.
        with pytest.raises(LedgerTimeoutError, match="`git log` did not finish"):
            ledger.history()
    finally:
        release.set()
    ledger_module._STALLED[ledger.root].join(5)
    assert ledger.history(1)[0]["message"] == "Open accounts"


def test_the_book_works_without_git_on_path(tmp_path, monkeypatch):
    # PATH holds bean-check and bean-query only: the plugin needs no git.
    bin_dir = tmp_path / "bin"
    bin_dir.mkdir()
    for tool in ("bean-check", "bean-query"):
        (bin_dir / tool).symlink_to(shutil.which(tool))
    monkeypatch.setenv("PATH", str(bin_dir))
    assert shutil.which("git") is None

    book = Ledger(tmp_path / "book")
    book.init("Test", "EUR")
    book.add_directives(OPEN, "Open accounts")
    added = book.add_directives(COFFEE, "Add coffee")
    book.revert(added.commit)
    assert [h["message"] for h in book.history()] == [
        'Revert "Add coffee"', "Add coffee", "Open accounts", "Initialise book: Test",
    ]


# ---- a book that the git program made ------------------------------------
needs_git = pytest.mark.skipif(
    shutil.which("git") is None, reason="compares with the git program; the plugin itself needs none"
)


def run_git(root: Path, *args: str) -> str:
    env = {**os.environ, "GIT_CONFIG_NOSYSTEM": "1"}
    # No automatic maintenance: git 2.56 on macOS starts it in the background after a commit, and
    # its .git/objects/maintenance.lock breaks the copytree of the book (spec #360, Q2).
    no_maintenance = ["-c", "maintenance.auto=false", "-c", "gc.auto=0"]
    return subprocess.run(
        ["git", "-c", "commit.gpgsign=false", *no_maintenance, *args], cwd=root, env=env,
        capture_output=True, text=True, check=True,
    ).stdout


def git_made_book(root: Path) -> None:
    """A book as the plugin made it with the git program, before this change."""
    book = Ledger(root)
    book.init("Old", "EUR")  # writes the files and the first commit
    shutil.rmtree(root / ".git")
    run_git(root, "init", "-q")
    run_git(root, "config", "user.name", "beancount-plugin")
    run_git(root, "config", "user.email", "beancount-plugin@localhost")
    run_git(root, "add", "--", *BOOK_FILES)
    run_git(root, "commit", "-q", "-m", "Initialise book: Old")
    with open(root / "accounts.beancount", "a") as fh:
        fh.write("\n" + OPEN + "\n")
    run_git(root, "add", "--", "accounts.beancount")
    run_git(root, "commit", "-q", "-m", "Open accounts")


@needs_git
def test_a_book_made_with_git_keeps_its_history_format(tmp_path):
    root = tmp_path / "old"
    git_made_book(root)
    twin = tmp_path / "twin"
    shutil.copytree(root, twin)

    book = Ledger(root)
    added = book.add_directives(COFFEE, "Add coffee")
    book.revert(added.commit)

    # The same two steps with the git program, in a copy of the same book.
    with open(twin / "transactions.beancount", "a") as fh:
        fh.write("\n" + COFFEE + "\n")
    run_git(twin, "add", "--", "transactions.beancount")
    run_git(twin, "commit", "-q", "-m", "Add coffee")
    run_git(twin, "revert", "--no-edit", "HEAD")

    fmt = "--format=%an <%ae>%x1f%cn <%ce>%x1f%B%x1e"

    def log(path: Path) -> list[str]:
        out = run_git(path, "log", "-4", fmt)
        # The revert names the hash of the reverted commit, which differs.
        return [entry.strip("\n").replace(run_git(path, "rev-parse", "HEAD~1").strip(), "<hash>")
                for entry in out.split("\x1e") if entry.strip()]

    assert log(root) == log(twin)
    assert log(root)[0].startswith(f"{AUTHOR}\x1f{AUTHOR}\x1fRevert \"Add coffee\"")
    assert files(root) == files(twin)
    assert run_git(root, "status", "--porcelain") == ""
    assert run_git(root, "fsck", "--no-progress") == ""
    assert bean_check(root).returncode == 0


@needs_git
def test_history_matches_git_log(tmp_path):
    root = tmp_path / "old"
    git_made_book(root)
    book = Ledger(root)
    book.add_directives(COFFEE, "Add coffee\n\nwith a body")
    expected = [
        dict(zip(("commit", "date", "message"), line.split("\x1f")))
        for line in run_git(root, "log", "-20", "--pretty=format:%h\x1f%ad\x1f%s",
                            "--date=short").splitlines()
    ]
    assert book.history() == expected

