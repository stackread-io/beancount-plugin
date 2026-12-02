"""Categorisation rules kept in the book as `custom "rule"` entries.

    2026-12-01 custom "rule" "iban"  "AT61 1904 3002 3457 3201" Expenses:Wohnen:Energie
    2026-12-01 custom "rule" "payee" "BILLA|HOFER"              Expenses:Lebensmittel
    2026-12-01 custom "rule" "text"  "PAYPAL.*Steam"            Expenses:Freizeit:Spiele

The rules are plain Beancount: git versions them, bean-check parses them and
Fava shows them. New books keep them in ``rules.beancount``, included from
``main.beancount``; a rule anywhere else in the book counts the same.

Kinds, and what each one is compared with:

* ``iban``  — the counterparty IBAN, exactly (spaces and case do not matter).
* ``payee`` — a case-insensitive regular expression searched in the payee.
* ``text``  — a case-insensitive regular expression searched in the narration.
  For payment providers (PayPal, Klarna) whose IBAN stands for many merchants.

The most specific kind wins: ``text`` before ``iban`` before ``payee``. Within
one kind the newer rule wins (later date, then later in the file), so a rule
can be replaced by adding a new one.

Beancount does not check the account of a `custom` entry against `open`, so
this module does. A broken rule is skipped and reported, never fatal: one typo
must not stop an import.
"""
from __future__ import annotations

import re
from dataclasses import dataclass, field
from pathlib import Path

from .importing import normalise_iban
from .ledger import RULES_FILE, RULES_FILE_HEADER  # noqa: F401 (re-exported)

KINDS = ("text", "iban", "payee")  # most specific first
_RANK = {kind: rank for rank, kind in enumerate(KINDS)}


@dataclass(frozen=True)
class Rule:
    kind: str
    pattern: str
    account: str
    date: str
    where: str  # "file:line"
    order: int  # position in the book, for "later wins"
    regex: re.Pattern | None = field(default=None, compare=False, repr=False)

    def matches(self, counterparty_iban: str, payee: str, narration: str) -> bool:
        if self.kind == "iban":
            return bool(counterparty_iban) and normalise_iban(counterparty_iban) == self.pattern
        text = payee if self.kind == "payee" else narration
        return bool(text) and self.regex.search(text) is not None


@dataclass
class RuleSet:
    rules: list[Rule] = field(default_factory=list)
    problems: list[str] = field(default_factory=list)

    def match(self, counterparty_iban: str = "", payee: str = "", narration: str = "") -> Rule | None:
        hits = [r for r in self.rules if r.matches(counterparty_iban, payee, narration)]
        if not hits:
            return None
        return min(hits, key=lambda r: (_RANK[r.kind], _negate(r.date), -r.order))


def _negate(date: str) -> tuple[int, ...]:
    return tuple(-int(part) for part in date.split("-"))


def load(main: str | Path) -> RuleSet:
    """Read every `custom "rule"` entry of the book whose main file is ``main``."""
    from beancount import loader

    entries, _errors, _options = loader.load_file(str(main))
    return from_entries(entries)


def from_entries(entries) -> RuleSet:
    """The rules among already-loaded book ``entries``."""
    from beancount.core import data

    opened = {e.account for e in entries if isinstance(e, data.Open)}
    ruleset = RuleSet()
    customs = [e for e in entries if isinstance(e, data.Custom) and e.type == "rule"]
    for order, entry in enumerate(customs):
        where = f"{entry.meta.get('filename', '?')}:{entry.meta.get('lineno', '?')}"
        try:
            ruleset.rules.append(_parse(entry, where, order, opened))
        except ValueError as exc:
            ruleset.problems.append(f"Rule at {where} skipped: {exc}")
    return ruleset


def _parse(entry, where: str, order: int, opened: set[str]) -> Rule:
    values = entry.values
    if len(values) != 3:
        raise ValueError(
            f"needs three values (kind, pattern, account), found {len(values)}"
        )
    kind, pattern, account = values
    if kind.dtype is not str or kind.value not in KINDS:
        raise ValueError(f"unknown kind {kind.value!r}; use one of {', '.join(KINDS)}")
    if pattern.dtype is not str:
        raise ValueError("the pattern must be a quoted string")
    if not pattern.value.strip():
        raise ValueError("empty pattern")
    if account.dtype is str or not isinstance(account.value, str) or ":" not in account.value:
        raise ValueError(
            f"{account.value!r} is not an account; write it without quotes"
        )
    if account.value not in opened:
        raise ValueError(f"account {account.value} is not open in the book")

    regex = None
    text = pattern.value.strip()
    if kind.value == "iban":
        text = normalise_iban(text)
        if not text:
            raise ValueError(f"{pattern.value!r} is not a valid IBAN")
    else:
        try:
            regex = re.compile(text, re.IGNORECASE)
        except re.error as exc:
            raise ValueError(f"{text!r} is not a valid pattern ({exc})") from None
    return Rule(kind.value, text, account.value, str(entry.date), where, order, regex)
