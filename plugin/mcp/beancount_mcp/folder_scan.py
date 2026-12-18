"""A folder of downloaded files as data: the result of the tool `scan_folder`.

Spec #130, ticket #304 (decisions Q5, Q6, Q13, Q15, Q24). The command `/beancount:onboarding`
reads a folder of bank exports, PDF files and images with it, before it proposes a sort. The scan
only reads: it writes, moves and renames nothing (FL-6).

Each file gets one kind by explicit checks, in this order: a PDF file or an image by its first
bytes (`receipts.sniff_content_type`), a bank export by its content (`beancount_importers`), an
OFX file with transactions, a CSV table with a date and an amount in one row. Each other file is
`other`, with the reason. A file is `other` because a check said no, not because a parser failed
with an unexpected error (finding P4 of the design run).
"""
from __future__ import annotations

import csv
import hashlib
import io
import os
import re
from collections import Counter
from pathlib import Path
from typing import Literal

from pydantic import BaseModel, Field

import beancount_importers
from beancount_importers.common import ImporterError as BankImporterError
from beancount_importers.common import ibans_in_text

from . import importing, receipts
from .ledger import LedgerError

#: The scan stops after this number of files, in name order (Q15).
MAX_FILES = 500

#: The record of a sort (Q25). It is a file of the book.
SORT_RECORD = "sortierung.json"

#: A file larger than this is not read. The import has the same limit.
MAX_FILE_BYTES = 8 * 1024 * 1024

#: Folders of a book that the scan does not count as hidden entries of the end user.
_BOOK_FOLDERS = frozenset({".git", ".plugin"})

#: The first bytes of an Office file: the old format (.xls, .doc) and the ZIP of the new one.
_OFFICE_MAGIC = (b"\xd0\xcf\x11\xe0\xa1\xb1\x1a\xe1", b"PK\x03\x04")

#: The number of bytes that the check for a binary file reads.
_SNIFF_BYTES = 8192

#: The lines above the first row of a CSV file that can hold the IBAN of the account.
_PREAMBLE_LINES = 20

_INCLUDE_RE = re.compile(r'^include\s+"([^"]+)"', re.MULTILINE)
_DIGITS_RE = re.compile(r"\d+")
_ACCTID_RE = re.compile(r"<ACCTID>\s*([^<\s]+)", re.I)

Kind = Literal["statement", "pdf", "image", "other"]


class FolderScanError(LedgerError):
    """The scan refused the path. Nothing was read."""


class ScannedFile(BaseModel):
    """One file of the folder."""

    path: str = Field(description="The path relative to the folder, with `/` between the parts.")
    kind: Kind = Field(
        description="`statement` for a bank export that the import reads (CSV, OFX, QFX or a "
                    "known bank export), `pdf` for a PDF file, `image` for a photo or a scan, "
                    "`other` for each other file.")
    top_level: bool = Field(
        description="True for a file directly in the folder. False for a file in a sub-folder.")
    iban: str | None = Field(
        default=None,
        description="Only for a statement: the IBAN of the account, from the file name, the "
                    "first lines or the own-account column. Null when the file names none.")
    format: str | None = Field(
        default=None,
        description="Only for a statement: `csv`, `ofx`, or the name of the bank of a bank "
                    "export, for example `Bank Austria`.")
    first_date: str | None = Field(
        default=None, description="Only for a statement: the ISO date of the first row.")
    last_date: str | None = Field(
        default=None, description="Only for a statement: the ISO date of the last row.")
    rows: int | None = Field(
        default=None, description="Only for a statement: the number of rows with a date and an amount.")
    reason: str | None = Field(
        default=None, description="Only for `other`: why the file is not a statement.")


class StatementGroup(BaseModel):
    """Statements without an IBAN that belong together (Q24)."""

    id: str = Field(
        description="The id of the group, for example `grp_1a2b3c4d`. It stays the same in each "
                    "scan of the same files. `propose_sort` takes it as the key of the account "
                    "name of the group.")
    name_pattern: str = Field(
        description="The file name with `#` for each number, in lower case, for example "
                    "`kreditkarte-#-#.csv`.")
    columns: list[str] = Field(
        description="The column headers of the files, in lower case. Empty for an OFX file "
                    "or a file without a header row.")
    files: list[str] = Field(description="The paths of the files, relative to the folder.")
    first_date: str = Field(description="The ISO date of the first row of all files.")
    last_date: str = Field(description="The ISO date of the last row of all files.")
    rows: int = Field(description="The number of rows of all files.")


class KindCounts(BaseModel):
    """The number of files of each kind."""

    statement: int = 0
    pdf: int = 0
    image: int = 0
    other: int = 0


class FolderScan(BaseModel):
    """The result of the tool `scan_folder`."""

    folder: str = Field(description="The absolute path of the folder.")
    book_in_folder: bool = Field(
        description="True when the folder has a book (`main.beancount`). The files of the book "
                    "are not in `files`.")
    files: list[ScannedFile] = Field(description="Each file, in name order.")
    groups: list[StatementGroup] = Field(
        description="The statements without an IBAN, in groups: the same columns and the same "
                    "file name pattern. One group can have one file.")
    counts: KindCounts = Field(description="The number of files of each kind.")
    skipped_hidden: int = Field(
        description="The number of hidden files, hidden folders and symbolic links that the scan "
                    "passed. The scan does not read them. After a stop at the limit, the entries "
                    "after the stop are not counted.")
    stopped_at_limit: bool = Field(
        description=f"True when the folder has more than {MAX_FILES} files. The scan read the "
                    f"first {MAX_FILES}, in name order.")
    limit: int = Field(default=MAX_FILES, description="The maximum number of files of one scan.")


# ------------------------------------------------------------------- the folder --
def check_folder(path: str) -> Path:
    """The folder of `path` as an absolute path, or a FolderScanError (Q15, CR-5)."""
    text = str(path or "").strip()
    if not text:
        raise FolderScanError(
            "No folder given. Give the full path of the folder with the downloaded bank files, "
            f"for example {Path.home() / 'Documents' / 'Bank'}.")
    folder = Path(text).expanduser()
    if not folder.is_absolute():
        raise FolderScanError(
            f"'{text}' is not a full path. Give the full path of the folder, for example "
            f"{Path.home() / 'Documents' / 'Bank'}.")
    if not folder.exists():
        raise FolderScanError(
            f"There is no folder at {folder}. Copy the path of the folder from the Finder or "
            "the Explorer and give it again.")
    if not folder.is_dir():
        raise FolderScanError(
            f"{folder} is a file, not a folder. Give the folder that holds the file.")
    folder = folder.resolve()
    example = Path.home() / "Documents" / "Bank"
    if folder == Path.home().resolve():
        raise FolderScanError(
            f"The scan does not read {folder}: it is the home folder, and it holds all files of "
            f"the user. Put the bank files into a folder of their own, for example {example}, "
            "and give that folder.")
    if folder.parent == folder:
        raise FolderScanError(
            f"The scan does not read {folder}: it is the root of a drive, and it holds all files "
            f"of the drive. Put the bank files into a folder of their own, for example {example}, "
            "and give that folder.")
    return folder


def book_files(folder: Path) -> set[str]:
    """The paths, relative to `folder`, of the files of a book in `folder`.

    `main.beancount`, each file in the folder that it includes (also through an included file),
    `.gitignore` and the record of a sort. Empty without `main.beancount`.
    """
    main = folder / "main.beancount"
    if not main.is_file():
        return set()
    found = {"main.beancount", ".gitignore", SORT_RECORD}
    todo = [main]
    while todo:
        current = todo.pop()
        try:
            text = current.read_text(encoding="utf-8", errors="replace")
        except OSError:
            continue
        for pattern in _INCLUDE_RE.findall(text):
            for included in _included(current.parent, pattern, folder):
                try:
                    relative = included.resolve().relative_to(folder).as_posix()
                except ValueError:
                    continue  # outside the folder: not a file of the scan
                if relative not in found and included.is_file():
                    found.add(relative)
                    todo.append(included)
    return found


def _included(base: Path, pattern: str, folder: Path) -> list[Path]:
    """The files of one `include` pattern, only inside `folder`. Never an error."""
    target = Path(pattern)
    if target.is_absolute():
        try:
            pattern = target.relative_to(folder).as_posix()
        except ValueError:
            return []  # outside the folder: not a file of the scan
        base = folder
    if ".." in Path(pattern).parts:
        return []  # a pattern that leaves the folder would walk folders outside it
    try:
        return sorted(base.glob(pattern))
    except (OSError, NotImplementedError, ValueError):
        return []


def _walk(folder: Path, skip: set[str], hidden: list[int], book: bool, prefix: str = ""):
    """Each file below `folder`, in name order, as (relative path, path).

    Hidden entries and symbolic links are counted in `hidden[0]` and not read. The folders of a
    book (`.git`, `.plugin`) are not counted when the folder has a book.
    """
    try:
        entries = sorted(os.scandir(folder), key=lambda e: (e.name.casefold(), e.name))
    except OSError:
        return
    for entry in entries:
        relative = prefix + entry.name
        if entry.name.startswith("."):
            if not (book and not prefix and entry.name in _BOOK_FOLDERS | {".gitignore"}):
                hidden[0] += 1
            continue
        if entry.is_symlink() or getattr(entry, "is_junction", lambda: False)():
            hidden[0] += 1
            continue
        if entry.is_dir(follow_symlinks=False):
            yield from _walk(Path(entry.path), skip, hidden, book, relative + "/")
        elif entry.is_file(follow_symlinks=False) and relative not in skip:
            yield relative, Path(entry.path)


# -------------------------------------------------------------------- one file --
def _other(reason: str) -> dict:
    return {"kind": "other", "reason": reason}


def _period(dates: list[str]) -> dict:
    ordered = sorted(dates)
    return {"first_date": ordered[0], "last_date": ordered[-1], "rows": len(ordered)}


def _first_iban(*texts: str) -> str | None:
    for text in texts:
        found = ibans_in_text(text)
        if found:
            return found[0][1]
    return None


def _csv_table(text: str):
    """The table of a CSV file, or None when no row has a date and an amount.

    The explicit check that comes before the parser: the same rules as the import
    (`importing._CsvTable`), without an exception for a file that is no table.
    """
    best = None
    for delimiter in importing._DELIMITERS:
        if delimiter not in text:
            continue
        try:
            rows = [r for r in csv.reader(io.StringIO(text), delimiter=delimiter)
                    if any((c or "").strip() for c in r)]
        except csv.Error:
            continue  # not a table with this delimiter, for example a field above the limit
        if not rows or max(len(r) for r in rows) < 2:
            continue
        if not any(importing._looks_like_data(r) for r in rows):
            continue
        width = Counter(len(r) for r in rows).most_common(1)[0][0]
        if best is None or width > best[0]:
            best = (width, delimiter)
    if best is None:
        return None
    return importing._CsvTable(text, best[1])


def _own_account_iban(table) -> str | None:
    """The IBAN of an own-account column ("Auftragskonto"), when most rows have the same one."""
    for index, header in enumerate(table.headers):
        if not header or not importing._header_match(header, importing._OWN_ACCOUNT_WORDS):
            continue
        values = [_first_iban(value) for value in table.column(index)]
        values = [v for v in values if v]
        if values:
            iban = Counter(values).most_common(1)[0]
            if iban[1] >= 0.8 * len(table.rows):
                return iban[0]
    return None


def _read_bank_export(module, data: bytes, name: str) -> dict:
    try:
        result = module.read_rows(data, filename=name)
    except BankImporterError as exc:
        return _other(f"A {module.NAME} file that cannot be read: {exc}")
    if not result.rows:
        return _other(f"A {module.NAME} export without rows.")
    return {"kind": "statement", "format": module.NAME, "iban": result.own_iban or None,
            **_period([r.date for r in result.rows])}


def _read_ofx(text: str, name: str) -> dict:
    if not re.search(r"<STMTTRN>", text, re.I):
        return _other("An OFX file without transactions.")
    try:
        rows, _mapping, _notes, _skipped = importing._parse_ofx(text, "Assets:Scan", {})
    except importing.ImporterError as exc:
        return _other(f"An OFX file that cannot be read: {exc}")
    acctid = _ACCTID_RE.search(text)
    head = re.split(r"<STMTTRN>", text, maxsplit=1, flags=re.I)[0]
    iban = _first_iban(name, acctid.group(1) if acctid else "", head)
    return {"kind": "statement", "format": "ofx", "iban": iban, "columns": [],
            **_period([r.date for r in rows])}


def _read_csv(text: str, name: str) -> dict:
    table = _csv_table(text)
    if table is None:
        return _other("No row has a date and an amount, so the file is no bank export.")
    try:
        rows, _mapping, _notes, _skipped = importing._parse_csv(text, "Assets:Scan", {})
    except csv.Error as exc:
        return _other(f"A table that cannot be read: {exc}")
    except importing.ImporterError as exc:
        return _other(f"A table that cannot be read as a bank export: {exc}")
    if not rows:
        return _other("A table without a row with a date and an amount.")
    preamble = "\n".join(text.splitlines()[:min(table.preamble, _PREAMBLE_LINES)])
    iban = _first_iban(name, preamble) or _own_account_iban(table)
    columns = [importing._norm(h) for h in table.headers if h.strip()]
    return {"kind": "statement", "format": "csv", "iban": iban, "columns": columns,
            **_period([r.date for r in rows])}


def classify(path: Path) -> dict:
    """The kind of one file and, for a statement, its account and period.

    A dict with the fields of ScannedFile, and `columns` for the groups of Q24.
    """
    try:
        size = path.stat().st_size
        if size > MAX_FILE_BYTES:
            return _other(f"The file is larger than {MAX_FILE_BYTES // (1024 * 1024)} MB.")
        if size == 0:
            return _other("The file is empty.")
        data = path.read_bytes()
    except OSError as exc:
        return _other(f"The file cannot be read: {exc.strerror or exc}.")
    media = receipts.sniff_content_type(data)
    if media == "application/pdf":
        return {"kind": "pdf"}
    if media.startswith("image/"):
        return {"kind": "image"}
    module = beancount_importers.detect(data)
    if module is not None:
        return _read_bank_export(module, data, path.name)
    if data.startswith(_OFFICE_MAGIC):
        return _other("An Office file (for example Excel or Word), not a known bank export.")
    if b"\x00" in data[:_SNIFF_BYTES]:
        return _other("A binary file of an unknown kind.")
    text = importing._bytes_to_text(data)
    if importing.sniff_format(text) == "ofx":
        return _read_ofx(text, path.name)
    return _read_csv(text, path.name)


# -------------------------------------------------------------------- the scan --
def name_pattern(path: str) -> str:
    """The file name of `path` with `#` for each number, in lower case (Q24)."""
    return _DIGITS_RE.sub("#", path.rsplit("/", 1)[-1].lower())


def group_id(pattern: str, columns: list[str]) -> str:
    """The id of a group of Q24: the same for the same name pattern and the same columns."""
    key = pattern + "\0" + "\0".join(columns)
    return "grp_" + hashlib.sha256(key.encode("utf-8")).hexdigest()[:8]


def _groups(found: list[tuple[ScannedFile, list[str]]]) -> list[StatementGroup]:
    by_key: dict[tuple, list[ScannedFile]] = {}
    for item, columns in found:
        if item.kind == "statement" and not item.iban:
            by_key.setdefault((name_pattern(item.path), tuple(columns)), []).append(item)
    groups = []
    for (pattern, columns), items in sorted(by_key.items()):
        groups.append(StatementGroup(
            id=group_id(pattern, list(columns)),
            name_pattern=pattern,
            columns=list(columns),
            files=[i.path for i in items],
            first_date=min(i.first_date for i in items),
            last_date=max(i.last_date for i in items),
            rows=sum(i.rows for i in items),
        ))
    return groups


def scan(path: str) -> FolderScan:
    """Read the folder `path` and its sub-folders. Writes nothing."""
    folder = check_folder(path)
    skip = book_files(folder)
    book = (folder / "main.beancount").is_file()
    hidden = [0]
    found: list[tuple[ScannedFile, list[str]]] = []
    stopped = False
    for relative, file in _walk(folder, skip, hidden, book):
        if len(found) >= MAX_FILES:
            stopped = True
            break
        facts = classify(file)
        columns = facts.pop("columns", [])
        found.append((ScannedFile(path=relative, top_level="/" not in relative, **facts), columns))
    files = [item for item, _columns in found]
    counts = KindCounts()
    for item in files:
        setattr(counts, item.kind, getattr(counts, item.kind) + 1)
    return FolderScan(
        folder=str(folder),
        book_in_folder=book,
        files=files,
        groups=_groups(found),
        counts=counts,
        skipped_hidden=hidden[0],
        stopped_at_limit=stopped,
    )
