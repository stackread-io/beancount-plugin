"""Acceptance test of the skill debt-plan (ticket #188 of spec #134).

Two parts:

- The skill file: its front matter, the tools that it names, its example questions and the German
  example texts.
- The path of the skill: the steps of the skill with fixed answers, through the MCP tools, on a
  Testbuch with 2 debts. The end user works on the page, so each answer is a task of
  `/beancount:inbox`. The result is a stored proposal that passes the checks of
  `save_plan_proposal`.

The test does not run a model. It runs the calls that the skill tells the agent to make, in the
order of the steps. A change of a tool that breaks a step of the skill fails here.
"""

from __future__ import annotations

import asyncio
import datetime
import inspect
import json
import re
from pathlib import Path

import pytest

from beancount_mcp import approval, debt_plan, plans
from beancount_mcp.ledger import Ledger

import gitbook
from test_check_ui_standard import checker
from test_docs import server_tools

ROOT = Path(__file__).resolve().parent.parent
SKILL = ROOT / "plugin" / "skills" / "debt-plan" / "SKILL.md"
SERVER = ROOT / "plugin" / "mcp" / "beancount_mcp" / "server.py"

TEXT_BLOCK = re.compile(r"^ *```text\n(.*?)^ *```$", re.M | re.S)
CODE_SPAN = re.compile(r"`([^`\n]+)`")
IDENTIFIER = re.compile(r"[a-z]+(?:_[a-z]+)+")
NUMBERED = re.compile(r"^\s*(\d+)\. (.+)$", re.M)
LIMIT = "Er ist keine Finanzberatung."
# Values of a parameter and keys of the result of set_debt_data. This tool returns JSON text, so
# no model lists its keys.
VALUES = {"highest_rate", "smallest_balance", "proposal_id"}


# ---- the skill file ---------------------------------------------------------
def skill_parts() -> tuple[dict[str, str], str]:
    front, body = SKILL.read_text(encoding="utf-8").split("---\n", 2)[1:]
    fields = dict(line.split(": ", 1) for line in front.strip().splitlines())
    return fields, body


def example_blocks() -> list[str]:
    return TEXT_BLOCK.findall(skill_parts()[1])


def example_questions() -> list[list[str]]:
    """The numbered answers of each example text that has a numbered list."""
    questions = []
    for block in example_blocks():
        answers = [m.group(2).strip() for m in NUMBERED.finditer(block)]
        if answers:
            questions.append(answers)
    return questions


def schema_fields(model) -> set[str]:
    """Each property name of the JSON schema of a model, also of its nested models."""
    names: set[str] = set()

    def walk(node) -> None:
        if isinstance(node, dict):
            names.update(node.get("properties", {}))
            for value in node.values():
                walk(value)
        elif isinstance(node, list):
            for value in node:
                walk(value)

    walk(model.model_json_schema())
    return names


def test_the_front_matter_names_the_skill_and_its_triggers():
    fields, _body = skill_parts()
    assert fields["name"] == SKILL.parent.name == "debt-plan"
    for trigger in ("debts", "credit", "Kredit", "credit card", "Kreditkarte", "schuldenfrei"):
        assert trigger in fields["description"], f"the description must name the trigger {trigger}"


def test_each_tool_that_the_skill_names_exists(server):
    _fields, body = skill_parts()
    tools = server_tools(SERVER)
    spans = set()
    for span in CODE_SPAN.findall(body):
        # `surplus_share=50`, `proposal.goal_kind`, `usual_month.not_each_month`: each part.
        spans.update(IDENTIFIER.findall(span))
    named = spans & tools
    for tool in ("list_debts", "set_debt_data", "list_accounts", "plan_debt_payoff",
                 "ask_plan_question", "get_plan_draft", "save_plan_proposal",
                 "complete_claude_task", "approve_plan"):
        assert tool in named, f"the skill must name the tool {tool}"
    # Each other name in code format is a parameter of a named tool or a field of a result. A
    # name that is none of these is a tool or a field that does not exist.
    known = set(VALUES)
    for tool in named:
        known.update(inspect.signature(getattr(server, tool)).parameters)
    for model in (debt_plan.DebtPlan, plans.Proposal, plans.PlanDraft, approval.PlanApproval):
        known.update(schema_fields(model))
    assert spans - tools - known == set()


def test_the_skill_names_a_command_and_a_skill_that_exist():
    _fields, body = skill_parts()
    for command in set(re.findall(r"`/beancount:([a-z-]+)`", body)):
        assert (ROOT / "plugin" / "commands" / f"{command}.md").is_file()
    for skill in set(re.findall(r"skill `([a-z-]+)`", body)):
        assert (ROOT / "plugin" / "skills" / skill / "SKILL.md").is_file()
    assert "`/beancount:inbox`" in body and "skill `beancount-accounting`" in body


def test_each_example_question_has_at_most_3_answers_and_the_recommended_one_first():
    questions = example_questions()
    assert len(questions) >= 5  # the data of a debt, the debts, the sources, the reserve, the date
    for answers in questions:
        assert 1 <= len(answers) <= 3, answers
        assert answers[0].endswith("(empfohlen)"), answers
        assert not any("(empfohlen)" in answer for answer in answers[1:]), answers


def test_each_example_of_a_proposal_tells_the_limit_of_the_plan():
    _fields, body = skill_parts()
    proposals = [block for block in example_blocks() if "Zinsen bis zum Ziel" in block]
    assert len(proposals) == 2  # a goal that the plan reaches, and one that it does not reach
    for block in proposals:
        assert LIMIT in block
    assert "not financial advice" in body
    for topic in ("credit product", "refinancing offer", "investment", "tax"):
        assert topic in body, f"the skill must refuse advice on: {topic}"


def test_the_german_examples_have_no_finding_of_the_ui_standard():
    assert len(example_blocks()) >= 8
    assert checker.check_file(SKILL, "plugin/skills/debt-plan/SKILL.md") == []
    # tests/test_check_ui_standard.py runs the checker with --all:
    # the skill must be one of its files.
    assert SKILL in checker._default_files()
    # An amount and a percent value keep their sign on the same line (F-1, F-7, F-15).
    for block in example_blocks():
        assert not re.search(r"\d [€%]", block), block


# ---- the path of the skill --------------------------------------------------
def month(offset: int) -> str:
    """The month ``offset`` months after the current month, as YYYY-MM."""
    return debt_plan.add_months(f"{datetime.date.today():%Y-%m}", offset)


OPEN = """\
2020-01-01 open Assets:Giro EUR
2020-01-01 open Assets:Sparkonto EUR
2020-01-01 open Liabilities:Kredit EUR
  zinssatz: 6
  mindestrate: 150.00
2020-01-01 open Liabilities:Kreditkarte EUR
2020-01-01 open Expenses:Wohnen:Miete
2020-01-01 open Expenses:Lebensmittel
2020-01-01 open Expenses:Freizeit
2020-01-01 open Expenses:Urlaub
2020-01-01 open Income:Gehalt
2020-01-01 open Equity:Anfang"""

# Account and its amount in each of the last 3 complete months. None: no booking in that month.
BOOKED = [
    ("Income:Gehalt", ("-2800", "-2800", "-2800")),
    ("Expenses:Wohnen:Miete", ("950", "950", "950")),
    ("Expenses:Lebensmittel", ("420", "460", "440")),
    ("Expenses:Freizeit", ("180", "240", "210")),
    ("Expenses:Urlaub", (None, "600", None)),
    ("Assets:Sparkonto", ("200", "200", "200")),
    ("Liabilities:Kredit", ("150", "150", "150")),
    ("Liabilities:Kreditkarte", ("50", "50", "50")),
]


def transactions() -> str:
    """A book with 2 debts. Its dates follow today, so that the usual month has 3 months."""
    lines = [
        f'{month(-4)}-28 * "Stand der Schulden"',
        "  Liabilities:Kredit       -6450.00 EUR",
        "  Liabilities:Kreditkarte  -1950.00 EUR",
        "  Equity:Anfang",
    ]
    for account, amounts in BOOKED:
        for offset, amount in zip((-3, -2, -1), amounts):
            if amount is not None:
                lines += [f'{month(offset)}-05 * "{account.rsplit(":", 1)[-1]}"',
                          f"  {account}  {amount}.00 EUR", "  Assets:Giro"]
    return "\n".join(lines)


@pytest.fixture
def root(book, isolated_home):
    assert book.open_accounts(OPEN).startswith("Committed")
    assert book.add_transactions(transactions()).startswith("Committed")
    return isolated_home / ".beancount" / "main"


class Page:
    """The end user on the page of a draft, and the loop of `/beancount:inbox` in the chat."""

    def __init__(self, server):
        self.server = server
        self.draft_id = ""
        self.task_id = ""
        self.questions: list[list[str]] = []

    def call(self, tool: str, **arguments):
        result = asyncio.run(self.server.mcp.call_tool(tool, arguments))[1]
        if set(result) == {"result"} and isinstance(result["result"], str):
            try:
                return json.loads(result["result"])
            except ValueError:
                return result["result"]
        return result

    def user_writes(self, text: str) -> dict:
        """The end user sends a message. The command starts its task and reads the draft."""
        task = self.call("request_claude_task", kind="plan", text=text, draft_id=self.draft_id)
        self.draft_id, self.task_id = task["draft_id"], task["id"]
        (open_task,) = self.call("list_claude_tasks")["tasks"]
        assert open_task["id"] == self.task_id
        self.call("start_claude_task", task_id=self.task_id)
        draft = self.call("get_plan_draft", draft_id=self.draft_id)
        assert draft["messages"][-1]["text"] == text and draft["messages"][-1]["author"] == "du"
        return draft

    def claude_asks(self, text: str, answers: list[str] | None = None) -> None:
        """The skill asks one question and ends the turn. The command completes the task."""
        self.call("ask_plan_question", draft_id=self.draft_id, text=text, answers=answers or [])
        self.questions.append(answers or [])
        assert self.call("get_plan_draft", draft_id=self.draft_id)["state"] == "frage"
        self.end_turn()

    def end_turn(self) -> None:
        assert self.call("complete_claude_task", task_id=self.task_id).startswith("Aufgabe")
        assert self.call("list_claude_tasks") == {"tasks": []}


def test_the_steps_of_the_skill_store_a_proposal_for_a_book_with_2_debts(server, root):
    page = Page(server)
    call = page.call
    goal = "Ich will schuldenfrei sein."
    saving = ["Assets:Sparkonto"]
    start = gitbook.head(root)

    # Step 1 and 2: the goal is about debts. One debt has no interest rate and no minimum payment.
    page.user_writes(goal)
    debts = call("list_debts")["debts"]
    assert [(d["name"], d["missing"]) for d in debts] == [
        ("Kredit", []), ("Kreditkarte", ["interest_rate", "minimum_payment"])]
    page.claude_asks("Für die Kreditkarte fehlen im Haushaltsbuch der Zinssatz und die "
                     "Mindestrate. Wie hoch sind der Zinssatz pro Jahr und die Mindestrate pro "
                     "Monat?")

    # Step 2: the preview writes nothing. The end user confirms it on the page.
    page.user_writes("12 % und 50 €")
    preview = call("set_debt_data", account="Liabilities:Kreditkarte", interest_rate="12",
                   minimum_payment="50")
    assert preview["written"] is False and gitbook.head(root) == start
    page.claude_asks(preview["message"] + " Soll ich die Werte ins Haushaltsbuch schreiben?",
                     ["Werte speichern (empfohlen)", "Werte ändern"])

    # Step 2: a new task does not have the id of the preview. The skill makes the preview again,
    # compares its message and writes. Step 3: the list of the debts.
    page.user_writes("Werte speichern")
    again = call("set_debt_data", account="Liabilities:Kreditkarte", interest_rate="12",
                 minimum_payment="50")
    assert again["message"] == preview["message"]
    written = call("set_debt_data", proposal_id=again["proposal_id"])
    assert written["written"] is True
    data_commit = gitbook.head(root)
    assert data_commit != start
    debts = call("list_debts")["debts"]
    assert all(d["missing"] == [] for d in debts)
    listed = " und ".join(f"{d['name']} mit {d['text']['balance']}" for d in debts)
    page.claude_asks(f"Im Haushaltsbuch stehen {len(debts)} Schulden: {listed}. Sind das alle "
                     "Schulden, die du abzahlen willst?",
                     ["Ja, mit diesen Schulden planen (empfohlen)", "Nein, eine Schuld fehlt"])

    # Step 4 and 5: the saving account, the usual month and the sources. The question names
    # the saving account and the variable categories.
    page.user_writes("Ja, mit diesen Schulden planen")
    assert "Assets:Sparkonto" in call("list_accounts")
    usual = call("plan_debt_payoff", goal_month=month(1), surplus_share=100,
                 saving_accounts=saving)["usual_month"]
    kinds = {c["account"]: c["kind"] for c in usual["categories"]}
    assert kinds["Assets:Sparkonto"] == "saving"
    variable = ["Expenses:Freizeit", "Expenses:Lebensmittel"]
    assert all(kinds[account] == "expense" for account in variable)
    page.claude_asks("Woher darf zusätzliches Geld für die Schulden kommen?", [
        "Nur aus dem Überschuss (empfohlen)",
        "Aus dem Überschuss und bis zur Hälfte vom Sparbetrag",
        "Aus dem Überschuss, bis zur Hälfte vom Sparbetrag und bis zu 10 % der variablen Ausgaben",
    ])

    # Step 6: a payment that does not come each month is not in the plan.
    page.user_writes("Aus dem Überschuss und bis zur Hälfte vom Sparbetrag")
    assert [c["account"] for c in usual["not_each_month"]] == ["Expenses:Urlaub"]
    page.claude_asks("Diese Ausgaben kommen bei dir nicht jeden Monat: Urlaub. Sie sind nicht im "
                     "Plan. Soll der Plan dafür Geld frei lassen?", [
                         "Ja, die Hälfte vom Überschuss bleibt frei (empfohlen)",
                         "Nein, der Plan nimmt den ganzen Überschuss"])

    # Step 7: the goal has no date. The tool finds the earliest month for the allowed amounts.
    page.user_writes("Ja, die Hälfte vom Überschuss bleibt frei")
    allowed = {"surplus_share": 50, "saving_share": 50, "saving_accounts": saving}
    earliest = call("plan_debt_payoff", goal_month=month(1), **allowed)
    assert earliest["reachable"] is False and earliest["goal_month"] > month(1)
    later = debt_plan.add_months(earliest["goal_month"], 12)
    page.claude_asks("Bis wann willst du schuldenfrei sein?", [
        f"Bis {debt_plan.format_month(earliest['goal_month'])}: so früh wie möglich, das kostet "
        "am wenigsten Zinsen (empfohlen)",
        f"Bis {debt_plan.format_month(later)}: ein Jahr später, mit einer kleineren Rate pro Monat",
    ])

    # Step 8 and 9: the tool calculates, and the proposal has the values of its result. The
    # end user selected the second answer: the later month.
    draft = page.user_writes("Antwort 2")
    assert [m["text"] for m in draft["messages"] if m["author"] == "du"][0] == goal
    plan = call("plan_debt_payoff", goal_month=later, **allowed)
    assert plan["reachable"] is True and plan["goal_month"] == later
    assert plan["debts"][0]["name"] == "Kreditkarte"  # the highest interest rate first
    assert "Expenses:Urlaub" not in plan["amounts"]
    answer = (f"{plan['message']} Zuerst zahlt der Plan die Kreditkarte ab, weil sie den höchsten "
              "Zinssatz hat. Urlaub ist nicht im Plan. Der Plan rechnet mit den Zahlen deines "
              f"Haushaltsbuchs. {LIMIT}")
    proposal = {
        "goal_kind": "schulden", "goal_text": goal, "first_month": plan["first_month"],
        "goal_month": plan["goal_month"], "reachable": plan["reachable"],
        "amounts": plan["amounts"], "wanted_month": plan["wanted_month"],
        "payment": plan["payment"], "interest_total": plan["interest_total"],
        "debts": plan["debts"],
    }
    saved = call("save_plan_proposal", proposal=proposal, answer=answer, draft_id=page.draft_id)
    assert saved.startswith("Vorschlag im Entwurf")
    page.end_turn()

    # The result: one draft with the proposal, and each question kept the rule of V-16.
    (stored,) = call("list_plan_drafts")["drafts"]
    assert stored["id"] == page.draft_id and stored["state"] == "vorschlag"
    assert stored["proposal"] == proposal
    assert stored["messages"][-1]["text"] == answer and stored["messages"][-1]["author"] == "claude"
    ledger = Ledger(root)
    assert plans.check_proposal(plans.Proposal(**proposal), plans.read_book(ledger, datetime.date.today())) == []
    asked = [answers for answers in page.questions if answers]
    assert len(page.questions) == 6 and len(asked) == 5
    for answers in asked:
        assert len(answers) <= 3 and answers[0].endswith("(empfohlen)")
    # The book has only the change that the end user confirmed: the data of the debt.
    assert gitbook.head(root) == data_commit and gitbook.is_clean(root)
    assert call("active_plan")["plan"] is None


def test_a_message_without_a_question_completes_a_task_of_the_page(server, book):
    """A book without a debt: the skill tells the fact on the draft and the task is done."""
    page = Page(server)
    page.user_writes("Ich will schuldenfrei sein.")
    assert page.call("list_debts")["debts"] == []
    page.claude_asks("Im Haushaltsbuch steht kein Konto mit einer Schuld. Ein Plan braucht jede "
                     "Schuld als Konto mit ihrem Saldo.")
    assert page.questions == [[]]


def test_in_the_chat_the_skill_stores_a_new_draft_and_the_approval_starts_with_a_preview(
        server, root):
    """The end user works in the chat: no task, a draft with a name, and `approve_plan`."""
    call = Page(server).call
    preview = call("set_debt_data", account="Liabilities:Kreditkarte", interest_rate="12",
                   minimum_payment="50")
    call("set_debt_data", proposal_id=preview["proposal_id"])
    head = gitbook.head(root)
    plan = call("plan_debt_payoff", goal_month=month(24), surplus_share=100,
                saving_accounts=["Assets:Sparkonto"])
    assert plan["reachable"] is True
    name = f"Schuldenfrei bis {debt_plan.format_month(plan['goal_month'])}"
    saved = call("save_plan_proposal", name=name, answer=f"{plan['message']} {LIMIT}", proposal={
        "goal_kind": "schulden", "goal_text": "Ich will in 2 Jahren schuldenfrei sein.",
        "first_month": plan["first_month"], "goal_month": plan["goal_month"],
        "reachable": plan["reachable"], "amounts": plan["amounts"],
        "wanted_month": plan["wanted_month"], "payment": plan["payment"],
        "interest_total": plan["interest_total"], "debts": plan["debts"],
    })
    (draft,) = call("list_plan_drafts")["drafts"]
    # The message has the identifier ("Kennung") that the skill uses as the draft_id.
    assert draft["name"] == name and f"Kennung {draft['id']}" in saved
    approval_preview = call("approve_plan", draft_id=draft["id"])
    assert approval_preview["written"] is False and approval_preview["preview_id"]
    assert gitbook.head(root) == head and gitbook.is_clean(root)
