"""Generate the Testbuch: the book with the test data of a household.

The Testbuch is package data of the MCP server, in
plugin/mcp/beancount_mcp/demo/, with the file layout of Ledger.init. The tests
read the same files. Spec #48, decisions Q25, Q26, Q43, Q48; ADR 0048.

Usage (in the root directory of the repository):

    uv run --project plugin python tools/generate_demo_book.py

The generator uses a fixed seed. Run it again and git shows no change. Change
the generator, run it, and commit the generator and the new files together.

A payee or a narration names no month, no quarter and no year:
create_demo_book shifts the dates by whole months, so the text would name
another month or year than the date (Q40, Q41).

household() returns the transactions; write() makes the files. Only fictional
names: no real company, no real person.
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

# The period of the Testbuch: Jänner 2025 to November 2026 (Q25).
START = date(2025, 1, 1)
END = date(2026, 11, 30)
CURRENCY = "EUR"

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


# ---- The household ----------------------------------------------------------
#
# A fictional household in Austria: two adults, one child, a rented flat. Both
# adults have a salary with the Sonderzahlungen two times a year. The money
# goes through a giro account, a savings account and a credit card. A consumer
# loan for the car has monthly payments. Spec #48, Q43: synthetic, no data of
# the developer. The public body Finanzamt Österreich is not a company; the
# book of an Austrian household names it. The ORF-Beitrag has no payee: its
# collector is a real company.

GIRO = "Assets:Bank:Giro"
SAVINGS = "Assets:Bank:Sparkonto"
LOAN = "Liabilities:Bank:Kredit"
CARD = "Liabilities:Kreditkarte"

# The de-AT household chart, the starter chart (ticket #54). The Testbuch
# opens each account of the chart and books only on them.
CHART = charts.CHARTS["de-AT"]

# (employer, net salary 2025, net salary 2026)
EMPLOYERS = (
    ("Muster Technik GmbH", Decimal("2640.00"), Decimal("2725.00")),
    ("Beispiel Pflege GmbH", Decimal("1480.00"), Decimal("1528.00")),
)
GROCERIES = (
    ("Supermarkt Beispiel", "Lebensmittel"),
    ("Diskonter Muster", "Lebensmittel"),
    ("Bauernmarkt Fiktiv", "Obst und Gemüse"),
    ("Bäckerei Exempel", "Brot und Gebäck"),
    ("Drogerie Fiktiv", "Drogerie"),
)
DINING = (
    ("Pizzeria Beispiel", "Abendessen"),
    ("Gasthaus Muster", "Mittagessen"),
    ("Lieferdienst Fiktiv", "Essen bestellt"),
    ("Café Exempel", "Kaffee und Kuchen"),
)
SUBSCRIPTIONS = (
    ("Streamingdienst Beispiel", "Streaming", Decimal("13.99")),
    ("Musikdienst Muster", "Musik-Abo", Decimal("10.99")),
    ("Fitnessstudio Fiktiv", "Mitgliedschaft Fitnessstudio", Decimal("39.90")),
)
OUTINGS = (
    ("Tierpark Beispiel", "Tierpark"),
    ("Erlebnisbad Muster", "Eintritt Bad"),
    ("Kino Fiktiv", "Kino"),
    ("Kindermuseum Exempel", "Museum"),
)
PURCHASES = (
    ("Elektronik Fiktiv", "Waschmaschine", "Expenses:Sonstiges:Anschaffungen", 420, 690),
    ("Elektronik Fiktiv", "Laptop", "Expenses:Sonstiges:Anschaffungen", 650, 980),
    ("Möbelhaus Beispiel", "Kinderbett und Regal", "Expenses:Haushalt:Einrichtung", 280, 520),
    ("Möbelhaus Beispiel", "Sofa", "Expenses:Haushalt:Einrichtung", 690, 1150),
    ("Fahrradhandel Muster", "Kinderfahrrad", "Expenses:Sonstiges:Anschaffungen", 180, 320),
)
CARD_BILL = "Kreditkartenabrechnung"
STANDING_ORDER = "Dauerauftrag Sparkonto"
SAVINGS_ORDER = Decimal("300.00")
LOAN_START = Decimal("14000.00")
LOAN_RATE = Decimal("0.054")  # a year
LOAN_PAYMENT = Decimal("285.00")
# The giro account keeps it after each transfer to savings: the costs of one
# month come before the salaries at the end of the month.
GIRO_RESERVE = Decimal("3800")


def household(rng: random.Random) -> list[Txn]:
    giro_start, savings_start = Decimal("4600.00"), Decimal("8500.00")
    txns: list[Txn] = [
        Txn(START, "", "Eröffnungssaldo Girokonto",
            [(GIRO, giro_start), ("Equity:Opening-Balances", -giro_start)]),
        Txn(START, "", "Eröffnungssaldo Sparkonto",
            [(SAVINGS, savings_start), ("Equity:Opening-Balances", -savings_start)]),
        Txn(START, "", "Eröffnungssaldo Autokredit",
            [(LOAN, -LOAN_START), ("Equity:Opening-Balances", LOAN_START)]),
    ]

    def pay(day, payee, narration, account, amount, source=GIRO):
        txns.append(Txn(day, payee, narration, [(account, amount), (source, -amount)]))

    def total(account, before=None):
        return sum((a for t in txns if before is None or t.day < before
                    for acc, a in t.postings if acc == account), Decimal(0))

    count_months = len(list(months()))
    purchase_months = dict(zip(rng.sample(range(count_months), len(PURCHASES)), PURCHASES))
    short_trip_months = set(rng.sample(range(count_months), 3))
    loan = LOAN_START

    for index, (year, month) in enumerate(months()):
        last = calendar.monthrange(year, month)[1]

        def day(low=1, high=last):
            return workday(year, month, rng.randint(low, high))

        def any_day(low=1, high=last):
            return date(year, month, rng.randint(low, high))

        # Income: two salaries at the end of the month, the Familienbeihilfe
        # with the Kinderabsetzbetrag, the Sonderzahlungen two times a year.
        for employer, net_2025, net_2026 in EMPLOYERS:
            net = net_2025 if year == 2025 else net_2026
            txns.append(Txn(workday(year, month, last), employer, "Gehalt",
                            [(GIRO, net), ("Income:Gehalt:Laufend", -net)]))
            if month in (6, 11):
                extra = (net * Decimal("1.12")).quantize(Decimal("0.01"))
                text = "Urlaubszuschuss" if month == 6 else "Weihnachtsremuneration"
                txns.append(Txn(workday(year, month, last), employer, text,
                                [(GIRO, extra), ("Income:Gehalt:Sonderzahlungen", -extra)]))
        beihilfe = Decimal("212.50") if year == 2025 else Decimal("219.20")
        txns.append(Txn(workday(year, month, 4), "Finanzamt Österreich",
                        "Familienbeihilfe und Kinderabsetzbetrag",
                        [(GIRO, beihilfe), ("Income:Sonstiges", -beihilfe)]))
        if month == 5:
            refund = cents(rng, 280, 760)
            txns.append(Txn(day(10, 25), "Finanzamt Österreich", "Arbeitnehmerveranlagung",
                            [(GIRO, refund), ("Income:Steuer:Rueckerstattung", -refund)]))

        # Housing and energy from the giro account.
        rent = Decimal("985.00") if year == 2025 else Decimal("1018.00")
        pay(workday(year, month, 3), "Hausverwaltung Beispiel", "Miete",
            "Expenses:Wohnen:Miete", rent)
        pay(workday(year, month, 15), "Energie Muster AG", "Strom Teilbetrag",
            "Expenses:Wohnen:Energie:Strom", Decimal("72.00"))
        gas = Decimal("96.00") if month in (1, 2, 3, 10, 11, 12) else Decimal("48.00")
        pay(workday(year, month, 15), "Gasversorgung Beispiel", "Gas Teilbetrag",
            "Expenses:Wohnen:Energie:Gas", gas)
        pay(workday(year, month, 20), "", "ORF-Beitrag",
            "Expenses:Wohnen:ORF-Beitrag", Decimal("15.30"))

        # Phone, internet, insurance, bank fees.
        pay(workday(year, month, 6), "Mobilfunk Beispiel", "Handy zwei Verträge",
            "Expenses:Kommunikation:Telekom", Decimal("34.80"))
        pay(workday(year, month, 6), "Glasfaser Muster", "Internet",
            "Expenses:Kommunikation:Telekom", Decimal("39.90"))
        pay(workday(year, month, 1), "Versicherung Beispiel AG", "Haushaltsversicherung",
            "Expenses:Versicherungen", Decimal("21.60"))
        pay(workday(year, month, 1), "Versicherung Beispiel AG", "Kfz-Versicherung",
            "Expenses:Versicherungen", Decimal("52.40"))
        pay(workday(year, month, last), "Hausbank Beispiel", "Kontoführung",
            "Expenses:Finanzen:Bankspesen-Zinsen", Decimal("6.90"))

        # The loan: a fixed payment, the interest of the month on the rest.
        interest = (loan * LOAN_RATE / 12).quantize(Decimal("0.01"))
        principal = min(LOAN_PAYMENT - interest, loan)
        loan -= principal
        txns.append(Txn(workday(year, month, 10), "Hausbank Beispiel", "Kreditrate Auto",
                        [(LOAN, principal), ("Expenses:Finanzen:Kreditzinsen", interest),
                         (GIRO, -(principal + interest))]))

        # A standing order to the savings account in each month.
        txns.append(Txn(workday(year, month, 2), "", STANDING_ORDER,
                        [(SAVINGS, SAVINGS_ORDER), (GIRO, -SAVINGS_ORDER)]))

        # The child: kindergarten, a music school two times a year, savings.
        pay(workday(year, month, 5), "Kindergarten Beispielgasse", "Elternbeitrag und Essen",
            "Expenses:Kinder:Betreuung-Schule", Decimal("118.00") if year == 2025
            else Decimal("124.00"))
        if month in (2, 9):
            pay(day(1, 15), "Musikschule Muster", "Musikschule Semesterbeitrag",
                "Expenses:Kinder:Betreuung-Schule", Decimal("165.00"))
        pay(workday(year, month, 2), "Hausbank Beispiel", "Einzahlung Kindersparbuch",
            "Expenses:Kinder:Sparen", Decimal("30.00"))

        # Subscriptions on the credit card.
        for i, (payee, text, amount) in enumerate(SUBSCRIPTIONS):
            pay(workday(year, month, 8 + i), payee, text,
                "Expenses:Kommunikation:Abos-Mitgliedschaften", amount, CARD)

        # Daily life.
        for _ in range(rng.randint(13, 17)):
            payee, text = rng.choice(GROCERIES)
            low, high = (8, 45) if payee in ("Bäckerei Exempel", "Bauernmarkt Fiktiv") else (25, 120)
            pay(any_day(), payee, text, "Expenses:Nahrung:Lebensmittel-Drogerie",
                cents(rng, low, high))
        for _ in range(rng.randint(2, 4)):
            payee, text = rng.choice(DINING)
            pay(any_day(), payee, text, "Expenses:Gastro:Essen-Lieferdienst",
                cents(rng, 14, 68), CARD if rng.random() < 0.5 else GIRO)
        for _ in range(rng.randint(2, 3)):
            pay(any_day(), "Tankstelle Beispiel", "Treibstoff",
                "Expenses:Verkehr:Mobilitaet", cents(rng, 48, 78), CARD)
        pay(workday(year, month, 1), "Verkehrsverbund Beispiel", "Öffi-Monatskarte",
            "Expenses:Verkehr:Mobilitaet", Decimal("51.00"))
        for _ in range(rng.randint(1, 2)):
            pay(any_day(), "", "Bargeldbehebung", "Expenses:Bargeld",
                Decimal(rng.choice((100, 150, 200))))
        if rng.random() < 0.5:
            pay(any_day(), "Apotheke Beispiel", "Apotheke", "Expenses:Gesundheit",
                cents(rng, 8, 45))
        if rng.random() < 0.6:
            pay(any_day(), "Modehaus Muster", "Kleidung",
                "Expenses:Kleidung-Persoenliches", cents(rng, 30, 140), CARD)
        if rng.random() < 0.7:
            pay(any_day(), "Versandhandel Muster", "Bestellung Haushalt",
                "Expenses:Haushalt:Online-Shopping", cents(rng, 15, 90), CARD)
        if rng.random() < 0.6:
            payee, text = rng.choice(OUTINGS)
            pay(any_day(), payee, text, "Expenses:Freizeit:Ausfluege", cents(rng, 18, 64),
                CARD)

        # Holidays: a week in a holiday flat each year, some short trips.
        if month == 7:
            pay(day(1, 10), "Ferienwohnung Seeblick Fiktiv", "Urlaub eine Woche",
                "Expenses:Freizeit:Reisen-Urlaub", cents(rng, 1100, 1450), CARD)
        if index in short_trip_months:
            pay(day(), "Pension Bergblick Beispiel", "Kurzurlaub zwei Nächte",
                "Expenses:Freizeit:Reisen-Urlaub", cents(rng, 260, 420), CARD)

        # Some purchases over the period.
        if index in purchase_months:
            payee, text, account, low, high = purchase_months[index]
            pay(day(), payee, text, account, cents(rng, low, high), CARD)

        # Interest on the savings account each quarter.
        if month in (3, 6, 9, 12):
            interest = cents(rng, 8, 24)
            txns.append(Txn(date(year, month, last), "Hausbank Beispiel", "Habenzinsen Sparkonto",
                            [(SAVINGS, interest),
                             ("Income:Kapitalertrag:Zinsen-Dividenden", -interest)]))

        def card_spending(y, m):
            """What the card paid in a month; the bill itself does not count."""
            return -sum((a for t in txns if (t.day.year, t.day.month) == (y, m)
                         and t.narration != CARD_BILL
                         for acc, a in t.postings if acc == CARD), Decimal(0))

        # The credit card bill of the month before.
        if index > 0:
            prev_year, prev_month = (year - 1, 12) if month == 1 else (year, month - 1)
            bill = card_spending(prev_year, prev_month)
            txns.append(Txn(workday(year, month, 20), "Hausbank Beispiel", CARD_BILL,
                            [(CARD, bill), (GIRO, -bill)]))

        # Savings: at the end of the month, the giro account keeps the
        # reserve and the next bill of the card; the rest goes to the savings
        # account, in steps of 50 €. A month that leaves less than the reserve
        # takes money back from the savings account.
        end = date(year, month, last)
        surplus = total(GIRO) - GIRO_RESERVE - card_spending(year, month)
        step = (abs(surplus) // 50) * 50
        if surplus > 0 and step:
            txns.append(Txn(end, "", "Übertrag auf Sparkonto", [(SAVINGS, step), (GIRO, -step)]))
        elif surplus < 0:
            step += 50
            txns.append(Txn(end, "", "Übertrag vom Sparkonto", [(GIRO, step), (SAVINGS, -step)]))

    # Neither bank account goes below zero at the end of any day.
    for account in (GIRO, SAVINGS):
        by_day: dict[date, Decimal] = {}
        for t in txns:
            for acc, a in t.postings:
                if acc == account:
                    by_day[t.day] = by_day.get(t.day, Decimal(0)) + a
        running = Decimal(0)
        for d in sorted(by_day):
            running += by_day[d]
            assert running >= 0, f"{account} is negative on {d}: {running}"
    return txns


SEED = 54
TITLE = "Testbuch Private"
# The accounts with a balance assertion at the first of each month.
BALANCE_ACCOUNTS = (GIRO, SAVINGS)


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


def files() -> dict[str, str]:
    """The text of each file of the Testbuch, by file name."""
    rng = random.Random(SEED)
    txns = sorted(household(rng), key=lambda t: t.day)  # stable sort
    header = "; Generated by tools/generate_demo_book.py. Do not edit.\n"
    main = (
        header
        + f'option "title" "{TITLE}"\n'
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
            for account, pinned in CHART
        )
    )
    transactions = (
        header + "\n"
        + "\n\n".join(render_txn(t) for t in txns) + "\n\n"
        + "\n".join(line for account in BALANCE_ACCOUNTS
                    for line in balances(txns, account)) + "\n"
    )
    return {
        "main.beancount": main,
        ledger.ACCOUNTS_FILE: accounts,
        ledger.TRANSACTIONS_FILE: transactions,
        ledger.PRICES_FILE: header + "; No prices: the book has only EUR.\n",
        ledger.RULES_FILE: ledger.RULES_FILE_HEADER,
    }


def write(out_dir: Path) -> list[Path]:
    out_dir.mkdir(parents=True, exist_ok=True)
    written = []
    for name, text in files().items():
        path = out_dir / name
        path.write_bytes(text.encode("utf-8"))  # "\n" on each system
        written.append(path)
    return written


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    parser.add_argument("--out", type=Path,
                        help="output directory (default: the package data directory)")
    args = parser.parse_args(argv)
    out = args.out or DEMO_DIR
    for path in write(out):
        print(path.relative_to(ROOT) if path.is_relative_to(ROOT) else path)
    return 0


if __name__ == "__main__":
    sys.exit(main())


