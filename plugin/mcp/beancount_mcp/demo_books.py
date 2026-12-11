"""Copy a Testbuch into a new book, with its dates moved to the present.

The Testbücher are package data in ``demo/<target group>/`` (spec #48, Q19).
``create`` copies one into its own directory (Q18), shifts every dated
directive by whole months so that the last transaction is in the last full
month before ``today`` (Q31), writes the ``.gitignore`` of a book and makes
one git commit (Q30). The caller saves the location.
"""
from __future__ import annotations

import calendar
import os
import re
import shutil
from dataclasses import dataclass
from datetime import date
from pathlib import Path

from .ledger import GITIGNORE_LINES, _GIT_MISSING, Ledger, LedgerError

DEMO_DIR = Path(__file__).resolve().parent / "demo"

# A dated directive starts a line with its date. Comment lines start with ";",
# so the examples in the header of rules.beancount keep their date.
_DIRECTIVE_DATE_RE = re.compile(r"^(\d{4})-(\d{2})-(\d{2})(?=[ \t])", re.MULTILINE)
# A transaction is a date followed by `txn` or a flag (as in ledger._TXN_FLAGS).
_TRANSACTION_RE = re.compile(
    r"^(\d{4})-(\d{2})-(\d{2})[ \t]+(?:txn|[*!&#?%PSTCURM])[ \t]", re.MULTILINE
)


@dataclass(frozen=True)
class DemoBook:
    root: Path
    commit: str
    transactions: int
    first: date
    last: date


def target_groups() -> list[str]:
    """The target groups that have a Testbuch, in alphabetical order."""
    if not DEMO_DIR.is_dir():
        return []
    return sorted(
        p.name for p in DEMO_DIR.iterdir() if (p / "main.beancount").is_file()
    )


def default_path(target_group: str) -> Path:
    """Where a Testbuch goes when the caller names no directory (A1, Q18)."""
    return Path.home() / ".beancount" / f"demo-{target_group}"


def shift_date(day: date, months: int) -> date:
    """``day`` moved by whole months. A day that the target month does not
    have becomes the last day of that month (2025-01-31 + 1 = 2025-02-28)."""
    index = day.year * 12 + (day.month - 1) + months
    year, month = divmod(index, 12)
    month += 1
    return date(year, month, min(day.day, calendar.monthrange(year, month)[1]))


def months_to_shift(last: date, today: date) -> int:
    """The whole months that move ``last`` into the last full month before ``today``."""
    target = today.year * 12 + (today.month - 1) - 1
    return target - (last.year * 12 + (last.month - 1))


def shift_text(text: str, months: int) -> str:
    """``text`` with the date of each directive moved by ``months``."""
    if months == 0:
        return text

    def repl(match: re.Match) -> str:
        day = date(int(match[1]), int(match[2]), int(match[3]))
        return shift_date(day, months).isoformat()

    return _DIRECTIVE_DATE_RE.sub(repl, text)


def transaction_dates(texts) -> list[date]:
    return sorted(
        date(int(m[1]), int(m[2]), int(m[3]))
        for text in texts
        for m in _TRANSACTION_RE.finditer(text)
    )


def _unknown_group(target_group: str) -> LedgerError:
    known = target_groups()
    return LedgerError(
        f"There is no Testbuch for the target group {target_group!r}. "
        f"Testbücher exist for: {', '.join(known) or 'none'}. "
        "Use one of them."
    )


def _inside(a: Path, b: Path) -> bool:
    """True if ``a`` is ``b`` or a directory below ``b``."""
    return a == b or b in a.parents


def _nearest_existing(path: Path) -> Path:
    while not path.exists() and path != path.parent:
        path = path.parent
    return path


def _writable(path: Path) -> bool:
    """True if this process can create files in ``path`` (or create ``path``)."""
    anchor = _nearest_existing(path)
    return anchor.is_dir() and os.access(anchor, os.W_OK | os.X_OK)


def create(target_group: str, target: Path, own_book: Path, today: date) -> DemoBook:
    """Copy the Testbuch of ``target_group`` to ``target``. Refuse before
    anything is written; remove what was written if a later step fails.

    ``own_book`` is the directory of the current book: ``target`` must not be
    in it, and it must not be in ``target``.
    """
    source = DEMO_DIR / target_group
    if "/" in target_group or "\\" in target_group or target_group not in target_groups():
        raise _unknown_group(target_group)
    if shutil.which("git") is None:
        raise LedgerError(_GIT_MISSING)
    target = target.resolve()
    if Ledger(target).exists():
        raise LedgerError(
            f"There is already a book at {target}. The Testbuch does not overwrite it. "
            f"Open that book with `/beancount:location {target}`, or choose another "
            "directory."
        )
    own = own_book.expanduser().resolve()
    if Ledger(own).exists() and (_inside(target, own) or _inside(own, target)):
        cause = (
            f"the directory is inside your book at {own}" if _inside(target, own)
            else f"your book at {own} is inside the directory"
        )
        raise LedgerError(
            f"Not creating the Testbuch at {target}: {cause}. Choose a directory "
            f"outside your book, for example the default {default_path(target_group)}."
        )
    if not _writable(target):
        raise LedgerError(
            f"Cannot write to {target}. You do not have the permission to create "
            "files there, or a part of the path is a file. Choose another directory."
        )
    if target.is_dir() and any(target.iterdir()):
        raise LedgerError(
            f"Not creating the Testbuch at {target}: the directory is not empty. "
            "Choose an empty or a new directory."
        )

    texts = {
        f.name: f.read_text(encoding="utf-8")
        for f in sorted(source.glob("*.beancount"))
    }
    dates = transaction_dates(texts.values())
    if not dates:  # pragma: no cover — test_demo_books checks each Testbuch
        raise _unknown_group(target_group)
    months = months_to_shift(dates[-1], today)
    shifted = {name: shift_text(text, months) for name, text in texts.items()}
    shifted[".gitignore"] = "".join(line + "\n" for line in GITIGNORE_LINES)

    # The highest directory that this call creates, if any: on a failure it
    # goes again, with each new directory between it and the target.
    created = None
    if not target.exists():
        created = target
        while not created.parent.exists():
            created = created.parent
    try:
        result = Ledger(target).create_from_files(
            shifted, f"Create the Testbuch {target_group}"
        )
    except BaseException:
        # The directory was new or empty, so everything in it is ours.
        if created is not None:
            shutil.rmtree(created, ignore_errors=True)
        elif target.is_dir():
            for child in target.iterdir():
                if child.is_dir() and not child.is_symlink():
                    shutil.rmtree(child, ignore_errors=True)
                else:
                    child.unlink(missing_ok=True)
        raise
    return DemoBook(
        root=target,
        commit=result.commit,
        transactions=len(dates),
        first=shift_date(dates[0], months),
        last=shift_date(dates[-1], months),
    )
