"""Beancount MCP server.

Exposes a local, git-backed Beancount ledger (a "book") as MCP tools so an AI
agent can read and safely write double-entry books. Every mutating tool
validates with bean-check and commits to git; a rejected change never lands.

The book is a directory on this machine, chosen in this order:

1. ``$BEANCOUNT_BOOK``, if set;
2. the directory saved by ``set_book_location`` in ``~/.beancount/config.json``;
3. ``~/.beancount/main`` (on Windows, ``%USERPROFILE%\\.beancount\\main``).
"""
from __future__ import annotations

import asyncio
import functools
import inspect
import json
import os
import subprocess
import sys
import sysconfig
from datetime import date
from pathlib import Path

from mcp.server.fastmcp import FastMCP
from mcp.types import ToolAnnotations

from .ledger import Ledger, LedgerError
from . import approval, assessment, bookinfo, charts, demo_books, instructions, plans, proposals, receipts, reportbook, reporting, rules
from . import account_balances as account_balances_book
from . import debt_plan, debt_plan_book, debts, folder_scan, folder_sort, schedules, tasks
from . import transactions
from . import webui

BOOK_ENV = "BEANCOUNT_BOOK"
NO_BROWSER_ENV = "BEANCOUNT_UI_NO_BROWSER"

mcp = FastMCP("beancount", instructions=instructions.SERVER_INSTRUCTIONS)


def _tool(title: str, kind: str, *, destructive: bool, idempotent: bool) -> dict:
    """`@mcp.tool` arguments: a title and the MCP behaviour hints.

    Every tool carries all four hints, said rather than defaulted, because the
    spec's defaults are the cautious ones (a tool with no hints is assumed to
    write, destructively, to the open world).

    `kind` is "read" (never changes the book) or "write". `destructive` means
    the change takes something away that was there (revert); an append that
    bean-check validates is not destructive. The book is a closed system, so
    `openWorldHint` is false throughout.
    """
    read_only = kind == "read"
    if not read_only and kind != "write":  # pragma: no cover — a typo guard
        raise ValueError(f"kind must be 'read' or 'write', not {kind!r}")
    return {
        "title": title,
        "annotations": ToolAnnotations(
            title=title,
            readOnlyHint=read_only,
            destructiveHint=False if read_only else destructive,
            idempotentHint=idempotent,
            openWorldHint=False,
        ),
    }


CONFIG_KEY = "book"
USER_KEY = "user"


def config_path() -> Path:
    """The plugin's settings file. Outside every book, so no book commits it."""
    return Path.home() / ".beancount" / "config.json"


def builtin_book_path() -> Path:
    return Path.home() / ".beancount" / "main"


def _read_config() -> dict:
    try:
        data = json.loads(config_path().read_text(encoding="utf-8"))
    except FileNotFoundError:
        return {}
    except (OSError, ValueError) as e:
        raise LedgerError(
            f"Cannot read {config_path()}: {e}. Fix or delete the file, or call "
            f"set_book_location again."
        ) from None
    return data if isinstance(data, dict) else {}


def _write_config(data: dict) -> None:
    target = config_path()
    target.parent.mkdir(parents=True, exist_ok=True)
    tmp = target.with_name(target.name + ".tmp")
    tmp.write_text(json.dumps(data, indent=2) + "\n", encoding="utf-8")
    os.replace(tmp, target)


def _book_source() -> tuple[Path, bookinfo.LocationSource]:
    """The book directory and what chose it, in precedence order."""
    env = os.environ.get(BOOK_ENV, "").strip()
    if env:
        return Path(env).expanduser(), "env"
    saved = str(_read_config().get(CONFIG_KEY, "")).strip()
    if saved:
        return Path(saved).expanduser(), "config"
    return builtin_book_path(), "default"


def _source_text(source: bookinfo.LocationSource) -> str:
    """What chose the book directory, in words for the chat."""
    return {
        "env": f"the environment variable {BOOK_ENV}",
        "config": f"set_book_location (saved in {config_path()})",
        "default": "the default",
    }[source]


def default_book_path() -> Path:
    """Where the book lives: $BEANCOUNT_BOOK, else the saved location, else
    ~/.beancount/main. Resolved on every call, so a change applies at once."""
    return _book_source()[0]


def _normalise_location(path: str) -> Path:
    """An absolute, user-expanded directory path, or a LedgerError saying why not.

    Relative paths are refused: they would resolve against whatever directory
    the server happened to start in, which the user cannot see.
    """
    candidate = Path(path.strip().strip('"').strip("'")).expanduser()
    if not candidate.is_absolute():
        raise LedgerError(
            f"'{path}' is not a full path. Give the full path of a directory, "
            f"for example {Path.home() / 'Documents' / 'books'}."
        )
    if candidate.exists() and not candidate.is_dir():
        raise LedgerError(f"{candidate} is a file, not a directory.")
    return candidate


def _book() -> Ledger:
    """The local book. Resolved per call, so a new location applies at once."""
    return Ledger(default_book_path())


def _require(ledger: Ledger) -> Ledger:
    if not ledger.exists():
        raise LedgerError(
            f"No book at {ledger.root}. Create one with `create_book` "
            f"(or the /beancount:onboarding command)."
        )
    return ledger


def _book_write(*, problem: str = "", confirmed=None):
    """Mark a tool that changes the files of the book (ticket #436).

    While a task of the page runs, the tool refuses and changes nothing
    (`tasks.refuse_book_writes`). The tools of the task and the tools of the
    working state stay allowed. `problem`: the German problem line of a tool
    whose messages are German (E-12). Empty: the message is English.
    tests/test_no_writes_during_task.py fails for a write tool without this
    mark that is not on its list of exceptions.

    `confirmed(ledger, started, arguments)`: True lets this call write during a
    task, because the user confirmed it on the page before the task started.
    `started` is the start of the task, `arguments` the arguments of the call.
    Only `set_debt_data` has it.
    """
    def mark(fn):
        signature = inspect.signature(fn)

        @functools.wraps(fn)
        def tool(*args, **kwargs):
            ledger = _book()
            running = tasks.running_task(ledger) if ledger.exists() else None
            if running is not None:
                arguments = signature.bind(*args, **kwargs).arguments
                if confirmed is None or not confirmed(ledger, running[2], arguments):
                    raise tasks.refusal(*running[:2], problem)
            return fn(*args, **kwargs)

        tool.refuses_during_task = True
        return tool
    return mark


# --------------------------------------------------------------- lifecycle ---
@mcp.tool(**_tool("Where is the book", 'read', destructive=False, idempotent=True))
def book_location() -> str:
    """Show which local directory this plugin reads and writes, and why."""
    root, source = _book_source()
    state = "exists" if Ledger(root).exists() else "does not exist yet — call create_book"
    return f"Book directory: {root}\nChosen by: {_source_text(source)}\nState: {state}"


@mcp.tool(**_tool("Choose where the book is", 'write', destructive=False, idempotent=True))
def set_book_location(path: str) -> str:
    """Choose the local directory of the book. Every tool uses it from the next call.

    `path` is the FULL path of a directory, e.g. '/Users/ana/Documents/books'
    or 'D:\\finance\\books'. `~` is expanded. The directory need not exist yet:
    if there is no book in it, call `create_book` next. Give an empty `path`
    to forget the choice and go back to the default (~/.beancount/main).

    The choice is saved in ~/.beancount/config.json. It does not move or copy
    an existing book. The environment variable BEANCOUNT_BOOK, if set, still
    wins over this setting.
    """
    config = _read_config()
    if not path.strip():
        config.pop(CONFIG_KEY, None)
        _write_config(config)
        chosen = builtin_book_path()
        head = f"Saved location removed. The book is now the default: {chosen}"
    else:
        chosen = _normalise_location(path)
        config[CONFIG_KEY] = str(chosen)
        _write_config(config)
        head = f"Book location set to {chosen} (saved in {config_path()})."
    lines = [head]
    if os.environ.get(BOOK_ENV, "").strip():
        lines.append(
            f"⚠️ {BOOK_ENV} is set to {os.environ[BOOK_ENV]} and overrides this "
            f"setting, so the tools still use that directory. Remove the variable "
            f"and restart to use the new location."
        )
        return "\n".join(lines)
    if Ledger(chosen).exists():
        lines.append("There is a book there. Every tool uses it now.")
    elif chosen.is_dir() and any(chosen.iterdir()):
        lines.append(
            "The directory exists but holds no book. Call create_book to make one "
            "there (it refuses rather than overwrite a file), or choose an empty "
            "directory."
        )
    else:
        lines.append("There is no book there yet. Call create_book to make one.")
    return "\n".join(lines)


@mcp.tool(**_tool("Create a local book", 'write', destructive=False, idempotent=False))
def create_book(name: str = "My Books", currency: str = "USD", path: str = "") -> str:
    """Initialise a new, empty book (a git-backed Beancount ledger) on this machine.

    `path` is optional: the full path of a local directory to create the book
    in. When given, it is also saved as the book location (as
    `set_book_location` does), so every other tool uses the new book. Without
    it, the book goes in the current location (see `book_location`).

    `name` is one line. The tool refuses a name with `"`, `\\`, a line break,
    a tab or another control character. Then it creates nothing.

    Safe to call once per book; errors if a book already exists at the location.
    """
    target = _normalise_location(path) if path.strip() else None
    ledger = Ledger(target) if target else _book()
    res = ledger.init(name=name, currency=currency)
    note = ""
    if target is not None:
        config = _read_config()
        config[CONFIG_KEY] = str(target)
        _write_config(config)
        note = f"\nSaved as the book location in {config_path()}."
        if os.environ.get(BOOK_ENV, "").strip():
            note += (f"\n⚠️ {BOOK_ENV} is set and overrides the saved location. "
                     f"Remove it and restart to use this book.")
    return f"Created book '{name}' ({currency}) at {ledger.root} [commit {res.commit}]{note}"


@mcp.tool(**_tool("Create a Testbuch", 'write', destructive=False, idempotent=False))
def create_demo_book(target_group: str, path: str = "") -> str:
    """Create a Testbuch: a book with realistic example data of a target group.

    target_group: "small-business" (Kleinunternehmen). The error message names
    each target group that has a Testbuch. path: the full path of an empty or
    new directory; default ~/.beancount/demo-<target_group>. The directory must
    not be inside the user's current book, and the book not inside it.

    The dates move by whole months, so that the last transaction is in the last
    full month before today. The tool makes one git commit and saves the
    directory as the book location (as `set_book_location` does), so every
    other tool uses the Testbuch next. It never changes the user's own book.
    """
    return _create_demo_book(target_group, path)


def _create_demo_book(target_group: str, path: str = "", today: date | None = None) -> str:
    """`create_demo_book` with a fixed `today` for the tests."""
    target_group = target_group.strip()
    target = (
        _normalise_location(path) if path.strip()
        else demo_books.default_path(target_group)
    )
    book = demo_books.create(
        target_group, target, default_book_path(), today or date.today()
    )
    config = _read_config()
    config[CONFIG_KEY] = str(book.root)
    _write_config(config)
    lines = [
        f"Created the Testbuch {target_group} at {book.root} [commit {book.commit}].",
        f"It has {book.transactions} transactions from {book.first:%Y-%m} to "
        f"{book.last:%Y-%m}.",
        f"Saved as the book location in {config_path()}. Every tool uses the "
        "Testbuch now. Your own book did not change.",
    ]
    if os.environ.get(BOOK_ENV, "").strip():
        lines.append(
            f"⚠️ {BOOK_ENV} is set and overrides the saved location. Remove it "
            "and restart to use the Testbuch."
        )
    return "\n".join(lines)


@mcp.tool(**_tool("Book summary", 'read', destructive=False, idempotent=True))
def book_status() -> str:
    """Summarise the current book: location, account count, balances, last commits."""
    ledger = _book()
    if not ledger.exists():
        return f"No book yet at {ledger.root}. Call create_book to start."
    accounts = ledger.accounts()
    hist = ledger.history(5)
    data = reporting.collect(ledger)
    t = data["totals"]
    lines = [
        f"Book: {data['title']} ({data['currency']}) at {ledger.root}",
        f"Accounts: {len(accounts)}",
        f"Net worth: {t['net_worth']:,.2f} {data['currency']}  "
        f"(assets {t['assets']:,.2f}, liabilities {t['liabilities']:,.2f})",
        # Year to date, not since inception — the label says which.
        f"Net income {data['period_start']} to {data['as_of']}: "
        f"{t['net_income']:,.2f} {data['currency']}",
        "Recent commits:",
        *[f"  {h['commit']} {h['date']} {h['message']}" for h in hist],
    ]
    return "\n".join(lines)


def _user_name() -> str | None:
    """The name of the user in the settings file, or None."""
    name = _read_config().get(USER_KEY)
    return (name.strip() or None) if isinstance(name, str) else None


@mcp.tool(**_tool("Remember the user's name", 'write', destructive=False, idempotent=True))
def set_user_name(name: str) -> str:
    """Save the name of the user, for example when the user says "call me Sam".

    The name is saved in ~/.beancount/config.json, outside the book: no book
    commits it, and it stays on this computer. The browser page shows it on
    "Einstellungen > Allgemein" and in its header. Give an empty `name` to
    remove the saved name. The saved book location does not change.
    """
    config = _read_config()
    clean = " ".join(name.split())
    if not clean:
        config.pop(USER_KEY, None)
        _write_config(config)
        return "Saved name removed. The page shows \"Benutzer\" again."
    config[USER_KEY] = clean
    _write_config(config)
    return f"Saved the name {clean} in {config_path()}. The page shows it from its next load."


# ---------------------------------------------------------------- writes -----
@mcp.tool(**_tool("Record transactions", 'write', destructive=False, idempotent=False))
@_book_write()
def add_transactions(beancount_text: str) -> str:
    """Append one or more transactions (raw Beancount syntax) to the book.

    The text is validated with bean-check and only committed if valid; on
    failure nothing is written and the validation errors are returned.
    Postings must balance. Open any new accounts first (open_accounts).
    """
    ledger = _require(_book())
    try:
        res = ledger.add_directives(beancount_text, "Add transactions via AI")
    except LedgerError as e:
        return f"REJECTED — ledger left unchanged.\n{e}"
    return f"Committed {res.commit}: {res.message}"


@mcp.tool(**_tool("Open accounts", 'write', destructive=False, idempotent=False))
@_book_write()
def open_accounts(beancount_text: str) -> str:
    """Add account `open` (or close/commodity) directives to the book.

    Example: `2026-01-01 open Assets:Checking USD`
    """
    ledger = _require(_book())
    try:
        res = ledger.add_directives(beancount_text, "Open accounts via AI")
    except LedgerError as e:
        return f"REJECTED — ledger left unchanged.\n{e}"
    return f"Committed {res.commit}: {res.message}"


@mcp.tool(**_tool("Write ledger entries", 'write', destructive=False, idempotent=False))
@_book_write()
def add_directives(beancount_text: str, message: str = "Update ledger via AI") -> str:
    """Append arbitrary Beancount directives (auto-routed by kind) and commit.

    Use for batch setup ("set up my whole situation"): opens, balances,
    transactions and prices in one validated commit.
    """
    ledger = _require(_book())
    try:
        res = ledger.add_directives(beancount_text, message)
    except LedgerError as e:
        return f"REJECTED — ledger left unchanged.\n{e}"
    return f"Committed {res.commit}: {res.message}"


# ---------------------------------------------------------------- reads ------
@mcp.tool(**_tool("List accounts", 'read', destructive=False, idempotent=True))
def list_accounts() -> str:
    """List every account currently open in the book."""
    return "\n".join(_require(_book()).accounts()) or "(no accounts yet)"


@mcp.tool(**_tool("Starter chart of accounts", 'read', destructive=False, idempotent=True))
def starter_chart(
    language: str = "de-AT", currency: str = "EUR", target_group: str = ""
) -> str:
    """A starter chart of accounts, as `open` directives.

    target_group: "small-business" (Einnahmen-Ausgaben-Rechnung with the
    Kleinunternehmerregelung, German names) or "private" (the de-AT household
    chart). "project-manager" has no chart yet and is refused. When
    target_group is set, language is not used. language: the household chart
    without a target group, "de-AT" (German names, Austrian terms) or "en".
    currency: the book's currency; bank, card and loan accounts are pinned to
    it, category accounts are not. Accounts already open in the book are left
    out. Nothing is written: show the chart to the user, remove what they do
    not want, and open the rest with open_accounts.
    """
    ledger = _book()
    opened: set[str] = set()
    if ledger.exists():
        opened = rules._opened(rules._load_entries(ledger.main))
    try:
        if target_group:
            return charts.render_for_target_group(target_group, currency, skip=opened)
        return charts.render(language, currency, skip=opened)
    except ValueError as exc:
        raise LedgerError(str(exc)) from None


@mcp.tool(**_tool("Read the whole ledger", 'read', destructive=False, idempotent=True))
def get_ledger() -> str:
    """Return the full plain-text ledger (accounts, transactions, prices)."""
    return _require(_book()).read_all()


@mcp.tool(**_tool("Run a query", 'read', destructive=False, idempotent=True))
def run_query(bql: str) -> str:
    """Run a Beancount Query Language (BQL) query and return CSV-style rows.

    Example: `SELECT account, sum(position) WHERE account ~ 'Expenses' GROUP BY account`

    Give ONE statement that starts with SELECT, BALANCES, JOURNAL or PRINT.
    The tool refuses a command of the bean-query shell (".output", "run"),
    a text that starts with "-", and a second statement after ";".
    """
    rows = _require(_book()).query(bql)
    if not rows:
        return "(no rows)"
    return json.dumps(rows, indent=2)


@mcp.tool(**_tool("Account balances", 'read', destructive=False, idempotent=True))
def balances(account_filter: str = "") -> str:
    """Show balances grouped by account, optionally filtered by a regex.

    `account_filter` is a BQL regex like 'Assets' or 'Expenses:Food'.
    """
    where = f"WHERE account ~ '{account_filter}' " if account_filter else ""
    bql = f"SELECT account, sum(position) AS balance {where}GROUP BY account ORDER BY account"
    rows = _require(_book()).query(bql)
    if not rows:
        return "(no balances)"
    return "\n".join(f"{r.get('account',''):<40} {r.get('balance','')}" for r in rows)


# ------------------------------------------------------------- assessment ----
@mcp.tool(**_tool("Review the book", 'read', destructive=False, idempotent=True))
def assess_book() -> str:
    """Review the book and return COMPUTED facts about it as JSON.

    Coverage, monthly income/expense, cash, run rate and runway, category
    shares, month-over-month movers, unusually large postings, and data-quality
    flags.

    Read this and report it. Do NOT compute your own figures from it, do not
    extrapolate past the coverage window, and do not turn a `sufficient: false`
    into a number with a caveat — that field means the data cannot support the
    figure, and the honest answer is to say which data is missing.

    Every month is marked `complete`. Only complete months are averaged: a
    trailing partial month makes spending look like it fell in every category.
    """
    book = _require(_book())
    try:
        facts = assessment.assess(book)
    except LedgerError as e:
        return f"Could not assess the book: {e}"
    return json.dumps(facts, indent=2)


# ----------------------------------------------------------- folder of files ---
@mcp.tool(**_tool("Scan a folder of bank files", 'read', destructive=False, idempotent=True))
def scan_folder(path: str) -> folder_scan.FolderScan:
    """Read a folder of downloaded files on this computer. Writes nothing.

    `path` is the FULL path of the folder, for example `/Users/<name>/Documents/Bank`.
    The tool refuses the home folder, the root of a drive and a path that is not a
    folder. It needs no book.

    It reads the folder and its sub-folders, in name order, at most 500 files
    (`stopped_at_limit` says when it stopped). It skips hidden files, hidden
    folders and symbolic links (`skipped_hidden`), and the files of a book in the
    folder (`book_in_folder`).

    Each file has a `kind`: `statement` (a bank export that `propose_transactions`
    reads: CSV, OFX, QFX, Bank Austria), `pdf`, `image` or `other` with the
    `reason`. A statement has the `iban` of its account when the file name, the
    first lines or an own-account column name one, its `first_date`, `last_date`
    and `rows`. `top_level` is false for a file in a sub-folder.

    WHAT TO DO NEXT
    - Tell the user the number of files of each kind, and for each account the
      IBAN and the period. Do not open the files yourself.
    - `groups` holds the statements without an IBAN: the same columns and the
      same file name pattern. Ask ONE question for each group, not for each file.
    - Name each `other` file with its reason.
    """
    return folder_scan.scan(path)


@mcp.tool(**_tool("Propose a sort of a folder", 'read', destructive=False, idempotent=False))
def propose_sort(path: str, account_names: dict[str, str] | None = None) -> folder_sort.SortProposal:
    """Plan the sort of the files at the top level of a folder. Writes nothing.

    `path` is the FULL path of the folder, as for `scan_folder`. `account_names`
    maps the IBAN of each account (`iban` of `scan_folder`), or the `id` of a
    group without an IBAN (`grp_…`), to the short name that the user confirmed,
    for example {"AT611904300234573201": "Girokonto", "grp_1a2b3c4d": "Kreditkarte"}.
    The name is the folder name of the account.

    The proposal moves:
    - each statement to `Umsatzlisten/<name>/<year of its last row>/`,
    - each PDF file and image to `Belege/`.
    No file gets a new name. Other files and the files in sub-folders stay
    (`stays`). A statement without a name in `account_names` stays too.

    `problems` lists each target that exists and each target of two files. The
    sort cannot run while a problem is open.

    WHAT TO DO NEXT
    - Show the user each new folder and the files that go into it, and the files
      that stay. Ask for a yes.
    - After the yes, call `sort_files` with the `proposal_id`. It needs a book in
      the folder: create it first with `create_book` (`path` = the folder).
    """
    return folder_sort.propose(path, account_names)


@mcp.tool(**_tool("Sort the files of a folder", 'write', destructive=False, idempotent=False))
@_book_write()
def sort_files(path: str, proposal_id: str) -> folder_sort.SortResult:
    """Move the files of a proposal of `propose_sort` into their folders.

    Only call this after the user said yes to the proposal. `path` is the folder
    of the proposal. The folder needs a book (`main.beancount`).

    The tool checks all moves again first. A target that exists, a file that is
    not at its place or a file that changed stops the sort before the first
    move. It moves all files or none, overwrites no file and deletes no file.
    It writes the record `sortierung.json` into the book folder and saves it as
    one change of the book. The moved files stay outside the history of the book.

    WHAT TO DO NEXT
    - Tell the user the new folders and the number of files in each.
    - Tell the user that the sort can be undone ("Mach das Sortieren rückgängig"):
      call `undo_sort` for it.
    """
    return folder_sort.sort(path, proposal_id)


@mcp.tool(**_tool("Undo the sort of a folder", 'write', destructive=True, idempotent=False))
@_book_write()
def undo_sort(path: str) -> folder_sort.UndoResult:
    """Move the files of the last sort of `sort_files` back to their old places.

    `path` is the FULL path of the folder of the sort. Each file goes back if it
    is still at its place of the sort and its old place is free. Each other file
    stays, in `kept` with the reason. The tool removes the empty folders that the
    sort made and removes the sort from `sortierung.json` (the file goes away
    after the last sort), as one change of the book. It deletes no file of the user.

    WHAT TO DO NEXT
    - Tell the user the number of files that went back.
    - Name each file of `kept` with its place and the reason.
    """
    return folder_sort.undo(path)


# --------------------------------------------------------------- importing ---
#
# Two tools. `propose_transactions` parses a statement and hands back a bounded
# summary plus a `proposal_id`; `commit_proposal` writes that proposal from the
# parsed rows. The model never carries the rows in either direction, so a
# statement's size is not limited by what a model can copy.
@mcp.tool(**_tool("Propose a statement import", 'write', destructive=False, idempotent=False))
def propose_transactions(
    content: str = "",
    account: str = "",
    file_path: str = "",
    currency: str = "",
    file_format: str = "auto",
    content_encoding: str = "auto",
    amount_shape: str = "auto",
    columns: str = "",
    date_format: str = "",
    delimiter: str = "",
    decimal_separator: str = "",
    sign: str = "auto",
    opening_balance: str = "",
    counter_account: str = "",
    statement_id: str = "",
    filename: str = "",
) -> str:
    """Parse a bank statement into a PROPOSAL. Writes nothing.

    Formats: CSV, OFX/QFX, and bank-specific exports that are recognised by
    their content — currently the Bank Austria "Umsatzliste" (.xls). For a
    bank export, `mapping.bank` names the bank and `mapping.own_iban` the
    account holder's IBAN, which is never treated as a counterparty. Put the
    IBAN on the account's open entry (`iban: "AT…"`) to make it explicit.

    Give exactly ONE source:
    - `file_path` — the FULL path of the statement file on this machine.
      Preferred: the server reads the file in place (it is not copied into
      the book) and its rows never pass through you, so a large statement
      (up to 8 MB) is no problem;
    - `statement_id` when you were given one (`stm_…`): the statement is
      already staged beside the book, so do NOT ask for or copy the file;
    - `content` — the statement's bytes, base64-encoded, or its text pasted
      straight in. Only for a client without file access; NOT a path.

    `account` is required: the book account the statement belongs to, e.g.
    'Assets:Checking' or 'Liabilities:Visa'. Every row is one side of it and
    the file never says which.

    Returns a SUMMARY, not the rows: `proposal_id`, `counts`, `date_range`,
    `totals`, the column `mapping` (read it — it says what was assumed and on
    what evidence, including whether the running balance confirmed the sign),
    what was `flagged` and why, and `payees` — each distinct payee once, with
    how many rows and the net amount. A payee is identified by the
    counterparty's IBAN when the statement has one (common in IBAN countries,
    e.g. a German Girokonto export), so different spellings of one
    counterparty are one payee; `names` lists how it was spelled. Without an IBAN, a payee is its normalised name.

    WHAT TO DO NEXT
    - Tell the user the counts, the date range and anything flagged.
    - If the mapping is wrong, call again with the matching override rather
      than fixing numbers yourself: amount_shape ('signed' | 'debit_credit' |
      'balance'), columns (JSON like {"date": "Posted Date", "amount":
      "Amount"}), date_format (strptime), delimiter, decimal_separator,
      sign ('normal' | 'inverted'), opening_balance, currency.
    - Categorise by PAYEE and call `commit_proposal`. Never re-type the rows
      into `add_transactions`.
    """
    book = _require(_book())
    options = dict(
        currency=currency, file_format=file_format, amount_shape=amount_shape,
        columns=columns, date_format=date_format, delimiter=delimiter,
        decimal_separator=decimal_separator, sign=sign,
        opening_balance=opening_balance, counter_account=counter_account,
    )
    sources = [s for s in (file_path, content, statement_id) if str(s or "").strip()]
    if len(sources) != 1:
        raise LedgerError(
            "Give exactly one of file_path (a statement file on this machine), "
            "statement_id (a statement already staged) or content (the "
            "statement's text or base64). Nothing was read."
        )
    if file_path.strip():
        # Read in place, never copied into the book (see proposals.file_statement).
        data, path = proposals.read_statement_file(file_path)
        meta = proposals.file_statement(data, Path(path))
        if filename:
            meta["filename"] = proposals._clean_filename(filename)
        summary = proposals.propose_data(book.root, book.read_all(), data, meta, account, **options)
        return json.dumps(summary, separators=(",", ":"), ensure_ascii=False)
    if not statement_id:
        statement_id = proposals.stage_statement(
            book.root, proposals.content_to_bytes(content, content_encoding), filename,
        )["statement_id"]
    summary = proposals.propose(book.root, book.read_all(), statement_id, account, **options)
    # Compact on purpose: this string is re-sent on every later turn of the
    # session, so indentation is a per-message cost with no reader.
    return json.dumps(summary, separators=(",", ":"), ensure_ascii=False)



@mcp.tool(**_tool("Write a proposed import", 'write', destructive=False, idempotent=True))
@_book_write()
def commit_proposal(
    proposal_id: str, overrides: str = "", open_new_accounts: bool = False, remember: bool = False,
) -> str:
    """Write a proposal from `propose_transactions` into the book, as ONE commit.

    `overrides` is a JSON object with the accounts you chose:
      {"payees": {"DE89370400440532013000": "Expenses:Groceries",
                  "SALARY ACME LTD": "Income:Salary"},
       "rows":   {"cb1:0123abcd4567ef89": "Expenses:Travel"}}
    Payee keys are the `payee` values the proposal listed: an IBAN when the
    statement has one, otherwise a name. One IBAN with several `names` (a
    payment provider such as PayPal) usually needs per-row accounts. `rows` overrides a
    single row by its import_id, and "skip" leaves that row (or that payee) out.
    Anything you do not name stays on Expenses:Unclassified /
    Income:Unclassified — say so to the user rather than guessing.

    The transactions are written from the parsed rows: you choose accounts, you
    never type amounts. bean-check validates and git commits, as with every
    write; a rejected commit changes nothing. Rows already in the book are
    skipped, so calling this twice cannot double-book.

    If an account is not open yet the commit is refused and names it. Confirm
    the names with the user, then call again with open_new_accounts=true to
    open them in the same commit.

    remember=true also saves each payee account from `overrides.payees` as a
    categorisation rule (an IBAN as an `iban` rule, a name as an exact `payee`
    rule), in a second commit, so the next import finds it. Ask the user once
    per import whether to remember; per-row overrides and "skip" are never
    remembered.

    Only commit after the user has agreed.
    """
    # Raises on refusal, unlike `add_transactions`' catch-and-return, on
    # purpose: MCP reports a raise as `isError: true`, so a caller branching on
    # the error flag cannot read a refused commit as a written one.
    book = _require(_book())
    result = proposals.commit(book, proposal_id, overrides, open_new_accounts, remember)
    return json.dumps(result, indent=1)


# ------------------------------------------------------------------ rules ----
@mcp.tool(**_tool("List categorisation rules", 'read', destructive=False, idempotent=True))
def list_rules() -> rules.RuleList:
    """List the book's categorisation rules (`custom "rule"` entries), the one in
    force first, with where each is written; rules that are broken (an unopened
    account, a bad pattern) under `problems`, and again under `skipped` with their
    values and a reason code. `rules_file` says whether
    rules.beancount exists and is included — if not, the first add_rule creates
    it and adds `include "rules.beancount"` to main.beancount; tell the user."""
    return rules.status(_require(_book()))


@mcp.tool(**_tool("Add a categorisation rule", 'write', destructive=False, idempotent=True))
@_book_write()
def add_rule(kind: str, pattern: str, account: str) -> str:
    """Add a rule that puts imported rows on `account`, and commit it.

    kind: "iban" — the counterparty IBAN (exact); "payee" — a case-insensitive
    regular expression searched in the payee name (and in its key without
    digit words); "text" — a regular expression searched in the narration, for
    payment providers such as PayPal whose IBAN stands for many merchants.
    `text` beats `iban` beats `payee`. A rule with the same kind and pattern is
    replaced. The account must be open. Show the user the rule before adding.
    """
    out = rules.add(_require(_book()), [(kind, pattern, account)])
    return json.dumps(out, indent=1)


@mcp.tool(**_tool("Remove a categorisation rule", 'write', destructive=True, idempotent=False))
@_book_write()
def remove_rule(kind: str, pattern: str) -> str:
    """Remove the rule with this kind and pattern from rules.beancount, and
    commit. A rule written elsewhere in the book is named, not removed."""
    out = rules.remove(_require(_book()), kind, pattern)
    return json.dumps(out, indent=1)


# ------------------------------------------------------------------ debts ----
@mcp.tool(**_tool("List debts", 'read', destructive=False, idempotent=True))
def list_debts() -> debts.DebtList:
    """List each debt of the book: balance, interest rate and minimum payment.

    A debt is an open `Liabilities` account that owes an amount today. An
    account with a balance of 0 is not in the list. Returns JSON: for each debt
    the `account`, the short `name`, the `balance` as a positive amount, the
    `interest_rate` (percent for a year) and the `minimum_payment` (for a
    month). A value that the book does not have is `null`, and `missing` names
    it. `text` has each value in the format for the person, and `message` is a
    summary in German. Show these texts. Do not format the numbers yourself.

    Ask the person for a missing value, then set it with `set_debt_data`.
    """
    return debts.DebtList.model_validate(debts.list_debts(_require(_book())))


@mcp.tool(**_tool("Usual month of the book", 'read', destructive=False, idempotent=True))
def usual_month(saving_accounts: list[str] | None = None) -> debt_plan.UsualMonth:
    """Give the usual month of the book: the average of each category. Writes nothing.

    The usual month is the average of the last 3 complete months, or of the
    complete months that the book has: `months`. `categories` has each
    category with a booked amount in each of these months. `not_each_month`
    has each category with a booked amount in some of them: it is in no sum.
    `income` and `expenses` are the sums. A payment to a debt of `list_debts`
    is a category of the kind "debt".

    saving_accounts: the open `Assets` accounts that the user saves to. Their
      deposits of a month minus their withdrawals are a category of the kind
      "saving". Empty: a transfer to an `Assets` account is no category.

    `plan_debt_payoff` uses the same numbers and gives them in its result. The
    browser page of a plan draft calls this tool to show the numbers of today
    next to a proposal.
    """
    return debt_plan_book.usual(_require(_book()), saving_accounts)


@mcp.tool(**_tool("Balances of the accounts", 'read', destructive=False, idempotent=True))
def account_balances() -> account_balances_book.AccountBalances:
    """Give the balance of today of each open `Assets` and `Liabilities` account.

    `balance` is in the operating currency of the book (`currency`), with the
    sign of the book: a debt is below 0. An account that has amounts only in a
    different currency is not in the list. `as_of` is the date of the balances.

    The browser page of a plan draft calls this tool. To answer a question of
    the user about a balance, `balances` and `run_query` also give the other
    accounts and currencies.
    """
    return account_balances_book.list_balances(_require(_book()))


def _debt_data_confirmed(ledger: Ledger, started: float, arguments: dict) -> bool:
    """During a task: the first call writes nothing. The second call writes only
    values that had the same preview before the task started (ticket #436).

    The skill debt-plan shows the preview on the page and writes the values in
    the task of the answer "Werte speichern".
    """
    proposal_id = str(arguments.get("proposal_id", "")).strip()
    return not proposal_id or debts.previewed_before(ledger.root, proposal_id, started)


# Not destructive: a new value replaces the old one, as `add_rule` replaces a
# rule, and `revert` brings the old value back. Not idempotent: each first call
# makes a new preview, and a preview is written one time only.
@mcp.tool(**_tool("Set the data of a debt", 'write', destructive=False, idempotent=False))
@_book_write(problem=debts.UNCHANGED, confirmed=_debt_data_confirmed)
def set_debt_data(
    account: str = "", interest_rate: str = "", minimum_payment: str = "", proposal_id: str = "",
) -> str:
    """Set the interest rate and the minimum payment of one debt, in two calls.

    First call: give `account` (an open `Liabilities` account; `list_debts`
    names each one that owes an amount) and one or both values. `interest_rate` is the rate of a year in
    percent, from 0 to 100, for example "4,5". `minimum_payment` is the amount
    of a month in the currency of the account, 0 or more, for example "150".
    An empty value does not change. This call writes NOTHING. It returns the
    change as a preview (`message`, `entry_before`, `entry_after`) and a
    `proposal_id`.

    Second call: after the person agreed, give only that `proposal_id`. The
    tool writes the values as metadata `zinssatz:` and `mindestrate:` of the
    `open` entry of the account, checks the book with bean-check and makes
    ONE commit. `revert` with that commit removes the values again.

    A value outside its range is refused, and the message names the range.

    While a task of the page runs, the second call writes only when a preview
    from before the task has the same account and values: the user confirmed
    that preview on the page. The `proposal_id` can come from a new preview in
    the task.
    """
    book = _require(_book())
    if proposal_id.strip():
        result = debts.commit(book, proposal_id)
    else:
        result = debts.propose(book, account, interest_rate, minimum_payment)
    return json.dumps(result, indent=1, ensure_ascii=False)


@mcp.tool(**_tool("Calculate a debt plan", 'read', destructive=False, idempotent=True))
def plan_debt_payoff(
    goal_month: str,
    first_month: str = "",
    order: str = "highest_rate",
    surplus_share: int = 0,
    saving_share: int = 0,
    saving_accounts: list[str] | None = None,
    variable_share: int = 0,
    variable_accounts: list[str] | None = None,
) -> debt_plan.DebtPlan:
    """Calculate a plan that pays all debts of the book by a month. Writes nothing.

    The tool does the arithmetic of the goal "pay off debts by a date". Take
    each amount of a debt plan from this tool. Do not calculate or estimate an
    amount yourself.

    goal_month: the month in which the last debt must be paid, "YYYY-MM".
    first_month: the first month of the plan, "YYYY-MM". Empty: the month
      after today. Not before that month.
    order: which debt gets the rest of the payment after each minimum payment.
      "highest_rate": the highest interest rate first (the default).
      "smallest_balance": the smallest balance first.
    surplus_share, saving_share, variable_share: the sources of extra money
      that the user allowed, each as its largest part in percent, a whole
      number from 0 to 100. 0: the plan does not use the source. The surplus is
      the income minus the expenses of a usual month. Ask the user before you
      give a value above 0.
    saving_accounts: the open `Assets` accounts that the user saves to. Their
      deposits of a month are the saving amount.
    variable_accounts: the `Expenses` accounts that the user can lower.

    The tool reads the debts as `list_debts` does: the balance of today, the
    interest rate and the minimum payment. It refuses a debt without an
    interest rate or a minimum payment and names the account. Set the values
    with `set_debt_data`, then call this tool again.

    The usual month is the average of the last 3 complete months, or of the
    complete months that the book has. A category with a booked amount in some
    of these months and not in each one is in `usual_month.not_each_month`,
    and in no sum. Tell the user these categories.

    Each month of the plan: the interest of a debt is its balance x rate / 12.
    Each debt gets its minimum payment. The rest of `payment` goes to the first
    debt of the order. The payment of a paid debt goes to the next debt. The
    plan does not count a new purchase on a debt account.

    Returns JSON. `reachable` is false if the allowed amounts do not pay the
    debts by `goal_month` of the call: then `goal_month` of the result is the
    earliest possible month, and the plan is the plan for that month.
    `payment` is the sum of the debt payments of a month, `extra` its part
    above the usual month, `sources` where the extra amount comes from.
    `debts` has the payment, the interest and the balance of each debt for
    each month. `amounts` has the amount of each category for each month, in
    the form that `save_plan_proposal` needs. `message` is a summary in
    German: show it to the user.
    """
    return debt_plan_book.plan_payoff(
        _require(_book()), goal_month, first_month, order, surplus_share,
        saving_share, saving_accounts, variable_share, variable_accounts,
    )


# ------------------------------------------------------------ plan drafts ----
@mcp.tool(**_tool("List plan drafts", 'read', destructive=False, idempotent=True))
def list_plan_drafts() -> plans.PlanDrafts:
    """List the drafts of a plan (Entwürfe) of the book, in the order of their names.

    A draft is a plan that the user did not approve yet. It is in the working
    state of the book (the folder `.plugin/plans/`), not in the book: it changes
    no report and no budget. Each draft has an `id`, a `name`, a `state`
    ("wartet", "rechnet", "frage", "vorschlag"), the `messages` of its chat and,
    after `save_plan_proposal`, a `proposal`. Show the user the name, not the id.
    """
    return plans.list_drafts(_require(_book()))


@mcp.tool(**_tool("Read a plan draft", 'read', destructive=False, idempotent=True))
def get_plan_draft(draft_id: str) -> plans.PlanDraft:
    """Read one draft of a plan: its chat and its proposal.

    draft_id: the `id` of the draft, from `list_plan_drafts`.
    """
    return plans.get_draft(_require(_book()), draft_id)


@mcp.tool(**_tool("Store a plan proposal", 'write', destructive=False, idempotent=False))
def save_plan_proposal(proposal: dict, answer: str, draft_id: str = "", name: str = "") -> str:
    """Check a proposal for a plan and store it on a draft, with your answer text.

    The tool does not change the book and no budget. The user approves a draft
    in a different step.

    proposal: an object with these fields.
      goal_kind: the kind of goal, one word, for example "schulden".
      goal_text: the goal in the words of the user.
      first_month: the first month of the plan, "YYYY-MM".
      goal_month: the month in which the plan reaches the goal, "YYYY-MM".
      reachable: false if the numbers do not reach the goal by the month that
        the user wanted. Then goal_month is the earliest month.
      amounts: for each account, the amount of each month:
        {"Expenses:Wohnen:Miete": {"2027-01": "950.00", "2027-02": "950.00"}}.
        Use the full account name. Write each amount as a string with a
        decimal point, in the currency of the book, 0 or more.
      wanted_month: the month of the goal that the user wanted, "YYYY-MM".
        A proposal with reachable false needs it: the page names both months.
      payment, interest_total, debts: only for a debt plan. Copy the three
        values from the result of `plan_debt_payoff`, without a change. The
        page shows them: the payment of a month, the interest until the goal
        and the balance of each debt for each month.
    answer: a short German text for the user that explains the proposal, in
      plain sentences without Markdown. The tool stores it as your message in
      the chat of the draft.
    draft_id: the `id` of an existing draft. Empty: the tool creates a draft.
    name: the name of a new draft, German, for example "Schuldenfrei in
      2 Jahren". With draft_id: the new name of the draft, or empty.

    The tool refuses a proposal with one of these problems, and stores nothing:
    an account (also of `debts`) that the book does not have; an amount below 0; a month before
    first_month; a goal_month before first_month; reachable false without
    wanted_month; a month whose amounts outside `Income` are more than the
    income of a usual month (the average of the last 3 complete months, or of
    the complete months that the book has). The
    message names each problem and its repair. Repair the proposal and call the
    tool again. Take the amounts from a tool that calculates them. Do not
    estimate an amount.
    """
    return plans.save_proposal(_require(_book()), proposal, answer, draft_id, name)


@mcp.tool(**_tool("Delete a plan draft", 'write', destructive=True, idempotent=False))
def delete_plan_draft(draft_id: str) -> plans.DeletedDraft:
    """Delete one draft of a plan, with its chat and its proposal.

    draft_id: the `id` of the draft, from `list_plan_drafts`. The book and each
    other draft do not change. The history of the book does not keep a draft:
    no tool brings a deleted draft back. Tell the user the name of the draft
    and wait for a "yes" before you call this tool.
    """
    ledger = _require(_book())
    message = plans.delete_draft(ledger, draft_id)
    tasks.forget_draft(ledger, draft_id.strip())
    return message


# ------------------------------------------------------------------- plan ----
@mcp.tool(**_tool("Approve a plan draft", 'write', destructive=True, idempotent=False))
@_book_write(problem=approval._NOT_APPROVED)
def approve_plan(draft_id: str, preview_id: str = "") -> approval.PlanApproval:
    """Approve a draft of a plan (Freigabe): its proposal becomes the budget of the book.

    Call the tool 2 times. First call: give only `draft_id`. This call writes
    NOTHING. It returns the preview (`message`: the goal, the first month, the
    count of categories and months, the plan that the approval replaces) and a
    `preview_id`. Show the user the `message` and wait for a "yes". Second
    call: give `draft_id` and that `preview_id`. The tool refuses a
    `preview_id` if the draft or the plan of the book changed after the
    preview. Then show the new preview.

    The write is one commit of the book. It writes the file `plan.beancount`:
    one `custom "plan"` entry for each account and month, and one
    `custom "plan-goal"` entry for the goal. It replaces the entries of the
    active plan from the first month of the new plan. The months before keep
    their entries. Then the tool deletes the draft.

    draft_id: the `id` of the draft, from `list_plan_drafts`.

    The tool refuses a draft without a proposal, a proposal whose first month
    is not after the current month, and a proposal that the checks of
    `save_plan_proposal` refuse today. The message names the repair: usually a
    new proposal. The undo of an approval is `revert` with the `commit` of the
    result. An undo does not bring the draft back.
    """
    return approval.approve(_require(_book()), draft_id, preview_id)


@mcp.tool(**_tool("Read the active plan", 'read', destructive=False, idempotent=True))
def active_plan() -> approval.ActivePlanResult:
    """Read the active plan of the book: the plan that the user approved.

    `plan` has the goal, the name, the date of the approval, the first month,
    the month of the goal and the budget of each account and month from the
    first month. `commit` is the commit of the approval: `revert` of it is the
    undo. A debt plan also has the payment, the interest and the debts of the
    approved proposal. `plan` is null if the book has no approved plan. `message` is
    one German line for the user.
    """
    return approval.active_plan(_require(_book()))


# ---------------------------------------------------------------- reports ----
@mcp.tool(**_tool("Make the Excel workbook", 'read', destructive=False, idempotent=True))
def generate_report(format: str = "xlsx", as_of: str = "", period_start: str = "") -> str:
    """Make the Excel workbook of the book: the balance sheet and the income statement.

    The workbook has the sheets Balance sheet, Income statement, Transactions
    and To check. For the report in the browser, call `open_ui`, not this tool.

    format: 'xlsx' (or 'excel'). This is the only format.
    as_of: balance-sheet date, YYYY-MM-DD (default today).
    period_start: first day of the income statement, YYYY-MM-DD (default
    1 January of the as_of year — the income statement is year to date).
    Returns the path to the written file (under the book's `reports/` folder).
    """
    ledger = _require(_book())
    fmt = format.strip().lower()
    if fmt in ("html", "htm"):
        raise LedgerError(
            "The format 'html' does not exist any more. For the report in the browser, call "
            "the tool open_ui. For the Excel workbook, use format='xlsx'."
        )
    if fmt not in ("xlsx", "excel"):
        raise LedgerError(
            f"The format '{format}' does not exist. For the Excel workbook, use format='xlsx'. "
            "For the report in the browser, call the tool open_ui."
        )
    out_dir = ledger.root / "reports"
    out_dir.mkdir(exist_ok=True)
    stamp = (as_of or "latest").replace(":", "-")
    path = reporting.generate_xlsx(ledger, str(out_dir / f"report-{stamp}.xlsx"),
                                   as_of or None, period_start or None)
    return f"Report written to {path}"


# --------------------------------------------------------------- receipts ----
#
# Two tools, not one. `stage_receipt` moves bytes and returns a REFERENCE;
# `propose_receipt_transaction` turns a reading of those bytes into a proposal.
# The reading itself (OCR) is the model's own vision: Claude Code reads the
# file, and nothing here looks at the image.
#
# ⛔ NEITHER TOOL WRITES. `add_transactions` remains the only write path, so the
# bean-check gate and the git commit stay exactly where they are.


@mcp.tool(**_tool("Store a receipt", 'write', destructive=False, idempotent=True))
def stage_receipt(
    file_path: str = "", content_base64: str = "", declared_name: str = ""
) -> str:
    """Store a receipt photo or PDF as evidence and return a reference to it.

    Call this FIRST, before proposing anything. A receipt is the source
    document for the entry it becomes, and an entry whose evidence was thrown
    away is a promise we cannot keep two years from now.

    Give it EITHER `file_path` (the FULL path of a photo or PDF on this machine,
    for example `~/Downloads/receipt.jpg`) OR
    `content_base64` (the raw bytes, base64-encoded). `declared_name` is recorded in the
    reply for your convenience and is used for NOTHING else — never for the
    file type, never for where the bytes are stored. The tool refuses a relative
    path and a hidden file or folder below the home folder.

    Returns JSON with the bucket key and the content hash. Pass both to
    `propose_receipt_transaction`. Then read the image yourself: this tool does
    not look at it.
    """
    try:
        data = receipts.read_input(file_path, content_base64)
    except receipts.ReceiptInputError as e:
        return json.dumps({"error": str(e)}, indent=2)

    media = receipts.sniff_content_type(data)
    if media not in receipts.STORABLE:
        return json.dumps({
            "error": (
                f"That does not look like a receipt image or PDF "
                f"({media or 'unrecognised file type'}). Storable types are "
                f"{', '.join(sorted(receipts.STORABLE))}. The type is read "
                f"from the bytes, not the filename."
            )
        }, indent=2)

    book = _require(_book())
    try:
        stored = receipts.store(book, data, media)
    except LedgerError as e:
        return json.dumps({"error": f"The receipt was NOT stored: {e}"}, indent=2)

    return json.dumps({
        "receipt": stored,
        "declared_name": declared_name,
        "readable_by_model": media != "application/pdf",
        "next_step": receipts.next_step_for(media),
    }, indent=2)


@mcp.tool(**_tool("Propose an entry from a receipt", 'read', destructive=False, idempotent=True))
def propose_receipt_transaction(
    receipt_sha256: str,
    receipt_key: str = "",
    date: str = "",
    date_confidence: float = 0.0,
    merchant: str = "",
    merchant_confidence: float = 0.0,
    total: str = "",
    total_confidence: float = 0.0,
    tax: str = "",
    tax_confidence: float = 0.0,
    currency: str = "",
    currency_confidence: float = 0.0,
    line_items_json: str = "",
    extracted_text: str = "",
    expense_account: str = "",
    paid_from_account: str = "",
    operating_currency: str = "",
    exchange_rate: str = "",
    confidence_floor: float = 0.6,
) -> str:
    """Turn what you read off a staged receipt into a PROPOSED transaction.

    You supply the reading and, for every field, how sure you are of it on a
    0.0-1.0 scale. Be honest about the confidences — they are the whole
    mechanism. **Anything below the floor comes back flagged rather than as a
    value**, and the floor can be raised by argument but never lowered, so a
    low confidence is not a suggestion.

    `expense_account` and `paid_from_account` are yours to choose:
    categorisation is the part of this a model is genuinely good at. The book's
    `open` directives are read here so that two failures which would otherwise
    land AT THE WRITE — an account that was never opened, and an account pinned
    to a currency this receipt is not in — arrive now, as a sentence, instead of
    as a bean-check dump after the user has already approved the entry.

    `exchange_rate` is how much ONE unit of the receipt's currency cost in the
    paying account's currency. Take it off the card statement; no rate is ever
    invented here.

    Returns JSON. It NEVER writes. Show the person the merchant, the date and
    the total, ask about anything flagged, and only then pass `beancount` to
    `add_transactions` unchanged.
    """
    book = _require(_book())
    try:
        items = json.loads(line_items_json) if line_items_json.strip() else []
        if not isinstance(items, list):
            raise ValueError("line_items_json must be a JSON array")
    except (ValueError, TypeError) as e:
        return json.dumps({"error": f"line_items_json is not usable: {e}"}, indent=2)

    # Read the chart of accounts so the two write-time failures become
    # proposal-time ones. A failure to read it is NOT fatal — the proposal is
    # still worth having — but it is reported, because "not checked" and
    # "checked and fine" must never look the same.
    try:
        constraints = receipts.open_currency_constraints(book.read_all())
    except LedgerError:
        constraints = None

    proposal = receipts.build_proposal(
        receipt={"key": receipt_key, "sha256": receipt_sha256},
        date=date, date_confidence=date_confidence,
        merchant=merchant, merchant_confidence=merchant_confidence,
        total=total, total_confidence=total_confidence,
        tax=tax, tax_confidence=tax_confidence,
        currency=currency, currency_confidence=currency_confidence,
        line_items=items,
        extracted_text=extracted_text,
        expense_account=expense_account,
        paid_from_account=paid_from_account,
        operating_currency=operating_currency,
        exchange_rate=exchange_rate,
        account_currencies=constraints,
        confidence_floor=confidence_floor,
    )
    return json.dumps(proposal, indent=2)


# ---------------------------------------------------------------- history ----
@mcp.tool(**_tool("Change history", 'read', destructive=False, idempotent=True))
def history(limit: int = 20) -> str:
    """Show the book's git history (each AI or human change is one commit)."""
    hist = _require(_book()).history(limit)
    return "\n".join(f"{h['commit']} {h['date']} {h['message']}" for h in hist) \
        or "(no history)"


@mcp.tool(**_tool("Undo a change", 'write', destructive=True, idempotent=False))
@_book_write()
def revert(commit: str) -> webui.Reverted:
    """Revert a specific commit (undo a change), creating a new commit."""
    res = _require(_book()).revert(commit)
    return webui.Reverted(reverted=commit, commit=res.commit,
                          message=f"Reverted {commit} → {res.commit}")


@_book_write(problem=approval._NOT_UNDONE)
def _page_revert(commit: str) -> webui.Reverted:
    """Undo the approval of a plan: revert the commit of the approval, or of the revert
    of an approval, creating a new commit. The browser page calls this tool. It refuses
    every other commit and changes nothing then."""
    book = _require(_book())
    sha = approval.approval_to_undo(book, commit)
    # The full hash: the same commit that the check read, also when HEAD moves.
    res = book.revert(sha)
    return webui.Reverted(reverted=commit, commit=res.commit,
                          message=f"Reverted {commit} → {res.commit}")


# The page calls this tool with the name "revert" (ticket #435). The tool `revert` of the
# chat keeps its behaviour: it reverts each commit.
_page_revert.__name__ = _page_revert.__qualname__ = "revert"


# ------------------------------------------------------- tasks for Claude ----
# The page in the browser has no model. A message of the user on a draft is a
# task that Claude runs in the chat (tasks.py, ADR 0013).
@mcp.tool(**_tool("Store a task for Claude", 'write', destructive=False, idempotent=False))
def request_claude_task(kind: str, text: str, draft_id: str = "") -> tasks.ClaudeTask:
    """Store a message of the user as a task for Claude. The browser page calls
    this tool. In the chat you do not need it: the user talks to you directly.

    kind: "plan", a message on a draft of a plan.
    text: the message of the user.
    draft_id: the `id` of an existing draft. Empty: the tool creates a draft
      with a name from the message.

    The draft gets the message and the state "wartet". The result is the task.
    Its `prompt` is the sentence that the user sends in the Claude desktop app.
    The tool changes the working state (`.plugin/`), not the entries of the
    book. A book without the ignore rule for `.plugin/` gets one commit that
    adds the rule.
    """
    return tasks.request_task(_require(_book()), kind, text, draft_id)


@mcp.tool(**_tool("List tasks for Claude", 'read', destructive=False, idempotent=True))
def list_claude_tasks() -> tasks.ClaudeTasks:
    """List the open tasks for you, the oldest first.

    A task is a message that the user wrote on the browser page, on a draft of
    a plan. `text` is the message, `draft_id` its draft. A task is open in the
    state "wartet" (stored) and "rechnet" (started). Run each task as the
    command /beancount:inbox tells.
    """
    return tasks.list_tasks(_require(_book()))


@mcp.tool(**_tool("Start a task for Claude", 'write', destructive=False, idempotent=True))
def start_claude_task(task_id: str) -> tasks.ClaudeTask:
    """Tell the browser page that you work on a task, before you work on it.

    task_id: the `id` of the task, from `list_claude_tasks`.

    The task and its draft get the state "rechnet": the page shows "Claude
    antwortet…". Then read the draft with `get_plan_draft` and answer with
    `ask_plan_question` or `save_plan_proposal`. A task that is done is refused.
    If the chat of the draft already has your answer after the message of the
    task, do not answer again: call `complete_claude_task`.

    While the task runs, the tools that change the book refuse, for example
    `add_transactions`. `set_debt_data` stays open for the skill debt-plan.
    The task runs until `complete_claude_task`, until the user deletes its
    draft, or for at most 30 minutes after its start.
    """
    return tasks.start_task(_require(_book()), task_id)


@mcp.tool(**_tool("Complete a task for Claude", 'write', destructive=False, idempotent=False))
def complete_claude_task(task_id: str) -> str:
    """End a task after its answer is on the draft.

    task_id: the `id` of the task, from `list_claude_tasks`.

    Call this tool after `ask_plan_question` or `save_plan_proposal`. The tool
    refuses a task whose message has no answer on the draft yet, and a task
    that is already done.
    """
    return tasks.complete_task(_require(_book()), task_id)


@mcp.tool(**_tool("Ask a question on a plan draft", 'write', destructive=False, idempotent=False))
def ask_plan_question(draft_id: str, text: str, answers: list[str] | None = None) -> str:
    """Store one question to the user in the chat of a draft. The user reads
    and answers it on the browser page. The answer comes as a new task.

    draft_id: the `id` of the draft.
    text: one question, in German, in the "du" form.
    answers: at most 3 answers that the user can select. Put the answer that
      you recommend first and add " (empfohlen)" to it. Without a
      recommendation, sort the answers in alphabetical order. Leave it empty
      for a question that needs a free text, for example an amount.

    The draft gets the state "frage". Ask one question for each task. Then
    call `complete_claude_task`. Do not also ask the question in the chat.
    """
    return tasks.ask_question(_require(_book()), draft_id, text, answers)


@mcp.tool(**_tool("Version of the working state", 'read', destructive=False, idempotent=True))
def working_state_version() -> tasks.WorkingStateVersion:
    """Give the version of the working state of the book: the drafts of a plan
    and the tasks for Claude.

    The browser page calls this tool to see a change of a draft or a task.
    `version` changes with each change of a file in `.plugin/`. A change of the
    book itself does not change it. `has_book` is false when no book exists:
    this is data, not an error. You do not need this tool to answer the user.
    """
    ledger = _book()
    has_book = ledger.exists()
    return tasks.WorkingStateVersion(
        has_book=has_book,
        version=tasks.working_state_version(ledger) if has_book else "",
    )


# ---------------------------------------------- the page in the browser -----
#
# The page "Haushaltsbuch" (plugin/ui) runs in the browser of this computer. It
# calls the tools of HTTP_TOOLS over the HTTP entry point of this process
# (webui.py, ADR 0011). A tool for the page returns a Pydantic model: the model
# is the contract with the page.
@mcp.tool(**_tool("Version of the book", 'read', destructive=False, idempotent=True))
def book_version() -> webui.BookVersion:
    """Give the version of the book's files and of the browser page.

    The browser page calls this tool to see a change of the book. `version`
    changes with each change of a file of the book. `build` changes with the
    files of the page. `has_book` is false when no book exists: this is data,
    not an error. You do not need this tool to answer the user.
    """
    ledger = _book()
    has_book = ledger.exists()
    return webui.BookVersion(
        has_book=has_book,
        version=webui.book_version(ledger.root) if has_book else "",
        build=webui.build_id(),
    )


@mcp.tool(**_tool("List transactions", 'read', destructive=False, idempotent=True))
def list_transactions(date_from: str = "", date_to: str = "") -> transactions.TransactionList:
    """List the transactions of the book as data: for each one an id, the date,
    the flag, the payee, the narration, the tags, where it is written, and each
    posting with its account, amount and currency.

    `date_from` and `date_to` are ISO dates like 2026-12-01; both days are
    included. Without them the tool gives all transactions, which is long for a
    large book: give a period when you can.

    Use this tool to read or show single transactions of a period. Use
    `run_query` for a sum, a count, a balance, a group or a filter on an
    account: BQL computes these, and the answer is short. The browser page
    "Journal" calls this tool.
    """
    return transactions.listing(_require(_book()), date_from, date_to)


@mcp.tool(**_tool("Data of the report", 'read', destructive=False, idempotent=True))
def report_book(year: int = 0, account: str = "") -> reportbook.ReportBook:
    """Give the data of the report "Jahresbericht" for one bank account and one year:
    the opening balance and the overdraft limit of the bank account, each
    transaction of the bank account with its category, the categories with
    their group and their budget of each month, the payments that come back,
    and the notes on a difference.

    `account` is the bank account, for example Assets:Bank:Giro. Without it
    the tool takes the Assets account with the most transactions of the year;
    without a year, of the 12 months up to the last transaction.
    `account` in the result names the account that the tool used. `year` is
    the year of the report; 0 gives the year of the last transaction of the
    bank account. `today` in the result is the last booked day.

    A book without `custom "plan"` entries gets the monthly average of the
    year before as its budget. A book without `custom "schedule"` entries gets
    the monthly payments that the tool finds in the last 4 complete months.
    The tool does not convert currencies: it leaves out a posting that is not
    in the currency of the bank account.

    The browser pages "Übersicht" and "Jahresbericht" call this tool. To answer a question of the
    user about a sum or a balance, `run_query` and `balances` are shorter.
    """
    if year and not 1900 <= year <= 9999:
        raise LedgerError(f"year={year} is not a year like 2026. Give a year, or 0 for the default.")
    return reportbook.build(_require(_book()).main, account, year=year or None).book


@mcp.tool(**_tool("Facts of the book", 'read', destructive=False, idempotent=True))
def book_info() -> bookinfo.BookInfo:
    """Give the facts of the book as data: its title, its location and what chose
    the location, its operating currency, the number of open accounts and of
    transactions, the dates of the first and the last transaction, the time of
    the last change, and the name of the user.

    The browser page "Allgemein" and the header of the page call this tool. To
    answer the user in the chat, `book_status` and `book_location` are shorter.
    """
    root, source = _book_source()
    return bookinfo.build(_require(Ledger(root)), source, _user_name())


@mcp.tool(**_tool("List the schedules", 'read', destructive=False, idempotent=True))
def list_schedules() -> schedules.ScheduleList:
    """List the payments that come back (the schedules of the book) as data: for
    each one the account, the payee, the amount, the day, the months, the year
    of a single payment, and the source. `source` is `book` for a
    `custom "schedule"` entry. A book without such entries gets the monthly
    payments that the tool finds in the last 4 complete months: `source` is
    `found`. The result also has the last booked day and the transactions on
    the accounts of the schedules of its year.

    The browser page "Daueraufträge" calls this tool. To answer the user in
    the chat about the next payments, `report_book` has the same schedules.
    """
    return schedules.listing(_require(_book()).main)



# The tools that the browser page can call (ADR 0011, ADR 0013). Each tool here
# needs arguments in tests/test_webui.py. HTTP_WRITE_TOOLS has the tools of
# this list that write. The rule for a new one is in dev/README.md, "Start the
# server".
HTTP_TOOLS = [
    book_version, list_rules, list_transactions, report_book,
    # The pages of "Einstellungen" (spec #136): the facts of the book and the
    # schedules.
    book_info, list_schedules,
    # The pages of "Plan" (spec #134): the drafts, the active plan and the
    # version of the working state.
    list_plan_drafts, get_plan_draft, active_plan, working_state_version,
    # The chat of a draft: the open tasks have the prompt for the Claude
    # desktop app, and a message of the page is a new task.
    list_claude_tasks, request_claude_task,
    # The numbers of today next to the proposal of a draft (ticket #191).
    usual_month, list_debts, account_balances,
    # The approval of a draft, its undo and the delete of a draft (ticket #192). The
    # undo is _page_revert under the name "revert": it reverts only an approval or
    # the revert of an approval (ticket #435).
    approve_plan, _page_revert, delete_plan_draft,
]
# request_claude_task changes the working state (`.plugin/`), not the entries
# of the book. A book without the ignore rule for `.plugin/` gets one commit
# that adds the rule to .gitignore (tasks.request_task).
# The page asks the end user before each of the other 3 (CR-11, FL-1, FL-6):
# the page of a draft is the preview of approve_plan; delete_plan_draft follows
# a confirmation dialog; revert is the action "Rückgängig machen" or
# "Freigabe rückgängig machen" of an approval, and its commit comes from
# approve_plan or active_plan. The toast after the undo reverts the revert. The
# tool of the page refuses every other commit (ticket #435).
HTTP_WRITE_TOOLS = [request_claude_task, approve_plan, _page_revert, delete_plan_draft]


_OPEN_BROWSER = "import sys, webbrowser; sys.exit(0 if webbrowser.open(sys.argv[1]) else 1)"
BROWSER_SECONDS = 10


def _open_in_browser(url: str) -> bool:
    """Open `url` in the browser. True when the browser started.

    A helper process calls the module webbrowser, with no stream of this
    process: a browser command inherits stdout, and stdout is the stdio
    transport. A browser command that does not return (a browser in the
    terminal, or BROWSER without "&") keeps the helper alive: it counts as started.
    """
    try:
        helper = subprocess.Popen(
            [sys.executable, "-c", _OPEN_BROWSER, url], stdin=subprocess.DEVNULL,
            stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    except OSError:
        return False
    try:
        return helper.wait(BROWSER_SECONDS) == 0
    except subprocess.TimeoutExpired:
        return True


@mcp.tool(**_tool("Open the book in the browser", 'read', destructive=False, idempotent=False))
async def open_ui() -> webui.OpenUi:
    """Open the page "Haushaltsbuch" in the browser of this computer.

    The page shows the current book: the report and the lists of transactions
    and rules. It stays current while this server runs. It reads the book. In the
    section "Plan", the user can also approve a draft, undo the approval and
    delete a draft. The page asks the user before each of these changes.

    `opened` true: the page is open. Tell the user that. Do not give the URL.
    `opened` false: the browser did not open. Give the user `url` to open.
    `url` works one time, for 10 minutes, on this computer only. For a new URL,
    call this tool again.
    """
    _require(_book())
    directory = webui.page_dir()
    if directory is None:
        raise LedgerError(
            f"The page is not built: no index.html in {webui.PACKAGE_PAGE} or in "
            f"{webui.CLONE_PAGE}. In a clone, run `npm ci` and `npm run build` in "
            f"plugin/ui. In an installed plugin, update the plugin."
        )
    ui = await webui.start(HTTP_TOOLS, directory)
    opened = False
    if not os.environ.get(NO_BROWSER_ENV, "").strip():
        # The browser gets its own URL: a token works one time.
        browser_url = ui.new_url()
        opened = await asyncio.to_thread(_open_in_browser, browser_url)
        if not opened:
            ui.discard_url(browser_url)
    return webui.OpenUi(opened=opened, url=ui.new_url())


# ------------------------------------------------- how to keep the books ----
#
# The portable instruction pack (instructions.py). Offered as a PROMPT, which
# clients show as a selectable starting message, and as a RESOURCE, which
# clients can attach as context — because different assistants honour one and
# not the other. Same text both ways.
@mcp.prompt(
    name=instructions.PROMPT_NAME,
    title="Bookkeeping rules",
    description=instructions.PROMPT_DESCRIPTION,
)
def bookkeeping() -> str:
    return instructions.BOOKKEEPING


@mcp.resource(
    instructions.RESOURCE_URI,
    name="bookkeeping",
    title="Bookkeeping rules",
    description=instructions.PROMPT_DESCRIPTION,
    mime_type="text/markdown",
)
def bookkeeping_resource() -> str:
    return instructions.BOOKKEEPING


def _put_scripts_on_path() -> None:
    """Make this interpreter's console scripts (bean-check) findable.

    They live in the environment's `bin/` (POSIX) or `Scripts\\` (Windows),
    which is not on PATH unless the environment was activated.
    """
    scripts = sysconfig.get_path("scripts")
    if scripts:
        os.environ["PATH"] = scripts + os.pathsep + os.environ.get("PATH", "")


async def _serve() -> None:
    """Serve stdio. When stdio ends, stop the HTTP entry point before the process ends."""
    try:
        await mcp.run_stdio_async()
    finally:
        await webui.stop()


def main() -> None:
    _put_scripts_on_path()
    asyncio.run(_serve())


if __name__ == "__main__":
    main()
