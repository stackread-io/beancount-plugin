"""Shapes and helpers that every bank importer shares."""
from __future__ import annotations

import re
import unicodedata
from dataclasses import dataclass, field
from decimal import Decimal

_IBAN_RE = re.compile(r"^[A-Z]{2}[0-9]{2}[A-Z0-9]{11,30}$")
_TRANSLIT = str.maketrans({"ä": "ae", "ö": "oe", "ü": "ue", "ß": "ss"})


class ImporterError(Exception):
    """The file could not be read. Nothing was written anywhere."""


@dataclass
class Row:
    """One statement line in the common shape."""

    source_row: int          # 1-based line number in the file
    date: str                # ISO date of the booking
    amount: Decimal          # signed: negative is money out of the account
    currency: str
    counterparty: str        # cleaned name of the other side, may be ""
    counterparty_iban: str   # validated IBAN of the other side, or ""
    narration: str           # the bank's original text, whitespace collapsed


@dataclass
class Result:
    rows: list[Row]
    own_iban: str = ""
    own_iban_source: str = ""
    header_row: int = 0
    columns: dict = field(default_factory=dict)
    skipped: list[dict] = field(default_factory=list)


def normalise_iban(text) -> str:
    """The IBAN in ``text`` without spaces, uppercased — or "" if it is not a
    valid IBAN (format and ISO 13616 mod-97 checksum)."""
    candidate = re.sub(r"[\s-]+", "", str(text or "")).upper()
    if not _IBAN_RE.match(candidate):
        return ""
    rearranged = candidate[4:] + candidate[:4]
    digits = "".join(str(int(ch, 36)) for ch in rearranged)
    return candidate if int(digits) % 97 == 1 else ""


# IBAN length per country (ISO 13616 registry; SEPA countries and neighbours).
# Used to cut an IBAN out of free text, where the next characters are often
# glued to it ("AT61190430023457320103.03/22:13").
IBAN_LENGTHS = {
    "AD": 24, "AT": 20, "BE": 16, "BG": 22, "CH": 21, "CY": 28, "CZ": 24, "DE": 22,
    "DK": 18, "EE": 20, "ES": 24, "FI": 18, "FO": 18, "FR": 27, "GB": 22, "GI": 23,
    "GL": 18, "GR": 27, "HR": 21, "HU": 28, "IE": 22, "IS": 26, "IT": 27, "LI": 21,
    "LT": 20, "LU": 20, "LV": 21, "MC": 27, "MT": 31, "NL": 18, "NO": 15, "PL": 28,
    "PT": 25, "RO": 24, "RS": 22, "SE": 24, "SI": 19, "SK": 24, "SM": 27, "UA": 29,
    "VA": 22,
}
_IBAN_START = re.compile(r"(?<![A-Za-z0-9])([A-Z]{2})(\d{2})")
# A creditor identifier (CID) looks like an IBAN but is none.
_NOT_AN_IBAN_BEFORE = re.compile(r"(CID|Creditor|Gläubiger)[\s.:-]*$", re.IGNORECASE)


def ibans_in_text(text) -> list[tuple[int, str]]:
    """Every valid IBAN in free text, as ``(position, IBAN)``.

    An IBAN may be written in groups of four ("AT61 1904 3002 3457 3201") or
    glued to what follows it; it is cut at its country's length and kept only
    if the mod-97 checksum holds.
    """
    text = str(text or "")
    found = []
    for match in _IBAN_START.finditer(text):
        length = IBAN_LENGTHS.get(match.group(1))
        if not length or _NOT_AN_IBAN_BEFORE.search(text[:match.start()]):
            continue
        chars, i = [], match.start()
        while i < len(text) and len(chars) < length:
            ch = text[i]
            if ch.isalnum():
                chars.append(ch.upper())
            elif not (ch == " " and chars and len(chars) % 4 == 0):
                break  # only the single space between groups of four
            i += 1
        iban = normalise_iban("".join(chars)) if len(chars) == length else ""
        if iban:
            found.append((match.start(), iban))
    return found


def account_key(text) -> str:
    """An account number or IBAN, compared without spaces and case."""
    return re.sub(r"\s+", "", str(text or "")).upper()


def norm_header(text) -> str:
    """Lowercase ASCII words: "Empfängerkonto" -> "empfaengerkonto"."""
    low = str(text or "").lower().translate(_TRANSLIT)
    low = unicodedata.normalize("NFKD", low).encode("ascii", "ignore").decode("ascii")
    return re.sub(r"[^a-z0-9]+", "", low)


def collapse(text) -> str:
    return " ".join(str(text or "").split())
