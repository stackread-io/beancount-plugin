"""The data of a debt: balance, interest rate and minimum payment.

A debt is a ``Liabilities`` account with a balance. The balance comes from the
transactions of the book. The interest rate of a year in percent and the minimum
payment of a month are metadata of the ``open`` entry of the account (spec #134,
Q6, ADR 0013), the same model as ``gruppe:`` and ``rahmen:``:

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
from typing import Literal

from pydantic import BaseModel, Field

from .debt_plan import format_amount
from .ledger import LedgerError
from .proposals import _prune, _write_atomic, store_root

RATE_KEY = "zinssatz"
PAYMENT_KEY = "mindestrate"
RATE_MAX = Decimal(100)
KEEP_PROPOSALS = 50

NBSP = " "
MINUS = "−"

_PROPOSAL_ID_RE = re.compile(r"^dbt_[0-9a-f]{12}$")
_NUMBER_RE = re.compile(r"^-?[0-9]{1,12}(?:[.,]([0-9]+))?$")
_UNIT_RE = {
    "interest_rate": re.compile(r"\s*%$"),
    "minimum_payment": re.compile(r"\s*(€|EUR)$"),
}
_OPEN_LINE_RE = re.compile(r"^\d{4}-\d{2}-\d{2}\s+open\s+(\S+)")
_META_LINE_RE = re.compile(r"^(\s+)([a-z][A-Za-z0-9_-]*):")

# The name of each value in a message.
_LABELS = {
    "interest_rate": "Zinssatz",
    "minimum_payment": "Mindestrate",
}
UNCHANGED = "Das Plugin hat nichts geschrieben."


# --------------------------------------------------------------- contract ----
# The result of the tool `list_debts`. The browser page reads it over HTTP, so
# the model is the contract with the page (ADR 0011, spec #71, Q24).
class DebtText(BaseModel):
    """The values of a debt in the format for the person."""

    balance: str = Field(description='The balance, for example "2.600,00 €".')
    interest_rate: str = Field(description='The interest rate, for example "12,9 % pro Jahr", or "fehlt".')
    minimum_payment: str = Field(description='The minimum payment, for example "80,00 € pro Monat", or "fehlt".')


class DebtRow(BaseModel):
    """One debt: a `Liabilities` account that owes an amount."""

    account: str
    name: str = Field(description="The short name of the account.")
    currency: str
    balance: str = Field(description="The amount owed today, above 0, as a decimal string.")
    interest_rate: str | None = Field(
        description="The interest rate of a year in percent, as a decimal string. Null: the book does not have it."
    )
    minimum_payment: str | None = Field(
        description="The minimum payment of a month, as a decimal string. Null: the book does not have it."
    )
    missing: list[Literal["interest_rate", "minimum_payment"]] = Field(
        description="The values that the book does not have."
    )
    text: DebtText
    problems: list[str] = Field(
        default_factory=list, description="Each value of the book that the tool cannot read, in German."
    )
    other_currencies: list[str] = Field(
        default_factory=list, description="Each other currency in which the account has an amount."
    )


class DebtList(BaseModel):
    """The debts of the book."""

    as_of: str = Field(description="The ISO date of the balances.")
    debts: list[DebtRow]
    message: str = Field(description="A summary in German for the person.")


class DebtError(LedgerError):
    """A refusal of this module, with a message for the end user. Nothing is written."""


# ------------------------------------------------------------------- format --
def _grouped(number: Decimal, places: int) -> str:
    text = f"{abs(number):,.{places}f}".replace(",", " ").replace(".", ",").replace(" ", ".")
    return (MINUS if number < 0 else "") + text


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

    def currency(self, account: str, owed: dict[str, Decimal] | None = None) -> str:
        """The currency of the debt of an account.

        The first currency of the ``open`` entry, else the operating currency.
        If the account owes nothing in it, the first currency in which it owes
        an amount.
        """
        main = (self.opens[account].currencies or [self.operating])[0]
        owing = sorted(c for c, n in (owed or {}).items() if n > 0)
        return main if main in owing or not owing else owing[0]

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


def _values(book: _Book, account: str, currency: str) -> tuple[dict[str, Decimal | None], list[str]]:
    meta = book.opens[account].meta or {}
    if hasattr(meta.get(RATE_KEY), "currency"):
        rate, rate_problem = None, f"Der Wert von {RATE_KEY}: ist ein Betrag, kein Prozentwert."
    else:
        rate, rate_problem = _stored(meta.get(RATE_KEY), RATE_KEY, currency)
    payment, payment_problem = _stored(meta.get(PAYMENT_KEY), PAYMENT_KEY, currency)
    problems = [
        f"{p} Nenn Claude den richtigen Wert." for p in (rate_problem, payment_problem) if p
    ]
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
        currency = book.currency(account, owed.get(account))
        balance = owed.get(account, {}).get(currency, Decimal(0))
        if balance <= 0:
            continue
        values, problems = _values(book, account, currency)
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
def _number(text: str, field: str, currency: str) -> Decimal:
    """A value of the caller as a number, or a refusal that names the limit."""
    label = _LABELS[field]
    cleaned = _UNIT_RE[field].sub("", str(text).strip().replace(NBSP, " ")).strip()
    match = _NUMBER_RE.match(cleaned)
    if not match:
        example = "4,5" if field == "interest_rate" else "150,00"
        raise DebtError(
            f'"{text}" ist keine Zahl für das Feld {label}. Gib eine Zahl ohne '
            f"Tausenderpunkt an, zum Beispiel {example}. {UNCHANGED}"
        )
    if len(match.group(1) or "") > 2:
        # Also "1.500": with a point as the decimal sign it is 1,50, not 1.500.
        raise DebtError(
            f'Das Feld {label} hat höchstens 2 Nachkommastellen, "{text}" hat mehr. '
            f"Gib den Wert mit höchstens 2 Nachkommastellen und ohne Tausenderpunkt "
            f"an. {UNCHANGED}"
        )
    number = Decimal(cleaned.replace(",", ".")) + 0  # "+ 0" makes -0 a plain 0
    if field == "interest_rate" and not 0 <= number <= RATE_MAX:
        raise DebtError(
            f"Der Zinssatz {format_rate(number)} liegt nicht im Bereich von "
            f"0{NBSP}% bis 100{NBSP}%. Gib den Zinssatz pro Jahr in Prozent an, "
            f"zum Beispiel 4,5. {UNCHANGED}"
        )
    if field == "minimum_payment" and number < 0:
        raise DebtError(
            f"Die Mindestrate {format_amount(number, currency)} liegt unter "
            f"{format_amount(Decimal(0), currency)}. Gib einen Betrag pro Monat ab 0 "
            f"an, zum Beispiel 150,00. {UNCHANGED}"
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


def _source(ledger, book: _Book, account: str, name: str) -> tuple[str, int]:
    """The file (relative to the book) and the line number of the ``open`` entry."""
    meta = book.opens[account].meta or {}
    try:
        name = Path(meta["filename"]).resolve().relative_to(Path(ledger.root).resolve())
    except (KeyError, ValueError):
        raise DebtError(
            f"Der Eintrag open von {name} ({account}) ist in einer Datei außerhalb "
            "des Ordners mit main.beancount. Dort schreibt das Plugin nicht. Trag "
            f"zinssatz: und mindestrate: in dieser Datei selbst ein. {UNCHANGED}"
        ) from None
    return name.as_posix(), int(meta["lineno"])


def _with_values(text: str, lineno: int, account: str, values: dict[str, str]) -> tuple[str, str, str]:
    """The file with ``key: value`` set on the ``open`` entry of ``account`` at ``lineno``.

    Returns the new file text, the entry before and the entry after. Lines end
    at "\n" only, as Beancount counts them: ``str.splitlines`` also splits at
    other characters, and then the line number points to a different line.
    """
    lines = text.split("\n")
    start = lineno - 1
    found = _OPEN_LINE_RE.match(lines[start]) if 0 <= start < len(lines) else None
    if not found or found.group(1) != account:
        raise DebtError(
            f"Das Plugin findet den Eintrag open von {account} nicht in der Zeile "
            f"{lineno}. Trag zinssatz: und mindestrate: in der Datei selbst ein. "
            f"{UNCHANGED}"
        )
    end = start + 1
    while end < len(lines) and lines[end].strip() and lines[end][0].isspace():
        end += 1
    block = lines[start:end]
    indent = next((m.group(1) for m in map(_META_LINE_RE.match, block[1:]) if m), "  ")
    for key, value in values.items():
        line = f"{indent}{key}: {value}"
        at = [
            i for i, old in enumerate(block[1:], start=1)
            if (m := _META_LINE_RE.match(old)) and m.group(2) == key
        ]
        if at:
            block[at[0]] = line
        else:
            block.append(line)
    tail = lines[end:] or [""]  # the entry was the last line: end the file with a newline
    return "\n".join(lines[:start] + block + tail), "\n".join(lines[start:end]), "\n".join(block)


def _proposal_path(book_root, proposal_id: str) -> Path:
    proposal_id = (proposal_id or "").strip()
    if not _PROPOSAL_ID_RE.match(proposal_id):
        raise DebtError(
            f'"{proposal_id}" ist keine Vorschau-ID. Die Vorschau-ID kommt mit der '
            f"Vorschau der Werte. {UNCHANGED}"
        )
    return store_root(book_root) / "debt-data" / f"{proposal_id}.json"


def propose(ledger, account: str, interest_rate: str = "", minimum_payment: str = "",
            today: date | None = None) -> dict:
    """The preview of a change of the two values of one account. Writes nothing."""
    book = _Book(ledger)
    account = _debt_account(book, account)
    name = labels_of(book.liabilities())[account]
    owed = book.owed(today or date.today()).get(account, {})
    currency = book.currency(account, owed)
    given = {
        field: _number(text, field, currency)
        for field, text in (("interest_rate", interest_rate), ("minimum_payment", minimum_payment))
        if str(text or "").strip()
    }
    if not given:
        raise DebtError(
            f"Für {name} fehlt ein Wert. Gib den Zinssatz pro Jahr in Prozent, die "
            f"Mindestrate pro Monat oder beide an. {UNCHANGED}"
        )
    current, _problems = _values(book, account, currency)
    file, lineno = _source(ledger, book, account, name)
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
        (Path(ledger.root) / file).read_text(), lineno, account,
        {c["key"]: c["after"] for c in changed},
    )
    record = {
        "proposal_id": "dbt_" + secrets.token_hex(6),
        "account": account,
        "name": name,
        "currency": currency,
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
            + ("" if owed.get(currency, 0) > 0 else f" {name} hat heute keinen offenen Betrag.")
        ),
        next_step=(
            "Show the person the values of `message` and wait for a yes. Then call "
            "set_debt_data again with only this proposal_id."
        ),
    )
    return result


def previewed_before(book_root, proposal_id: str, before: float) -> bool:
    """True: a preview from before the time `before` has the account and the values
    of the preview `proposal_id` (ticket #436).

    During a task of the page, the user confirms a preview with the answer that
    starts the task. So the preview is older than the task. The skill debt-plan
    can make the same preview again in the task: the old one confirms it too.
    """
    try:
        record = json.loads(_proposal_path(book_root, proposal_id).read_text())
    except (FileNotFoundError, ValueError):
        return False
    folder = store_root(book_root) / "debt-data"
    for path in folder.glob("dbt_*.json"):
        try:
            if path.stat().st_mtime >= before:
                continue
            old = json.loads(path.read_text())
        except (OSError, ValueError):
            continue
        if (old.get("account"), old.get("values")) == (record["account"], record["values"]):
            return True
    return False


def commit(ledger, proposal_id: str) -> dict:
    """Write the change of a preview as one commit."""
    path = _proposal_path(ledger.root, proposal_id)
    try:
        record = json.loads(path.read_text())
    except FileNotFoundError:
        raise DebtError(
            f"Die Vorschau {proposal_id.strip()} gibt es nicht mehr. Sie ist schon "
            "geschrieben oder zu alt. Lass dir die Werte neu als Vorschau zeigen. "
            f"{UNCHANGED}"
        ) from None
    account, name, currency = record["account"], record["name"], record["currency"]

    def plan() -> dict[str, str]:
        book = _Book(ledger)
        _debt_account(book, account)
        file, lineno = _source(ledger, book, account, name)
        text, before, _after = _with_values(
            (Path(ledger.root) / file).read_text(), lineno, account, record["values"]
        )
        if before != record["entry_before"]:
            raise DebtError(
                f"Der Eintrag open von {name} hat sich seit der Vorschau geändert. "
                f"Lass dir die Werte neu als Vorschau zeigen. {UNCHANGED}"
            )
        return {file: text}

    def stored() -> dict[str, str | None]:
        values, _problems = _values(_Book(ledger), account, currency)
        return {
            RATE_KEY: _plain(values["interest_rate"], "interest_rate"),
            PAYMENT_KEY: _plain(values["minimum_payment"], "minimum_payment"),
        }

    def check() -> None:
        # bean-check passed, but did the values arrive on this account?
        now = stored()
        if any(now[key] != value for key, value in record["values"].items()):
            raise DebtError(
                f"Das Plugin kann die Werte nicht in den Eintrag open von {name} "
                "schreiben. Trag zinssatz: und mindestrate: in der Datei selbst ein. "
                f"{UNCHANGED}"
            )

    try:
        done = ledger.edit_files(
            plan, f"Set {' and '.join(record['values'])} of {account}", check
        )
    except DebtError:
        raise
    except LedgerError as error:
        raise DebtError(
            f"Die Werte von {name} sind nicht gespeichert. Die Prüfung der Änderung "
            f"ist nicht bestanden. {UNCHANGED} Meldung der Prüfung:\n{error}"
        ) from None
    path.unlink(missing_ok=True)

    now = stored()
    shown = {
        field: _shown(None if now[key] is None else Decimal(now[key]), field, currency)
        for field, key in (("interest_rate", RATE_KEY), ("minimum_payment", PAYMENT_KEY))
    }
    return {
        "written": True,
        "commit": done.commit,
        "account": account,
        "name": name,
        "interest_rate": now[RATE_KEY],
        "minimum_payment": now[PAYMENT_KEY],
        "message": (
            f"{name} gespeichert: Zinssatz {shown['interest_rate']}, "
            f"Mindestrate {shown['minimum_payment']}."
        ),
        "undo": f"To undo this change, call revert with the commit {done.commit}.",
    }
