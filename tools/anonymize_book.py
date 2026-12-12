"""Make an anonymized copy of a Beancount book — for a Testbuch, without personal data.

Run it on YOUR computer, on your own book. It writes to a folder that git
ignores (default: tmp/anonymized/), so nothing reaches the repository until
you have reviewed it and copied it yourself:

    uv run --project plugin --group test python tools/anonymize_book.py \\
        ~/path/to/book/main.beancount

What it does:

* reads the book with Beancount (main.beancount and its includes) — the same
  entries that bean-check sees;
* replaces payees and narrations, consistently: the same real text always
  becomes the same fake text. Only generic words stay (a shop category such
  as "Apotheke" or "Lebensmittel", a booking word such as "Miete"); every
  other word goes, so names of persons never stay. A payee without a generic
  word gets the category of its expense account ("Lebensmittel Ab");
* replaces each account name component that is not a generic word
  (Assets:Bank:Musterbank:Giro -> Assets:Bank:Bank-Aa:Giro);
* multiplies all amounts by one random factor and rounds them to cents; each
  transaction still balances. Holdings at cost keep their units; their cost
  and their prices get the factor;
* shifts all dates by one random number of days, so that the book ends in the
  last weeks of the period (default: Jänner 2025 to November 2026). History
  before the period becomes one opening balance for each account, history
  after the period is cut off;
* removes IBANs, account numbers, metadata, comments, links, tags that are not
  generic, and the directives document, note, event, query, custom (rules) and pad.
  It writes the balance assertions again with the new amounts;
* checks the result with Beancount, like bean-check.

It refuses an output folder in a git repository that git does not ignore.

Output (in the output folder), in the file layout of a new book:

* main.beancount, accounts.beancount, transactions.beancount, prices.beancount
* review.txt — which values were replaced and which were kept (do not commit)

Read review.txt. It lists each word that the tool kept. If one is a name, or
to keep or rename a value, list it in a JSON file and pass it with --names:

    {"keep": ["..."], "replace": ["..."], "rename": {"Real Name": "Neutral Name"}}

"keep" keeps a word (or a whole payee), "replace" never keeps it, and "rename"
gives a payee or an account name component the value of your choice. Keep
this file in tmp/: it holds real names.
"""
from __future__ import annotations

import argparse
import datetime
import json
import random
import re
import sys
from collections import Counter, defaultdict
from decimal import ROUND_HALF_UP, Decimal
from pathlib import Path

from beancount import loader
from beancount.core import data, flags, interpolate
from beancount.core.account_types import is_income_statement_account
from beancount.core.position import Cost
from beancount.ops import summarize
from beancount.parser import options, printer
from dulwich.errors import NotGitRepository
from dulwich.ignore import IgnoreFilterManager
from dulwich.repo import Repo

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "plugin" / "mcp"))
from beancount_mcp.ledger import (  # noqa: E402
    ACCOUNTS_FILE,
    PRICES_FILE,
    TRANSACTIONS_FILE,
    template_options,
)

DEFAULT_START = datetime.date(2025, 1, 1)
DEFAULT_END = datetime.date(2026, 11, 30)
TITLE = "Anonymisiertes Buch"
FILES = ("main.beancount", ACCOUNTS_FILE, TRANSACTIONS_FILE, PRICES_FILE, "review.txt")

# Generic words: they name a category, a kind of shop or a kind of booking,
# never a person. Only these words survive in payees, narrations, account
# names and tags. When in doubt, a word is NOT here: it is replaced.
GENERIC_WORDS = {
    # Account types and structure.
    "assets", "liabilities", "equity", "income", "expenses", "aktiva", "passiva",
    "eigenkapital", "einnahmen", "ausgaben", "aufwand", "ertrag", "erträge",
    "opening", "balances", "earnings", "previous", "current", "conversions",
    "unclassified", "rounding", "misc", "other", "sonstiges", "sonstige", "diverses",
    # Banks and money.
    "bank", "konto", "girokonto", "giro", "sparkonto", "sparbuch", "sparen", "tagesgeld",
    "festgeld", "depot", "kreditkarte", "karte", "bargeld", "kassa", "kasse", "cash",
    "checking", "savings", "credit", "card", "wallet", "geldbörse", "paypal",
    "kredit", "darlehen", "hypothek", "loan", "mortgage", "zinsen", "interest", "spesen",
    "gebühren", "gebühr", "bankspesen", "fees", "kontoführung", "überweisung", "umbuchung", "transfer",
    "gutschrift", "lastschrift", "abhebung", "einzahlung", "dauerauftrag", "rückbuchung",
    "storno", "aktien", "fonds", "etf", "anleihen", "dividende", "dividenden",
    "kursgewinn", "kursgewinne", "gains", "investments", "pension", "vorsorge",
    # Income.
    "gehalt", "lohn", "salary", "bonus", "prämie", "pension", "rente", "honorar",
    "honorare", "umsatz", "umsatzerlöse", "erlöse", "förderung", "beihilfe",
    "familienbeihilfe", "kinderbetreuungsgeld", "arbeitslosengeld", "refund",
    # Home.
    "wohnen", "wohnung", "miete", "rent", "betriebskosten", "nebenkosten", "energie",
    "strom", "gas", "fernwärme", "heizung", "wasser", "internet", "telefon", "handy",
    "mobilfunk", "rundfunk", "haushalt", "möbel", "reparatur", "reparaturen",
    "instandhaltung", "garten", "reinigung", "utilities",
    # Food and shops.
    "lebensmittel", "groceries", "supermarkt", "markt", "bäckerei",
    "fleischerei", "drogerie", "apotheke", "trafik", "kiosk", "restaurant",
    "restaurants", "gasthaus", "café", "cafe", "kaffee", "essen", "lieferservice",
    "kantine", "einkauf", "einkäufe", "shopping", "kleidung", "schuhe", "elektronik",
    "baumarkt", "buchhandlung", "bücher", "versandhandel", "onlineshop", "shop",
    "tankstelle", "dining", "food",
    # Mobility.
    "mobilität", "auto", "kfz", "treibstoff", "tanken", "benzin", "diesel", "parken",
    "maut", "vignette", "öffis", "bahn", "zug", "bus", "taxi", "flug", "fahrrad",
    "jahreskarte", "transport", "verkehr", "car", "fuel",
    # Health, insurance, taxes.
    "gesundheit", "arzt", "zahnarzt", "spital", "medikamente", "optiker", "health",
    "versicherung", "versicherungen", "haushaltsversicherung", "krankenversicherung",
    "lebensversicherung", "kfzversicherung", "insurance", "sozialversicherung",
    "steuer", "steuern", "einkommensteuer", "umsatzsteuer", "vorsteuer", "lohnsteuer",
    "kest", "finanzamt", "taxes", "tax", "abgaben",
    # Family, leisure, education.
    "kinder", "kind", "schule", "kindergarten", "betreuung", "ausbildung", "bildung",
    "kurs", "kurse", "studium", "freizeit", "sport", "fitness", "verein", "hobby",
    "urlaub", "reise", "reisen", "hotel", "unterkunft", "kultur", "kino", "theater",
    "konzert", "musik", "streaming", "abo", "abos", "zeitung", "zeitschriften",
    "spiele", "geschenke", "geschenk", "spenden", "spende", "haustier", "tierarzt",
    "friseur", "körperpflege", "vacation", "travel", "gifts", "entertainment",
    # Business and projects.
    "büro", "bürobedarf", "material", "wareneinsatz", "waren", "software", "hardware",
    "lizenzen", "werbung", "marketing", "beratung", "projekt", "projekte", "kunde",
    "kunden", "lieferant", "lieferanten", "forderungen", "verbindlichkeiten",
    "rechnung", "rechnungen", "anzahlung", "reisekosten", "fahrtkosten", "porto",
    "versand", "miete", "leasing", "abschreibung", "fortbildung",
    # Generic booking words.
    "zahlung", "rückzahlung", "erstattung", "rückerstattung", "beitrag", "monat",
    "monatlich", "jahr", "jährlich", "quartal", "teilbetrag", "rate", "ausgleich",
    "saldo", "eröffnungsbilanz", "buchung", "partner",
}

# Words of a legal form: the payee is a company.
_COMPANY_WORDS = {"gmbh", "ag", "og", "kg", "eu", "gesmbh", "se", "ltd", "inc", "llc"}
_WORD = re.compile(r"[^\W\d_]+")
_CAMEL = re.compile(r"(?<=[a-zäöüß])(?=[A-ZÄÖÜ])")


def words(text: str) -> list[str]:
    """The words of a text, also inside CamelCase ("GiroKonto" -> Giro, Konto)."""
    return _WORD.findall(_CAMEL.sub(" ", text or ""))


def code(n: int) -> str:
    """0 -> "Aa", 1 -> "Ab", … 26 -> "Ba", 676 -> "Baa": a short label without digits."""
    letters = chr(97 + n % 26)
    n //= 26
    while True:
        letters = chr(97 + n % 26) + letters
        n //= 26
        if not n:
            break
    return letters[0].upper() + letters[1:]


def decimals(number: Decimal) -> int:
    """The number of decimals to round a scaled number to: the original's, at least 2."""
    exponent = number.as_tuple().exponent
    return max(2, -exponent if isinstance(exponent, int) else 2)


def quantize(number: Decimal, places: int) -> Decimal:
    return number.quantize(Decimal(1).scaleb(-places), ROUND_HALF_UP)


# ------------------------------------------------------------- anonymising --
class Anonymiser:
    def __init__(self, seed: int, keep=(), replace=(), rename=None):
        self.rng = random.Random(seed)
        self.factor = Decimal(str(round(self.rng.uniform(0.6, 1.4), 4)))
        if self.factor == 1:
            self.factor = Decimal("1.1")
        self.offset = 0  # set by choose_offset()
        self.keep = {k.lower() for k in keep}
        self.replace = {w.lower() for n in replace for w in words(n)}
        self.generic = (GENERIC_WORDS | {w for k in self.keep for w in words(k)}) - self.replace
        self.rename = dict(rename or {})
        self.components: dict[str, str] = {}
        self.payees: dict[str, str] = {}
        self.narrations: dict[str, str] = {}
        self.stems: Counter = Counter()  # (table, stem) -> labels given
        self.kept_words: Counter = Counter()
        self.removed_words: Counter = Counter()
        self.removed: Counter = Counter()
        self.categories: dict[str, Counter] = defaultdict(Counter)
        self.cost_commodities: set[str] = set()
        self.commodities: list[str] = []

    # -- words and texts
    def is_generic(self, word: str) -> bool:
        return word.lower() in self.generic

    def generic_words(self, text: str) -> list[str]:
        """The generic words of a text, in order and without repeats."""
        kept: list[str] = []
        for word in words(text):
            if self.is_generic(word):
                if word.lower() not in {k.lower() for k in kept}:
                    kept.append(word)
                    self.kept_words[word.lower()] += 1
            else:
                self.removed_words[word.lower()] += 1
        return kept

    def _label(self, table: dict, real: str, stem: str) -> str:
        if real not in table:
            n = self.stems[(id(table), stem)]
            self.stems[(id(table), stem)] += 1
            table[real] = stem + ("-" if table is self.components else " ") + code(n)
        return table[real]

    def component(self, part: str) -> str:
        """One component of an account name."""
        if part in self.rename:
            return self.rename[part]
        found = words(part)
        # Digits never stay: "Konto12345678" may hold an account or card number.
        if found and not re.search(r"\d", part) and all(self.is_generic(w) for w in found):
            for w in found:
                self.kept_words[w.lower()] += 1
            return part
        if part in self.components:
            return self.components[part]
        kept = self.generic_words(part)
        stem = "-".join(w[:1].upper() + w[1:] for w in kept) if kept else "Name"
        return self._label(self.components, part, stem)

    def account(self, name: str) -> str:
        parts = name.split(":")
        return ":".join([parts[0]] + [self.component(p) for p in parts[1:]])

    def payee(self, real: str | None) -> str | None:
        if not real:
            return real
        if real in self.rename:
            return self.rename[real]
        if real.lower() in self.keep:
            self.kept_words[real.lower()] += 1
            return real
        if real in self.payees:
            return self.payees[real]
        kept = self.generic_words(real)
        if kept:
            stem = " ".join(kept)
        else:
            if self.categories[real]:
                stem = self.categories[real].most_common(1)[0][0]
            elif {w.lower() for w in words(real)} & _COMPANY_WORDS:
                stem = "Firma"
            else:
                stem = "Partner"
        return self._label(self.payees, real, stem)

    def narration(self, real: str) -> str:
        if not real:
            return real
        if real not in self.narrations:
            kept = self.generic_words(real)
            self.narrations[real] = " ".join(kept) if kept else self._label(self.narrations, real, "Buchung")
        return self.narrations[real]

    def tags(self, tags) -> frozenset:
        kept = set()
        for tag in tags or ():
            found = words(tag)
            if found and not re.search(r"\d", tag) and all(self.is_generic(w) for w in found):
                kept.add(tag)
                self.kept_words[f"#{tag}"] += 1
            else:
                self.removed["tag"] += 1
        return frozenset(kept)

    # -- numbers and dates
    def choose_offset(self, last: datetime.date, end: datetime.date):
        """Shift the book so that its last date is 1 to 13 weeks before the end."""
        self.offset = (end - last).days - self.rng.randint(7, 90)

    def date(self, day: datetime.date) -> datetime.date:
        return day + datetime.timedelta(days=self.offset)

    def scale(self, number: Decimal | None) -> Decimal | None:
        if number is None:
            return None
        return quantize(number * self.factor, decimals(number))

    def amount(self, amount: data.Amount | None) -> data.Amount | None:
        if amount is None or amount.number is None:
            return amount
        return data.Amount(self.scale(amount.number), amount.currency)

    def meta(self, meta) -> dict:
        for key in meta or {}:
            if key not in ("filename", "lineno") and not key.startswith("__"):
                self.removed[f"metadata {key}"] += 1
        return data.new_metadata("<anonymized>", 0)

    # -- entries
    def learn(self, entries):
        """Collect the expense and income categories of each payee, and the
        commodities held at cost, before any entry is rewritten."""
        for entry in entries:
            if isinstance(entry, data.Transaction):
                for posting in entry.postings:
                    if posting.cost is not None and posting.units is not None:
                        self.cost_commodities.add(posting.units.currency)
                    parts = posting.account.split(":")
                    if entry.payee and parts[0] in ("Expenses", "Income"):
                        # The most specific generic component: Income:Gehalt:Firma -> Gehalt.
                        generic = [c for c in parts[1:] if all(self.is_generic(w) for w in words(c))]
                        if generic:
                            self.categories[entry.payee][generic[-1]] += 1

    def posting(self, posting: data.Posting) -> data.Posting:
        if posting.meta:
            self.meta(posting.meta)
        units, cost, price = posting.units, posting.cost, posting.price
        if isinstance(cost, Cost):
            # Units stay, so each sale still matches its lot; the cost per
            # unit and the price get the factor.
            cost = Cost(self.scale(cost.number), cost.currency,
                        self.date(cost.date) if cost.date else None, None)
            price = self.amount(price)
        else:
            units = self.amount(units)
        return posting._replace(account=self.account(posting.account), units=units, cost=cost,
                                price=price, meta=None)

    def transaction(self, entry: data.Transaction) -> data.Transaction:
        if entry.links:
            self.removed["link"] += len(entry.links)
        narration = "Saldo-Ausgleich" if entry.flag == flags.FLAG_PADDING else self.narration(entry.narration)
        new = entry._replace(
            meta=self.meta(entry.meta),
            date=self.date(entry.date),
            flag=flags.FLAG_OKAY if entry.flag == flags.FLAG_PADDING else entry.flag,
            payee=self.payee(entry.payee),
            narration=narration,
            tags=self.tags(entry.tags),
            links=frozenset(),
            postings=[self.posting(p) for p in entry.postings],
        )
        return rebalance(new)

    def entry(self, entry):
        """The anonymized entry, or None for a directive that the tool removes."""
        if isinstance(entry, data.Transaction):
            return self.transaction(entry)
        if isinstance(entry, data.Open):
            return entry._replace(meta=self.meta(entry.meta), date=self.date(entry.date),
                                  account=self.account(entry.account))
        if isinstance(entry, data.Close):
            return entry._replace(meta=self.meta(entry.meta), date=self.date(entry.date),
                                  account=self.account(entry.account))
        if isinstance(entry, data.Commodity):
            return entry._replace(meta=self.meta(entry.meta), date=self.date(entry.date))
        if isinstance(entry, data.Price):
            amount = self.amount(entry.amount) if entry.currency in self.cost_commodities else entry.amount
            return entry._replace(meta=self.meta(entry.meta), date=self.date(entry.date), amount=amount)
        if isinstance(entry, data.Balance):
            # The amount is computed again from the new transactions (balances()).
            return entry._replace(meta=self.meta(entry.meta), date=self.date(entry.date),
                                  account=self.account(entry.account), tolerance=None, diff_amount=None)
        self.removed[type(entry).__name__.lower()] += 1
        return None


def rebalance(entry: data.Transaction) -> data.Transaction:
    """Put the rounding difference of each currency on the largest posting of
    that currency without cost and price, so the transaction balances again."""
    postings = list(entry.postings)
    residual = interpolate.compute_residual(postings)
    for position in residual:
        number, currency = position.units.number, position.units.currency
        if not number:
            continue
        candidates = [i for i, p in enumerate(postings)
                      if p.units is not None and p.units.currency == currency
                      and p.cost is None and p.price is None]
        if not candidates:
            continue
        i = max(candidates, key=lambda i: abs(postings[i].units.number))
        old = postings[i].units.number
        postings[i] = postings[i]._replace(units=data.Amount(quantize(old - number, decimals(old)), currency))
    return entry._replace(postings=postings)


def balances(entries):
    """Write each balance assertion again with the balance of the new entries."""
    totals: dict[tuple[str, str], Decimal] = defaultdict(Decimal)
    out = []
    for entry in sorted(entries, key=data.entry_sortkey):
        if isinstance(entry, data.Balance):
            prefix = entry.account + ":"
            number = sum((v for (acc, cur), v in totals.items()
                          if cur == entry.amount.currency and (acc == entry.account or acc.startswith(prefix))),
                         Decimal(0))
            entry = entry._replace(amount=data.Amount(quantize(number, decimals(entry.amount.number)),
                                                      entry.amount.currency))
        elif isinstance(entry, data.Transaction):
            for p in entry.postings:
                if p.units is not None:
                    totals[(p.account, p.units.currency)] += p.units.number
        out.append(entry)
    return out


def clip(entries, start: datetime.date, end: datetime.date, options_map):
    """Keep the period start..end: history before it becomes one opening
    balance for each account, history after it is cut off."""
    entries = sorted(entries, key=data.entry_sortkey)
    previous_earnings, previous_balances, _ = options.get_previous_accounts(options_map)
    account_types = options.get_account_types(options_map)
    commodities = [e for e in entries if isinstance(e, data.Commodity)]
    entries = summarize.transfer_balances(
        entries, start, lambda a: is_income_statement_account(a, account_types), previous_earnings)
    entries, _ = summarize.summarize(entries, start, previous_balances)
    entries = summarize.truncate(entries, end + datetime.timedelta(days=1))
    eve = start - datetime.timedelta(days=1)
    out = []
    for entry in [e for e in entries if not isinstance(e, data.Commodity)] + commodities:
        if isinstance(entry, data.Transaction) and entry.flag in (flags.FLAG_SUMMARIZE, flags.FLAG_TRANSFER):
            if len({p.account for p in entry.postings}) == 1:
                continue  # the opening balance of the opening balance account itself
            entry = entry._replace(flag=flags.FLAG_OKAY, narration="Eröffnungsbilanz",
                                   meta=data.new_metadata("<anonymized>", 0))
        if entry.date < eve:
            entry = entry._replace(date=eve)
        out.append(entry)
    return out


def open_missing(entries):
    """Add an open directive for each account that the new entries use without one."""
    opened = {e.account for e in entries if isinstance(e, data.Open)}
    first: dict[str, datetime.date] = {}
    for entry in sorted(entries, key=data.entry_sortkey):
        accounts = [p.account for p in entry.postings] if isinstance(entry, data.Transaction) else (
            [entry.account] if isinstance(entry, data.Balance) else [])
        for account in accounts:
            first.setdefault(account, entry.date)
    return entries + [data.Open(data.new_metadata("<anonymized>", 0), day, account, None, None)
                      for account, day in first.items() if account not in opened]


# ----------------------------------------------------------------- writing --
def git_ignored(out: Path) -> bool:
    """True if out is outside a git work tree, or git ignores it.

    Asked with dulwich, the package the plugin keeps a book's history with, so
    the tool needs no git program.
    """
    out = out.resolve()
    anchor = out
    while not anchor.exists():
        anchor = anchor.parent
    try:
        repo = Repo.discover(str(anchor))
    except NotGitRepository:
        return True
    with repo:
        top = Path(repo.path).resolve()
        if anchor != top and top not in anchor.parents:
            return True
        # Ask for a file in the folder: a pattern such as "out/" matches only a
        # folder that exists, but it matches each file in it.
        probe = (out / "main.beancount").relative_to(top).as_posix()
        return bool(IgnoreFilterManager.from_repo(repo).is_ignored(probe))


def main_file(options_map) -> str:
    lines = [f'option "title" "{TITLE}"']
    lines += [f'option "operating_currency" "{c}"' for c in options_map.get("operating_currency") or ["EUR"]]
    defaults = options.OPTIONS_DEFAULTS
    for key in ("name_assets", "name_liabilities", "name_equity", "name_income", "name_expenses",
                "account_previous_balances", "account_previous_earnings", "booking_method"):
        value = options_map.get(key)
        if value is not None and value != defaults.get(key):
            lines.append(f'option "{key}" "{getattr(value, "name", value)}"')
    lines += template_options()
    lines += ["", *[f'include "{f}"' for f in (ACCOUNTS_FILE, TRANSACTIONS_FILE, PRICES_FILE)]]
    return "\n".join(lines) + "\n"


def render(entries) -> str:
    return "\n".join(printer.format_entry(e) for e in sorted(entries, key=data.entry_sortkey))


def write(out: Path, entries, options_map):
    out.mkdir(parents=True, exist_ok=True)
    groups = {ACCOUNTS_FILE: [], TRANSACTIONS_FILE: [], PRICES_FILE: []}
    for entry in entries:
        if isinstance(entry, (data.Open, data.Close, data.Commodity)):
            groups[ACCOUNTS_FILE].append(entry)
        elif isinstance(entry, data.Price):
            groups[PRICES_FILE].append(entry)
        else:
            groups[TRANSACTIONS_FILE].append(entry)
    (out / "main.beancount").write_text(main_file(options_map), encoding="utf-8")
    for name, group in groups.items():
        (out / name).write_text(render(group), encoding="utf-8")


def review_text(a: Anonymiser, report, start, end) -> str:
    lines = report + [
        "",
        f"Amount factor: {a.factor}. Date offset: {a.offset} days. Period: {start} to {end}.",
        "",
        f"Words KEPT ({len(a.kept_words)}) — check that no name is here (add it to --names replace):",
        *[f"  {w}  ({n}x)" for w, n in sorted(a.kept_words.items())],
        "",
        f"Account name components REPLACED ({len(a.components)}):",
        *[f"  {real}  ->  {fake}" for real, fake in sorted(a.components.items())],
        "",
        f"Payees REPLACED ({len(a.payees)}):",
        *[f"  {real}  ->  {fake}" for real, fake in sorted(a.payees.items())],
        "",
        f"Narrations REPLACED ({len(a.narrations)}):",
        *[f"  {real}  ->  {fake}" for real, fake in sorted(a.narrations.items())],
        "",
        f"Commodities KEPT ({len(a.commodities)}) — check that none names a person or a company:",
        *[f"  {c}" for c in a.commodities],
        "",
        "Removed:",
        *[f"  {what}: {n}" for what, n in sorted(a.removed.items())],
        "",
        "This file names real people. Do NOT commit it.",
    ]
    return "\n".join(lines) + "\n"


# --------------------------------------------------------------------- run --
def run(book: Path, out: Path, seed: int | None = None, names=None,
        start: datetime.date = DEFAULT_START, end: datetime.date = DEFAULT_END):
    """Anonymize the book; return the lines of the report. Raise SystemExit
    if the output folder is not ignored by git or the result does not load."""
    out = Path(out)
    if not git_ignored(out):
        raise SystemExit(f"{out}: git does not ignore this folder. Choose a folder in tmp/.")
    seed = seed if seed is not None else random.SystemRandom().randrange(1 << 30)
    names = names or {}
    a = Anonymiser(seed, names.get("keep", ()), names.get("replace", ()), names.get("rename"))
    entries, errors, options_map = loader.load_file(str(book))
    report = [f"Read {book.name}: {len(entries)} entries, {len(errors)} errors from Beancount. Seed: {seed}."]
    report += [f"  {printer.format_error(e).strip().splitlines()[0]}" for e in errors[:10]]
    if options_map.get("plugin"):
        report.append(f"  Plugins not copied: {', '.join(p for p, _ in options_map['plugin'])}.")
    dated = [e.date for e in entries if isinstance(e, data.Transaction)]
    if not dated:
        raise SystemExit(f"{book}: the book has no transactions.")
    a.choose_offset(max(dated), end)
    a.learn(entries)
    # The equity accounts of the opening balances get the same new names.
    options_map = dict(options_map)
    for key in ("account_previous_balances", "account_previous_earnings"):
        options_map[key] = ":".join(a.component(part) for part in options_map[key].split(":"))
    a.commodities = sorted({e.currency for e in entries if isinstance(e, data.Commodity)}
                           | {p.units.currency for e in entries if isinstance(e, data.Transaction)
                              for p in e.postings if p.units is not None})
    new = [n for n in (a.entry(e) for e in entries) if n is not None]
    new = clip(new, start, end, options_map)
    new = balances(open_missing(new))
    write(out, new, options_map)
    _, check, _ = loader.load_file(str(out / "main.beancount"))
    report.append(f"Wrote {len(new)} entries to {out}/. Beancount check of the result: "
                  + ("passed." if not check else f"{len(check)} errors."))
    report += [f"  {printer.format_error(e).strip().splitlines()[0]}" for e in check[:10]]
    (out / "review.txt").write_text(review_text(a, report, start, end), encoding="utf-8")
    if check:
        raise SystemExit("\n".join(report))
    return report


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("book", type=Path, help="main.beancount of the book")
    parser.add_argument("--out", type=Path, default=Path("tmp/anonymized"), help="output folder (git-ignored)")
    parser.add_argument("--seed", type=int, help="fix the random choices (default: new each run)")
    parser.add_argument("--names", type=Path,
                        help='JSON: {"keep": [...], "replace": [...], "rename": {"Real": "Neutral"}}')
    parser.add_argument("--start", type=datetime.date.fromisoformat, default=DEFAULT_START,
                        help=f"first day of the period (default {DEFAULT_START})")
    parser.add_argument("--end", type=datetime.date.fromisoformat, default=DEFAULT_END,
                        help=f"last day of the period (default {DEFAULT_END})")
    args = parser.parse_args(argv)
    names = json.loads(args.names.read_text(encoding="utf-8")) if args.names else None
    report = run(args.book, args.out, seed=args.seed, names=names, start=args.start, end=args.end)
    print("\n".join(report))
    print(f"\nRead {args.out}/review.txt before you copy anything.")


if __name__ == "__main__":
    main()
