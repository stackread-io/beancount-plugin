"""create_book accepts only a name that the line `option "title"` can hold safely.

Ticket #434 (spec #425). All data here is made up.
"""
from __future__ import annotations

import pytest

from beancount_mcp import bookinfo
from beancount_mcp.ledger import Ledger, LedgerError, check_book_name

UNSAFE_NAMES = [
    ("Haushalt\noption \"insert_pythonpath\" \"TRUE\"", "a line break"),
    ("Haushalt\r\nZweite Zeile", "a line break"),
    ("Haushalt\u2028Zweite Zeile", "a line break"),
    ('Haushalt "Müller"', "a quotation mark"),
    ("Haushalt\\Müller", "a backslash"),
    ("Haushalt\tMüller", "a tab"),
    ("Haushalt\x00Müller", "a control character"),
    ("Haushalt\x1bMüller", "a control character"),
]


@pytest.mark.parametrize(("name", "found"), UNSAFE_NAMES)
def test_create_book_refuses_an_unsafe_name_and_creates_nothing(
        server, isolated_home, tmp_path, name, found):
    target = tmp_path / "new" / "book"
    with pytest.raises(LedgerError) as refusal:
        server.create_book(name, "EUR", path=str(target))
    message = str(refusal.value)
    assert message.startswith("The tool created no book.")
    assert f"The name has {found}" in message
    assert "A name can have letters, digits, spaces" in message
    assert not (tmp_path / "new").exists()
    assert not (isolated_home / ".beancount" / "config.json").exists()


@pytest.mark.parametrize(("name", "found"), UNSAFE_NAMES)
def test_ledger_init_refuses_an_unsafe_name_before_it_writes(tmp_path, name, found):
    book = Ledger(tmp_path / "book")
    with pytest.raises(LedgerError, match=f"The name has {found}"):
        book.init(name, "EUR")
    assert not book.root.exists()


def test_create_book_keeps_a_normal_name_exactly(server, isolated_home, tmp_path):
    name = "Haushalt Müller & Co"
    target = tmp_path / "book"
    answer = server.create_book(name, "EUR", path=str(target))
    assert answer.startswith(f"Created book '{name}' (EUR)")
    main = (target / "main.beancount").read_text()
    assert main.splitlines()[0] == f'option "title" "{name}"'
    ledger = Ledger(target)
    ledger.validate()  # bean-check passes
    assert bookinfo.title(ledger) == name


@pytest.mark.parametrize("name", ["My Books", "Haushalt Müller & Co", "Firma (2026) – Konto #1",
                                  "家計簿", "Kassa: 50 % / 50 %", "O'Brien's Buch"])
def test_check_book_name_accepts_letters_digits_spaces_and_signs(name):
    check_book_name(name)
