"""The data of a debt: balance, interest rate and minimum payment.

A debt is a ``Liabilities`` account with a balance. The balance comes from the
transactions of the book. The interest rate of a year in percent and the minimum
payment of a month are metadata of the ``open`` entry of the account (spec #134,
Q6, ADR 0011), the same model as ``gruppe:`` and ``rahmen:``:

    2024-01-01 open Liabilities:Bank:Kredit EUR
      zinssatz: 4.5
      mindestrate: 150.00

``list_debts`` reads the three values. ``propose`` and ``commit`` set the two
metadata values of one account in two steps (FL-6): ``propose`` writes nothing
and keeps the change beside the book, ``commit`` writes that change as one
commit. ``Ledger.revert`` of the commit removes the values again.

The messages are UI text for the end user: German (Austria), amounts as
"1.234,56 €", percent as "4,5 %" (F-1, F-7, F-15), short account names (F-12).
"""
from __future__ import annotations

import json
import re
import secrets
from datetime import date
from decimal import Decimal, InvalidOperation
from pathlib import Path

from .ledger import LedgerError
from .proposals import _prune, _write_atomic, store_root

RATE_KEY = "zinssatz"
PAYMENT_KEY = "mindestrate"
RATE_MAX = Decimal(100)
KEEP_PROPOSALS = 50

NBSP = " "
MINUS = "−"

_PROPOSAL_ID_RE = re.compile(r"^dbt_[0-9a-f]{12}$")
_NUMBER_RE = re.compile(r"^-?\d+([.,]\d+)?$")
_UNIT_RE = re.compile(r"\s*(%|€|EUR)$")
_META_LINE_RE = re.compile(r"^(\s+)([a-z][A-Za-z0-9_-]*):")

# The name of each value in a message.
_LABELS = {
    "interest_rate": "Zinssatz",
    "minimum_payment": "Mindestrate",
}
UNCHANGED = "Das Plugin hat nichts geschrieben."


class DebtError(LedgerError):
    """A refusal of this module, with a message for the end user. Nothing is written."""


# ------------------------------------------------------------------- format --
def _grouped(number: Decimal, places: int) -> str:
    text = f"{abs(number):,.{places}f}".replace(",", " ").replace(".", ",").replace(" ", ".")
    return (MINUS if number < 0 else "") + text


def format_amount(number: Decimal, currency: str) -> str:
    """"1.234,56 €" (F-1, F-2, F-7); the ISO code for a different currency (F-6)."""
    return f"{_grouped(number, 2)}{NBSP}{'€' if currency == 'EUR' else currency}"


def _rate_places(number: Decimal) -> int:
    """1 decimal place at minimum, 2 at maximum (F-15)."""
    return 1 if number == number.quantize(Decimal("0.1")) else 2


def format_rate(number: Decimal) -> str:
    """"4,5 %" (F-15)."""
    return f"{_grouped(number, _rate_places(number))}{NBSP}%"


def labels_of(accounts: list[str]) -> dict[str, str]:
    """The last part of each account, or the last two parts when two accounts end the same."""
    last = [account.split(":")[-1] for account in accounts]
    return {
        account: name if last.count(name) == 1 else " ".join(account.split(":")[-2:])
        for account, name in zip(accounts, last)
    }


# ------------------------------------------------------------------ reading --
class _Book:
    """The entries of the book that the debts need."""

    def __init__(self, ledger):
        from beancount import loader
        from beancount.core import data

        entries, _errors, options = loader.load_file(str(ledger.main))
        self.entries = entries
        self.operating = (options.get("operating_currency") or ["EUR"])[0]
        self.opens = {e.account: e for e in entries if isinstance(e, data.Open)}
        self.closed = {e.account for e in entries if isinstance(e, data.Close)}
        self._transaction = data.Transaction

    def liabilities(self) -> list[str]:
        return sorted(
            a for a in self.opens if a.split(":")[0] == "Liabilities" and a not in self.closed
        )

    def currency(self, account: str) -> str:
        return (self.opens[account].currencies or [self.operating])[0]

    def owed(self, today: date) -> dict[str, dict[str, Decimal]]:
        """For each account, the amount owed in each currency, up to ``today``.

        A liability has a negative balance in the book. The amount owed is the
        balance with the opposite sign.
        """
        owed: dict[str, dict[str, Decimal]] = {}
        for entry in self.entries:
            if not isinstance(entry, self._transaction) or entry.date > today:
                continue
            for posting in entry.postings:
                if posting.account.startswith("Liabilities:") and posting.units is not None:
                    by_currency = owed.setdefault(posting.account, {})
                    currency = posting.units.currency
                    by_currency[currency] = by_currency.get(currency, Decimal(0)) - posting.units.number
        return owed


def _stored(value, key: str, currency: str) -> tuple[Decimal | None, str | None]:
    """A metadata value of the book as a number, or the reason why it is not usable."""
    if value is None:
        return None, None
    number = getattr(value, "number", value)
    other = getattr(value, "currency", currency)
    try:
        number = Decimal(str(number).replace(",", "."))
    except InvalidOperation:
        return None, f'Der Wert "{value}" von {key}: ist keine Zahl.'
    if not number.is_finite():
        return None, f'Der Wert "{value}" von {key}: ist keine Zahl.'
    if other != currency:
        return None, f"Der Wert von {key}: ist in {other}, das Konto in {currency}."
    if number < 0 or (key == RATE_KEY and number > RATE_MAX):
        limit = "von 0 bis 100" if key == RATE_KEY else "ab 0"
        return None, f'Der Wert "{value}" von {key}: liegt nicht im Bereich {limit}.'
    return number, None


def _values(book: _Book, account: str) -> tuple[dict[str, Decimal | None], list[str]]:
    meta = book.opens[account].meta or {}
    currency = book.currency(account)
    if hasattr(meta.get(RATE_KEY), "currency"):
        rate, rate_problem = None, f"Der Wert von {RATE_KEY}: ist ein Betrag, kein Prozentwert."
    else:
        rate, rate_problem = _stored(meta.get(RATE_KEY), RATE_KEY, currency)
    payment, payment_problem = _stored(meta.get(PAYMENT_KEY), PAYMENT_KEY, currency)
    problems = [p for p in (rate_problem, payment_problem) if p]
    return {"interest_rate": rate, "minimum_payment": payment}, problems


def _plain(number: Decimal | None, field: str) -> str | None:
    if number is None:
        return None
    return f"{number:.{_rate_places(number) if field == 'interest_rate' else 2}f}"


def _shown(number: Decimal | None, field: str, currency: str) -> str:
    if number is None:
        return "fehlt"
    if field == "interest_rate":
        return f"{format_rate(number)} pro Jahr"
    return f"{format_amount(number, currency)} pro Monat"


def list_debts(ledger, today: date | None = None) -> dict:
    """Each ``Liabilities`` account that owes an amount, with its three values."""
    today = today or date.today()
    book = _Book(ledger)
    owed = book.owed(today)
    rows = []
    for account in book.liabilities():
        currency = book.currency(account)
        balance = owed.get(account, {}).get(currency, Decimal(0))
        if balance <= 0:
            continue
        values, problems = _values(book, account)
        missing = [field for field, value in values.items() if value is None]
        row = {
            "account": account,
            "name": "",
            "currency": currency,
            "balance": f"{balance:.2f}",
            "interest_rate": _plain(values["interest_rate"], "interest_rate"),
            "minimum_payment": _plain(values["minimum_payment"], "minimum_payment"),
            "missing": missing,
            "text": {
                "balance": format_amount(balance, currency),
                "interest_rate": _shown(values["interest_rate"], "interest_rate", currency),
                "minimum_payment": _shown(values["minimum_payment"], "minimum_payment", currency),
            },
        }
        if problems:
            row["problems"] = problems
        others = sorted(c for c, n in owed.get(account, {}).items() if c != currency and n != 0)
        if others:
            row["other_currencies"] = others
        rows.append(row)
    names = labels_of([row["account"] for row in rows])
    for row in rows:
        row["name"] = names[row["account"]]
    return {"as_of": today.isoformat(), "debts": rows, "message": _list_message(rows)}


def _list_message(rows: list[dict]) -> str:
    if not rows:
        return "Keine Schulden gefunden. Kein Schuldenkonto hat einen offenen Betrag."
    count = "1 Schuld" if len(rows) == 1 else f"{len(rows)} Schulden"
    open_rows = [row for row in rows if row["missing"]]
    if not open_rows:
        return f"{count}. Zinssatz und Mindestrate sind bei jeder Schuld eingetragen."
    parts = [
        f"{row['name']} ({' und '.join(_LABELS[field] for field in row['missing'])})"
        for row in open_rows
    ]
    return (
        f"{count}. Es fehlt: {', '.join(parts)}. Ein Plan braucht beide Werte "
        "für jede Schuld."
    )


# ------------------------------------------------------------------ writing --
def _number(text: str, field: str) -> Decimal:
    label = _LABELS[field]
    cleaned = _UNIT_RE.sub("", str(text).strip().replace(NBSP, " ")).strip()
    if not _NUMBER_RE.match(cleaned):
        example = "4,5" if field == "interest_rate" else "150,00"
        raise DebtError(
            f'"{text}" ist keine Zahl für das Feld {label}. Gib eine Zahl ohne '
            f"Tausenderpunkt an, zum Beispiel {example}. {UNCHANGED}"
        )
    number = Decimal(cleaned.replace(",", "."))
    if field == "interest_rate" and not 0 <= number <= RATE_MAX:
        raise DebtError(
            f"Der Zinssatz {format_rate(number)} liegt nicht im Bereich von "
            f"0{NBSP}% bis 100{NBSP}%. Gib den Zinssatz pro Jahr in Prozent an, "
            f"zum Beispiel 4,5. {UNCHANGED}"
        )
    if field == "minimum_payment" and number < 0:
        raise DebtError(
            f"Die Mindestrate {_grouped(number, 2)} liegt unter 0. Gib einen Betrag "
            f"pro Monat ab 0 an, zum Beispiel 150,00. {UNCHANGED}"
        )
    if number != number.quantize(Decimal("0.01")):
        raise DebtError(
            f'Das Feld {label} hat höchstens 2 Nachkommastellen, "{text}" hat mehr. '
            f"Runde den Wert auf 2 Nachkommastellen. {UNCHANGED}"
        )
    return number


def _debt_account(book: _Book, account: str) -> str:
    account = (account or "").strip()
    known = book.liabilities()
    if account in known:
        return account
    if account in book.closed:
        problem = f"Das Konto {account} ist geschlossen."
    elif account in book.opens:
        problem = f"Das Konto {account} ist kein Schuldenkonto."
    elif account:
        problem = f"Das Konto {account} gibt es nicht."
    else:
        problem = "Das Konto fehlt."
    labels = labels_of(known)
    names = ", ".join(f"{labels[a]} ({a})" for a in known) or "keines"
    raise DebtError(
        f"{problem} Zinssatz und Mindestrate gehören zu einem offenen Konto unter "
        f"Liabilities. Diese Konten gibt es: {names}. {UNCHANGED}"
    )


def _source(ledger, book: _Book, account: str) -> tuple[str, int]:
    """The file (relative to the book) and the line number of the ``open`` entry."""
    meta = book.opens[account].meta or {}
    try:
        name = Path(meta["filename"]).resolve().relative_to(Path(ledger.root).resolve())
    except (KeyError, ValueError):
        raise DebtError(
            f"Der Eintrag open von {account} ist in einer Datei außerhalb des "
            "Buchordners. Dort schreibt das Plugin nicht. Trag zinssatz: und "
            f"mindestrate: in dieser Datei selbst ein. {UNCHANGED}"
        ) from None
    return name.as_posix(), int(meta["lineno"])


def _block(lines: list[str], lineno: int) -> tuple[int, int]:
    """The line range [start, end) of the ``open`` entry and its indented lines."""
    start = lineno - 1
    end = start + 1
    while end < len(lines) and lines[end].strip() and lines[end][0].isspace():
        end += 1
    return start, end


def _with_values(text: str, lineno: int, values: dict[str, str]) -> tuple[str, str, str]:
    """The file with ``key: value`` set on the entry at ``lineno``.

    Returns the new file text, the entry before and the entry after.
    """
    lines = text.splitlines(keepends=True)
    start, end = _block(lines, lineno)
    block = lines[start:end]
    newline = "\r\n" if block[0].endswith("\r\n") else "\n"
    if not block[-1].endswith(("\n", "\r")):
        block[-1] += newline
    indent = next((m.group(1) for m in map(_META_LINE_RE.match, block[1:]) if m), "  ")
    for key, value in values.items():
        line = f"{indent}{key}: {value}{newline}"
        at = [
            i for i, old in enumerate(block[1:], start=1)
            if (m := _META_LINE_RE.match(old)) and m.group(2) == key
        ]
        if at:
            block[at[0]] = line
        else:
            block.append(line)
    before = "".join(lines[start:end]).rstrip("\r\n")
    after = "".join(block).rstrip("\r\n")
    return "".join(lines[:start] + block + lines[end:]), before, after


def _proposal_path(book_root, proposal_id: str) -> Path:
    proposal_id = (proposal_id or "").strip()
    if not _PROPOSAL_ID_RE.match(proposal_id):
        raise DebtError(
            f'"{proposal_id}" ist keine Vorschau-ID. Eine Vorschau-ID beginnt mit dbt_ '
            f"und kommt vom ersten Aufruf von set_debt_data. {UNCHANGED}"
        )
    return store_root(book_root) / "debt-data" / f"{proposal_id}.json"


def propose(ledger, account: str, interest_rate: str = "", minimum_payment: str = "") -> dict:
    """The preview of a change of the two values of one account. Writes nothing."""
    given = {
        field: _number(text, field)
        for field, text in (("interest_rate", interest_rate), ("minimum_payment", minimum_payment))
        if str(text or "").strip()
    }
    book = _Book(ledger)
    account = _debt_account(book, account)
    name = labels_of(book.liabilities())[account]
    if not given:
        raise DebtError(
            f"Für {name} fehlt ein Wert. Gib den Zinssatz pro Jahr in Prozent, die "
            f"Mindestrate pro Monat oder beide an. {UNCHANGED}"
        )
    currency = book.currency(account)
    current, _problems = _values(book, account)
    file, lineno = _source(ledger, book, account)
    changes = [
        {
            "field": field,
            "key": RATE_KEY if field == "interest_rate" else PAYMENT_KEY,
            "before": _plain(current[field], field),
            "after": _plain(number, field),
            "before_text": _shown(current[field], field, currency),
            "after_text": _shown(number, field, currency),
        }
        for field, number in given.items()
    ]
    changed = [c for c in changes if c["before"] != c["after"]]
    result = {"written": False, "account": account, "name": name, "currency": currency,
              "changes": changed}
    if not changed:
        result["message"] = (
            f"{name} hat diese Werte schon: "
            + ", ".join(f"{_LABELS[c['field']]} {c['after_text']}" for c in changes)
            + ". Es gibt nichts zu schreiben."
        )
        return result
    _text, before, after = _with_values(
        (Path(ledger.root) / file).read_text(), lineno, {c["key"]: c["after"] for c in changed}
    )
    record = {
        "proposal_id": "dbt_" + secrets.token_hex(6),
        "account": account,
        "values": {c["key"]: c["after"] for c in changed},
        "entry_before": before,
    }
    path = _proposal_path(ledger.root, record["proposal_id"])
    _write_atomic(path, json.dumps(record).encode())
    _prune(path.parent, "dbt_*.json", KEEP_PROPOSALS, ())
    result.update(
        proposal_id=record["proposal_id"],
        entry_before=before,
        entry_after=after,
        message=(
            f"Vorschau für {name}, noch nichts geschrieben: "
            + ", ".join(
                f"{_LABELS[c['field']]} {c['after_text']} (bisher: {c['before_text']})"
                for c in changed
            )
            + "."
        ),
        next_step=(
            "Show the person the values of `message` and wait for a yes. Then call "
            "set_debt_data again with only this proposal_id."
        ),
    )
    return result


def commit(ledger, proposal_id: str) -> dict:
    """Write the change of a preview as one commit."""
    path = _proposal_path(ledger.root, proposal_id)
    try:
        record = json.loads(path.read_text())
    except FileNotFoundError:
        raise DebtError(
            f"Die Vorschau {proposal_id.strip()} gibt es nicht mehr. Sie ist schon "
            "geschrieben oder zu alt. Ruf set_debt_data mit Konto und Werten neu auf. "
            f"{UNCHANGED}"
        ) from None
    account = record["account"]

    def plan() -> dict[str, str]:
        book = _Book(ledger)
        _debt_account(book, account)
        file, lineno = _source(ledger, book, account)
        text, before, _after = _with_values(
            (Path(ledger.root) / file).read_text(), lineno, record["values"]
        )
        if before != record["entry_before"]:
            raise DebtError(
                f"Der Eintrag open von {account} hat sich seit der Vorschau geändert. "
                "Ruf set_debt_data mit Konto und Werten neu auf und zeig die neue "
                f"Vorschau. {UNCHANGED}"
            )
        return {file: text}

    try:
        done = ledger.edit_files(
            plan, f"Set {' and '.join(record['values'])} of {account}"
        )
    except DebtError:
        raise
    except LedgerError as error:
        raise DebtError(
            f"Die Werte von {account} sind nicht gespeichert. {UNCHANGED}\n{error}"
        ) from None
    path.unlink(missing_ok=True)

    book = _Book(ledger)
    name = labels_of(book.liabilities())[account]
    currency = book.currency(account)
    values, _problems = _values(book, account)
    return {
        "written": True,
        "commit": done.commit,
        "account": account,
        "name": name,
        "interest_rate": _plain(values["interest_rate"], "interest_rate"),
        "minimum_payment": _plain(values["minimum_payment"], "minimum_payment"),
        "message": (
            f"{name} gespeichert: Zinssatz {_shown(values['interest_rate'], 'interest_rate', currency)}, "
            f"Mindestrate {_shown(values['minimum_payment'], 'minimum_payment', currency)}."
        ),
        "undo": f"To undo this change, call revert with the commit {done.commit}.",
    }
