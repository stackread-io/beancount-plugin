"""Category suggestions from the book's own history.

Which account did earlier transactions on the same bank account use for this
counterparty? Asked by counterparty IBAN first (the `counterparty-iban`
metadata the importer writes), by payee name otherwise — through
``proposals.payee_key``, the same key the import groups payees by.

A transaction teaches only when its choice is clear: it touches the imported
bank account, is not flagged ``!``, and has exactly one other account besides
the rounding leg. Placeholders (``Expenses:Unclassified``,
``Income:Unclassified``) teach nothing; they are the absence of a choice.

A suggestion is made only when the history is unambiguous: every earlier
transaction used the same account. Otherwise the alternatives are reported
with their counts and the row stays for the person to decide.
"""
from __future__ import annotations

from collections import Counter, defaultdict
from dataclasses import dataclass, field
from pathlib import Path

from .importing import (
    COUNTERPARTY_IBAN_KEY,
    EXPENSE_PLACEHOLDER,
    INCOME_PLACEHOLDER,
    normalise_iban,
)
from .ledger import ROUNDING_ACCOUNT
from .proposals import payee_key

_NOT_A_CHOICE = {EXPENSE_PLACEHOLDER, INCOME_PLACEHOLDER, ROUNDING_ACCOUNT}


@dataclass(frozen=True)
class Suggestion:
    account: str | None  # None when ambiguous
    basis: str  # "iban" or "payee"
    count: int  # earlier transactions behind it
    alternatives: dict[str, int] = field(default_factory=dict)  # most used first

    @property
    def ambiguous(self) -> bool:
        return self.account is None


@dataclass
class History:
    by_iban: dict[str, Counter] = field(default_factory=lambda: defaultdict(Counter))
    by_payee: dict[str, Counter] = field(default_factory=lambda: defaultdict(Counter))

    def suggest(self, counterparty_iban: str = "", payee: str = "", narration: str = "") -> Suggestion | None:
        iban = normalise_iban(counterparty_iban or "")
        if iban and iban in self.by_iban:
            return _suggestion(self.by_iban[iban], "iban")
        name = payee or narration
        key = payee_key(name) if name else ""
        if key and key in self.by_payee:
            return _suggestion(self.by_payee[key], "payee")
        return None

    def teach(self, account: str, iban: str, payee: str) -> None:
        if iban:
            self.by_iban[iban][account] += 1
        if payee:
            self.by_payee[payee_key(payee)][account] += 1


def _suggestion(counts: Counter, basis: str) -> Suggestion:
    ranked = dict(sorted(counts.items(), key=lambda kv: (-kv[1], kv[0])))
    total = sum(ranked.values())
    account = next(iter(ranked)) if len(ranked) == 1 else None
    return Suggestion(account, basis, total, ranked)


def learn(entries, account: str) -> History:
    from beancount.core import data

    hist = History()
    closed = {e.account for e in entries if isinstance(e, data.Close)}
    for entry in entries:
        if not isinstance(entry, data.Transaction) or entry.flag == "!":
            continue
        accounts = {p.account for p in entry.postings}
        if account not in accounts:
            continue
        others = accounts - {account} - {ROUNDING_ACCOUNT}
        if len(others) != 1:
            continue
        other = next(iter(others))
        if other in _NOT_A_CHOICE or other in closed:
            continue
        iban = normalise_iban(str((entry.meta or {}).get(COUNTERPARTY_IBAN_KEY, "")))
        hist.teach(other, iban, entry.payee or entry.narration or "")
    return hist


def load(main: str | Path, account: str) -> History:
    """Learn from the book whose main file is ``main``, for bank ``account``."""
    from beancount import loader

    entries, _errors, _options = loader.load_file(str(main))
    return learn(entries, account)
