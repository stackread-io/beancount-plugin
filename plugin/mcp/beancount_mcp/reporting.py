"""Report generation for a book: the numbers (``collect``) and the Excel workbook (.xlsx).

``book_status`` reads the same numbers (``collect``), so the chat and the workbook always agree.

HOW IT LOOKS:
a report is a DOCUMENT, so it sits on paper. The balance sheet and the
income statement are in natural presentation — liabilities, equity and income
read positive, a negative is hung in parentheses — and stay in ink: ledger
green and red colour only a SIGNED result (profit for the period), and always
with its ``+`` or its parentheses, so colour is never the only channel. Every
colour comes from ``theme``; none is typed here.

WHAT THIS FILE IS CAREFUL ABOUT, each a mistake an earlier version made:

1. **It read numbers off rendered text.** Every figure came from bean-query's
   CSV output, and ``_amount`` took the FIRST number in the cell. A cell holding
   ``4000.00 GBP, 100.00 USD`` became ``4000.00`` — the GBP quantity, reported
   as dollars, with the real 100 USD dropped. Rendered text is also quantized to
   the book's display precision (``-5.5 EUR`` prints as ``-6 EUR``) and, for
   VND-scale quantities, crashes bean-query's renderer outright. Numbers now
   come from beanquery's Python API as ``Decimal`` per currency.
2. **``convert(position, 'USD')`` without a date values at the LATEST price.**
   A report "as of 2024-12-31" valued 1,000 EUR at a rate first published on
   2025-06-30: 2,000.00 instead of 1,000.00. The balance sheet now converts at
   ``as_of`` (the closing rate) and the income statement at each posting's own
   date — beanquery's ``convert(position, ccy, date)``, which is hledger's
   ``--value=then`` to the cent.
3. **The income statement ran from inception.** "Net income" as of 2025-12-31
   included 2024's sales. It now covers ``period_start``..``as_of``, and
   ``period_start`` defaults to 1 January of the ``as_of`` year.
   🔴 Cutting the P&L at ``period_start`` is only half of that fix. Beancount
   has no closing entries unless a query asks for them, so every profit booked
   before ``period_start`` still sits in Income/Expenses — and a year-to-date
   P&L drops it. An earlier version shipped that way: a USD-only book with
   a 5,000 sale in 2025 and 1,000 of rent in 2026 reported, as of 2026-06-30,
   assets 4,000, equity 0, net income -1,000 — the 5,000 was on no line, and
   from every 1 January onward that is EVERY book with a prior year, single
   currency or not. The balance sheet therefore carries one more Equity row,
   ``Retained earnings (before <period_start>)``: Income + Expenses dated
   before the period, each posting at its own date's rate (the same rate the
   P&L that earned it would have used).
4. An amount with no price into the report currency is never summed into it.
   It is kept, labelled with its own currency, and listed in ``unconverted`` —
   a total that silently includes GBP-as-dollars is the defect in (1) again.

With that row a single-currency book ties to the cent: Assets + Liabilities
+ Equity + Income + Expenses = 0.

⚠️ Balance-sheet items at the closing rate and P&L items (and retained
earnings) at transaction-date rates is IAS 21 / ASC 830 practice, and it means
a book holding a second currency whose rate MOVED does not tie: the gap is the
unrealised FX (translation) difference, which this report does not yet post as
a line yet. A single-currency book has no such gap.

"""
from __future__ import annotations

import datetime
import json
import sys
from decimal import Decimal
from pathlib import Path

from .theme import LIGHT, xl
from .ledger import Ledger, LedgerError

# Root names the report sections by. Beancount lets a book rename them
# (`option "name_assets"`); this plugin's books do not, and the templates assume these.
BALANCE_ROOTS = ("Assets", "Liabilities", "Equity")
PNL_ROOTS = ("Income", "Expenses")

CENT = Decimal("0.01")

# How many postings of the period the journal carries. A report used to show
# the latest 100 lines of the book's whole life; it now shows the period's
# entries, grouped per entry, and says so when it had to stop early.
TXN_LIMIT = 500


def _iso_date(value: str, name: str) -> str:
    """A YYYY-MM-DD date or a LedgerError — never BQL text.

    Both dates are interpolated into a query, and ``as_of`` arrives straight
    from ``POST /report``'s body. The old code interpolated it unchecked, so
    ``as_of`` was a BQL injection point that happened to be read-only.
    """
    try:
        parsed = datetime.date.fromisoformat(value)
    except (TypeError, ValueError):
        raise LedgerError(f"{name} must be a date like 2026-03-31, got {value!r}.") from None
    if parsed.isoformat() != value:  # fromisoformat also takes 20260331
        raise LedgerError(f"{name} must be a date like 2026-03-31, got {value!r}.")
    return value


# ------------------------------------------------------- the query child ----
def _query_book(main: str, as_of: str, period_start: str) -> dict:
    """Load the book once, run the report's three queries, return plain JSON.

    Runs in a CHILD process (see ``_run_queries``), never in the server: holding a whole parsed
    book in the long-lived MCP server process would keep that memory for the life of the
    process. The child also keeps the stall budget, which bean-query had.

    Numbers leave as ``str(Decimal)`` per currency, so nothing is rounded,
    quantized to a display precision, or merged across currencies here.
    """
    import datetime as _dt

    from beancount import loader
    from beanquery import query

    as_of_d = _dt.date.fromisoformat(as_of)
    start_d = _dt.date.fromisoformat(period_start)
    # Loader errors are what bean-check is for; bean-query ignored them too,
    # and a report on a book with one bad line is still worth having.
    entries, _errors, options = loader.load_file(main)
    currencies = options.get("operating_currency") or []
    ccy = currencies[0] if currencies else "USD"

    def run(bql):
        _types, rows = query.run_query(entries, options, bql)
        return rows

    def positions(inv):
        # Positions of a sum of convert() results carry no cost: convert
        # returns an Amount, so each entry is one (number, currency) pair.
        if inv is None:
            return []
        return [[str(p.units.number), p.units.currency] for p in inv if p.units.number]

    def roots(names):
        return "^(" + "|".join(names) + ")(:|$)"

    # Balance sheet: everything up to as_of, valued at the as_of (closing) rate.
    # `units` beside the converted balance, so the report can print the
    # original amount (98,500.00 EUR) and the rate it was valued at.
    balance = run(
        f"SELECT account, sum(units(position)) AS units, "
        f"sum(convert(position, '{ccy}', {as_of_d})) AS balance "
        f"WHERE account ~ '{roots(BALANCE_ROOTS)}' AND date <= {as_of_d} "
        "GROUP BY account ORDER BY account"
    )
    # Income statement: the period only, each posting at its own date's rate.
    pnl = run(
        f"SELECT account, sum(convert(position, '{ccy}', date)) AS balance "
        f"WHERE account ~ '{roots(PNL_ROOTS)}' "
        f"AND date >= {start_d} AND date <= {as_of_d} "
        "GROUP BY account ORDER BY account"
    )
    # Retained earnings: every Income/Expenses posting BEFORE the period, which
    # the P&L above no longer shows and nothing else would (see the module
    # docstring, 3). One row, no GROUP BY: it is a single Equity figure.
    retained = run(
        f"SELECT sum(convert(position, '{ccy}', date)) AS balance "
        f"WHERE account ~ '{roots(PNL_ROOTS)}' AND date < {start_d}"
    )
    # The period's entries, one row per posting; `id` groups postings back into
    # their entry and `flag` carries Beancount's `!` (an entry waiting for an
    # answer). One more row than the limit is asked for, so a cut is known.
    txns = run(
        f"SELECT id, date, flag, payee, narration, account, units(position) AS units, "
        f"convert(position, '{ccy}', date) AS amount "
        f"WHERE date >= {start_d} AND date <= {as_of_d} "
        f"ORDER BY date DESC, id LIMIT {TXN_LIMIT + 1}"
    )
    cut = len(txns) > TXN_LIMIT
    if cut:
        # Never print half an entry: drop the last one the limit split.
        last = txns[TXN_LIMIT][0]
        txns = [t for t in txns[:TXN_LIMIT] if t[0] != last]
    return {
        "currency": ccy,
        "balance": [[acct, positions(inv)] for acct, _units, inv in balance],
        "units": [[acct, positions(units)] for acct, units, _inv in balance],
        "pnl": [[acct, positions(inv)] for acct, inv in pnl],
        # An aggregate over no rows is still one row, holding None or an empty
        # inventory; `positions` makes both [].
        "retained": positions(retained[0][0]) if retained else [],
        "transactions": [
            [d.isoformat(), payee or "", narration or "", acct,
             str(amt.number) if amt is not None else "0",
             amt.currency if amt is not None else ccy,
             entry_id, flag or "",
             str(units.number) if units is not None else "0",
             units.currency if units is not None else ccy]
            for entry_id, d, flag, payee, narration, acct, units, amt in txns
        ],
        "transactions_cut": cut,
    }


def _child_argv(main: str, as_of: str, period_start: str) -> list[str]:
    """The command that runs ``_query_book`` for this copy of this file.

    Imported by DIRECTORY name, not ``__name__``, so the child finds this
    module however the package was loaded. The directory is always real.

    🔴 ``-P`` is load-bearing. ``_run`` starts the child in the BOOK directory,
    and ``python -c`` puts the cwd ('') on sys.path ahead of the standard
    library — so without ``-P`` a ``json.py`` or ``csv.py`` in the book root
    ran inside the report (measured: the report failed with that file's
    traceback). The old ``bean-query`` console script never had the cwd on its
    path. A book is data, not configuration; a
    ledger directory routinely holds importer scripts. ``-P`` is Python 3.11+,
    which is this package's ``requires-python``.
    """
    here = Path(__file__).resolve()
    module = f"{here.parent.name}.{here.stem}"
    bootstrap = (
        "import json, sys, importlib; "
        "sys.path.insert(0, sys.argv[1]); "
        "m = importlib.import_module(sys.argv[2]); "
        "json.dump(m._query_book(*sys.argv[3:6]), sys.stdout)"
    )
    return [sys.executable, "-P", "-c", bootstrap, str(here.parent.parent), module,
            main, as_of, period_start]


def _run_queries(ledger: Ledger, as_of: str, period_start: str) -> dict:
    # `_run` applies BEAN_TIMEOUT to anything that is not git — the same stall
    # detector bean-query ran under — and turns a timeout into a LedgerTimeoutError, not a rejection.
    proc = ledger._run(*_child_argv(str(ledger.main), as_of, period_start), check=False)
    if proc.returncode != 0:
        # The old code swallowed every query failure into an empty section, so
        # a broken query produced a report of zeros that looked like a book
        # with nothing in it. A report that cannot be computed says so.
        tail = "\n".join((proc.stderr or proc.stdout).strip().splitlines()[-5:])
        raise LedgerError("Could not compute the report:\n" + tail)
    return json.loads(proc.stdout)


# -------------------------------------------------------------- assembly ----
def _split(positions: list, ccy: str) -> tuple[Decimal, list[dict]]:
    """Report-currency amount, plus every other currency kept apart."""
    amount = Decimal(0)
    other = []
    for number, currency in positions:
        if currency == ccy:
            amount += Decimal(number)
        else:
            other.append({"currency": currency, "amount": Decimal(number)})
    return amount, other


def _money(d: Decimal) -> float:
    # Rounded to the cent BEFORE anything sums it, so a total always equals
    # the rows printed above it. Float only at the edge, for openpyxl and
    # JSON; every sum is Decimal.
    return float(d.quantize(CENT))


def collect(ledger: Ledger, as_of: str | None = None, period_start: str | None = None) -> dict:
    date = _iso_date(as_of, "as_of") if as_of else datetime.date.today().isoformat()
    start = _iso_date(period_start, "period_start") if period_start else f"{date[:4]}-01-01"
    if start > date:
        raise LedgerError(f"period_start ({start}) is after as_of ({date}).")

    raw = _run_queries(ledger, date, start)
    ccy = raw["currency"]
    sections: dict[str, list[dict]] = {r: [] for r in BALANCE_ROOTS + PNL_ROOTS}
    t = {r.lower(): Decimal(0) for r in BALANCE_ROOTS + PNL_ROOTS}
    unconverted: list[dict] = []

    def add(root: str, account: str, positions: list) -> None:
        amount, other = _split(positions, ccy)
        t[root.lower()] += amount.quantize(CENT)
        row = {
            "account": account,
            "amount": _money(amount),
            "unconverted": [
                {"currency": o["currency"], "amount": float(o["amount"])} for o in other
            ],
        }
        sections[root].append(row)
        unconverted.extend({"account": account, **o} for o in row["unconverted"])

    for account, positions in raw["balance"] + raw["pnl"]:
        add(account.split(":", 1)[0], account, positions)
    # The original amounts behind each balance-sheet line, in every currency
    # the account holds. Rendering only; no total reads them.
    held = {acct: units for acct, units in raw.get("units", [])}
    for root in BALANCE_ROOTS:
        for row in sections[root]:
            row["units"] = [
                {"currency": c, "amount": float(Decimal(n))}
                for n, c in held.get(row["account"], [])
            ]
    # Profit (or loss) from before the period, as Equity — the sign is the
    # book's own (a profit is a credit, negative, like Equity:Opening-Balances
    # above it). Omitted when there is none, e.g. a book opened this year.
    if raw["retained"]:
        add("Equity", f"Retained earnings (before {start})", raw["retained"])

    txns = [
        {"date": d, "payee": payee, "narration": narration, "account": acct,
         "amount": _money(Decimal(number)), "currency": currency,
         "id": entry_id, "flag": flag,
         "units": float(Decimal(u_number)), "units_currency": u_currency}
        for (d, payee, narration, acct, number, currency,
             entry_id, flag, u_number, u_currency) in raw["transactions"]
    ]

    return {
        "title": _title(ledger),
        "currency": ccy,
        "as_of": date,
        "period_start": start,
        "generated": datetime.datetime.now().strftime("%Y-%m-%d %H:%M"),
        "assets": sections["Assets"], "liabilities": sections["Liabilities"],
        "equity": sections["Equity"], "income": sections["Income"],
        "expenses": sections["Expenses"], "transactions": txns,
        "transactions_cut": raw.get("transactions_cut", False),
        # The version of the book this report was computed from: its latest
        # commit, short id and date. None when the book has no history to cite.
        "version": _version(ledger),
        # Amounts with no price into `currency` on the date that mattered. In
        # NO total below — listed so every renderer can say what it left out.
        "unconverted": unconverted,
        "totals": {
            **{k: float(v) for k, v in t.items()},
            "net_worth": float(t["assets"] + t["liabilities"]),
            "net_income": float(-(t["income"] + t["expenses"])),
        },
    }


def _title(ledger: Ledger) -> str:
    for line in ledger.main.read_text().splitlines():
        if line.startswith('option "title"'):
            parts = line.split('"')
            if len(parts) >= 4:
                return parts[3]
    return "Your book"


def _version(ledger: Ledger) -> dict | None:
    # A report cites the state it was read from, so an accountant can name
    # the exact version they reviewed. A book without git history (a local
    # plugin book someone assembled by hand) still gets its report.
    try:
        head = ledger.history(1)
    except Exception:  # noqa: BLE001 - the report must not fail on its footer
        return None
    return {"id": head[0]["commit"], "date": head[0]["date"]} if head else None




# ---------------------------------------------------------- presentation ----
# The words and the figures that the workbook prints.
_MONTHS = ("January", "February", "March", "April", "May", "June", "July",
           "August", "September", "October", "November", "December")

# Roots whose balances read positive in natural presentation: the book keeps
# them as credits (negative), a reader expects liabilities, equity and income
# as positive figures. Only the workbook flips; `collect` keeps the book's sign.
_CREDIT_ROOTS = ("Liabilities", "Equity", "Income")


def _dec(x) -> Decimal:
    return Decimal(str(x)).quantize(CENT)


def _natural(root: str, amount) -> Decimal:
    v = _dec(amount)
    return -v if root in _CREDIT_ROOTS else v


def _flip(root: str, amount: float) -> float:
    # _natural for an amount that must keep every place it was booked with.
    return -amount if root in _CREDIT_ROOTS else amount


def _day(iso: str) -> str:
    d = datetime.date.fromisoformat(iso)
    return f"{d.day} {_MONTHS[d.month - 1][:3]} {d.year}"


def _period_names(start: str, end: str) -> tuple[str, str]:
    """(the report's title, the income statement's column head)."""
    s, e = datetime.date.fromisoformat(start), datetime.date.fromisoformat(end)
    if s.year == e.year and s.day == 1:
        if s.month == e.month:
            return f"{_MONTHS[s.month - 1]} {s.year}", _MONTHS[s.month - 1]
        if s.month == 1 and e.month == 12 and e.day == 31:
            return str(s.year), str(s.year)
        return (f"{_MONTHS[s.month - 1]} – {_MONTHS[e.month - 1]} {s.year}",
                f"{_MONTHS[s.month - 1][:3]} – {_MONTHS[e.month - 1][:3]}")
    return f"{_day(start)} – {_day(end)}", "Period"


def _foreign(amount: float, currency: str) -> str:
    # Enough places for the amount as booked — 0.12345678 BTC must not print
    # as 0.12 — and always the currency code beside it, because a bare 4,000.00
    # in a dollar report reads as dollars.
    return f"{amount:,.{max(2, -Decimal(str(amount)).as_tuple().exponent)}f} {currency}"


def _held(row: dict, ccy: str, root: str = "Assets") -> list[dict]:
    """The balance-sheet line's holdings in currencies other than the report's,
    each with the rate it was valued at, or None when it had no rate. Amounts
    are in natural presentation for ``root``, like the line's own figure."""
    foreign = [u for u in row.get("units", []) if u["currency"] != ccy and u["amount"]]
    missing = {o["currency"] for o in row["unconverted"]}
    only = len(row.get("units", [])) == 1 and len(foreign) == 1
    out = []
    for u in foreign:
        rate = None
        # A rate can be read back exactly only when the line holds this one
        # currency and it converted: then value = units × price, to the digit.
        if only and u["currency"] not in missing and row["amount"]:
            rate = (Decimal(str(row["amount"])) / Decimal(str(u["amount"]))).quantize(
                Decimal("0.0001"))
        amount = -u["amount"] if root in _CREDIT_ROOTS else u["amount"]
        out.append({**u, "amount": amount, "rate": rate})
    return out


def _entries(d: dict) -> list[dict]:
    """The journal rows grouped back into entries, oldest first."""
    by_id: dict[str, dict] = {}
    for t in d["transactions"]:
        e = by_id.get(t["id"])
        if e is None:
            e = by_id[t["id"]] = {"id": t["id"], "date": t["date"], "flag": t["flag"],
                                  "payee": t["payee"], "narration": t["narration"],
                                  "postings": []}
        e["postings"].append(t)
    return list(reversed(list(by_id.values())))


def _statement(d: dict) -> dict:
    """Every figure the workbook prints, in natural presentation, and the
    check that the balance sheet closes."""
    ccy = d["currency"]
    t = d["totals"]
    profit = _dec(t["net_income"])
    assets = _dec(t["assets"])
    liabilities = -_dec(t["liabilities"])
    equity = -_dec(t["equity"]) + profit
    income = -_dec(t["income"])
    expenses = _dec(t["expenses"])
    gap = assets - (liabilities + equity)
    title, column = _period_names(d["period_start"], d["as_of"])
    return {
        "ccy": ccy, "title": title, "column": column, "profit": profit,
        "assets": assets, "liabilities": liabilities, "equity": equity,
        "income": income, "expenses": expenses, "gap": gap,
        "foreign": any(_held(r, ccy) for k in BALANCE_ROOTS for r in d[k.lower()]),
        "flagged": [e for e in _entries(d) if e["flag"] == "!"],
        "version": (d.get("version") or {}).get("id"),
        "prepared": d["generated"],
    }


# ---------------------------------------------------------------- Excel ------
# Text is Arial, figures Consolas (bundled with Office on Windows and Mac).
# Negatives in parentheses and in ink — the old `[Red]` format coloured every
# negative, balance-sheet lines included. Only a signed result (profit) takes
# ledger colour, and it carries its sign.
_XL_TEXT, _XL_FIG = "Arial", "Consolas"
_XL_FMT = '#,##0.00;(#,##0.00);0.00'
_XL_SIGNED = '+#,##0.00;(#,##0.00);0.00'


def _text_cell(cell, value):
    """Write ``value`` into ``cell`` as a text cell, never as a formula.

    openpyxl stores a text that starts with "=" as a formula. Excel then calculates it. Book text
    (a payee, a narration, the title) comes from the user and from bank files. So each text cell
    gets the type "s". A text cell that starts with "+", "-" or "@" also stays text.
    """
    cell.value = value
    if isinstance(value, str):
        cell.data_type = "s"
    return cell


def generate_xlsx(
    ledger: Ledger, out_path: str, as_of: str | None = None, period_start: str | None = None
) -> str:
    try:
        from openpyxl import Workbook
        from openpyxl.formatting.rule import CellIsRule
        from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
        from openpyxl.utils import get_column_letter
    except ImportError as e:  # pragma: no cover
        raise LedgerError("openpyxl not installed — `pip install openpyxl`.") from e

    d = collect(ledger, as_of, period_start)
    s = _statement(d)
    c = s["ccy"]
    ink, muted, hair = xl(LIGHT["text"]), xl(LIGHT["text_muted"]), xl(LIGHT["rule"])
    paper, pos, neg = xl(LIGHT["ground"]), xl(LIGHT["ledger_pos"]), xl(LIGHT["ledger_neg"])
    thin = Border(bottom=Side(style="thin", color=hair))
    head_fill = PatternFill("solid", fgColor=ink)
    version = s["version"]
    ver = f" · version {version}" if version else ""
    start, end = d["period_start"], d["as_of"]

    wb = Workbook()
    wb.remove(wb.active)

    def sheet(name: str, sub: str, headers: list[str], widths: list[int], right: set[int]):
        ws = wb.create_sheet(name)
        ws.sheet_view.showGridLines = False
        _text_cell(ws["A1"], f'{d["title"]} — {name}')
        ws["A1"].font = Font(name=_XL_TEXT, size=14, bold=True, color=ink)
        _text_cell(ws["A2"], sub)
        ws["A2"].font = Font(name=_XL_TEXT, size=11, color=muted)
        for i, h in enumerate(headers, 1):
            cell = _text_cell(ws.cell(4, i), h)
            cell.fill = head_fill
            cell.font = Font(name=_XL_TEXT, size=11, bold=True, color=paper)
            cell.alignment = Alignment(horizontal="right" if i in right else "left",
                                       vertical="center")
        ws.row_dimensions[4].height = 22
        for i, w in enumerate(widths, 1):
            ws.column_dimensions[get_column_letter(i)].width = w
        ws.freeze_panes = "A5"
        ws.page_setup.orientation = "portrait"
        ws.page_setup.paperSize = ws.PAPERSIZE_A4
        ws.page_setup.fitToWidth = 1
        ws.page_setup.fitToHeight = 0
        ws.sheet_properties.pageSetUpPr.fitToPage = True
        ws.oddFooter.left.text = "beancount-plugin" + ver
        ws.oddFooter.right.text = "Page &P of &N"
        return ws

    def fig(ws, r, col, v, bold=False, fmt=_XL_FMT, border=thin):
        cell = ws.cell(r, col, float(v) if v is not None else None)
        cell.number_format = fmt
        cell.font = Font(name=_XL_FIG, size=11, bold=bold, color=ink)
        cell.alignment = Alignment(horizontal="right")
        if border is not None:
            cell.border = border
        return cell

    def text(ws, r, col, v, mono=False, bold=False, color=None, border=thin):
        cell = _text_cell(ws.cell(r, col), v)
        cell.font = Font(name=_XL_FIG if mono else _XL_TEXT, size=11, bold=bold,
                         color=color or ink)
        if border is not None:
            cell.border = border
        return cell

    def close_above(ws, r, ncols, style):
        # The closing rule over a total: thin ink for a subtotal, medium for a
        # total (the document's 2px rule).
        for col in range(1, ncols + 1):
            ws.cell(r - 1, col).border = Border(bottom=Side(style=style, color=ink))

    def signed_colour(ws, ref):
        ws.conditional_formatting.add(ref, CellIsRule(operator="greaterThan", formula=["0"],
                                                      font=Font(color=pos)))
        ws.conditional_formatting.add(ref, CellIsRule(operator="lessThan", formula=["0"],
                                                      font=Font(color=neg)))

    # ---- Balance sheet
    # Totals are written as VALUES, not =SUM(): openpyxl cannot store a
    # formula's result, and a phone's preview (Quick Look, for one) shows a
    # formula it has not computed as an empty cell.
    ws = sheet("Balance sheet",
               f"At {_day(end)} · {c}{ver} · prepared {s['prepared'][:10]}",
               ["Account", "Original amount", "Currency", "Rate", _day(end)],
               [42, 18, 10, 10, 18], {2, 4, 5})
    r = 5

    def bs_section(label, root, rows, total_label, total, style, extra=()):
        nonlocal r
        text(ws, r, 1, label, bold=True, border=None)
        r += 1
        for x in rows:
            text(ws, r, 1, x["account"], mono=True)
            held = _held(x, c, root)
            if len(held) == 1:
                fig(ws, r, 2, held[0]["amount"])
                text(ws, r, 3, held[0]["currency"], mono=True)
                if held[0]["rate"] is not None:
                    fig(ws, r, 4, held[0]["rate"], fmt="0.0000")
                else:
                    text(ws, r, 4, "no rate", mono=True, color=muted)
            elif held:
                text(ws, r, 2, ", ".join(_foreign(h["amount"], h["currency"]) for h in held),
                     mono=True)
                ws.cell(r, 3).border = thin
                text(ws, r, 4, "no rate" if any(h["rate"] is None for h in held) else "",
                     mono=True, color=muted)
            else:
                for col in (2, 3, 4):
                    ws.cell(r, col).border = thin
            fig(ws, r, 5, _natural(root, x["amount"]))
            r += 1
        for name, v in extra:
            text(ws, r, 1, name)
            for col in (2, 3, 4):
                ws.cell(r, col).border = thin
            fig(ws, r, 5, v)
            r += 1
        close_above(ws, r, 5, style)
        text(ws, r, 1, total_label, bold=True, border=None)
        fig(ws, r, 5, total, bold=True, border=None)
        r += 2

    bs_section("Assets", "Assets", d["assets"], "Total assets", s["assets"], "medium")
    bs_section("Liabilities", "Liabilities", d["liabilities"], "Total liabilities",
               s["liabilities"], "thin")
    bs_section("Equity", "Equity", d["equity"], "Total equity", s["equity"], "thin",
               extra=[("Profit for the period", s["profit"])])
    close_above(ws, r, 5, "medium")
    text(ws, r, 1, "Total liabilities and equity", bold=True, border=None)
    fig(ws, r, 5, s["liabilities"] + s["equity"], bold=True, border=None)
    r += 2
    lines = []
    if s["foreign"]:
        lines.append("Balances in another currency are valued at the rate on the balance-sheet "
                     "date. Rates are the prices recorded in the book.")
    if s["gap"]:
        lines.append(f'Out by {abs(s["gap"]):,.2f} {c}: the currency difference is not posted '
                     "as a line yet.")
    if any(x["unconverted"] for k in ("assets", "liabilities", "equity") for x in d[k]):
        lines.append(f"An amount marked \"no rate\" has no {c} price on the date that applies "
                     "and is in no total.")
    for line in lines:
        text(ws, r, 1, line, color=muted, border=None)
        r += 1

    # ---- Income statement
    pnl_nc = any(x["unconverted"] for k in ("income", "expenses") for x in d[k])
    heads = ["Account", s["column"]] + (["Not converted"] if pnl_nc else [])
    ws = sheet("Income statement", f"{start} – {end} · {c}{ver}", heads,
               [42, 18] + ([24] if pnl_nc else []), {2})
    r = 5
    for label, root, total in (("Income", "Income", s["income"]),
                               ("Expenses", "Expenses", s["expenses"])):
        text(ws, r, 1, label, bold=True, border=None)
        r += 1
        for x in d[root.lower()]:
            text(ws, r, 1, x["account"], mono=True)
            fig(ws, r, 2, _natural(root, x["amount"]))
            if pnl_nc:
                text(ws, r, 3, ", ".join(_foreign(_flip(root, o["amount"]), o["currency"])
                                         for o in x["unconverted"]), mono=True)
            r += 1
        close_above(ws, r, len(heads), "thin")
        text(ws, r, 1, f"Total {label.lower()}", bold=True, border=None)
        fig(ws, r, 2, total, bold=True, border=None)
        r += 2
    close_above(ws, r, len(heads), "medium")
    text(ws, r, 1, "Profit for the period", bold=True, border=None)
    fig(ws, r, 2, s["profit"], bold=True, fmt=_XL_SIGNED, border=None)
    signed_colour(ws, f"B{r}")

    # ---- Transactions: every posting of the period, debit / credit
    entries = _entries(d)
    ws = sheet("Transactions", f"{start} – {end} · every posting · {c}{ver}",
               ["Date", "Flag", "Payee", "Narration", "Account", "Original", "Currency",
                "Debit", "Credit"],
               [11, 6, 22, 32, 38, 14, 9, 14, 14], {6, 8, 9})
    r = 5
    for e in entries:
        for p in e["postings"]:
            text(ws, r, 1, e["date"], mono=True)
            text(ws, r, 2, "!" if e["flag"] == "!" else "", mono=True)
            text(ws, r, 3, e["payee"])
            text(ws, r, 4, e["narration"])
            text(ws, r, 5, p["account"], mono=True)
            if p["units_currency"] != c:
                fig(ws, r, 6, abs(_dec(p["units"])))
                text(ws, r, 7, p["units_currency"], mono=True)
            else:
                ws.cell(r, 6).border = ws.cell(r, 7).border = thin
            v = _dec(p["amount"]) if p["currency"] == c else None
            if v is None:
                text(ws, r, 8, "no rate", mono=True, color=muted)
                ws.cell(r, 9).border = thin
            else:
                fig(ws, r, 8, v if v > 0 else None)
                fig(ws, r, 9, -v if v < 0 else None)
            r += 1
    if d.get("transactions_cut"):
        text(ws, r + 1, 1, f"The latest {len(entries)} entries of the period; the earlier ones "
                           "are in the book.", color=muted, border=None)

    # ---- To check: the entries flagged `!`, each waiting for an answer
    ws = sheet("To check", f"{start} – {end} · flagged entries · {c}{ver}",
               ["Date", "Payee", "Narration", "Account", "Amount", "Currency"],
               [11, 22, 36, 38, 14, 9], {5})
    r = 5
    for e in s["flagged"]:
        main = next((p for p in e["postings"] if p["amount"] > 0), e["postings"][0])
        text(ws, r, 1, e["date"], mono=True)
        text(ws, r, 2, e["payee"])
        text(ws, r, 3, e["narration"])
        text(ws, r, 4, main["account"], mono=True)
        if main["currency"] == c:
            fig(ws, r, 5, main["amount"])
            text(ws, r, 6, c, mono=True)
        else:
            fig(ws, r, 5, main["units"])
            text(ws, r, 6, main["units_currency"], mono=True)
        r += 1
    if not s["flagged"]:
        text(ws, r, 1, f'Nothing was flagged in {s["title"]}.', color=muted, border=None)

    wb.save(out_path)
    return out_path
