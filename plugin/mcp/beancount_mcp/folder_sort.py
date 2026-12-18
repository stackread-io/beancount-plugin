"""Sort the files of a folder into folders, and undo the sort: the tools `propose_sort`,
`sort_files` and `undo_sort`.

Spec #130, ticket #305 (decisions Q11 to Q15, Q25, Q29; rule FL-10). The command
`/beancount:onboarding` scans a folder of downloaded files (`folder_scan`), proposes a sort, and
sorts after a yes of the end user:

- a statement goes to `Umsatzlisten/<account name>/<year of the last row>/`,
- a PDF file or an image goes to `Belege/`,
- each other file, and each file in a sub-folder, stays where it is.

No file gets a new name. The sort checks all moves before the first one, moves all or nothing,
overwrites no file and deletes no file. It writes the record `sortierung.json` into the book
folder and commits it; the moved files stay outside the history of the book. `undo_sort` moves
each file back if it is still at its target and its old place is free.
"""
from __future__ import annotations

import errno
import json
import os
import re
import secrets
from datetime import datetime
from pathlib import Path, PurePosixPath
from typing import Literal

from pydantic import BaseModel, Field

from . import folder_scan
from .folder_scan import SORT_RECORD, FolderScanError
from .ledger import Ledger, LedgerTimeoutError

#: The folder for the statements of each account (Q29).
STATEMENTS_FOLDER = "Umsatzlisten"

#: The folder for PDF files and images (Q6, Q11).
DOCUMENTS_FOLDER = "Belege"

#: The version of the format of `sortierung.json`.
RECORD_VERSION = 1

#: The number of proposals that the server keeps. An older proposal must be made again.
MAX_PROPOSALS = 20

#: The longest account name, in characters.
MAX_NAME = 64

_FORBIDDEN_CHARS = re.compile(r'[\\/:*?"<>|\x00-\x1f\x7f]')
_WINDOWS_NAMES = re.compile(r"^(con|prn|aux|nul|com[1-9]|lpt[1-9])(\..*)?$", re.I)
_SPACES = re.compile(r"\s+")

ProblemKind = Literal["target_exists", "same_target", "not_a_folder", "source_missing",
                      "source_changed"]


class SortError(FolderScanError):
    """The sort or the undo was refused. No file moved."""


class Move(BaseModel):
    """One move of a file, in paths relative to the folder."""

    source: str = Field(description="The place of the file before the sort, for example `kassenbon.jpg`.")
    target: str = Field(description="The place of the file after the sort, for example `Belege/kassenbon.jpg`.")


class StayingFile(BaseModel):
    """A file at the top level of the folder that the sort does not move."""

    path: str = Field(description="The path relative to the folder.")
    reason: str = Field(description="Why the file stays.")


class SortProblem(BaseModel):
    """A reason why the sort cannot run. The sort moves no file while one problem is open."""

    kind: ProblemKind = Field(
        description="`target_exists`: a file or folder is at the target. `same_target`: two "
                    "files have one target. `not_a_folder`: a part of the target is a file. "
                    "`source_missing`: the file is not at its place any more. `source_changed`: "
                    "the file changed after the proposal.")
    target: str = Field(description="The target, relative to the folder.")
    files: list[str] = Field(description="The files of the problem, relative to the folder.")
    message: str = Field(description="The problem in one sentence.")


class SortProposal(BaseModel):
    """The result of the tool `propose_sort`. Nothing was written."""

    folder: str = Field(description="The absolute path of the folder.")
    proposal_id: str = Field(description="The id for `sort_files`, for example `srt_1a2b3c4d5e6f`.")
    book_in_folder: bool = Field(
        description="True when the folder has a book. `sort_files` needs one.")
    moves: list[Move] = Field(description="Each move, in name order of the files.")
    new_folders: list[str] = Field(
        description="The folders that the sort makes, because they do not exist yet.")
    stays: list[StayingFile] = Field(
        description="The files at the top level that stay, with the reason. Files in "
                    "sub-folders stay too and are not in this list.")
    problems: list[SortProblem] = Field(
        description="The problems that stop the sort. Empty when the sort can run.")
    stopped_at_limit: bool = Field(
        description="True when the scan stopped at its limit. The files after the stop are not "
                    "in the proposal and stay.")


class SortResult(BaseModel):
    """The result of the tool `sort_files`."""

    folder: str = Field(description="The absolute path of the folder.")
    moves: list[Move] = Field(description="Each move that the sort did.")
    new_folders: list[str] = Field(description="The folders that the sort made.")
    record: str = Field(description="The name of the record of the sort in the book folder.")
    commit: str = Field(description="The saved state of the book with the record.")


class KeptFile(BaseModel):
    """A file that the undo did not move back."""

    path: str = Field(description="The target of the sort, relative to the folder.")
    source: str = Field(description="The place of the file before the sort.")
    reason: str = Field(description="Why the file stays.")


class UndoResult(BaseModel):
    """The result of the tool `undo_sort`."""

    folder: str = Field(description="The absolute path of the folder.")
    moved_back: list[Move] = Field(
        description="Each file that went back: `target` is the place after the sort, `source` "
                    "the place now.")
    kept: list[KeptFile] = Field(description="Each file that stays, with the reason.")
    removed_folders: list[str] = Field(description="The empty folders of the sort that the undo removed.")
    commit: str = Field(description="The saved state of the book without the record of this sort.")


# The proposals of this server process: id -> (folder, moves with the size and the time of change
# of each source). A proposal writes nothing, so it lives only here.
_PROPOSALS: dict[str, tuple[Path, list[tuple[str, str, int, int]]]] = {}


# --------------------------------------------------------------- the names --
def check_name(name: str) -> str:
    """The account name as a folder name, or a SortError that says why not (Q12)."""
    text = _SPACES.sub(" ", str(name or "")).strip()
    if not text:
        raise SortError("An account name is empty. Give a short name, for example Girokonto.")
    if len(text) > MAX_NAME:
        raise SortError(
            f"The account name '{text[:20]}…' is longer than {MAX_NAME} characters. Give a "
            "shorter name, for example Girokonto.")
    if _FORBIDDEN_CHARS.search(text) or text.startswith(".") or text.endswith(".") \
            or _WINDOWS_NAMES.match(text):
        raise SortError(
            f"The account name '{text}' cannot be a folder name. Do not use the characters "
            '\\ / : * ? " < > |, a dot at the start or at the end, or a name such as CON. Give '
            "a different name, for example Girokonto.")
    return text


def _key(value: str) -> str:
    """An IBAN without spaces in upper case, or a group id as it is."""
    text = str(value or "").strip()
    return text if text.startswith("grp_") else text.replace(" ", "").upper()


# ------------------------------------------------------------ the proposal --
def _group_of(scan: folder_scan.FolderScan) -> dict[str, str]:
    """The group id of each statement without an IBAN."""
    return {path: group.id for group in scan.groups for path in group.files}


def _plan(scan: folder_scan.FolderScan, names: dict[str, str]):
    """The moves and the files that stay, from a scan and the confirmed account names."""
    group_of = _group_of(scan)
    moves: list[Move] = []
    stays: list[StayingFile] = []
    for item in scan.files:
        if not item.top_level:
            continue  # Q13: a file in a sub-folder stays
        filename = item.path
        if item.kind == "statement":
            key = item.iban or group_of.get(item.path, "")
            name = names.get(_key(key))
            if not name:
                what = f"the IBAN {item.iban}" if item.iban else f"the group {key}"
                stays.append(StayingFile(
                    path=item.path,
                    reason=f"No account name for {what}. Ask the user for a name and propose again."))
                continue
            year = (item.last_date or "")[:4]
            moves.append(Move(source=item.path,
                              target=f"{STATEMENTS_FOLDER}/{name}/{year}/{filename}"))
        elif item.kind in ("pdf", "image"):
            moves.append(Move(source=item.path, target=f"{DOCUMENTS_FOLDER}/{filename}"))
        else:
            stays.append(StayingFile(path=item.path, reason=item.reason or "Not a bank file."))
    return moves, stays


def _parents(target: str) -> list[str]:
    """The folders of `target`, from the top: `a/b/c.csv` gives `a`, `a/b`."""
    parts = PurePosixPath(target).parts[:-1]
    return ["/".join(parts[:n]) for n in range(1, len(parts) + 1)]


def _new_folders(folder: Path, moves: list[Move]) -> list[str]:
    found: list[str] = []
    for move in moves:
        for parent in _parents(move.target):
            if parent not in found and not os.path.lexists(folder / parent):
                found.append(parent)
    return sorted(found, key=lambda p: (p.casefold(), p))


def _problems(folder: Path, moves: list[Move], stamps: dict[str, tuple[int, int]] | None = None):
    """Each problem of the moves (Q15). With `stamps`, also the sources that moved or changed."""
    problems: list[SortProblem] = []
    by_target: dict[str, list[Move]] = {}
    for move in moves:
        by_target.setdefault(move.target.casefold(), []).append(move)
    for move in moves:
        source = folder / move.source
        if stamps is not None:
            if not source.is_file() or source.is_symlink():
                problems.append(SortProblem(
                    kind="source_missing", target=move.target, files=[move.source],
                    message=f"{move.source} is not at its place any more: propose again."))
                continue
            stat = source.stat()
            if (stat.st_size, stat.st_mtime_ns) != stamps[move.source]:
                problems.append(SortProblem(
                    kind="source_changed", target=move.target, files=[move.source],
                    message=f"{move.source} changed after the proposal: propose again."))
        blocker = next((p for p in _parents(move.target)
                        if os.path.lexists(folder / p)
                        and ((folder / p).is_symlink() or not (folder / p).is_dir())), None)
        if blocker is not None:
            problems.append(SortProblem(
                kind="not_a_folder", target=move.target, files=[move.source, blocker],
                message=f"{blocker} is not a plain folder, so it cannot hold {move.target}: "
                        f"rename {blocker}, then propose again."))
        elif os.path.lexists(folder / move.target):
            problems.append(SortProblem(
                kind="target_exists", target=move.target, files=[move.source, move.target],
                message=f"{move.target} exists already, and the sort overwrites no file: move "
                        "or rename that file, then propose again."))
    for group in by_target.values():
        if len(group) > 1:
            problems.append(SortProblem(
                kind="same_target", target=group[0].target, files=[m.source for m in group],
                message=f"{len(group)} files have the target {group[0].target}: rename one "
                        "of them, then propose again."))
    return problems


def propose(path: str, account_names: dict[str, str] | None = None) -> SortProposal:
    """The moves of the top-level files of the folder `path`. Writes nothing."""
    scan = folder_scan.scan(path)
    folder = Path(scan.folder)
    names: dict[str, str] = {}
    for raw, value in (account_names or {}).items():
        key, name = _key(raw), check_name(value)
        if names.get(key, name) != name:
            raise SortError(
                f"Two names are given for {key}: {names[key]} and {name}. Give one name for "
                "each account.")
        names[key] = name
    moves, stays = _plan(scan, names)
    stamps = []
    for move in moves:
        stat = (folder / move.source).stat()
        stamps.append((move.source, move.target, stat.st_size, stat.st_mtime_ns))
    proposal_id = f"srt_{secrets.token_hex(6)}"
    _PROPOSALS[proposal_id] = (folder, stamps)
    while len(_PROPOSALS) > MAX_PROPOSALS:
        _PROPOSALS.pop(next(iter(_PROPOSALS)))
    return SortProposal(
        folder=str(folder),
        proposal_id=proposal_id,
        book_in_folder=scan.book_in_folder,
        moves=moves,
        new_folders=_new_folders(folder, moves),
        stays=stays,
        problems=_problems(folder, moves),
        stopped_at_limit=scan.stopped_at_limit,
    )


# ---------------------------------------------------------------- the sort --
def _book_of(folder: Path, what: str) -> Ledger:
    ledger = Ledger(folder)
    if not ledger.exists():
        raise SortError(
            f"There is no book in {folder}, so the {what} cannot save its record. Create the "
            f"book in this folder first with create_book (path {folder}), then call again. "
            "No file moved.")
    return ledger


def _read_record(folder: Path) -> dict:
    path = folder / SORT_RECORD
    if not path.exists():
        return {"version": RECORD_VERSION, "sorts": []}
    try:
        record = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, ValueError) as exc:
        raise SortError(
            f"{path} cannot be read ({exc}). Restore it with the history of the book, then call "
            "again. No file moved.") from None
    if not isinstance(record, dict) or not isinstance(record.get("sorts"), list):
        raise SortError(
            f"{path} is not the record of a sort. Restore it with the history of the book, then "
            "call again. No file moved.")
    return record


def _dump(record: dict) -> str:
    return json.dumps(record, ensure_ascii=False, indent=1) + "\n"


def _rename(source: Path, target: Path) -> None:
    """Move one file in the folder, without a copy. Never replaces a file at `target`.

    On POSIX, `os.rename` replaces a target that comes between a check and the move, so the
    move makes a second name first (`os.link` fails when the target exists) and then removes
    the old name. A file system without links (for example FAT) gets the check and the
    rename. On Windows, `os.rename` itself refuses an existing target.
    """
    if os.path.lexists(target):
        raise FileExistsError(errno.EEXIST, "a file exists at the target", str(target))
    if os.name == "nt":
        os.rename(source, target)
        return
    try:
        os.link(source, target, follow_symlinks=False)
    except FileExistsError:
        raise
    except OSError:
        os.rename(source, target)  # no links on this file system
        return
    os.unlink(source)


def _remove_empty(folder: Path, folders: list[str]) -> list[str]:
    """Remove each folder of `folders` that is empty, the deepest first."""
    removed = []
    for relative in sorted(folders, key=lambda p: (-len(PurePosixPath(p).parts), p)):
        path = folder / relative
        try:
            if path.is_dir() and not path.is_symlink() and not any(path.iterdir()):
                path.rmdir()
                removed.append(relative)
        except OSError:
            continue
    return sorted(removed, key=lambda p: (p.casefold(), p))


def _problem_text(problems: list[SortProblem]) -> str:
    return " ".join(p.message for p in problems)


def _cause(exc: BaseException) -> str:
    """The cause of an error in words, without the error code (E-12, E-13)."""
    if isinstance(exc, OSError) and exc.strerror:
        return exc.strerror[0].lower() + exc.strerror[1:]
    return str(exc)


def sort(path: str, proposal_id: str) -> SortResult:
    """Do the moves of a proposal: all or nothing, with the record in the history (Q14, Q15)."""
    folder = folder_scan.check_folder(path)
    key = str(proposal_id or "").strip()
    if key not in _PROPOSALS:
        raise SortError(
            f"No proposal {key or '(empty)'} exists. A proposal lives only until the server "
            "stops. Call propose_sort again and show the user the moves. No file moved.")
    proposal_folder, stamps = _PROPOSALS[key]
    if proposal_folder != folder:
        raise SortError(
            f"Proposal {key} is for {proposal_folder}, not for {folder}. Call propose_sort for "
            f"{folder}. No file moved.")
    if not stamps:
        raise SortError(
            f"Proposal {key} has no move, so there is nothing to sort. Give the account names "
            "in propose_sort to sort the bank files. No file moved.")
    ledger = _book_of(folder, "sort")
    moves = [Move(source=s, target=t) for s, t, _size, _time in stamps]
    with ledger.write_lock():
        record = _read_record(folder)
        problems = _problems(folder, moves, {s: (size, mtime) for s, _t, size, mtime in stamps})
        if problems:
            raise SortError(
                f"The sort did not start. {_problem_text(problems)} No file moved.")
        made: list[str] = []
        done: list[Move] = []
        current = None
        try:
            for current in moves:
                for parent in _parents(current.target):
                    if not os.path.lexists(folder / parent):
                        (folder / parent).mkdir()
                        made.append(parent)
                _rename(folder / current.source, folder / current.target)
                done.append(current)
            record.setdefault("version", RECORD_VERSION)
            record["sorts"].append({
                "sorted_at": datetime.now().astimezone().isoformat(timespec="seconds"),
                "moves": [{"from": m.source, "to": m.target} for m in moves],
                "new_folders": made,
            })
            commit = ledger.commit_side_file(
                SORT_RECORD, _dump(record),
                f"Sort {len(moves)} files into folders ({SORT_RECORD})")
        except LedgerTimeoutError as exc:
            # The commit can still land. Keep the moves and the record, so that undo_sort works.
            raise SortError(
                f"The {len(moves)} files are in their new folders and {SORT_RECORD} is written, "
                f"but saving it in the history took too long ({exc}). Call history to see if the "
                "sort is saved; undo_sort takes the sort back.") from exc
        except Exception as exc:
            failed = []
            for move in reversed(done):
                try:
                    _rename(folder / move.target, folder / move.source)
                except OSError:
                    failed.append(move.target)
            _remove_empty(folder, made)
            if failed:
                raise SortError(
                    f"The sort stopped and {len(failed)} files could not go back: "
                    f"{', '.join(failed)}. Tell the user where these files are now. Cause: "
                    f"{_cause(exc)}.") from exc
            where = f" at {current.source}" if current is not None and current not in done else ""
            raise SortError(
                f"The sort stopped{where}, and the {len(done)} moves before it were taken back. "
                f"No file moved. Fix the cause, then propose again. Cause: {_cause(exc)}.") from exc
    _PROPOSALS.pop(key, None)
    return SortResult(
        folder=str(folder),
        moves=moves,
        new_folders=sorted(made, key=lambda p: (p.casefold(), p)),
        record=SORT_RECORD,
        commit=commit.commit,
    )


# ---------------------------------------------------------------- the undo --
def _inside(folder: Path, relative) -> Path | None:
    """`folder / relative` for a plain relative path inside the folder, else None.

    No part may be empty, `..` or hidden, and no folder of the path may be a symbolic link.
    """
    if not isinstance(relative, str) or not relative.strip():
        return None
    if "\\" in relative or ":" in relative or PurePosixPath(relative).is_absolute():
        return None
    parts = PurePosixPath(relative).parts
    if not parts or any(part in ("", ".", "..") or part.startswith(".") for part in parts):
        return None
    path = folder.joinpath(*parts)
    for n in range(1, len(parts)):
        if folder.joinpath(*parts[:n]).is_symlink():
            return None
    return path


def _source_place(folder: Path, relative, book: set[str]) -> Path | None:
    """The old place of a file of the record: one name at the top level, no file of the book."""
    path = _inside(folder, relative)
    if path is None or "/" in relative or relative in book:
        return None
    return path


def _target_place(folder: Path, relative) -> Path | None:
    """The place of a file after the sort: only in a folder of the sort."""
    path = _inside(folder, relative)
    if path is None or relative.split("/")[0] not in (STATEMENTS_FOLDER, DOCUMENTS_FOLDER) \
            or "/" not in relative:
        return None
    return path


def undo(path: str) -> UndoResult:
    """Move the files of the last sort back (Q14). Each file that cannot go back stays."""
    folder = folder_scan.check_folder(path)
    ledger = _book_of(folder, "undo")
    if not (folder / SORT_RECORD).exists():
        raise SortError(
            f"There is no sort to undo in {folder}: the folder has no {SORT_RECORD}. Nothing "
            "moved.")
    with ledger.write_lock():
        record = _read_record(folder)
        if not record["sorts"]:
            raise SortError(
                f"{SORT_RECORD} in {folder} lists no sort, so there is nothing to undo. Restore "
                "it with the history of the book if a sort is missing. Nothing moved.")
        last = record["sorts"][-1] if isinstance(record["sorts"][-1], dict) else {}
        book = folder_scan.book_files(folder) | {".gitignore", "main.beancount", SORT_RECORD}
        back: list[Move] = []
        kept: list[KeptFile] = []
        for move in reversed(last.get("moves") or []):
            source_text = move.get("from") if isinstance(move, dict) else None
            target_text = move.get("to") if isinstance(move, dict) else None
            here = _target_place(folder, target_text)
            there = _source_place(folder, source_text, book)
            if here is None or there is None:
                kept.append(KeptFile(path=str(target_text), source=str(source_text),
                                     reason="The record names a place that is not a place of "
                                            "the sort."))
                continue
            if not here.is_file() or here.is_symlink():
                kept.append(KeptFile(path=target_text, source=source_text,
                                     reason="The file is not at its place of the sort any more."))
                continue
            if os.path.lexists(there):
                kept.append(KeptFile(path=target_text, source=source_text,
                                     reason="A different file is at its old place."))
                continue
            if not there.parent.is_dir():
                kept.append(KeptFile(path=target_text, source=source_text,
                                     reason="The folder of its old place is not there any more."))
                continue
            try:
                _rename(here, there)
            except OSError as exc:
                kept.append(KeptFile(path=target_text, source=source_text,
                                     reason=f"The file cannot move: {_cause(exc)}."))
                continue
            back.append(Move(source=source_text, target=target_text))
        made = [p for p in (last.get("new_folders") or [])
                if isinstance(p, str) and p.split("/")[0] in (STATEMENTS_FOLDER, DOCUMENTS_FOLDER)
                and _inside(folder, p) is not None]
        removed = _remove_empty(folder, made)
        record["sorts"].pop()
        try:
            commit = ledger.commit_side_file(
                SORT_RECORD, _dump(record) if record["sorts"] else None,
                f"Undo the sort of {len(back)} files ({SORT_RECORD})")
        except Exception as exc:
            raise SortError(
                f"{len(back)} files are back at their old places, but {SORT_RECORD} still lists "
                f"the sort. Call undo_sort again: it keeps each file that is back and removes "
                f"the sort from {SORT_RECORD}. Cause: {_cause(exc)}.") from exc
    back.reverse()
    kept.reverse()
    return UndoResult(folder=str(folder), moved_back=back, kept=kept,
                      removed_folders=removed, commit=commit.commit)
