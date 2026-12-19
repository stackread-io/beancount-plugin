"""Categorisation rules kept in the book as `custom "rule"` entries.

    2026-12-01 custom "rule" "iban"  "AT61 1904 3002 3457 3201" Expenses:Wohnen:Energie
    2026-12-01 custom "rule" "payee" "BILLA|HOFER"              Expenses:Lebensmittel
    2026-12-01 custom "rule" "text"  "PAYPAL.*Steam"            Expenses:Freizeit:Spiele

The rules are plain Beancount: git versions them, bean-check parses them and
a Beancount viewer shows them. New books keep them in ``rules.beancount``, included from
``main.beancount``; a rule anywhere else in the book counts the same.

Kinds, and what each one is compared with:

* ``iban``  — the counterparty IBAN, exactly (spaces and case do not matter).
* ``payee`` — a case-insensitive regular expression searched in the payee.
* ``text``  — a case-insensitive regular expression searched in the narration.
  For payment providers (PayPal, Klarna) whose IBAN stands for many merchants.

The most specific kind wins: ``text`` before ``iban`` before ``payee``. Within
one kind the newer rule wins (later date, then later in the file), so a rule
can be replaced by adding a new one.

A ``payee`` pattern is tried on the payee as written and on its key (the
payee without words that contain digits, uppercased — ``proposals.payee_key``),
so ``^BILLA DANKT$`` matches "BILLA DANKT 4711".

Beancount does not check the account of a `custom` entry against `open`, so
this module does. A broken rule is skipped and reported, never fatal: one typo
must not stop an import.

``status`` gives the result of the tool ``list_rules`` as the Pydantic model
``RuleList``. The model is the contract with the browser page (ADR 0011): a
new page adds a field and changes no existing field.
"""
from __future__ import annotations

import datetime
import re
from dataclasses import dataclass, field
from pathlib import Path
from typing import Literal

from pydantic import BaseModel, Field

from .importing import normalise_iban
from .ledger import RULES_FILE, RULES_FILE_HEADER, LedgerError  # noqa: F401 (re-exported)
from .proposals import _ACCOUNT_RE, payee_key

KINDS = ("text", "iban", "payee")  # most specific first
_RANK = {kind: rank for rank, kind in enumerate(KINDS)}
_INCLUDE_RE = re.compile(r'^include\s+"' + re.escape(RULES_FILE) + r'"\s*(;.*)?$', re.MULTILINE)
_REGEX_SPECIALS = re.compile(r"([.^$*+?{}\[\]\\|()])")


@dataclass(frozen=True)
class Rule:
    kind: str
    pattern: str
    account: str
    date: str
    where: str  # "file:line"
    order: int  # position in the book, for "later wins"
    regex: re.Pattern | None = field(default=None, compare=False, repr=False)
    file: str = ""
    line: int = 0

    def matches(self, counterparty_iban: str, payee: str, narration: str) -> bool:
        if self.kind == "iban":
            return bool(counterparty_iban) and normalise_iban(counterparty_iban) == self.pattern
        if self.kind == "payee":
            # A row without a payee is grouped by its narration (group_key),
            # so a payee rule falls back to it the same way.
            name = payee or narration
            return bool(name) and (
                self.regex.search(name) is not None
                or self.regex.search(payee_key(name)) is not None
            )
        return bool(narration) and self.regex.search(narration) is not None

    def public(self) -> dict:
        return {"kind": self.kind, "pattern": self.pattern, "account": self.account,
                "date": self.date, "where": self.where}


# Why the book skips a rule. The browser page writes its German text from the code.
Reason = Literal[
    "unknown_kind", "bad_pattern", "bad_iban", "bad_account", "account_not_open", "other"]


class RuleError(ValueError):
    """A rule that the book cannot use: the English message and the reason code."""

    def __init__(self, message: str, reason: Reason = "other") -> None:
        super().__init__(message)
        self.reason: Reason = reason


@dataclass(frozen=True)
class Skipped:
    """A `custom "rule"` entry that the book skips, with its values as the book has them."""

    where: str  # "file:line"
    kind: str
    pattern: str
    account: str
    reason: Reason

    def public(self) -> dict:
        return {"where": self.where, "kind": self.kind, "pattern": self.pattern,
                "account": self.account, "reason": self.reason}


@dataclass
class RuleSet:
    rules: list[Rule] = field(default_factory=list)
    problems: list[str] = field(default_factory=list)
    skipped: list[Skipped] = field(default_factory=list)  # one for each entry of `problems`

    def match(self, counterparty_iban: str = "", payee: str = "", narration: str = "") -> Rule | None:
        hits = [r for r in self.rules if r.matches(counterparty_iban, payee, narration)]
        if not hits:
            return None
        return min(hits, key=_precedence)

    def same(self, kind: str, pattern: str) -> list[Rule]:
        """The rules with this kind and (normalised) pattern, the one in force first."""
        return sorted((r for r in self.rules if r.kind == kind and r.pattern == pattern),
                      key=_precedence)


def _precedence(rule: Rule):
    return (_RANK[rule.kind], _negate(rule.date), -rule.order)


def _negate(date: str) -> tuple[int, ...]:
    return tuple(-int(part) for part in date.split("-"))


def _load_entries(main):
    from beancount import loader

    entries, _errors, _options = loader.load_file(str(main))
    return entries


def load(main: str | Path) -> RuleSet:
    """Read every `custom "rule"` entry of the book whose main file is ``main``."""
    return from_entries(_load_entries(main))


def _opened(entries) -> set[str]:
    from beancount.core import data

    return {e.account for e in entries if isinstance(e, data.Open)}


def from_entries(entries) -> RuleSet:
    """The rules among already-loaded book ``entries``."""
    from beancount.core import data

    opened = _opened(entries)
    ruleset = RuleSet()
    customs = [e for e in entries if isinstance(e, data.Custom) and e.type == "rule"]
    for order, entry in enumerate(customs):
        where = f"{entry.meta.get('filename', '?')}:{entry.meta.get('lineno', '?')}"
        try:
            ruleset.rules.append(_parse(entry, where, order, opened))
        except ValueError as exc:
            ruleset.problems.append(f"Rule at {where} skipped: {exc}")
            ruleset.skipped.append(
                Skipped(where, *_raw_values(entry), getattr(exc, "reason", "other")))
    return ruleset


def _raw_values(entry) -> tuple[str, str, str]:
    """The kind, the pattern and the account of an entry as text. Empty for a value that is
    missing or not a text."""
    values = list(entry.values[:3]) + [None] * 3
    # The kind and the pattern are quoted texts. The account is an account or a quoted text.
    kind, pattern = (v.value if v is not None and v.dtype is str else "" for v in values[:2])
    account = values[2].value if values[2] is not None and isinstance(values[2].value, str) else ""
    return kind, pattern, account


def _parse(entry, where: str, order: int, opened: set[str]) -> Rule:
    values = entry.values
    if len(values) != 3:
        raise ValueError(
            f"needs three values (kind, pattern, account), found {len(values)}"
        )
    kind, pattern, account = values
    if kind.dtype is not str:
        raise RuleError(
            f"unknown kind {kind.value!r}; use one of {', '.join(KINDS)}", "unknown_kind")
    if pattern.dtype is not str:
        raise RuleError("the pattern must be a quoted string", "bad_pattern")
    if account.dtype is str or not isinstance(account.value, str):
        raise RuleError(
            f"{account.value!r} is not an account; write it without quotes", "bad_account"
        )
    text, regex = _validate(kind.value, pattern.value, account.value, opened)
    return Rule(kind.value, text, account.value, str(entry.date), where, order, regex,
                str(entry.meta.get("filename", "")), int(entry.meta.get("lineno", 0)))


def _validate(kind: str, pattern: str, account: str | None, opened: set[str]):
    """``(normalised pattern, compiled regex or None)``, or RuleError saying why not."""
    if kind not in KINDS:
        raise RuleError(f"unknown kind {kind!r}; use one of {', '.join(KINDS)}", "unknown_kind")
    if "\n" in pattern or "\r" in pattern:
        raise RuleError("the pattern must be one line", "bad_pattern")
    text = pattern.strip()
    if not text:
        raise RuleError("empty pattern", "bad_pattern")
    if account is not None:
        if not _ACCOUNT_RE.match(account):
            raise RuleError(
                f"{account!r} is not an account; write it without quotes, "
                "like Expenses:Groceries", "bad_account"
            )
        if account not in opened:
            raise RuleError(f"account {account} is not open in the book", "account_not_open")
    if kind == "iban":
        iban = normalise_iban(text)
        if not iban:
            raise RuleError(f"{pattern!r} is not a valid IBAN", "bad_iban")
        return iban, None
    try:
        return text, re.compile(text, re.IGNORECASE)
    except re.error as exc:
        raise RuleError(f"{text!r} is not a valid pattern ({exc})", "bad_pattern") from None


# ------------------------------------------------------------------ writing --
def quote(text: str) -> str:
    """A Beancount string literal: backslashes and quotes escaped."""
    return '"' + text.replace("\\", "\\\\").replace('"', '\\"') + '"'


def format_rule(date: str, kind: str, pattern: str, account: str) -> str:
    return f'{date} custom "rule" {quote(kind)} {quote(pattern)} {account}'


def exact_payee_pattern(key: str) -> str:
    """A payee pattern that matches exactly this payee key: ``^BILLA DANKT$``."""
    return "^" + _REGEX_SPECIALS.sub(r"\\\1", key) + "$"


# ------------------------------------------------ result of the tool list_rules --
class RulesFile(BaseModel):
    """The file rules.beancount of the book."""

    exists: bool = Field(description="True when rules.beancount exists.")
    included: bool = Field(description="True when main.beancount includes rules.beancount.")


class RuleEntry(BaseModel):
    """One rule that the book uses."""

    kind: Literal["text", "iban", "payee"] = Field(
        description="What the pattern is compared with: the narration, the IBAN or the payee.")
    pattern: str = Field(description="The pattern, normalised.")
    account: str = Field(description="The account that the rule gives to a matching row.")
    date: str = Field(description="The date of the entry, as an ISO date.")
    where: str = Field(description="The place of the entry: file and line.")


class SkippedRule(BaseModel):
    """One rule that the book skips, with its values as the book has them."""

    where: str = Field(description="The place of the entry: file and line.")
    kind: str = Field(description="The kind as the book has it. Empty when it is not a quoted text.")
    pattern: str = Field(
        description="The pattern as the book has it. Empty when it is missing or not a quoted text.")
    account: str = Field(
        description="The account as the book has it. Empty when it is missing.")
    reason: Reason = Field(
        description="Why the book skips the rule: the kind is unknown, the pattern is empty or "
                    "not a regular expression, the IBAN is not correct, the account is not an "
                    "account name, the account is not open, or a different cause.")


class RuleList(BaseModel):
    """The result of the tool `list_rules`."""

    rules_file: RulesFile
    rules: list[RuleEntry] = Field(description="The rules that the book uses, the one in force first.")
    problems: list[str] = Field(
        description="One English sentence for each rule that the book skips.")
    skipped: list[SkippedRule] = Field(
        description="The rules that the book skips, in the order of `problems`.")


def status(ledger) -> RuleList:
    ruleset = load(ledger.main)
    rules_file = ledger.root / RULES_FILE
    return RuleList(
        rules_file=RulesFile(
            exists=rules_file.exists(),
            included=bool(_INCLUDE_RE.search(ledger.main.read_text())),
        ),
        rules=[RuleEntry(**r.public()) for r in sorted(ruleset.rules, key=_precedence)],
        problems=ruleset.problems,
        skipped=[SkippedRule(**s.public()) for s in ruleset.skipped],
    )


def _in_rules_file(rule: Rule, ledger) -> bool:
    try:
        return Path(rule.file).resolve() == (ledger.root / RULES_FILE).resolve()
    except OSError:
        return False


def add(ledger, specs, date: str = "", message: str = "") -> dict:
    """Write rules ``[(kind, pattern, account), ...]`` to ``rules.beancount``.

    A rule with the same kind and pattern in ``rules.beancount`` is replaced; an
    identical rule already in force is left alone. Every rule is checked before
    anything is written: one bad rule refuses the whole call.
    """
    date = date or datetime.date.today().isoformat()
    try:
        datetime.date.fromisoformat(date)
    except ValueError:
        raise LedgerError(f"{date!r} is not a date like 2026-12-01. Nothing was written.") from None

    def plan():
        entries = _load_entries(ledger.main)
        opened = _opened(entries)
        ruleset = from_entries(entries)
        wanted: dict[tuple[str, str], str] = {}
        for kind, pattern, account in specs:
            try:
                text, _regex = _validate(kind, pattern, account, opened)
            except ValueError as exc:
                raise LedgerError(f"Rule refused: {exc}. Nothing was written.") from None
            wanted[(kind, text)] = account  # the last one for a pattern wins
        lines, drop = [], set()
        for (kind, text), account in wanted.items():
            same = ruleset.same(kind, text)
            if same and same[0].account == account:
                continue
            drop |= {r.line for r in same if _in_rules_file(r, ledger)}
            lines.append(format_rule(date, kind, text, account))
        return lines, drop

    count = len(specs)
    message = message or f"Add {count} categorisation rule{'s' if count != 1 else ''}"
    outcome = ledger.edit_rules(plan, message)
    return {**outcome, "date": date}


def remove(ledger, kind: str, pattern: str) -> dict:
    """Remove the rules with this kind and pattern from ``rules.beancount``."""
    try:
        text, _regex = _validate(kind, pattern, None, set())
    except ValueError as exc:
        raise LedgerError(f"Rule refused: {exc}. Nothing was written.") from None
    elsewhere: list[str] = []

    def plan():
        same = load(ledger.main).same(kind, text)
        if not same:
            raise LedgerError(f"No rule {kind} {text!r} in the book. Nothing was written.")
        inside = {r.line for r in same if _in_rules_file(r, ledger)}
        elsewhere.extend(r.where for r in same if not _in_rules_file(r, ledger))
        if not inside:
            raise LedgerError(
                f"The rule {kind} {text!r} is not in {RULES_FILE} but in "
                f"{', '.join(elsewhere)}. Remove it there by hand. Nothing was written."
            )
        return [], inside

    outcome = ledger.edit_rules(plan, f"Remove categorisation rule {kind} {text}")
    return {**outcome, "not_removed": elsewhere}
