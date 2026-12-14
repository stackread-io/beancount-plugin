"""Tasks for Claude in the working state of a book: request_claude_task,
list_claude_tasks, start_claude_task, complete_claude_task, ask_plan_question,
working_state_version, and the command /beancount:inbox (ticket #187)."""
from __future__ import annotations

import asyncio
import datetime
import json
from pathlib import Path

import pytest

from beancount_mcp import plans, tasks
from beancount_mcp.ledger import Ledger, LedgerError

import gitbook
from test_plan_drafts import OPEN, TODAY, TRANSACTIONS, proposal

GOAL = "Ich will in 2 Jahren schuldenfrei sein."
QUESTION = "Wie viel kannst du pro Monat zusätzlich zahlen?"
ANSWERS = ["200,00 € (empfohlen)", "100,00 €", "300,00 €"]
COMMAND = Path(__file__).resolve().parents[1] / "plugin" / "commands" / "inbox.md"


@pytest.fixture
def root(book, isolated_home):
    assert book.open_accounts(OPEN).startswith("Committed")
    assert book.add_transactions(TRANSACTIONS).startswith("Committed")
    return isolated_home / ".beancount" / "main"


@pytest.fixture
def ledger(root):
    return Ledger(root)


def refused(call, *args, **kwargs) -> str:
    with pytest.raises(LedgerError) as error:
        call(*args, **kwargs)
    return str(error.value)


# ---- a first message --------------------------------------------------------
def test_a_first_message_makes_a_draft_and_one_task_and_the_book_does_not_change(ledger, root):
    head = gitbook.head(root)
    task = tasks.request_task(ledger, "plan", GOAL)

    (draft,) = plans.list_drafts(ledger).drafts
    assert draft.state == "wartet"
    assert [(m.author, m.text) for m in draft.messages] == [("du", GOAL)]
    assert draft.proposal is None
    assert tasks.list_tasks(ledger).tasks == [task]
    assert (task.kind, task.draft_id, task.text, task.state) == ("plan", draft.id, GOAL, "wartet")
    assert (root / ".plugin" / "tasks" / f"{task.id}.json").exists()
    assert gitbook.is_clean(root)  # `git status` shows no change
    assert gitbook.head(root) == head


def test_the_prompt_names_the_draft_and_the_command(ledger):
    task = tasks.request_task(ledger, "plan", GOAL)
    assert task.prompt == (
        "Bearbeite im Haushaltsbuch die offene Nachricht zum Entwurf "
        "„Ich will in 2 Jahren schuld…“ mit `/beancount:inbox`."
    )


def test_the_link_with_the_longest_prompt_is_shorter_than_the_limit_of_the_app(ledger):
    """REF-M3: the Claude desktop app cuts the text of a link at about 14,000 characters."""
    from urllib.parse import quote
    # The longest name, of characters that need the most bytes in a URL.
    task = tasks.request_task(ledger, "plan", "€" * 500)
    name = plans.get_draft(ledger, task.draft_id).name
    assert len(name) == tasks.NAME_LENGTH and name in task.prompt
    link = "claude://claude.ai/new?q=" + quote(task.prompt, safe="")
    assert len(link) < 14000



@pytest.mark.parametrize("text, name", [
    ("Urlaub im Sommer 2027", "Urlaub im Sommer 2027"),
    ("  Ich will\nsparen.  ", "Ich will sparen."),
    ("Ich will in 2 Jahren schuldenfrei sein.", "Ich will in 2 Jahren schuld…"),
])
def test_a_new_draft_gets_its_name_from_the_message(text, name):
    assert tasks.draft_name(text) == name
    assert len(name) <= tasks.NAME_LENGTH


def test_the_file_of_a_task_is_the_model(ledger, root):
    task = tasks.request_task(ledger, "plan", GOAL)
    stored = json.loads((root / ".plugin" / "tasks" / f"{task.id}.json").read_text("utf-8"))
    assert tasks.ClaudeTask.model_validate(stored) == task
    assert not list((root / ".plugin" / "tasks").glob(".*"))  # no temporary file stays


def test_a_message_on_an_existing_draft_keeps_the_chat(ledger):
    first = tasks.request_task(ledger, "plan", GOAL)
    tasks.start_task(ledger, first.id)
    tasks.ask_question(ledger, first.draft_id, QUESTION, ANSWERS)
    second = tasks.request_task(ledger, "plan", "200,00 €", first.draft_id)

    (draft,) = plans.list_drafts(ledger).drafts
    assert second.draft_id == first.draft_id
    assert draft.state == "wartet"
    assert [(m.author, m.text) for m in draft.messages] == [
        ("du", GOAL), ("claude", QUESTION), ("du", "200,00 €"),
    ]
    assert [t.id for t in tasks.list_tasks(ledger).tasks] == [first.id, second.id]


@pytest.mark.parametrize("kind, text, draft_id, part", [
    ("report", GOAL, "", "Die Art „report“ gibt es nicht."),
    ("plan", "   ", "", "Der Text fehlt."),
    ("plan", GOAL, "nichtda", "keinen Entwurf mit der Kennung „nichtda“"),
    ("plan", GOAL, "../x", "keinen Entwurf mit der Kennung „../x“"),
])
def test_a_wrong_message_is_refused_and_stores_nothing(ledger, root, kind, text, draft_id, part):
    message = refused(tasks.request_task, ledger, kind, text, draft_id)
    assert part in message
    assert not (root / ".plugin").exists()
    assert tasks.list_tasks(ledger).tasks == []


# ---- start, question, complete ----------------------------------------------
def test_start_sets_the_draft_to_rechnet_and_a_question_sets_it_to_frage(ledger):
    task = tasks.request_task(ledger, "plan", GOAL)

    started = tasks.start_task(ledger, task.id)
    assert started.state == "rechnet"
    assert plans.get_draft(ledger, task.draft_id).state == "rechnet"
    assert [t.state for t in tasks.list_tasks(ledger).tasks] == ["rechnet"]  # still open

    message = tasks.ask_question(ledger, task.draft_id, QUESTION, ANSWERS)
    draft = plans.get_draft(ledger, task.draft_id)
    assert draft.state == "frage"
    assert (draft.messages[-1].author, draft.messages[-1].text) == ("claude", QUESTION)
    assert draft.messages[-1].answers == ANSWERS  # the recommended answer stays first
    assert message == (
        "Frage im Entwurf „Ich will in 2 Jahren schuld…“ gespeichert. "
        "Die Antwort kommt als neue Aufgabe."
    )


def test_a_question_with_4_answers_is_refused_with_the_limit(ledger):
    task = tasks.request_task(ledger, "plan", GOAL)
    before = plans.get_draft(ledger, task.draft_id)

    message = refused(tasks.ask_question, ledger, task.draft_id, QUESTION, [*ANSWERS, "400,00 €"])
    assert message == (
        "Die Frage ist nicht gespeichert. Sie hat 4 Antworten. Eine Frage hat höchstens "
        "3 Antworten. Fass Antworten zusammen oder stell 2 Fragen nacheinander."
    )
    assert plans.get_draft(ledger, task.draft_id) == before


def test_a_question_without_answers_asks_for_a_free_text(ledger):
    task = tasks.request_task(ledger, "plan", GOAL)
    tasks.ask_question(ledger, task.draft_id, "Wie hoch ist der Zinssatz des Kredits?")
    assert plans.get_draft(ledger, task.draft_id).messages[-1].answers is None


@pytest.mark.parametrize("text, answers, part", [
    ("  ", ANSWERS, "Der Text fehlt."),
    (QUESTION, ["200,00 €", " "], "Eine Antwort ist leer."),
])
def test_a_question_with_an_empty_part_is_refused(ledger, text, answers, part):
    task = tasks.request_task(ledger, "plan", GOAL)
    assert part in refused(tasks.ask_question, ledger, task.draft_id, text, answers)
    assert plans.get_draft(ledger, task.draft_id).state == "wartet"


def test_a_question_on_an_unknown_draft_is_refused(ledger):
    assert "keinen Entwurf mit der Kennung „nichtda“" in refused(
        tasks.ask_question, ledger, "nichtda", QUESTION, ANSWERS
    )


def test_a_task_is_done_one_time(ledger):
    task = tasks.request_task(ledger, "plan", GOAL)
    tasks.start_task(ledger, task.id)
    tasks.ask_question(ledger, task.draft_id, QUESTION, ANSWERS)

    assert tasks.complete_task(ledger, task.id) == (
        f"Aufgabe {task.id} zum Entwurf „Ich will in 2 Jahren schuld…“ erledigt."
    )
    assert tasks.list_tasks(ledger).tasks == []
    assert plans.get_draft(ledger, task.draft_id).state == "frage"  # the answer stays

    message = refused(tasks.complete_task, ledger, task.id)
    assert message.startswith(f"Die Aufgabe {task.id} ist schon erledigt.")
    assert f"Die Aufgabe {task.id} ist schon erledigt." in refused(tasks.start_task, ledger, task.id)


def test_a_task_without_an_answer_is_not_completed(ledger):
    task = tasks.request_task(ledger, "plan", GOAL)
    tasks.start_task(ledger, task.id)

    message = refused(tasks.complete_task, ledger, task.id)
    assert "hat noch keine Antwort" in message
    assert "ask_plan_question" in message and "save_plan_proposal" in message
    assert [t.state for t in tasks.list_tasks(ledger).tasks] == ["rechnet"]


def test_each_task_needs_an_answer_after_its_own_message(ledger):
    first = tasks.request_task(ledger, "plan", GOAL)
    assert "hat noch keine Antwort" in refused(tasks.complete_task, ledger, first.id)  # not started
    second = tasks.request_task(ledger, "plan", "Bis Dezember 2028.", first.draft_id)
    assert (first.message_index, second.message_index) == (0, 1)

    tasks.start_task(ledger, first.id)
    # A second open task is no answer to the first one.
    assert "hat noch keine Antwort" in refused(tasks.complete_task, ledger, first.id)
    tasks.ask_question(ledger, first.draft_id, QUESTION, ANSWERS)
    tasks.complete_task(ledger, first.id)
    tasks.complete_task(ledger, second.id)  # one answer after 2 messages answers both

    third = tasks.request_task(ledger, "plan", "200,00 €", first.draft_id)
    assert "hat noch keine Antwort" in refused(tasks.complete_task, ledger, third.id)
    assert [t.id for t in tasks.list_tasks(ledger).tasks] == [third.id]


def test_a_chat_that_stopped_after_the_answer_goes_on_without_a_second_answer(ledger):
    task = tasks.request_task(ledger, "plan", GOAL)
    tasks.start_task(ledger, task.id)
    tasks.ask_question(ledger, task.draft_id, QUESTION, ANSWERS)

    # The chat stopped before complete_task. /beancount:inbox runs again.
    assert tasks.start_task(ledger, task.id).state == "rechnet"
    draft = plans.get_draft(ledger, task.draft_id)
    assert draft.state == "frage" and len(draft.messages) == 2  # the question stays
    tasks.complete_task(ledger, task.id)
    assert tasks.list_tasks(ledger).tasks == []


def test_delete_of_a_draft_deletes_its_tasks(book, ledger, root):
    task = tasks.request_task(ledger, "plan", GOAL)
    other = tasks.request_task(ledger, "plan", "Urlaub im Sommer 2027")

    asyncio.run(book.mcp.call_tool("delete_plan_draft", {"draft_id": task.draft_id}))
    assert [p.stem for p in (root / ".plugin" / "tasks").glob("*.json")] == [other.id]


def test_a_proposal_answers_a_task(ledger):
    task = tasks.request_task(ledger, "plan", GOAL)
    tasks.start_task(ledger, task.id)
    plans.save_proposal(ledger, proposal(), "Der Vorschlag.", task.draft_id, today=TODAY)

    tasks.complete_task(ledger, task.id)
    draft = plans.get_draft(ledger, task.draft_id)
    assert draft.state == "vorschlag"
    assert [m.author for m in draft.messages] == ["du", "claude"]


def test_a_started_task_starts_again(ledger):
    task = tasks.request_task(ledger, "plan", GOAL)
    tasks.start_task(ledger, task.id)
    version = tasks.working_state_version(ledger)

    assert tasks.start_task(ledger, task.id).state == "rechnet"
    assert tasks.working_state_version(ledger) == version  # nothing changed


@pytest.mark.parametrize("task_id", ["nichtda", "../../main", ""])
def test_an_unknown_task_is_refused_with_its_id(ledger, task_id):
    for call in (tasks.start_task, tasks.complete_task):
        message = refused(call, ledger, task_id)
        assert f"keine Aufgabe mit der Kennung „{task_id}“" in message
        assert "Lies die Liste der Aufgaben" in message


def test_the_task_of_a_deleted_draft_is_not_open(ledger):
    task = tasks.request_task(ledger, "plan", GOAL)
    other = tasks.request_task(ledger, "plan", "Urlaub im Sommer 2027")
    plans.delete_draft(ledger, task.draft_id)

    assert [t.id for t in tasks.list_tasks(ledger).tasks] == [other.id]
    assert "keinen Entwurf" in refused(tasks.start_task, ledger, task.id)
    assert tasks.complete_task(ledger, task.id) == f"Aufgabe {task.id} erledigt."


def test_the_open_tasks_are_in_the_order_of_their_times(ledger):
    late = datetime.datetime(2026, 12, 13, 10, 5, tzinfo=datetime.timezone.utc)
    early = datetime.datetime(2026, 12, 13, 10, 2, tzinfo=datetime.timezone.utc)
    second = tasks.request_task(ledger, "plan", "Urlaub im Sommer 2027", now=late)
    first = tasks.request_task(ledger, "plan", GOAL, now=early)
    assert [t.id for t in tasks.list_tasks(ledger).tasks] == [first.id, second.id]


def test_a_file_that_is_not_a_task_is_refused(ledger, root):
    task = tasks.request_task(ledger, "plan", GOAL)
    path = root / ".plugin" / "tasks" / f"{task.id}.json"
    path.with_name("kopie.json").write_text(path.read_text("utf-8"), encoding="utf-8")
    assert "ist keine lesbare Aufgabe" in refused(tasks.list_tasks, ledger)


def test_a_book_from_before_gets_the_ignore_rule_in_one_commit_of_its_own(ledger, root):
    gitignore = root / ".gitignore"
    gitignore.write_text(gitignore.read_text().replace(".plugin/\n", ""))
    ledger._commit("Remove the ignore rule", [".gitignore"])
    commits = len(gitbook.subjects(root))

    tasks.request_task(ledger, "plan", GOAL)
    assert gitbook.subjects(root)[0] == "Ignore the working state of the plugin (.plugin/)"
    assert len(gitbook.subjects(root)) == commits + 1
    assert gitbook.is_clean(root)


# ---- the version of the working state ---------------------------------------
def test_the_version_changes_after_each_write_and_not_after_a_read(ledger, root):
    seen = [tasks.working_state_version(ledger)]

    def changed() -> bool:
        seen.append(tasks.working_state_version(ledger))
        return seen[-1] != seen[-2] and len(set(seen)) == len(seen)

    task = tasks.request_task(ledger, "plan", GOAL)
    assert changed()
    tasks.start_task(ledger, task.id)
    assert changed()
    tasks.ask_question(ledger, task.draft_id, QUESTION, ANSWERS)
    assert changed()
    second = tasks.request_task(ledger, "plan", "200,00 €", task.draft_id)
    assert changed()
    tasks.complete_task(ledger, task.id)
    assert changed()
    tasks.start_task(ledger, second.id)
    assert changed()
    plans.save_proposal(ledger, proposal(), "Der Vorschlag.", task.draft_id, today=TODAY)
    assert changed()  # a tool of the drafts changes the value too
    tasks.complete_task(ledger, second.id)
    assert changed()

    version = seen[-1]
    tasks.list_tasks(ledger)
    plans.list_drafts(ledger)
    plans.get_draft(ledger, task.draft_id)
    assert tasks.working_state_version(ledger) == version
    refused(tasks.complete_task, ledger, task.id)  # a refused call changes nothing
    refused(tasks.ask_question, ledger, task.draft_id, QUESTION, [*ANSWERS, "400,00 €"])
    assert tasks.working_state_version(ledger) == version
    assert gitbook.is_clean(root)


def test_a_change_of_the_book_does_not_change_the_version(book, ledger):
    tasks.request_task(ledger, "plan", GOAL)
    version = tasks.working_state_version(ledger)
    assert book.add_transactions(
        '2026-12-02 * "Miete"\n  Expenses:Wohnen:Miete  950.00 EUR\n  Assets:Giro'
    ).startswith("Committed")
    assert tasks.working_state_version(ledger) == version


def test_a_book_without_a_working_state_has_a_version(ledger, root):
    assert not (root / ".plugin").exists()
    assert tasks.working_state_version(ledger) == tasks.working_state_version(ledger) != ""


# ---- the tools --------------------------------------------------------------
def test_the_path_of_the_end_user_with_the_tools(book, root):
    def call(tool, **arguments):
        return asyncio.run(book.mcp.call_tool(tool, arguments))[1]

    def version() -> str:
        state = call("working_state_version")
        assert state["has_book"] is True
        return state["version"]

    head, versions = gitbook.head(root), [version()]

    first = call("request_claude_task", kind="plan", text=GOAL)
    versions.append(version())
    assert first["state"] == "wartet" and "`/beancount:inbox`" in first["prompt"]
    assert call("list_claude_tasks") == {"tasks": [first]}
    assert version() == versions[-1]  # a read tool does not change the value

    assert call("start_claude_task", task_id=first["id"])["state"] == "rechnet"
    versions.append(version())
    assert call("get_plan_draft", draft_id=first["draft_id"])["state"] == "rechnet"

    asked = call("ask_plan_question", draft_id=first["draft_id"], text=QUESTION, answers=ANSWERS)
    versions.append(version())
    assert asked["result"].startswith("Frage im Entwurf")
    draft = call("get_plan_draft", draft_id=first["draft_id"])
    assert draft["state"] == "frage" and draft["messages"][-1]["answers"] == ANSWERS

    second = call("request_claude_task", kind="plan", text="200,00 €", draft_id=first["draft_id"])
    versions.append(version())
    assert [t["id"] for t in call("list_claude_tasks")["tasks"]] == [first["id"], second["id"]]

    assert call("complete_claude_task", task_id=first["id"])["result"].startswith("Aufgabe")
    versions.append(version())
    call("start_claude_task", task_id=second["id"])
    versions.append(version())
    call("ask_plan_question", draft_id=first["draft_id"], text="Bis wann willst du schuldenfrei sein?")
    versions.append(version())
    assert call("complete_claude_task", task_id=second["id"])["result"].startswith("Aufgabe")
    versions.append(version())
    assert call("list_claude_tasks") == {"tasks": []}

    assert len(set(versions)) == len(versions)  # each write tool changed the value
    assert gitbook.is_clean(root) and gitbook.head(root) == head


def test_the_tool_refuses_a_question_with_4_answers(book, root):
    from mcp.server.fastmcp.exceptions import ToolError

    task = asyncio.run(book.mcp.call_tool("request_claude_task", {"kind": "plan", "text": GOAL}))[1]
    with pytest.raises(ToolError, match="höchstens 3 Antworten"):
        asyncio.run(book.mcp.call_tool(
            "ask_plan_question",
            {"draft_id": task["draft_id"], "text": QUESTION, "answers": [*ANSWERS, "400,00 €"]},
        ))


def test_the_version_tool_answers_without_a_book(server, isolated_home):
    _content, state = asyncio.run(server.mcp.call_tool("working_state_version", {}))
    assert state == {"has_book": False, "version": ""}


def test_the_tools_publish_the_model_as_their_contract(server):
    tools = {tool.name: tool for tool in asyncio.run(server.mcp.list_tools())}
    assert "prompt" in tools["request_claude_task"].outputSchema["properties"]
    assert "tasks" in tools["list_claude_tasks"].outputSchema["properties"]
    assert "version" in tools["working_state_version"].outputSchema["properties"]
    for name in ("list_claude_tasks", "working_state_version"):
        assert tools[name].annotations.readOnlyHint is True
    for name in ("request_claude_task", "start_claude_task", "complete_claude_task",
                 "ask_plan_question"):
        assert tools[name].annotations.readOnlyHint is False
        assert tools[name].description.strip()


# ---- the command ------------------------------------------------------------
def test_the_command_inbox_names_each_tool_of_its_loop():
    text = COMMAND.read_text(encoding="utf-8")
    front, body = text.split("---\n", 2)[1:]
    assert front.startswith("description: Run ")
    for tool in ("list_claude_tasks", "start_claude_task", "get_plan_draft", "ask_plan_question",
                 "save_plan_proposal", "complete_claude_task"):
        assert f"`{tool}" in body
