"""The transactions of the book as data: the result of the tool `list_transactions`.

The browser page "Buchungen" (plugin/ui) reads this result (ADR 0011, layer L2). The
result holds data of the book, not the form of a page: the page makes its rows.
The Pydantic models are the contract with the page: tools/gen_ui_types.py writes
the TypeScript types from them. Add a field for a new need. Do not change a field.
"""
from __future__ import annotations

import datetime
import hashlib
from pathlib import Path

from pydantic import BaseModel, Field

from .ledger import LedgerError


class PostingEntry(BaseModel):
    """One posting of a transaction."""

    account: str = Field(description="The full account, for example Expenses:Food.")
    amount: str = Field(
        description="The units of the posting as a decimal string, with a point and without "
                    "groups: \"-64.37\". Empty when the book gives the posting no number.")
    currency: str = Field(description="The currency of the amount. Empty when `amount` is empty.")


class TransactionEntry(BaseModel):
    """One transaction of the book."""

    id: str = Field(
        description="An id of the transaction. It stays the same between loads while the "
                    "transaction does not change. It does not depend on the place in the book.")
    date: str = Field(description="The date, as an ISO date.")
    flag: str = Field(description="The flag: \"*\" for booked, \"!\" for open, or a different flag.")
    payee: str = Field(description="The payee. Empty when the transaction has none.")
    narration: str = Field(description="The narration. Empty when the transaction has none.")
    tags: list[str] = Field(description="The tags without \"#\", in alphabetical order.")
    where: str = Field(
        description="The place in the book: the file, relative to the directory of the book, "
                    "and the line.")
    postings: list[PostingEntry] = Field(description="The postings, in the order of the book.")


class TransactionList(BaseModel):
    """The result of the tool `list_transactions`."""

    operating_currency: str = Field(
        description="The first operating currency of the book. Empty when the book sets none.")
    transactions: list[TransactionEntry] = Field(
        description="The transactions of the period, in the order of the date.")


def _date(text: str, name: str) -> datetime.date | None:
    if not text.strip():
        return None
    try:
        return datetime.date.fromisoformat(text.strip())
    except ValueError:
        raise LedgerError(
            f"{name}={text!r} is not a date like 2026-12-01. Give an ISO date, or leave it empty."
        ) from None


def _where(meta: dict, root: Path) -> str:
    filename = str(meta.get("filename", "?"))
    try:
        filename = Path(filename).resolve().relative_to(root.resolve()).as_posix()
    except (OSError, ValueError):
        pass  # a file outside the directory of the book keeps its path
    return f"{filename}:{meta.get('lineno', '?')}"


def _posting(posting) -> PostingEntry:
    units = posting.units
    number = getattr(units, "number", None)
    if number is None or not isinstance(getattr(units, "currency", None), str):
        return PostingEntry(account=posting.account, amount="", currency="")
    return PostingEntry(account=posting.account, amount=format(number, "f"), currency=units.currency)


def _content_id(entry, postings: list[PostingEntry]) -> str:
    """A hash of the content of the transaction: the same text gives the same id."""
    parts = [entry.date.isoformat(), entry.flag or "", entry.payee or "", entry.narration or "",
             ",".join(sorted(entry.tags or ()))]
    parts += [f"{p.account} {p.amount} {p.currency}" for p in postings]
    return hashlib.sha256("\x1f".join(parts).encode("utf-8")).hexdigest()[:12]


def listing(ledger, date_from: str = "", date_to: str = "") -> TransactionList:
    """The transactions of the book from `date_from` to `date_to`, both days included."""
    from beancount import loader
    from beancount.core import data

    first = _date(date_from, "date_from")
    last = _date(date_to, "date_to")
    if first and last and first > last:
        raise LedgerError(
            f"date_from={date_from!r} is after date_to={date_to!r}. Give the earlier date first.")

    # Loader errors are for bean-check: a book with one bad line still has transactions.
    entries, _errors, options = loader.load_file(str(ledger.main))
    currencies = options.get("operating_currency") or []

    seen: dict[str, int] = {}
    transactions = []
    for entry in entries:
        if not isinstance(entry, data.Transaction):
            continue
        postings = [_posting(posting) for posting in entry.postings]
        # Two transactions with the same content get "<hash>" and "<hash>-2", in the order of
        # the book. The count runs over the whole book, so a period does not change an id.
        content = _content_id(entry, postings)
        seen[content] = seen.get(content, 0) + 1
        if (first and entry.date < first) or (last and entry.date > last):
            continue
        transactions.append(TransactionEntry(
            id=content if seen[content] == 1 else f"{content}-{seen[content]}",
            date=entry.date.isoformat(),
            flag=entry.flag or "",
            payee=entry.payee or "",
            narration=entry.narration or "",
            tags=sorted(entry.tags or ()),
            where=_where(entry.meta, ledger.root),
            postings=postings,
        ))
    return TransactionList(
        operating_currency=currencies[0] if currencies else "",
        transactions=transactions,
    )
