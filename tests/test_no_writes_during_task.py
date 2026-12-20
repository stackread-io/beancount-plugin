"""The tools that change the book refuse while a task of the page runs (ticket #436)."""
from __future__ import annotations

import asyncio
import json
import os
import time

import pytest
from mcp.server.fastmcp.exceptions import ToolError

from beancount_mcp import tasks
from beancount_mcp.ledger import Ledger
from beancount_mcp.proposals import store_root

import gitbook
from test_plan_drafts import OPEN, TRANSACTIONS, proposal

GOAL = "Ich will in 2 Jahren schuldenfrei sein."
NEW = '2026-12-01 * "Bäckerei"\n  Expenses:Lebensmittel   4.20 EUR\n  Assets:Giro'

# Each write tool that works while a task runs, with the reason. A new write
# tool goes either here or gets the mark @_book_write in server.py.
ALLOWED_DURING_TASK = {
    # The settings in ~/.beancount/config.json, outside each book.
    "set_book_location": "settings",
    "set_user_name": "settings",
    # A new book in a new or empty directory, not the book of the task.
    "create_book": "new book",
    "create_demo_book": "new book",
    # A statement or a receipt is stored beside the book, not in its files.
    "propose_transactions": "stored beside the book",
    "stage_receipt": "stored beside the book",
    # The working state (.plugin/): the tools of the task and the page.
    "request_claude_task": "working state",
    "start_claude_task": "working state",
    "complete_claude_task": "working state",
    "ask_plan_question": "working state",
    "save_plan_proposal": "working state",
    # The page ends a task when it deletes its draft.
    "delete_plan_draft": "working state",
    # It changes the book, but the skill debt-plan calls it during a task: after
    # the user confirmed its preview on the page (plugin/commands/inbox.md).
    "set_debt_data": "own check: only a preview from before the task",
}


@pytest.fixture
def root(book, isolated_home):
    assert book.open_accounts(OPEN).startswith("Committed")
    assert book.add_transactions(TRANSACTIONS).startswith("Committed")
    return isolated_home / ".beancount" / "main"


@pytest.fixture
def ledger(root):
    return Ledger(root)


def call(server, name: str, arguments: dict):
    return asyncio.run(server.mcp.call_tool(name, arguments))


def running(ledger) -> tasks.ClaudeTask:
    task = tasks.request_task(ledger, "plan", GOAL)
    return tasks.start_task(ledger, task.id)


def test_a_running_task_refuses_add_transactions_and_the_book_does_not_change(
    book, root, ledger
):
    task = running(ledger)
    head = gitbook.head(root)
    main = (root / "main.beancount").read_text(encoding="utf-8")

    with pytest.raises(ToolError) as error:
        call(book, "add_transactions", {"beancount_text": NEW})

    message = str(error.value).split(": ", 1)[1]  # after "Error executing tool …: "
    assert message.startswith("The book did not change. A task of the page \"Haushaltsbuch\" runs")
    assert task.id in message and "complete_claude_task" in message
    assert "delete the draft" in message
    assert gitbook.head(root) == head
    assert (root / "main.beancount").read_text(encoding="utf-8") == main
    assert gitbook.is_clean(root)


def test_the_tools_of_the_task_work_while_it_runs(book, ledger):
    task = running(ledger)
    call(book, "save_plan_proposal", {
        "proposal": proposal(), "answer": "Der Vorschlag.", "draft_id": task.draft_id,
    })
    call(book, "complete_claude_task", {"task_id": task.id})
    assert tasks.running_task(ledger) is None


def test_a_finished_task_or_no_task_does_not_stop_a_write(book, root, ledger):
    assert book.add_transactions(NEW).startswith("Committed")  # no task

    task = tasks.request_task(ledger, "plan", GOAL)
    assert book.add_transactions(NEW).startswith("Committed")  # the task waits

    tasks.start_task(ledger, task.id)
    tasks.ask_question(ledger, task.draft_id, "Wie viel?")
    tasks.complete_task(ledger, task.id)
    assert book.add_transactions(NEW).startswith("Committed")  # the task is done


def test_a_task_whose_draft_the_page_deleted_does_not_stop_a_write(book, ledger):
    task = running(ledger)
    call(book, "delete_plan_draft", {"draft_id": task.draft_id})
    assert book.add_transactions(NEW).startswith("Committed")


def test_a_task_after_the_time_limit_does_not_stop_a_write(book, root, ledger):
    task = running(ledger)
    path = root / ".plugin" / "tasks" / f"{task.id}.json"
    start = time.time() - tasks.RUN_LIMIT.total_seconds() - 1
    os.utime(path, (start, start))
    assert tasks.running_task(ledger) is None
    assert book.add_transactions(NEW).startswith("Committed")


def test_a_task_before_the_time_limit_stops_a_write(ledger):
    task = running(ledger)
    soon = time.time() + tasks.RUN_LIMIT.total_seconds() - 60
    assert tasks.running_task(ledger, now=soon)[0].id == task.id


def test_the_tool_of_the_page_refuses_in_german(book, ledger):
    task = running(ledger)
    with pytest.raises(ToolError) as error:
        call(book, "approve_plan", {"draft_id": task.draft_id})
    assert str(error.value).split(": ", 1)[1].startswith("Das Haushaltsbuch hat sich nicht geändert.")
    assert "Entwurf „Ich will in 2 Jahren schuld…“" in str(error.value)


def test_each_write_tool_that_changes_the_book_refuses_during_a_task(book):
    tools = book.mcp._tool_manager.list_tools()
    writes = {tool.name: tool for tool in tools if not tool.annotations.readOnlyHint}
    unmarked = sorted(
        name for name, tool in writes.items()
        if not getattr(tool.fn, "refuses_during_task", False) and name not in ALLOWED_DURING_TASK
    )
    assert unmarked == [], (
        f"Write tools without a check for a running task: {unmarked}. Put @_book_write() "
        "under @mcp.tool, or add the tool with its reason to ALLOWED_DURING_TASK."
    )
    assert set(ALLOWED_DURING_TASK) <= set(writes)  # no old name stays on the list
    for name in ALLOWED_DURING_TASK:
        assert not getattr(writes[name].fn, "refuses_during_task", False), name
    for name in ("add_transactions", "open_accounts", "add_directives", "commit_proposal",
                 "revert", "add_rule", "remove_rule", "approve_plan", "sort_files", "undo_sort"):
        assert writes[name].fn.refuses_during_task is True, name


def test_each_tool_of_the_page_that_changes_the_book_refuses_during_a_task(book):
    for tool in book.HTTP_WRITE_TOOLS:
        if tool.__name__ not in ALLOWED_DURING_TASK:
            assert getattr(tool, "refuses_during_task", False), tool.__name__


# ---- set_debt_data: the step "Werte speichern" of the skill debt-plan --------
def preview_of_debt(server, rate: str = "4,5") -> str:
    _content, result = call(server, "set_debt_data", {
        "account": "Liabilities:Kredit", "interest_rate": rate, "minimum_payment": "150",
    })
    return json_of(result)["proposal_id"]


def json_of(result: dict) -> dict:
    return json.loads(result["result"])


def back_in_time(root, seconds: float = 10) -> None:
    """Make each stored preview older, as a preview of an earlier task is."""
    then = time.time() - seconds
    for path in (store_root(root) / "debt-data").glob("dbt_*.json"):
        os.utime(path, (then, then))


def test_a_preview_from_before_the_task_is_written_during_the_task(book, root, ledger):
    proposal_id = preview_of_debt(book)
    back_in_time(root)
    running(ledger)
    _content, result = call(book, "set_debt_data", {"proposal_id": proposal_id})
    assert json_of(result)["written"] is True


def test_the_same_values_again_in_the_task_are_written(book, root, ledger):
    preview_of_debt(book)
    back_in_time(root)
    running(ledger)
    again = preview_of_debt(book)  # the skill lost the proposal_id and asks again
    _content, result = call(book, "set_debt_data", {"proposal_id": again})
    assert json_of(result)["written"] is True


def test_a_preview_only_from_the_task_is_refused_and_the_book_does_not_change(
    book, root, ledger
):
    preview_of_debt(book, rate="3")
    back_in_time(root)
    running(ledger)
    new = preview_of_debt(book, rate="9")  # other values than the confirmed preview
    head = gitbook.head(root)
    with pytest.raises(ToolError, match="Das Plugin hat nichts geschrieben. Claude bearbeitet"):
        call(book, "set_debt_data", {"proposal_id": new})
    assert gitbook.head(root) == head
    assert gitbook.is_clean(root)
