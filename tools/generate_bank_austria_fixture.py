"""Make the synthetic Bank Austria test fixture.

The script writes tests/fixtures/bank_austria/rows.jsonl and sample.xls. All
values come from the fixed lists below and from a random generator. The seed
is fixed. So two runs give byte-identical files.

No value comes from a real export. The payees are synthetic names. Private
persons are pseudonyms, for example "Person Ab". The own IBAN is the public
example AT61 1904 3002 3457 3201. Each counterparty IBAN is random and has a
valid checksum.

The rows copy the layout of the real "Umsatzliste" export. It has 17 columns.
Dates are Excel serial numbers. "Betrag" is signed. Each kind of booking has
its booking text: card payments, standing orders, direct debits, transfers,
credits, interest and fees.

    uv run --project plugin --group test python tools/generate_bank_austria_fixture.py
    uv run --project plugin --group test python tools/generate_bank_austria_fixture.py --check

--check writes nothing. It exits 1 when a committed file differs from the
output of the script.

rows.jsonl: line 1 is {"header": [...]}, then one {"cells": [...]} per row.
sample.xls: sheet "Umsatzliste" with the same header and cells.
"""
from __future__ import annotations

import argparse
import datetime
import io
import json
import random
import sys
from pathlib import Path

import xlwt

SEED = 366
FIXTURE = Path(__file__).resolve().parents[1] / "tests" / "fixtures" / "bank_austria"
SHEET = "Umsatzliste"

HEADER = [
    "EZ", "Buchungsdatum", "Valutadatum", "Buchungstext", "Interne Notiz", "Währung", "Betrag",
    "Belegdaten", "Belegnummer", "Auftraggebername", "Auftraggeberkonto", "Auftraggeber BIC",
    "Empfängername", "Empfängerkonto", "Empfänger BIC", "Verwendungszweck", "Referenz",
]

OWN_IBAN = "AT611904300234573201"
OWN_BIC = "BKAUATWW"
OWN_NAME = "Konto Muster"
FIRST_DAY = datetime.date(2025, 1, 1)
LAST_DAY = datetime.date(2026, 6, 30)
_EXCEL_EPOCH = datetime.date(1899, 12, 30)

# ------------------------------------------------------------ fictional lists --
SHOPS = [
    "SUPERMARKT NORD", "MARKT AM ECK", "BIOLADEN SONNE", "BAECKEREI KORN", "DROGERIE BLAU",
    "BUCHHANDLUNG SEITE", "TANKSTELLE OST", "APOTHEKE ZUM BAUM", "CAFE MITTAG", "GASTHAUS LINDE",
]
REFUND_SHOPS = ["MODEHAUS FADEN", "ELEKTRO FUNKE", "SPORTHAUS LAUF"]
ONLINE_SHOPS = [
    "BEISPIELSHOP", "MUSTER VERSAND", "BUECHER ONLINE", "STREAMING DIENST", "CLOUD SPEICHER",
    "TICKETS ONLINE",
]
FOREIGN_SHOPS = [
    ("USD", "SOFTWARE STUDIO INC"), ("GBP", "MUSIC LESSONS LTD"), ("CHF", "BERGBAHN MUSTER"),
    ("USD", "APP STORE MUSTER"), ("CZK", "PENSION MUSTER"), ("HUF", "THERME BEISPIEL"),
]
ATMS = ["BANKOMAT FILIALE NORD", "BANKOMAT BAHNHOF", "BANKOMAT EINKAUFSZENTRUM"]
MERCHANT_FIRST = ["SUPERMARKT SUED", "BAECKEREI KIPFERL", "IMBISS ECKE", "KIOSK PLATZ"]
PROVIDER_MERCHANT = "ZAHLDIENST *BEISPIELLADEN"
STANDING_ORDERS = [
    ("Hausverwaltung Beispiel GmbH", 640.00), ("Person Ab", 50.00), ("Sportverein Muster", 25.00),
]
DIRECT_DEBITS = [
    ("Stadtwerke Beispiel GmbH", 85.00), ("Versicherung Muster AG", 42.50),
    ("Mobilfunk Beispiel GmbH", 19.90),
]
ONLINE_TRANSFERS = ["Person Cd", "Person Ef", "Musikschule Beispiel", "Verein Gemeinsam"]
INSTANT_TRANSFERS = ["Fitnessclub Muster", "Person Gh", "Reisebuero Beispiel GmbH"]
TRANSFERS = ["Versand Muster GmbH", "Zeitschrift Beispiel GmbH", "Person Ij", "Handwerk Muster OG"]
EMPLOYER = "Beispiel Arbeitgeber GmbH"
OTHER_CREDITS = ["Person Kl", "Finanzamt Beispiel"]
INSTANT_CREDIT = "Person Mn"
COUNTERPARTY_BICS = ["MUSTATWWXXX", "BSPLATW1", "MUSTDEFFXXX", "BSPLDEMM"]


# ------------------------------------------------------------------ helpers --
def iban(rng: random.Random, country: str = "AT") -> str:
    """A random IBAN with a valid ISO 13616 checksum."""
    length = {"AT": 16, "DE": 18}[country]
    bban = "".join(str(rng.randrange(10)) for _ in range(length))
    digits = "".join(str(int(ch, 36)) for ch in bban + country + "00")
    return f"{country}{98 - int(digits) % 97:02d}{bban}"


def serial(day: datetime.date) -> float:
    return float((day - _EXCEL_EPOCH).days)


def money(value: float) -> str:
    """12.5 -> "12,50", as in the booking texts."""
    return f"{value:.2f}".replace(".", ",")


class Rows:
    """The rows of the fixture, built from one random generator."""

    def __init__(self, seed: int):
        self.rng = random.Random(seed)
        self.rows: list[tuple[datetime.date, int, list]] = []
        self.ibans: dict[str, str] = {}

    def day(self) -> datetime.date:
        span = (LAST_DAY - FIRST_DAY).days
        return FIRST_DAY + datetime.timedelta(days=self.rng.randrange(span + 1))

    def amount(self, low: float, high: float) -> float:
        return round(self.rng.uniform(low, high), 2)

    def number(self, digits: int) -> str:
        return str(self.rng.randrange(10 ** (digits - 1), 10 ** digits))

    def iban_of(self, name: str) -> str:
        """One IBAN per counterparty, so grouping by IBAN can be tested."""
        if name not in self.ibans:
            country = "DE" if self.rng.random() < 0.3 else "AT"
            value = iban(self.rng, country)
            while value == OWN_IBAN or value in self.ibans.values():
                value = iban(self.rng, country)
            self.ibans[name] = value
        return self.ibans[name]

    def add(self, day, text, amount, *, value_day=None, details="", receipt="", payer=("", "", ""),
            payee=("", "", ""), purpose=""):
        cells = [
            "", serial(day), serial(value_day or day), text, "", "EUR", amount, details, receipt,
            *payer, *payee, purpose, "",
        ]
        self.rows.append((day, len(self.rows), cells))

    def card_head(self, kind: str, amount_text: str, region: str, day: datetime.date) -> str:
        card = self.rng.choice(["K11", "D11"])
        clock = f"{self.rng.randrange(7, 23):02d}:{self.rng.randrange(60):02d}"
        return f"{kind} {amount_text} {region} {card} {day:%d.%m.} {clock} O"

    def ref(self) -> str:
        return f"REF.FBAWI{self.number(11)} UETR: {self.number(8)}-{self.number(4)}-{self.number(4)}"

    def receipt(self) -> str:
        return "'" + self.number(15)

    def booked(self, day: datetime.date) -> str:
        return f"Belegnr.: {self.number(6)}.{self.number(3)}.{self.number(3)}.{self.number(3)} {day:%d.%m.%Y}"


def fx_suffix(rng: random.Random) -> str:
    fee = money(round(rng.uniform(0.5, 3.0), 2))
    rate = f"{rng.uniform(0.8, 400.0):.6f}".replace(".", ",")
    day = FIRST_DAY + datetime.timedelta(days=rng.randrange(500))
    return f" SPESEN: {fee} KURS:{rate} VOM:{day:%d.%m.%Y}"


# ---------------------------------------------------------- kinds of booking --
def card_payments(b: Rows) -> None:
    """POS: 31 rows, 19 money out (8 in a foreign currency) and 12 money in."""
    for i in range(19):
        day = b.day()
        if i < 8:
            currency, shop = FOREIGN_SHOPS[i % len(FOREIGN_SHOPS)]
            amount = b.amount(5, 120)
            foreign = money(round(amount * b.rng.uniform(0.9, 1.3), 2))
            text = b.card_head("POS", foreign, currency, day) + f" {shop} {b.number(4)}" + fx_suffix(b.rng)
        else:
            shop = b.rng.choice(SHOPS)
            amount = b.amount(3, 90)
            text = b.card_head("POS", money(amount), "AT", day) + f" {shop} {b.number(4)} {b.number(4)}"
        b.add(day, text, -amount)
    for _ in range(12):
        day = b.day()
        amount = b.amount(10, 150)
        shop = b.rng.choice(REFUND_SHOPS)
        b.add(day, b.card_head("POS", money(amount), "AT", day) + f" {shop} {b.number(4)}", amount)


def online_payments(b: Rows) -> None:
    """E-COMM: 18 rows, money out, 8 in a foreign currency."""
    for i in range(18):
        day = b.day()
        amount = b.amount(4, 80)
        if i < 8:
            currency, shop = FOREIGN_SHOPS[(i + 2) % len(FOREIGN_SHOPS)]
            foreign = money(round(amount * b.rng.uniform(0.9, 1.3), 2))
            text = b.card_head("E-COMM", foreign, currency, day) + f" {shop} {b.number(6)}" + fx_suffix(b.rng)
        else:
            shop = b.rng.choice(ONLINE_SHOPS)
            text = b.card_head("E-COMM", money(amount), "AT", day) + f" {shop} {b.number(6)}"
        b.add(day, text, -amount)


def cash_withdrawals(b: Rows) -> None:
    """ATM and AUTOMAT: 17 rows of cash, money out, 1 in a foreign currency."""
    for i in range(17):
        day = b.day()
        amount = float(b.rng.choice([20, 50, 100, 150, 200]))
        kind = "ATM" if i % 2 == 0 else "AUTOMAT"
        if i == 0:
            foreign = money(round(amount * b.rng.uniform(20, 30), 2))
            text = b.card_head(kind, foreign, "CZK", day) + f" BANKOMAT MUSTERPLATZ {b.number(4)}" + fx_suffix(b.rng)
            amount = round(amount + b.rng.uniform(1, 4), 2)
        else:
            text = b.card_head(kind, money(amount), "AT", day) + f" {b.rng.choice(ATMS)} {b.number(4)}"
        b.add(day, text, -amount)


def standing_orders(b: Rows) -> None:
    """DA-NR: 10 standing orders, money out."""
    numbers = {name: b.number(11) for name, _ in STANDING_ORDERS}
    for i in range(10):
        name, amount = STANDING_ORDERS[i % len(STANDING_ORDERS)]
        b.add(b.day(), f"DA-NR.: {numbers[name]} zG/ {name}", -amount)


def direct_debits(b: Rows) -> None:
    """SEPA Lastschrift: 10 rows, money out, 8 with the creditor IBAN.

    As in the real export, the creditor stands in the payer columns and the
    own account in the payee columns, although the money goes out.
    """
    for i in range(10):
        name, base = DIRECT_DEBITS[i % len(DIRECT_DEBITS)]
        day = b.day()
        amount = round(base + b.rng.choice([0, 0, 1.5, -2.0]), 2)
        text = f"SEPA Lastschrift a/{name}"
        if i >= 8:
            b.add(day, text, -amount)
            continue
        creditor = b.iban_of(name)
        bic = b.rng.choice(COUNTERPARTY_BICS)
        mandate = b.number(10)
        details = (
            f"SEPA LASTSCHRIFT {b.booked(day)} EUR Zahlungspfl.: {OWN_NAME} ! IBAN: {OWN_IBAN}: "
            f"{OWN_BIC} ! Zahlungsgrund: Rechnung {mandate} ! Mandatsref.: M-{mandate} ! "
            f"Zahlungsempf.: {name} ! IBAN: {creditor}: {bic} ! Betrag: EUR {money(amount)}"
        )
        b.add(day, text, -amount, value_day=day + datetime.timedelta(days=1), details=details,
              receipt=b.receipt(), payer=(name, creditor, bic), payee=(OWN_NAME, OWN_IBAN, OWN_BIC),
              purpose=f"Rechnung {mandate}")


def instant_transfers(b: Rows) -> None:
    """Echtzeitüberweisung zG/: 8 rows, money out. Half carry the IBAN in the
    text, glued to the date after it."""
    for i in range(8):
        name = INSTANT_TRANSFERS[i % len(INSTANT_TRANSFERS)]
        day = b.day()
        clock = f"{day:%d.%m}/{b.rng.randrange(7, 23):02d}:{b.rng.randrange(60):02d}"
        glued = b.iban_of(name) if i % 2 == 0 else ""
        text = f"Echtzeitüberweisung zG/{name} {glued}{clock} Ref: {b.number(16)}"
        b.add(day, text, -b.amount(10, 200))


def online_transfers(b: Rows) -> None:
    """Online Überweisung: 8 rows, money out, no account columns."""
    for i in range(8):
        day = b.day()
        name = ONLINE_TRANSFERS[i % len(ONLINE_TRANSFERS)]
        b.add(day, f"Online Überweisung vom {day:%d.%m.} zG/ {name}", -b.amount(15, 300))


def credits(b: Rows) -> None:
    """Gutschrift: 11 rows, money in, both account columns filled. One
    Echtzeitgutschrift."""
    for i in range(11):
        day = b.day()
        name = EMPLOYER if i < 9 else OTHER_CREDITS[i - 9]
        amount = round(2400.00 + b.rng.choice([0, 0, 35.20]), 2) if i < 9 else b.amount(50, 600)
        account = b.iban_of(name)
        bic = b.rng.choice(COUNTERPARTY_BICS)
        b.add(day, f"Gutschrift a/{name} {b.ref()}", amount, receipt=b.receipt(),
              payer=(name, account, bic), payee=(OWN_NAME, OWN_IBAN, OWN_BIC),
              purpose=f"Zahlung {day:%m/%Y}")
    day = b.day()
    account = b.iban_of(INSTANT_CREDIT)
    b.add(day, f"Echtzeitgutschrift v/{INSTANT_CREDIT} {day:%d.%m}/{b.rng.randrange(7, 23):02d}:15",
          b.amount(20, 80), receipt=b.receipt(), payer=(INSTANT_CREDIT, account, "MUSTATWWXXX"),
          payee=(OWN_NAME, OWN_IBAN, OWN_BIC), purpose="Anteil Ausflug")


QUARTER_ENDS = [
    datetime.date(2025, 3, 31), datetime.date(2025, 6, 30), datetime.date(2025, 9, 30),
    datetime.date(2025, 12, 31), datetime.date(2026, 3, 31), datetime.date(2026, 6, 30),
]


def other_bookings(b: Rows) -> None:
    """86 rows: interest, tax, fees, cash at the counter machine, transfers
    with both account columns and card texts that start with the merchant."""
    for end in QUARTER_ENDS:
        quarter = (end.month - 1) // 3 + 1
        b.add(end, "'25,00 % KESt", -b.amount(0.01, 0.30))
        b.add(end, "KONTOPAKET", -21.90)
        b.add(end, "SOLLZINSEN", -b.amount(0.10, 6.00))
        b.add(end, "HABENZINSEN", b.amount(0.04, 1.20))
        b.add(end, f"Kartenpreis {quarter}. Quartal {end.year} BANKCARD 11", -6.50)
        b.add(end, f"Prämie u.Gebühr KontoAushaftungsVers. {b.number(11)}", -4.60)
    for _ in range(4):
        b.add(b.day(), "Entgelt für Info Nicht-Durchführung STORNOSPESEN", -10.50)
    for _ in range(4):
        day = b.day()
        earlier = day - datetime.timedelta(days=3)
        b.add(day, f"Information über Nicht-Durchführung Storno SEPA Lastschrift vom {earlier:%d.%m.}"
                   "/Rückgabe mangels Deckun", b.amount(15, 120))
    for _ in range(6):
        day = b.day()
        b.add(day, f"ABHEBUNG AUTOMAT NR. {b.number(5)} AM {day:%d.%m.} UM {b.rng.randrange(8, 20)}.12 UHR "
                   "Fil. Musterplatz BANKCARD 11", -float(b.rng.choice([50, 100, 200])))
    for _ in range(3):
        day = b.day()
        b.add(day, f"EINZAHLUNG AUTOMAT NR. {b.number(5)} AM {day:%d.%m.} / 10.05 UHRFil. Musterplatz "
                   "BANKCARD 11 EIGENERLAG", float(b.rng.choice([100, 250, 500])))
    for i in range(13):
        day = b.day()
        name = TRANSFERS[i % len(TRANSFERS)]
        account = b.iban_of(name)
        bic = b.rng.choice(COUNTERPARTY_BICS)
        amount = b.amount(20, 400)
        details = (
            f"ÜBERWEISUNG {b.booked(day)} EUR Zahlungsempf.: {name} ! IBAN: {account} BIC: {bic} ! "
            f"Auftraggeber: {OWN_NAME} ! IBAN: {OWN_IBAN}: {OWN_BIC} ! Betrag: EUR {money(amount)}"
        )
        b.add(day, f"Überweisung zG/{name} {b.ref()}", -amount, details=details, receipt=b.receipt(),
              payer=(OWN_NAME, OWN_IBAN, OWN_BIC), payee=(name, account, bic),
              purpose=f"Bestellung {b.number(6)}")
    for i in range(20):
        day = b.day()
        clock = f"{b.rng.randrange(7, 23):02d}:{b.rng.randrange(60):02d}"
        merchant = PROVIDER_MERCHANT if i == 0 else b.rng.choice(MERCHANT_FIRST)
        card = b.rng.choice(["K11", "D11"])
        b.add(day, f"{merchant} {b.number(4)} {card} {day:%d.%m.} {clock} O", -b.amount(2, 60))


def build(seed: int = SEED) -> list[list]:
    b = Rows(seed)
    for kind in (card_payments, online_payments, cash_withdrawals, standing_orders, direct_debits,
                 instant_transfers, online_transfers, credits, other_bookings):
        kind(b)
    return [cells for _day, _n, cells in sorted(b.rows, key=lambda r: (r[0], r[1]))]


# ------------------------------------------------------------------- output --
def render(rows: list[list]) -> dict[str, bytes]:
    """The bytes of rows.jsonl and sample.xls."""
    lines = [json.dumps({"header": HEADER}, ensure_ascii=False)]
    lines += [json.dumps({"cells": cells}, ensure_ascii=False) for cells in rows]
    jsonl = ("\n".join(lines) + "\n").encode("utf-8")

    book = xlwt.Workbook(encoding="utf-8")
    sheet = book.add_sheet(SHEET)
    for c, value in enumerate(HEADER):
        sheet.write(0, c, value)
    for r, cells in enumerate(rows, start=1):
        for c, value in enumerate(cells):
            sheet.write(r, c, value)
    stream = io.BytesIO()
    book.save(stream)
    return {"rows.jsonl": jsonl, "sample.xls": stream.getvalue()}


def check(folder: Path, files: dict[str, bytes]) -> list[str]:
    """The names of the committed files that differ from the output."""
    return [name for name, data in files.items()
            if not (folder / name).is_file() or (folder / name).read_bytes() != data]


def main(argv=None) -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--check", action="store_true",
                        help="write nothing; exit 1 when a committed file differs from the output")
    parser.add_argument("--out", type=Path, default=FIXTURE, help="folder of the fixture")
    args = parser.parse_args(argv)
    files = render(build())
    if args.check:
        differ = check(args.out, files)
        if differ:
            print(f"The fixture in {args.out} differs from the output of the script: {', '.join(differ)}. "
                  "Run tools/generate_bank_austria_fixture.py and commit the files.")
            return 1
        print(f"The fixture in {args.out} is the output of the script.")
        return 0
    args.out.mkdir(parents=True, exist_ok=True)
    for name, data in files.items():
        (args.out / name).write_bytes(data)
    print(f"Wrote {', '.join(files)} to {args.out}.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
