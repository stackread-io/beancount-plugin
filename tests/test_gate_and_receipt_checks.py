"""The write gate for indented directives, the paths of receipts, and the line items of receipts.

Each test keeps one check of ticket #437 (spec #425): it fails when the check goes away.
All data here is made up.
"""
from __future__ import annotations

import json
import os
from pathlib import Path

import pytest

import gitbook
from beancount_mcp import receipts
from beancount_mcp.ledger import Ledger, LedgerError

OPEN = "2026-01-01 open Assets:Giro EUR\n2026-01-01 open Expenses:Food EUR"
PNG = b"\x89PNG\r\n\x1a\n" + b"\x00" * 64


@pytest.fixture
def ledger(tmp_path) -> Ledger:
    book = Ledger(tmp_path / "book")
    book.init("Test", "EUR")
    book.add_directives(OPEN, "Open accounts")
    return book


def files(root: Path) -> dict[str, str]:
    return {p.name: p.read_text() for p in root.glob("*.beancount")}


# ------------------------------------------------------------------ the write gate ---
INDENTED = [
    '  plugin "beancount.plugins.auto_accounts"',
    '\toption "insert_pythonpath" "TRUE"',
    '    include "other.beancount"',
]


@pytest.mark.parametrize("line", INDENTED)
def test_an_indented_configuration_line_is_refused_with_its_line_number(ledger, line):
    (ledger.root / "other.beancount").write_text("; another file\n")
    text = ('2026-01-05 * "Kaffeehaus" "Melange"\n'
            "  Assets:Giro  -4.20 EUR\n"
            "  Expenses:Food  4.20 EUR\n"
            + line + "\n")
    before, head = files(ledger.root), gitbook.head(ledger.root)
    with pytest.raises(LedgerError, match=r'the indented "\w+" line \(line 4\) is a configuration'):
        ledger.add_directives(text, "Add coffee")
    assert files(ledger.root) == before
    assert gitbook.head(ledger.root) == head


def test_indented_postings_and_metadata_still_pass(ledger):
    text = ('2026-01-05 * "Kaffeehaus" "Melange"\n'
            '  plugin: "a metadata key, not a directive"\n'
            "  Assets:Giro  -4.20 EUR\n"
            '    include: "metadata of a posting"\n'
            "  Expenses:Food  4.20 EUR\n"
            "  ; a comment\n")
    ledger.add_directives(text, "Add coffee")
    assert "Melange" in ledger.read_all()


# ------------------------------------------------------------------ receipt paths ---
@pytest.fixture
def start_folder(tmp_path, monkeypatch) -> Path:
    """The start folder of the process holds the receipt: only a relative path finds it there."""
    folder = tmp_path / "start"
    folder.mkdir()
    (folder / "receipt.png").write_bytes(PNG)
    monkeypatch.chdir(folder)
    return folder


@pytest.mark.parametrize("path", ["receipt.png", "./receipt.png", "../start/receipt.png"])
def test_a_relative_receipt_path_is_refused(start_folder, path):
    with pytest.raises(receipts.ReceiptInputError, match="is not a full path"):
        receipts.read_input(file_path=path)


def test_a_relative_receipt_path_is_refused_by_the_tool_and_nothing_is_stored(
        book, start_folder, isolated_home):
    answer = json.loads(book.stage_receipt(file_path="receipt.png"))
    assert "is not a full path" in answer["error"]
    assert "Nothing was stored" in answer["error"]
    receipts_folder = isolated_home / ".beancount" / "receipts"
    assert not receipts_folder.exists() or not any(receipts_folder.iterdir())


@pytest.mark.parametrize("folder", [".hidden", ".ssh", ".config/app"])
def test_a_receipt_in_a_hidden_folder_of_home_is_refused(isolated_home, folder):
    target = isolated_home / folder / "receipt.png"
    target.parent.mkdir(parents=True)
    target.write_bytes(PNG)
    for path in (str(target), "~/" + folder + "/receipt.png"):
        with pytest.raises(receipts.ReceiptInputError, match="hidden file or a hidden folder"):
            receipts.read_input(file_path=path)


def test_a_hidden_file_of_home_and_a_link_to_it_are_refused(isolated_home):
    (isolated_home / ".netrc").write_bytes(PNG)
    folder = isolated_home / "Downloads"
    folder.mkdir()
    os.symlink(isolated_home / ".netrc", folder / "receipt.png")
    for path in ("~/.netrc", "~/Downloads/receipt.png"):
        with pytest.raises(receipts.ReceiptInputError, match="hidden file or a hidden folder"):
            receipts.read_input(file_path=path)


def test_a_link_from_a_visible_folder_into_a_hidden_folder_is_refused(isolated_home):
    hidden = isolated_home / ".hidden"
    hidden.mkdir()
    (hidden / "receipt.png").write_bytes(PNG)
    os.symlink(hidden, isolated_home / "Receipts")
    with pytest.raises(receipts.ReceiptInputError, match="hidden file or a hidden folder"):
        receipts.read_input(file_path="~/Receipts/receipt.png")


def test_a_receipt_in_a_visible_folder_of_home_is_stored(book, isolated_home):
    folder = isolated_home / "Downloads"
    folder.mkdir()
    (folder / "receipt.png").write_bytes(PNG)
    for path in (str(folder / "receipt.png"), "~/Downloads/receipt.png"):
        answer = json.loads(book.stage_receipt(file_path=path))
        assert "error" not in answer, answer
        assert answer["receipt"]["sha256"]


def test_a_path_of_a_user_that_does_not_exist_is_refused_with_a_message():
    with pytest.raises(receipts.ReceiptInputError, match="user name that does not exist"):
        receipts.read_input(file_path="~nosuchuser437/receipt.png")


def test_a_receipt_outside_home_is_read(tmp_path):
    (tmp_path / "receipt.png").write_bytes(PNG)
    assert receipts.read_input(file_path=str(tmp_path / "receipt.png")) == PNG


# ------------------------------------------------------------- receipt line items ---
@pytest.mark.parametrize("description", [
    "Melange\n2026-01-01 open Assets:Fake EUR",
    "Melange\r\nplugin \"x\"",
    "Melange\u2028Kipferl",
    "Melange\x0bKipferl\x00",
])
def test_a_line_item_with_a_line_break_gives_one_comment_line(book, description):
    book.add_directives(OPEN)
    answer = json.loads(book.propose_receipt_transaction(
        receipt_sha256="a" * 64,
        date="2026-01-05", date_confidence=0.95,
        merchant="Kaffeehaus", merchant_confidence=0.95,
        total="4.20", total_confidence=0.95,
        currency="EUR", currency_confidence=0.95,
        line_items_json=json.dumps([
            {"description": description, "amount": "4.20", "confidence": 0.9}]),
        expense_account="Expenses:Food",
        paid_from_account="Assets:Giro",
    ))
    entry = answer["beancount"]
    assert entry, answer
    comment_lines = [line for line in entry.splitlines() if "Melange" in line]
    assert len(comment_lines) == 1, entry
    assert comment_lines[0].lstrip().startswith(";")
    assert not any(line.startswith(("2026-01-01", "plugin")) for line in entry.splitlines())
    assert "Kipferl" in comment_lines[0] or "Fake" in comment_lines[0] or "plugin" in comment_lines[0]
