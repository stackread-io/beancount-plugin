"""The facts of the book as data: the result of the tool `book_info`.

The browser page "Allgemein" (plugin/ui) and the header of the page read this result
(spec #136, Q11; ADR 0011, layer L2). The Pydantic model is the contract with the page:
tools/gen_ui_types.py writes the TypeScript types from it. Add a field for a new need.
Do not change a field.
"""
from __future__ import annotations

import re
from typing import Literal

from pydantic import BaseModel, Field

from .ledger import Ledger, LedgerError

LocationSource = Literal["env", "config", "default"]

_TITLE_RE = re.compile(r'^option\s+"title"\s+"((?:[^"\\]|\\.)*)"', re.MULTILINE)


class BookInfo(BaseModel):
    """The result of the tool `book_info`."""

    title: str | None = Field(
        description='The name of the book: `option "title"` of main.beancount. '
                    "Null when main.beancount sets no title.")
    location: str = Field(description="The absolute path of the directory of the book.")
    locationSource: LocationSource = Field(
        description="What chose the location: `env` the environment variable BEANCOUNT_BOOK, "
                    "`config` the location saved with set_book_location, `default` the "
                    "default location of the plugin.")
    currency: str = Field(
        description="The first operating currency of the book, for example EUR. Empty when the "
                    "book sets none.")
    accounts: int = Field(description="The number of open accounts: opened and not closed.")
    transactions: int = Field(description="The number of transactions of the book.")
    firstDate: str | None = Field(
        description="The ISO date of the first transaction. Null without a transaction.")
    lastDate: str | None = Field(
        description="The ISO date of the last transaction. Null without a transaction.")
    lastChange: str | None = Field(
        description="The time of the last change of the book: the author time of the last "
                    "commit, as an ISO time in the time zone of the author, for example "
                    "2026-12-07T18:42:05+01:00. Null when the book has no commit.")
    user: str | None = Field(
        description="The name of the user: the key `user` of ~/.beancount/config.json. "
                    "Null when the user gave no name.")


def title(ledger: Ledger) -> str | None:
    """The value of `option "title"` in main.beancount, or None."""
    match = _TITLE_RE.search(ledger.main.read_text(encoding="utf-8"))
    return match.group(1).replace('\\"', '"') if match else None


def build(ledger: Ledger, source: LocationSource, user: str | None) -> BookInfo:
    """The facts of the book `ledger`. `source` and `user` come from the settings file."""
    from beancount import loader
    from beancount.core import data

    # Loader errors are for bean-check: a book with one bad line still has its facts.
    entries, _errors, options = loader.load_file(str(ledger.main))
    opened = {entry.account for entry in entries if isinstance(entry, data.Open)}
    closed = {entry.account for entry in entries if isinstance(entry, data.Close)}
    dates = [entry.date for entry in entries if isinstance(entry, data.Transaction)]
    currencies = options.get("operating_currency") or []
    try:
        last_change = ledger.last_change()
    except LedgerError:
        # A book without git history (a book that someone made by hand) still has its facts.
        last_change = None
    return BookInfo(
        title=title(ledger),
        location=str(ledger.root.resolve()),
        locationSource=source,
        currency=currencies[0] if currencies else "",
        accounts=len(opened - closed),
        transactions=len(dates),
        firstDate=min(dates).isoformat() if dates else None,
        lastDate=max(dates).isoformat() if dates else None,
        lastChange=last_change,
        user=user,
    )
