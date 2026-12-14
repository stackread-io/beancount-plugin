"""Tasks for Claude kept in the working state of a book.

The page in the browser has no model. A message of the end user on a draft
of a plan is a task that Claude runs in the chat of the Claude desktop app
(spec #134, Q2 and Q12; ADR 0011; contract I3 of spec #71). Each task is one
JSON file::

    <book>/.plugin/tasks/<id>.json

A task goes one way: ``wartet`` (stored), ``rechnet`` (Claude works on it),
``erledigt`` (done). The draft of the task shows the same step to the end
user: ``wartet``, ``rechnet``, then ``frage`` or ``vorschlag``.

``ClaudeTask`` is the contract of the file and of the tools (spec #71, Q24).
The messages of this module are UI text for the end user: German (Austria)
(CR-1, CR-5).
"""
from __future__ import annotations

import datetime
import hashlib
import json
import os
import secrets
from pathlib import Path
from typing import Literal

from pydantic import Field, ValidationError

from . import plans
from .ledger import WORKING_STATE_DIR, Ledger, LedgerError
from .plans import MAX_ANSWERS, Message, PlanDraft

TASKS_DIR = "tasks"
KINDS = ("plan",)
NAME_LENGTH = 28  # a draft gets its name from the first message; the side menu shows it
COMMAND = "/beancount:inbox"

_NOT_STORED = "Die Nachricht ist nicht gespeichert."
_QUESTION_NOT_STORED = "Die Frage ist nicht gespeichert."


# --------------------------------------------------------------- contract ----
class ClaudeTask(plans._Model):
    """A message of the end user that Claude runs in the chat."""

    id: str
    kind: Literal["plan"] = Field(description='"plan": a message on a draft of a plan.')
    draft_id: str = Field(description="The `id` of the draft that has the message.")
    text: str = Field(min_length=1, description="The message of the end user.")
    message_index: int = Field(
        ge=0, description="The position of the message in `messages` of the draft, from 0."
    )
    state: Literal["wartet", "rechnet", "erledigt"] = Field(
        description=(
            '"wartet": the task waits for Claude. "rechnet": Claude works on it. '
            '"erledigt": the task is done.'
        )
    )
    time: datetime.datetime = Field(description="When the task was stored, with the time zone.")
    prompt: str = Field(
        description="The sentence that the end user sends in the Claude desktop app to start the task."
    )


class ClaudeTasks(plans._Model):
    """The open tasks of a book."""

    tasks: list[ClaudeTask]


class WorkingStateVersion(plans._Model):
    """The version of the working state of a book: drafts and tasks."""

    has_book: bool = Field(description="False: no book exists at the location.")
    version: str = Field(
        description="Changes with each change of a draft or a task. Empty without a book."
    )


# ------------------------------------------------------------------ store ----
def tasks_dir(ledger: Ledger) -> Path:
    return ledger.root / WORKING_STATE_DIR / TASKS_DIR


def _path(ledger: Ledger, task_id: str) -> Path:
    # The ID becomes a file name: refuse everything that could leave the folder.
    if not plans._ID_RE.match(task_id or ""):
        raise _no_task(task_id)
    return tasks_dir(ledger) / f"{task_id}.json"


def _no_task(task_id: str) -> LedgerError:
    return LedgerError(
        f"Das Haushaltsbuch hat keine Aufgabe mit der Kennung „{task_id}“. "
        "Lies die Liste der Aufgaben und verwende eine Kennung aus der Liste."
    )


def _read(path: Path) -> ClaudeTask:
    try:
        task = ClaudeTask.model_validate_json(path.read_text(encoding="utf-8"))
        # The file name is the ID, as for a draft.
        if task.id != path.stem:
            raise ValueError("the id is not the file name")
        return task
    except (ValidationError, ValueError) as exc:
        raise LedgerError(
            f"Die Datei {path} ist keine lesbare Aufgabe. "
            "Stell die Datei aus einer Sicherung wieder her oder lösch sie."
        ) from exc


def _write(path: Path, task: ClaudeTask) -> None:
    """Replace the file in one step, so a stopped write leaves the old task."""
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_name(f".{path.name}.tmp")
    try:
        with open(tmp, "w", encoding="utf-8") as fh:
            fh.write(json.dumps(task.model_dump(mode="json"), ensure_ascii=False, indent=1) + "\n")
            fh.flush()
            os.fsync(fh.fileno())
        os.replace(tmp, path)
    finally:
        tmp.unlink(missing_ok=True)


def _get(ledger: Ledger, task_id: str) -> ClaudeTask:
    path = _path(ledger, task_id.strip())
    if not path.exists():
        raise _no_task(task_id)
    return _read(path)


def _new_id(ledger: Ledger) -> str:
    while True:
        task_id = secrets.token_hex(4)
        if not _path(ledger, task_id).exists():
            return task_id


def _draft_or_none(ledger: Ledger, draft_id: str) -> PlanDraft | None:
    """The draft of a task. None: the end user deleted the draft after the message."""
    path = plans._path(ledger, draft_id)
    return plans._read(path) if path.exists() else None


def draft_name(text: str) -> str:
    """The name of a new draft: the start of its first message, cut with "…" (L-8)."""
    line = " ".join(text.split())
    return line if len(line) <= NAME_LENGTH else f"{line[:NAME_LENGTH - 1].rstrip()}…"


def prompt_for(draft: PlanDraft) -> str:
    """The sentence for the Claude desktop app: it names the draft and the command (L-22)."""
    return (
        f"Bearbeite im Haushaltsbuch die offene Nachricht zum Entwurf „{draft.name}“ "
        f"mit `{COMMAND}`."
    )


# ------------------------------------------------------------------ tasks ----
def request_task(
    ledger: Ledger,
    kind: str,
    text: str,
    draft_id: str = "",
    *,
    now: datetime.datetime | None = None,
) -> ClaudeTask:
    """Store a message of the end user as a task for Claude.

    Without ``draft_id``: on a new draft, with a name from the message. With
    it: on that draft. The draft gets the message and the state ``wartet``.
    """
    kind, text, draft_id = kind.strip(), text.strip(), draft_id.strip()
    if kind not in KINDS:
        raise LedgerError(
            f"{_NOT_STORED} Die Art „{kind}“ gibt es nicht. Verwende die Art „plan“."
        )
    if not text:
        raise LedgerError(f"{_NOT_STORED} Der Text fehlt. Schreib dein Ziel oder deine Antwort.")
    if draft_id:
        plans.get_draft(ledger, draft_id)  # refuse an unknown draft before the book changes

    # Outside the lock below: the lock of a book is not reentrant.
    ledger.ignore_working_state()
    # The time of a task keeps its microseconds: the list of the open tasks is
    # in the order of the messages, also for 2 messages in the same second.
    time = now or datetime.datetime.now().astimezone()
    with ledger.write_lock():
        if draft_id:
            draft = plans.get_draft(ledger, draft_id)
        else:
            draft = PlanDraft(id=plans._new_id(ledger), name=draft_name(text), state="wartet")
        draft.messages.append(
            Message(author="du", time=time.replace(microsecond=0), text=text)
        )
        draft.state = "wartet"
        task = ClaudeTask(
            id=_new_id(ledger), kind="plan", draft_id=draft.id, text=text,
            message_index=len(draft.messages) - 1,
            state="wartet", time=time, prompt=prompt_for(draft),
        )
        # The draft first: a stopped call leaves a message without a task, and
        # the end user can send it again. A task without its message would run
        # on a chat that does not show it.
        plans._write(plans._path(ledger, draft.id), draft)
        _write(_path(ledger, task.id), task)
    return task


def list_tasks(ledger: Ledger) -> ClaudeTasks:
    """The open tasks of the book, the oldest first.

    A task is open until it is done. A task of a deleted draft is not open:
    nobody waits for its answer.
    """
    folder = tasks_dir(ledger)
    tasks = [_read(path) for path in sorted(folder.glob("*.json"))] if folder.is_dir() else []
    open_tasks = [
        task for task in tasks
        if task.state != "erledigt" and plans._path(ledger, task.draft_id).exists()
    ]
    return ClaudeTasks(tasks=sorted(open_tasks, key=lambda t: (t.time, t.id)))


def start_task(ledger: Ledger, task_id: str) -> ClaudeTask:
    """Set a task to running and its draft to ``rechnet``.

    A task that already runs starts again: a chat that stopped can go on.
    A draft that already has the answer to the task keeps its state.
    """
    with ledger.write_lock():
        task = _get(ledger, task_id)
        if task.state == "erledigt":
            raise _done(task)
        draft = plans.get_draft(ledger, task.draft_id)
        if draft.state != "rechnet" and not _answered(task, draft):
            draft.state = "rechnet"
            plans._write(plans._path(ledger, draft.id), draft)
        if task.state != "rechnet":
            task.state = "rechnet"
            _write(_path(ledger, task.id), task)
    return task


def complete_task(ledger: Ledger, task_id: str) -> str:
    """End a task. A task is done one time: a second call is refused."""
    with ledger.write_lock():
        task = _get(ledger, task_id)
        if task.state == "erledigt":
            raise _done(task)
        draft = _draft_or_none(ledger, task.draft_id)
        if draft is not None and not _answered(task, draft):
            # Without an answer the page would show "Wartet auf Claude" or
            # "Claude antwortet…" for ever.
            raise LedgerError(
                f"Die Aufgabe {task.id} ist nicht erledigt. Der Entwurf „{draft.name}“ hat noch "
                "keine Antwort. Stell zuerst eine Frage mit ask_plan_question oder speicher "
                "einen Vorschlag mit save_plan_proposal."
            )
        task.state = "erledigt"
        _write(_path(ledger, task.id), task)
    name = f" zum Entwurf „{draft.name}“" if draft is not None else ""
    return f"Aufgabe {task.id}{name} erledigt."


def _answered(task: ClaudeTask, draft: PlanDraft) -> bool:
    """True: the chat has a message of Claude after the message of ``task``."""
    return any(m.author == "claude" for m in draft.messages[task.message_index + 1:])


def forget_draft(ledger: Ledger, draft_id: str) -> None:
    """Delete each task of a deleted draft. Nobody waits for its answer."""
    folder = tasks_dir(ledger)
    if not folder.is_dir():
        return
    with ledger.write_lock():
        for path in sorted(folder.glob("*.json")):
            if _read(path).draft_id == draft_id:
                path.unlink()


def _done(task: ClaudeTask) -> LedgerError:
    return LedgerError(
        f"Die Aufgabe {task.id} ist schon erledigt. Eine Aufgabe wird nur 1-mal erledigt. "
        "Lies die Liste der offenen Aufgaben."
    )


# --------------------------------------------------------------- question ----
def ask_question(
    ledger: Ledger,
    draft_id: str,
    text: str,
    answers: list[str] | None = None,
    *,
    now: datetime.datetime | None = None,
) -> str:
    """Store a question of Claude on a draft and set the state ``frage`` (V-16)."""
    text = text.strip()
    answers = [answer.strip() for answer in answers or []]
    if not text:
        raise LedgerError(f"{_QUESTION_NOT_STORED} Der Text fehlt. Schreib 1 Frage.")
    if len(answers) > MAX_ANSWERS:
        raise LedgerError(
            f"{_QUESTION_NOT_STORED} Sie hat {len(answers)} Antworten. Eine Frage hat höchstens "
            f"{MAX_ANSWERS} Antworten. Fass Antworten zusammen oder stell 2 Fragen nacheinander."
        )
    if not all(answers):
        raise LedgerError(
            f"{_QUESTION_NOT_STORED} Eine Antwort ist leer. Gib jeder Antwort einen Text."
        )
    with ledger.write_lock():
        draft = plans.get_draft(ledger, draft_id)
        draft.messages.append(
            Message(author="claude", time=now or plans._now(), text=text, answers=answers or None)
        )
        draft.state = "frage"
        plans._write(plans._path(ledger, draft.id), draft)
    return (
        f"Frage im Entwurf „{draft.name}“ gespeichert. "
        "Die Antwort kommt als neue Aufgabe."
    )


# ---------------------------------------------------------------- version ----
def working_state_version(ledger: Ledger) -> str:
    """A value that changes with each change of a file of the working state.

    Each write of a draft or a task replaces its file, so the file gets a new
    inode and a new time. The value reads no file content: a page can ask for
    it at a short interval (the model of ``book_version``, spec #71, Q20).
    """
    folder = ledger.root / WORKING_STATE_DIR
    digest = hashlib.sha256()
    if folder.is_dir():
        for path in sorted(folder.rglob("*")):
            # A name with a dot at the start is the temporary file of a write.
            if path.name.startswith(".") or not path.is_file():
                continue
            try:
                stat = path.stat()
            except FileNotFoundError:  # deleted between the list and the read
                continue
            relative = path.relative_to(folder).as_posix()
            digest.update(f"{relative}\0{stat.st_ino}\0{stat.st_mtime_ns}\0{stat.st_size}\n".encode())
    return digest.hexdigest()[:16]
