"""Test of the command /beancount:onboarding (ticket #307 of spec #130).

- Each tool that `onboarding.md` names exists in server.py (also the criterion of ticket #55).
- The table of the target groups matches the starter charts and the Testbücher of the package.
- The choices have the options of the design: the route and the target group in alphabetical
  order without a recommendation, the app with "(empfohlen)" first.
- Each German answer of the command keeps the budget BU-12 and the text rules of
  `tools/check_ui_standard.py`.
"""

from __future__ import annotations

import ast
import re
from pathlib import Path

import pytest

from beancount_mcp import charts, demo_books
from test_check_ui_standard import checker
from test_voice import MAX_QUESTIONS, MAX_SENTENCES, MAX_WORDS, _running_text, _sentences

ROOT = Path(__file__).resolve().parent.parent
COMMAND = ROOT / "plugin" / "commands" / "onboarding.md"
SERVER = ROOT / "plugin" / "mcp" / "beancount_mcp" / "server.py"

# A name in code format with an underscore, as `create_book` or `create_demo_book(`.
CODE_NAME = re.compile(r"`([a-z][a-z0-9]*(?:_[a-z0-9]+)+)[`(]")
TEXT_FENCE = re.compile(r"^(\s*)```text\s*$")
TABLE_ROW = re.compile(r"^\| `([a-z-]+)` \| ([^|]+) \| ([^|]+) \|(?: [^|]+ \|)* (yes|no) \| (yes|no) \|$")
OPTION = re.compile(r"^\d+\. (.+)$")

STEP_TOOLS = {
    "book_location", "create_demo_book", "set_book_location", "create_book", "starter_chart",
    "open_accounts", "book_status", "open_ui",
    # Route a of ticket #308: scan, sort, import and the undo of the sort.
    "scan_folder", "propose_sort", "sort_files", "undo_sort", "propose_transactions",
    "commit_proposal",
}
UNDO = ROOT / "plugin" / "commands" / "undo.md"


def _tools_and_parameters(server: Path) -> tuple[set[str], set[str]]:
    """The names of the MCP tools in server.py and the names of their parameters."""
    tools: set[str] = set()
    parameters: set[str] = set()
    for node in ast.walk(ast.parse(server.read_text(encoding="utf-8"))):
        if not isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef)):
            continue
        for deco in node.decorator_list:
            target = deco.func if isinstance(deco, ast.Call) else deco
            if isinstance(target, ast.Attribute) and target.attr == "tool":
                tools.add(node.name)
                parameters |= {a.arg for a in node.args.args}
    return tools, parameters


def _unknown_names(command: Path, server: Path) -> list[str]:
    """The names in code format in the command that are no tool and no tool parameter."""
    tools, parameters = _tools_and_parameters(server)
    named = set(CODE_NAME.findall(command.read_text(encoding="utf-8")))
    return sorted(named - tools - parameters)


def _text_blocks(command: Path) -> list[tuple[int, str]]:
    """(line, text) of each fenced block with the language `text`."""
    lines = command.read_text(encoding="utf-8").splitlines()
    blocks: list[tuple[int, str]] = []
    i = 0
    while i < len(lines):
        m = TEXT_FENCE.match(lines[i])
        if not m:
            i += 1
            continue
        start, body = i + 1, []
        i += 1
        while i < len(lines) and lines[i].strip() != "```":
            body.append(lines[i].strip())
            i += 1
        blocks.append((start, "\n".join(body)))
        i += 1
    return blocks


def _block_with(text: str) -> str:
    (block,) = [b for _, b in _text_blocks(COMMAND) if b.startswith(text)]
    return block


def _options(block: str) -> list[str]:
    return [m.group(1) for line in block.splitlines() if (m := OPTION.match(line))]


def _target_groups() -> dict[str, tuple[str, str, bool, bool]]:
    rows = {}
    for line in COMMAND.read_text(encoding="utf-8").splitlines():
        m = TABLE_ROW.match(line)
        if m:
            code, name, term, chart, testbuch = m.groups()
            rows[code] = (name.strip(), term.strip(), chart == "yes", testbuch == "yes")
    return rows


def test_each_tool_of_the_command_exists_in_the_server() -> None:
    assert _unknown_names(COMMAND, SERVER) == []
    named = set(CODE_NAME.findall(COMMAND.read_text(encoding="utf-8")))
    assert STEP_TOOLS <= named


def test_an_unknown_tool_fails(tmp_path: Path) -> None:
    copy = tmp_path / "onboarding.md"
    copy.write_text(COMMAND.read_text(encoding="utf-8") + "\nCall `create_ledger`.\n",
                    encoding="utf-8")
    assert _unknown_names(copy, SERVER) == ["create_ledger"]


def test_the_target_groups_match_the_charts_and_the_testbuecher() -> None:
    rows = _target_groups()
    with_chart = {group for group, chart in charts.TARGET_GROUPS.items() if chart}
    assert {code for code, row in rows.items() if row[2]} == with_chart
    assert {code for code, row in rows.items() if row[3]} == set(demo_books.target_groups())


def test_the_route_is_alphabetical_without_a_recommendation() -> None:
    options = _options(_block_with("Ich richte mit dir dein Buch ein."))
    assert options == ["Eigene Umsatzlisten übernehmen", "Testbuch ansehen"]
    assert options == sorted(options)


def test_the_target_group_lists_the_groups_with_a_chart_in_alphabetical_order() -> None:
    options = _options(_block_with("Für wen ist das Buch?"))
    assert options == sorted(name for name, _, chart, _ in _target_groups().values() if chart)
    assert not any("(empfohlen)" in option for option in options)


def test_the_app_choice_recommends_the_browser() -> None:
    options = _options(_block_with("Möchtest du in der App weitermachen?"))
    assert options == ["App im Browser öffnen (empfohlen)", "Im Chat bleiben"]


def test_the_command_has_no_arguments_any_more() -> None:
    head = COMMAND.read_text(encoding="utf-8").split("---", 2)[1]
    assert "argument-hint" not in head
    assert "$ARGUMENTS" not in COMMAND.read_text(encoding="utf-8")


@pytest.mark.parametrize("line, text", _text_blocks(COMMAND),
                         ids=[f"line-{n}" for n, _ in _text_blocks(COMMAND)])
def test_each_answer_keeps_the_budget(line: int, text: str) -> None:
    sentences = _sentences(text)
    assert 1 <= len(sentences) <= MAX_SENTENCES, f"line {line}: {len(sentences)} sentences"
    long = [s for s in sentences if len(s.split()) > MAX_WORDS]
    assert not long, f"line {line}: more than {MAX_WORDS} words: {long}"
    assert _running_text(text).count("?") <= MAX_QUESTIONS, f"line {line}: too many questions"


@pytest.mark.parametrize("line, text", _text_blocks(COMMAND),
                         ids=[f"line-{n}" for n, _ in _text_blocks(COMMAND)])
def test_each_answer_passes_the_text_rules(line: int, text: str) -> None:
    findings = checker._check_text(text.replace("\n", " "))
    assert not findings, f"line {line}: {findings}"


def test_no_answer_puts_a_fixed_article_before_the_book_term() -> None:
    # "dein <Begriff>" gives "dein Buchhaltung". The placeholder <dein Buch> holds the article.
    texts = " ".join(text for _, text in _text_blocks(COMMAND)).lower()
    assert not re.search(r"\b(?:dein|deine|diesem|dieses|das|die)\s+<begriff>", texts)


def test_the_command_has_answers() -> None:
    assert len(_text_blocks(COMMAND)) >= 10


def test_the_undo_command_offers_the_undo_of_the_sort() -> None:
    assert _unknown_names(UNDO, SERVER) == []
    text = UNDO.read_text(encoding="utf-8")
    assert "`undo_sort(" in text
    assert "sortierung.json" in text


def test_the_onboarding_names_the_undo_sentence_and_the_tool() -> None:
    text = COMMAND.read_text(encoding="utf-8")
    assert "Mach das Sortieren rückgängig" in text
    assert "`undo_sort(" in text


@pytest.mark.parametrize("line, text", _text_blocks(UNDO), ids=[f"line-{n}" for n, _ in _text_blocks(UNDO)])
def test_each_answer_of_the_undo_keeps_the_budget_and_the_text_rules(line: int, text: str) -> None:
    sentences = _sentences(text)
    assert 1 <= len(sentences) <= MAX_SENTENCES, f"line {line}: {len(sentences)} sentences"
    assert not [s for s in sentences if len(s.split()) > MAX_WORDS], f"line {line}"
    assert not checker._check_text(text.replace("\n", " ")), f"line {line}"
