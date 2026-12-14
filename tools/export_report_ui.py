"""Export a local Beancount book for the page "Bericht" of plugin/ui.

Run it on your own computer. The tool only reads the book. It writes one JSON file:

    uv run --project plugin python tools/export_report_ui.py \\
        ~/path/to/main.beancount --account Assets:Bank:Giro

The default output is plugin/ui/src/data/local.json. Git ignores that file. The app
"Haushaltsbuch" (plugin/ui) shows it in `npm run dev` in place of the demo household. Never commit
the file: it holds real payees and amounts. The tool refuses an output file in a git repository
that git does not ignore.

The tool is a thin command. The function `build()` of plugin/mcp/beancount_mcp/reportbook.py
reads the book; the MCP tool `report_book` calls the same function. The docstring of that module
is the home of the details: the `custom` entries, the metadata, the defaults and the notes.

The file has the shape of the type `Book` in plugin/ui/src/report/types.ts: the result of the
tool `report_book` without the key `account`. A schedule of each year has no key `year`.

Options: `--account` (default: the Assets account with the most transactions of the year),
`--year`, `--today`, `--depth` and `--overdraft`. The tool prints a note for each default that
it used and for each entry that it left out.
"""
from __future__ import annotations

import argparse
import datetime as dt
import json
import subprocess
import sys
from decimal import Decimal
from pathlib import Path

_ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(_ROOT / "plugin" / "mcp"))
from beancount_mcp import reportbook  # noqa: E402
from beancount_mcp.reportbook import Export, ReportBookError as ExportError  # noqa: E402

DEFAULT_OUT = _ROOT / "plugin" / "ui" / "src" / "data" / "local.json"


def git_ignores(out: Path) -> bool:
    """True if the file is outside a git work tree, or git ignores it."""
    out = out.resolve()
    anchor = out.parent
    while not anchor.exists():
        anchor = anchor.parent
    inside = subprocess.run(
        ["git", "-C", str(anchor), "rev-parse", "--is-inside-work-tree"], capture_output=True, text=True
    )
    if inside.returncode != 0 or inside.stdout.strip() != "true":
        return True
    return subprocess.run(["git", "-C", str(anchor), "check-ignore", "-q", str(out)]).returncode == 0


def write(result: Export, out: Path) -> None:
    """Write the book as JSON. Refuse a file that git does not ignore."""
    if not git_ignores(out):
        raise ExportError(
            f"{out}: git does not ignore this file. The export holds real book data. "
            f"Use the default file or a file outside the repository."
        )
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(result.file_content(), ensure_ascii=False, indent=1) + "\n", encoding="utf-8")


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    parser.add_argument("book", help="the main .beancount file of the book")
    parser.add_argument("--account", default="",
                        help="the bank account, for example Assets:Bank:Giro; default: the Assets account with "
                             "the most transactions of the year")
    parser.add_argument("--year", type=int, help="default: the year of --today")
    parser.add_argument("--today", type=dt.date.fromisoformat,
                        help="YYYY-MM-DD, the last booked day; default: the last transaction of the bank account")
    parser.add_argument("--depth", type=int, default=3, help="cut each account to this number of levels (default: 3)")
    parser.add_argument("--overdraft", type=Decimal,
                        help="the overdraft limit, if the bank account has no metadata rahmen: (default: 0)")
    parser.add_argument("--out", type=Path, default=DEFAULT_OUT, help=f"the output file (default: {DEFAULT_OUT})")
    args = parser.parse_args(argv)

    if not Path(args.book).is_file():
        print(f"{args.book}: the file does not exist.", file=sys.stderr)
        return 1
    try:
        result = reportbook.build(args.book, args.account, year=args.year, today=args.today,
                                  depth=args.depth, overdraft=args.overdraft)
        write(result, args.out)
    except ExportError as error:
        print(error, file=sys.stderr)
        return 1
    book = result.book
    print(
        f"{args.out}: {book.account}, {book.year}, booked until {book.today}, {len(book.transactions)} transactions, "
        f"{len(book.categories)} categories, {len(book.schedules)} schedules, {len(book.notes)} notes"
    )
    for note in result.notes:
        print(f"  Note: {note}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
