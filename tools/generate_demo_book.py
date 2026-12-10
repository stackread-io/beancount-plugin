"""Generate the Testbücher: the books with test data for each target group.

A Testbuch is package data of the MCP server, in
plugin/mcp/beancount_mcp/demo/<target group>/, with the file layout of
Ledger.init. The tests read the same files. Spec #48, decisions Q13, Q19, Q20,
Q24 to Q26.

Usage (in the root directory of the repository):

    uv run --project plugin python tools/generate_demo_book.py small-business

The generator uses a fixed seed. Run it again and git shows no change. Change
the generator, run it, and commit the generator and the new files together.

One function for each target group. Each function returns the transactions;
write() makes the files. Only fictional names: no real company, no real person.
The public bodies (SVS, Finanzamt Österreich, Wirtschaftskammer) are not companies; the
book of an Austrian sole trader names them.
"""
from __future__ import annotations

import argparse
import calendar
import random
import sys
from dataclasses import dataclass
from datetime import date, timedelta
from decimal import Decimal
from pathlib import Path

from beancount_mcp import charts, ledger

ROOT = Path(__file__).resolve().parents[1]
DEMO_DIR = ROOT / "plugin" / "mcp" / "beancount_mcp" / "demo"

# The period of each Testbuch: Jänner 2025 to November 2026 (Q25).
START = date(2025, 1, 1)
END = date(2026, 11, 30)
CURRENCY = "EUR"

MONTHS = (
    "Jänner", "Februar", "März", "April", "Mai", "Juni",
    "Juli", "August", "September", "Oktober", "November", "Dezember",
)  # L-1: "Jänner", not "Januar"


@dataclass
class Txn:
    day: date
    payee: str
    narration: str
    postings: list[tuple[str, Decimal]]


def cents(rng: random.Random, low: float, high: float) -> Decimal:
    """A random amount between low and high, in whole cents."""
    return Decimal(rng.randint(round(low * 100), round(high * 100))) / 100


# Fixed public holidays in Austria (month, day). Movable feasts are left out.
HOLIDAYS = {(1, 1), (1, 6), (5, 1), (8, 15), (10, 26), (11, 1), (12, 8), (12, 25), (12, 26)}


def is_workday(d: date) -> bool:
    return d.weekday() < 5 and (d.month, d.day) not in HOLIDAYS


def workday(year: int, month: int, day: int) -> date:
    """The day, or the next workday in the same month (else the one before)."""
    last = calendar.monthrange(year, month)[1]
    d = date(year, month, min(day, last))
    forward = d
    while not is_workday(forward):
        forward += timedelta(days=1)
    if forward.month == month:
        return forward
    while not is_workday(d):
        d -= timedelta(days=1)
    return d


def months(start: date = START, end: date = END):
    year, month = start.year, start.month
    while (year, month) <= (end.year, end.month):
        yield year, month
        year, month = (year + 1, 1) if month == 12 else (year, month + 1)


# ---- Kleinunternehmen -------------------------------------------------------
#
# A fictional sole trader in Austria: consulting, projects and trainings for
# small companies. Einnahmen-Ausgaben-Rechnung, Kleinunternehmerregelung (no
# VAT, Q24), so the gross revenue stays below 55.000 € a year. All money goes
# through the business account, a credit card and a small cash box.

BANK = "Assets:Bank:Geschaeftskonto"
CASH = "Assets:Kassa"
CARD = "Liabilities:Kreditkarte"

CUSTOMERS = (
    ("Muster Bau GmbH", "Beratung"),
    ("Beispiel Logistik GmbH", "Projekte"),
    ("Fiktiv Handel KG", "Beratung"),
    ("Demo Gastro OG", "Schulungen"),
    ("Testwerk Medien GmbH", "Projekte"),
    ("Probe Immobilien GmbH", "Beratung"),
    ("Exempel Sportverein", "Schulungen"),
)
SERVICE_TEXT = {
    "Beratung": "Beratung",
    "Projekte": "Projektarbeit",
    "Schulungen": "Workshop",
}
SOFTWARE = (
    ("Cloudbüro Beispiel", "Office-Paket", Decimal("12.00")),
    ("Rechnungsprogramm Demo", "Rechnungsprogramm", Decimal("15.00")),
    ("Grafikstudio Fiktiv", "Grafikprogramm", Decimal("24.99")),
    ("Videokonferenz Muster", "Videokonferenzen", Decimal("13.99")),
    ("Speicherplatz Beispiel", "Online-Speicher", Decimal("9.99")),
)
RESTAURANTS = ("Café Beispiel", "Gasthaus Muster", "Restaurant Fiktiv", "Bistro Exempel")
GWG = ("Monitor", "Drucker", "Headset", "Dockingstation", "Bürosessel", "Tablet")
REVENUE_LIMIT = Decimal("55000")  # Kleinunternehmerregelung from 2025, gross

# The starter chart of the target group Kleinunternehmen (ticket #52, PR #57:
# charts._SMALL_BUSINESS). A copy until #57 is merged. Then use the chart of
# charts.py; tests/test_demo_books.py checks that the two lists are equal.
# The Testbuch opens each account of the chart and books only on them.
SMALL_BUSINESS_CHART = [
    ("Assets:Bank:Geschaeftskonto", True),
    ("Assets:Bank:Sparkonto", True),
    ("Assets:Kassa", False),
    ("Assets:Anlagen:Betriebsausstattung", False),
    ("Liabilities:Bank:Kredit", True),
    ("Liabilities:Kreditkarte", True),
    ("Liabilities:Finanzamt:Umsatzsteuer-Reverse-Charge", True),
    ("Equity:Privat:Einlagen", False),
    ("Equity:Privat:Entnahmen", False),
    ("Income:Leistungen", False),
    ("Income:Waren", False),
    ("Income:Sonstige", False),
    ("Income:Zinsertraege", False),
    ("Expenses:Wareneinkauf", False),
    ("Expenses:Fremdleistungen", False),
    ("Expenses:Abschreibung:AfA", False),
    ("Expenses:Abschreibung:GWG", False),
    ("Expenses:Raum:Miete", False),
    ("Expenses:Raum:Energie", False),
    ("Expenses:Buero:Material", False),
    ("Expenses:Buero:Software-Abos", False),
    ("Expenses:Buero:Telefon-Internet", False),
    ("Expenses:Buero:Porto", False),
    ("Expenses:Fahrzeug:Kilometergeld", False),
    ("Expenses:Fahrzeug:Kosten", False),
    ("Expenses:Reisen:Fahrtkosten", False),
    ("Expenses:Reisen:Diaeten-Naechtigung", False),
    ("Expenses:Werbung", False),
    ("Expenses:Bewirtung", False),
    ("Expenses:Fortbildung-Fachliteratur", False),
    ("Expenses:Beratung:Steuerberatung", False),
    ("Expenses:Versicherungen:Betrieblich", False),
    ("Expenses:Sozialversicherung:SVS", False),
    ("Expenses:Beitraege:WKO", False),
    ("Expenses:Finanzen:Bankspesen", False),
    ("Expenses:Finanzen:Kreditzinsen", False),
    ("Expenses:Sonstiges", False),
]


def small_business(rng: random.Random) -> list[Txn]:
    txns: list[Txn] = [
        Txn(START, "", "Eröffnungssaldo Geschäftskonto",
            [(BANK, Decimal("6500.00")), ("Equity:Opening-Balances", Decimal("-6500.00"))]),
        Txn(START, "", "Eröffnungssaldo Kassa",
            [(CASH, Decimal("120.00")), ("Equity:Opening-Balances", Decimal("-120.00"))]),
    ]

    def pay(day, payee, narration, account, amount, source=BANK):
        txns.append(Txn(day, payee, narration, [(account, amount), (source, -amount)]))

    invoice_no = {2025: 0, 2026: 0}
    revenue = {2025: Decimal(0), 2026: Decimal(0)}
    bank = Decimal("6500.00")
    count_months = len(list(months()))
    gwg_months = set(rng.sample(range(count_months), 4))
    ad_months = set(rng.sample(range(count_months), 5))

    for index, (year, month) in enumerate(months()):
        name = f"{MONTHS[month - 1]} {year}"
        last = calendar.monthrange(year, month)[1]
        first_new = len(txns)

        def day(low=1, high=last):
            return workday(year, month, rng.randint(low, high))

        def by_card_or_cash():
            return CARD if rng.random() < 0.6 else CASH

        # Income: 3 to 5 invoices paid, fewer in August and December. The
        # invoice numbers follow the dates of payment.
        count = rng.randint(2, 3) if month in (8, 12) else rng.randint(3, 5)
        for paid in sorted(day(3, 28) for _ in range(count)):
            customer, kind = rng.choice(CUSTOMERS)
            if kind == "Beratung":
                hours = rng.randint(4, 16)
                amount = Decimal(hours * 90)
                text = f"{SERVICE_TEXT[kind]} {hours} Stunden"
            elif kind == "Projekte":
                amount = Decimal(rng.randint(12, 40) * 50)
                text = SERVICE_TEXT[kind]
            else:
                amount = Decimal(rng.randint(8, 18) * 50)
                text = SERVICE_TEXT[kind]
            invoice_no[year] += 1
            revenue[year] += amount
            txns.append(Txn(paid, customer,
                            f"Rechnung {year}-{invoice_no[year]:03d} {text}",
                            [(BANK, amount), ("Income:Leistungen", -amount)]))

        # Fixed costs from the business account.
        rent = Decimal("480.00") if year == 2025 else Decimal("495.00")
        pay(workday(year, month, 1), "Bürogemeinschaft Beispielgasse",
            f"Büromiete {name}", "Expenses:Raum:Miete", rent)
        pay(workday(year, month, 5), "Mobilfunk Beispiel", f"Handy {name}",
            "Expenses:Buero:Telefon-Internet", Decimal("25.90"))
        pay(workday(year, month, 5), "Glasfaser Muster", f"Internet {name}",
            "Expenses:Buero:Telefon-Internet", Decimal("39.90"))
        pay(workday(year, month, 10), "Versicherung Beispiel AG",
            f"Betriebshaftpflicht {name}", "Expenses:Versicherungen:Betrieblich", Decimal("18.40"))
        pay(workday(year, month, last), "Hausbank Beispiel", f"Kontoführung {name}",
            "Expenses:Finanzen:Bankspesen", Decimal("9.80"))

        # Software subscriptions on the credit card.
        for i, (payee, text, amount) in enumerate(SOFTWARE):
            if i == 4 and index < 6:
                continue  # the online storage starts in July 2025
            pay(workday(year, month, 2 + i), payee, f"{text} {name}",
                "Expenses:Buero:Software-Abos", amount, CARD)

        # Cash from the business account: more when the cash box is low.
        cash = sum((a for t in txns for acc, a in t.postings if acc == CASH), Decimal(0))
        atm = Decimal(200 if cash < 150 else 100 if cash > 300 else 150)
        txns.append(Txn(day(1, 10), "", "Bargeldbehebung",
                        [(CASH, atm), (BANK, -atm)]))

        # Small costs by card or in cash.
        for _ in range(rng.randint(3, 5)):
            pay(day(), "Tankstelle Beispiel", "Treibstoff",
                "Expenses:Fahrzeug:Kosten", cents(rng, 45, 85), CARD)
        for _ in range(rng.randint(2, 4)):
            pay(day(), "Parkgarage Muster", "Parken bei Kunden",
                "Expenses:Fahrzeug:Kosten", cents(rng, 3.2, 14), CASH)
        for _ in range(rng.randint(1, 3)):
            pay(day(), "Bahnreisen Beispiel", "Bahnticket zu Kunden",
                "Expenses:Reisen:Fahrtkosten", cents(rng, 9.6, 59), CARD)
        for _ in range(rng.randint(2, 5)):
            # The book holds the full amount. The 50 % limit for business meals
            # is part of the tax return, not of the book.
            pay(day(), rng.choice(RESTAURANTS), "Geschäftsessen mit Kunden",
                "Expenses:Bewirtung", cents(rng, 18, 95), by_card_or_cash())
        for _ in range(rng.randint(1, 2)):
            pay(day(), "Papierhandel Muster", "Büromaterial",
                "Expenses:Buero:Material", cents(rng, 6, 60), by_card_or_cash())
        for _ in range(rng.randint(1, 2)):
            pay(day(), "Postpartner Beispiel", "Porto",
                "Expenses:Buero:Porto", cents(rng, 1, 8.5), CASH)
        if rng.random() < 0.5:
            pay(day(), "Buchhandlung Beispiel", "Fachbuch",
                "Expenses:Fortbildung-Fachliteratur", cents(rng, 19, 49), CARD)

        # The cash box never goes below zero: in date order, a cash payment
        # without enough cash goes to the credit card.
        cash = sum((a for t in txns[:first_new] for acc, a in t.postings if acc == CASH),
                   Decimal(0))
        for t in sorted(txns[first_new:], key=lambda t: t.day):
            change = sum((a for acc, a in t.postings if acc == CASH), Decimal(0))
            if cash + change < 0:
                t.postings = [(CARD if acc == CASH else acc, a) for acc, a in t.postings]
            else:
                cash += change

        # A business trip in some months: train and one or two nights.
        if rng.random() < 0.3:
            trip = day(1, last - 3)
            pay(trip, "Bahnreisen Beispiel", "Bahnticket Dienstreise",
                "Expenses:Reisen:Fahrtkosten", cents(rng, 39, 89), CARD)
            nights = rng.randint(1, 2)
            pay(min(trip + timedelta(days=nights), date(year, month, last)), "Hotel Beispielhof",
                f"Nächtigung Dienstreise, {nights} Nächte" if nights > 1
                else "Nächtigung Dienstreise, 1 Nacht",
                "Expenses:Reisen:Diaeten-Naechtigung", cents(rng, 89, 139) * nights, CARD)

        # Costs some months of the year.
        if index in ad_months:
            pay(day(), "Druckerei Muster", "Flyer und Visitenkarten",
                "Expenses:Werbung", cents(rng, 120, 380))
        if index in gwg_months:
            item = rng.choice(GWG)
            pay(day(), "Elektronik Fiktiv", item,
                "Expenses:Abschreibung:GWG", cents(rng, 199, 899), CARD)
        if month in (3, 10):
            pay(day(), "Akademie Beispiel", "Fortbildung",
                "Expenses:Fortbildung-Fachliteratur", cents(rng, 290, 690))
        if month == 3:
            pay(day(), "Wirtschaftskammer", f"Grundumlage {year}",
                "Expenses:Beitraege:WKO", Decimal("120.00") if year == 2025 else Decimal("124.00"))
        if month == 4:
            pay(day(), "Steuerberatung Muster",
                f"Steuererklärung {year - 1}", "Expenses:Beratung:Steuerberatung",
                cents(rng, 600, 900))

        # Quarterly payments: SVS contributions, income tax prepayment, interest.
        # Income tax is not a business expense in an Einnahmen-Ausgaben-Rechnung:
        # paid from the business account, it is a private withdrawal.
        if month in (2, 5, 8, 11):
            # SVS prepayments follow an older year's profit; the income tax
            # prepayments fit the low profit of the book.
            svs = Decimal("1286.40") if year == 2025 else Decimal("1238.75")
            pay(workday(year, month, last), "SVS",
                f"Beiträge {month // 3 + 1}. Quartal {year}",
                "Expenses:Sozialversicherung:SVS", svs)
            tax = Decimal("150.00") if year == 2025 else Decimal("180.00")
            pay(workday(year, month, 15), "Finanzamt Österreich",
                f"Einkommensteuer-Vorauszahlung {month // 3 + 1}. Quartal {year}",
                "Equity:Privat:Entnahmen", tax)
        if month in (3, 6, 9, 12):
            interest = cents(rng, 0.12, 2.4)
            txns.append(Txn(date(year, month, last), "Hausbank Beispiel", "Habenzinsen",
                            [(BANK, interest), ("Income:Zinsertraege", -interest)]))

        # The credit card bill of the month before.
        if index > 0:
            prev_year, prev_month = (year - 1, 12) if month == 1 else (year, month - 1)
            bill = -sum(
                (amount for t in txns if (t.day.year, t.day.month) == (prev_year, prev_month)
                 for account, amount in t.postings if account == CARD),
                Decimal(0),
            )
            txns.append(Txn(workday(year, month, 20), "Hausbank Beispiel",
                            f"Kreditkartenabrechnung {MONTHS[prev_month - 1]} {prev_year}",
                            [(CARD, bill), (BANK, -bill)]))

        # Private withdrawals: what the month left above a reserve of 4.000 €.
        bank += sum((a for t in txns[first_new:] for acc, a in t.postings if acc == BANK),
                    Decimal(0))
        draw = min(Decimal(2600), max(Decimal(0), bank - 4000))
        half = (draw / 2 // 100) * 100
        for withdraw_day in (5, 20):
            if half:
                next_month = date(year, month, 1) + timedelta(days=last)
                if next_month > END:
                    break
                pay(workday(next_month.year, next_month.month, withdraw_day), "",
                    "Privatentnahme", "Equity:Privat:Entnahmen", half)
                bank -= half

    for year, total in revenue.items():
        assert total < REVENUE_LIMIT, f"revenue {year} is {total}, above the limit"
    return txns


GENERATORS = {"small-business": small_business}
SEEDS = {"small-business": 51}
CHARTS = {"small-business": SMALL_BUSINESS_CHART}
TITLES = {"small-business": "Testbuch Kleinunternehmen"}


# ---- Files ------------------------------------------------------------------

def render_txn(t: Txn) -> str:
    head = f'{t.day} * "{t.payee}" "{t.narration}"' if t.payee else f'{t.day} * "{t.narration}"'
    lines = [head]
    for account, amount in t.postings:
        lines.append(f"  {account:<44}{amount:>10.2f} {CURRENCY}")
    return "\n".join(lines)


def balances(txns: list[Txn], account: str) -> list[str]:
    """A balance assertion at the first of each month after START."""
    out = []
    for year, month in list(months())[1:]:
        first = date(year, month, 1)
        total = sum((a for t in txns if t.day < first for acc, a in t.postings if acc == account),
                    Decimal(0))
        assert total >= 0, f"{account} is negative on {first}: {total}"
        out.append(f"{first} balance {account} {total:.2f} {CURRENCY}")
    return out


def files(target_group: str) -> dict[str, str]:
    """The text of each file of the Testbuch, by file name."""
    rng = random.Random(SEEDS[target_group])
    txns = sorted(GENERATORS[target_group](rng), key=lambda t: t.day)  # stable sort
    header = f"; Generated by tools/generate_demo_book.py {target_group}. Do not edit.\n"
    main = (
        header
        + f'option "title" "{TITLES[target_group]}"\n'
        + f'option "operating_currency" "{CURRENCY}"\n'
        + "".join(line + "\n" for line in ledger.template_options())
        + "\n"
        + "".join(
            f'include "{name}"\n'
            for name in (ledger.ACCOUNTS_FILE, ledger.TRANSACTIONS_FILE,
                         ledger.PRICES_FILE, ledger.RULES_FILE)
        )
    )
    accounts = (
        header
        + f"{charts.OPEN_DATE} open Equity:Opening-Balances\n"
        + "".join(
            f"{charts.OPEN_DATE} open {account}" + (f" {CURRENCY}" if pinned else "") + "\n"
            for account, pinned in CHARTS[target_group]
        )
    )
    transactions = (
        header + "\n"
        + "\n\n".join(render_txn(t) for t in txns) + "\n\n"
        + "\n".join(balances(txns, BANK) + balances(txns, CASH)) + "\n"
    )
    return {
        "main.beancount": main,
        ledger.ACCOUNTS_FILE: accounts,
        ledger.TRANSACTIONS_FILE: transactions,
        ledger.PRICES_FILE: header + "; No prices: the book has only EUR.\n",
        ledger.RULES_FILE: ledger.RULES_FILE_HEADER,
    }


def write(target_group: str, out_dir: Path) -> list[Path]:
    out_dir.mkdir(parents=True, exist_ok=True)
    written = []
    for name, text in files(target_group).items():
        path = out_dir / name
        path.write_bytes(text.encode("utf-8"))  # "\n" on each system
        written.append(path)
    return written


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    parser.add_argument("target_group", choices=sorted(GENERATORS))
    parser.add_argument("--out", type=Path,
                        help="output directory (default: the package data directory)")
    args = parser.parse_args(argv)
    out = args.out or DEMO_DIR / args.target_group
    for path in write(args.target_group, out):
        print(path.relative_to(ROOT) if path.is_relative_to(ROOT) else path)
    return 0


if __name__ == "__main__":
    sys.exit(main())
