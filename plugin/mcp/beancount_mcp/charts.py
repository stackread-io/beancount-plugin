"""Starter charts of accounts.

Household charts in two languages: ``de-AT`` (German account names, Austrian
terms such as Abfertigung, ORF-Beitrag and Sonderzahlungen) and ``en``. One
chart for each target group that has one: ``private`` is the ``de-AT``
household chart, ``small-business`` is an Einnahmen-Ausgaben-Rechnung with
the Kleinunternehmerregelung (no VAT accounts). ``project-manager`` has no
chart yet. A chart is a starting point, not a rule: ``/beancount:onboarding`` shows
the chart and opens only what the person agrees to.

Bank, card and loan accounts are pinned to the book's currency. Category
accounts (Income, Expenses) are not: a foreign-currency purchase must be able
to land on them. Securities and pension accounts are not pinned either; they
hold units, not only money.
"""
from __future__ import annotations

import re

OPEN_DATE = "1970-01-01"
_CURRENCY_RE = re.compile(r"[A-Z][A-Z0-9'._-]{0,22}[A-Z0-9]")

# (account, pinned to the book currency)
_DE_AT = [
    ("Assets:Bank:Giro", True),
    ("Assets:Bank:Sparkonto", True),
    ("Assets:Depot", False),
    ("Assets:Vorsorge:Abfertigung", False),
    ("Assets:Vorsorge:Pension", False),
    ("Assets:Gebunden", False),
    ("Assets:Verrechnung:Spesen", False),
    ("Liabilities:Bank:Kredit", True),
    ("Liabilities:Kreditkarte", True),
    ("Liabilities:Privat", True),
    ("Income:Gehalt:Laufend", False),
    ("Income:Gehalt:Sonderzahlungen", False),
    ("Income:Gehalt:Bonus", False),
    ("Income:Kapitalertrag:Zinsen-Dividenden", False),
    ("Income:Kapitalertrag:Ausschuettungsgleich", False),
    ("Income:Steuer:Rueckerstattung", False),
    ("Income:Vorsorge:Abfertigung-Beitraege", False),
    ("Income:Vorsorge:Abfertigung-Veranlagung", False),
    ("Income:Sonstiges", False),
    ("Expenses:Bargeld", False),
    ("Expenses:Bildung:Kurse", False),
    ("Expenses:Finanzen:Bankspesen-Zinsen", False),
    ("Expenses:Finanzen:Kreditzinsen", False),
    ("Expenses:Freizeit:Ausfluege", False),
    ("Expenses:Freizeit:Reisen-Urlaub", False),
    ("Expenses:Gastro:Essen-Lieferdienst", False),
    ("Expenses:Gesundheit", False),
    ("Expenses:Haushalt:Einrichtung", False),
    ("Expenses:Haushalt:Online-Shopping", False),
    ("Expenses:Kinder:Betreuung-Schule", False),
    ("Expenses:Kinder:Sparen", False),
    ("Expenses:Kleidung-Persoenliches", False),
    ("Expenses:Kommunikation:Abos-Mitgliedschaften", False),
    ("Expenses:Kommunikation:Telekom", False),
    ("Expenses:Nahrung:Lebensmittel-Drogerie", False),
    ("Expenses:Sonstiges:Anschaffungen", False),
    ("Expenses:Steuern:Finanzamt", False),
    ("Expenses:Steuern:SVS", False),
    ("Expenses:Transfers:Unterhalt", False),
    ("Expenses:Verkehr:Mobilitaet", False),
    ("Expenses:Versicherungen", False),
    ("Expenses:Vorsorge:Kosten", False),
    ("Expenses:Wohnen:Energie:Gas", False),
    ("Expenses:Wohnen:Energie:Strom", False),
    ("Expenses:Wohnen:Miete", False),
    ("Expenses:Wohnen:ORF-Beitrag", False),
]

_EN = [
    ("Assets:Bank:Checking", True),
    ("Assets:Bank:Savings", True),
    ("Assets:Investments", False),
    ("Assets:Retirement", False),
    ("Assets:Restricted", False),
    ("Assets:Receivable:Expenses", False),
    ("Liabilities:Bank:Loan", True),
    ("Liabilities:CreditCard", True),
    ("Liabilities:Private", True),
    ("Income:Salary:Regular", False),
    ("Income:Salary:Bonus", False),
    ("Income:Investments:Interest-Dividends", False),
    ("Income:Tax:Refund", False),
    ("Income:Other", False),
    ("Expenses:Cash", False),
    ("Expenses:Education", False),
    ("Expenses:Finance:BankFees", False),
    ("Expenses:Finance:LoanInterest", False),
    ("Expenses:Leisure:Outings", False),
    ("Expenses:Leisure:Travel", False),
    ("Expenses:Dining:Restaurants-Delivery", False),
    ("Expenses:Health", False),
    ("Expenses:Household:Furnishing", False),
    ("Expenses:Household:OnlineShopping", False),
    ("Expenses:Kids:Childcare-School", False),
    ("Expenses:Kids:Savings", False),
    ("Expenses:Clothing-Personal", False),
    ("Expenses:Communication:Subscriptions", False),
    ("Expenses:Communication:Phone-Internet", False),
    ("Expenses:Food:Groceries", False),
    ("Expenses:Other:Purchases", False),
    ("Expenses:Taxes:IncomeTax", False),
    ("Expenses:Transfers:Support", False),
    ("Expenses:Transport", False),
    ("Expenses:Insurance", False),
    ("Expenses:Housing:Energy:Gas", False),
    ("Expenses:Housing:Energy:Electricity", False),
    ("Expenses:Housing:Rent", False),
]

# Einnahmen-Ausgaben-Rechnung with the Kleinunternehmerregelung: no Vorsteuer.
# The one VAT account is for the reverse charge on services from other EU
# countries (online ads, software), which a Kleinunternehmer owes too.
# Income tax and private use are Privatentnahmen, not expenses.
_SMALL_BUSINESS = [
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

CHARTS = {"de-AT": _DE_AT, "en": _EN, "de-AT-small-business": _SMALL_BUSINESS}
LANGUAGES = ("de-AT", "en")

# The identifiers of the target groups (spec #48, A1) and their chart.
# None: the target group has no chart yet.
TARGET_GROUPS = {
    "small-business": "de-AT-small-business",
    "private": "de-AT",
    "project-manager": None,
}


def _check_currency(currency: str) -> None:
    if not _CURRENCY_RE.fullmatch(currency or ""):
        raise ValueError(f"{currency!r} is not a currency code like EUR.")


def _render(chart: str, currency: str, skip) -> str:
    _check_currency(currency)
    lines = [
        f"{OPEN_DATE} open {account}" + (f" {currency}" if pinned else "")
        for account, pinned in CHARTS[chart]
        if account not in skip
    ]
    return "\n".join(lines)


def render(language: str, currency: str, skip=frozenset()) -> str:
    """The household chart as `open` directives; accounts in ``skip`` are left out."""
    if language not in LANGUAGES:
        raise ValueError(f"No chart for {language!r}; use one of {', '.join(LANGUAGES)}.")
    return _render(language, currency, skip)


def render_for_target_group(target_group: str, currency: str, skip=frozenset()) -> str:
    """The chart of a target group as `open` directives."""
    with_chart = [group for group, chart in TARGET_GROUPS.items() if chart]
    chart = TARGET_GROUPS.get(target_group)
    if chart is None:
        cause = (
            "has no starter chart yet"
            if target_group in TARGET_GROUPS
            else "is not a target group"
        )
        raise ValueError(
            f"The target group {target_group!r} {cause}. "
            f"Starter charts exist for: {', '.join(with_chart)}. "
            "Use one of them, or open your own accounts with open_accounts."
        )
    return _render(chart, currency, skip)
