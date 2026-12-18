"""Test of the voice of Claude (ticket #301 of spec #129).

Each command and each skill of the plugin points to the skill `beancount-voice` in its last line.
No command has its own tone note. The load matrix of the language standard links to the skill.
Each German "good" example of the skill keeps the budget BU-12 and has no finding of the text
rules of `tools/check_ui_standard.py`.

The test finds the files with a glob, so a new or renamed command is checked too.
"""

from __future__ import annotations

import re
from pathlib import Path

import pytest

from test_check_ui_standard import checker

ROOT = Path(__file__).resolve().parent.parent
PLUGIN = ROOT / "plugin"
VOICE_SKILL = PLUGIN / "skills" / "beancount-voice" / "SKILL.md"
LANGUAGE_STANDARD = ROOT / "dev" / "language-standard.md"

POINTER = "Write each answer to the user with the rules of the skill `beancount-voice`."
TONE_WORDS = re.compile(r"\b(?:friendly|brief|concise)\b", re.IGNORECASE)

# BU-12: one chat answer has at most 5 sentences, 20 words in a sentence and 1 question.
MAX_SENTENCES = 5
MAX_WORDS = 20
MAX_QUESTIONS = 1
SENTENCE_END = re.compile(r"(?<=[.?:])\s+")
LIST_ITEM = re.compile(r"^(?:\d+\.|[-*])\s")


def _rel(path: Path) -> str:
    return path.relative_to(ROOT).as_posix()


def _pointed_files() -> list[Path]:
    commands = sorted((PLUGIN / "commands").glob("*.md"))
    skills = [p for p in sorted((PLUGIN / "skills").glob("*/SKILL.md")) if p != VOICE_SKILL]
    return commands + skills


def _last_line(path: Path) -> str:
    lines = [line for line in path.read_text(encoding="utf-8").splitlines() if line.strip()]
    return lines[-1].strip() if lines else ""


def _good_examples() -> list[tuple[str, str]]:
    """Return (heading, text) for each blockquote after a line that starts with "Good"."""
    lines = VOICE_SKILL.read_text(encoding="utf-8").split("## Examples", 1)[1].splitlines()
    examples: list[tuple[str, str]] = []
    heading = ""
    i = 0
    while i < len(lines):
        line = lines[i]
        if line.startswith("### "):
            heading = line[4:].strip()
        if line.rstrip().endswith("Good:"):
            i += 1
            while i < len(lines) and not lines[i].startswith(">"):
                i += 1
            quote: list[str] = []
            while i < len(lines) and lines[i].startswith(">"):
                quote.append(lines[i][1:].strip())
                i += 1
            examples.append((heading, "\n".join(quote)))
            continue
        i += 1
    return examples


def _running_text(text: str) -> str:
    """Return the running text: the lines that are not an item of a list."""
    kept = [line for line in text.splitlines() if line.strip() and not LIST_ITEM.match(line)]
    return " ".join(kept)


def _sentences(text: str) -> list[str]:
    return [s for s in SENTENCE_END.split(_running_text(text).strip()) if s]


def test_the_test_finds_the_commands_and_skills() -> None:
    names = {p.name for p in _pointed_files()}
    assert len([p for p in _pointed_files() if p.parent.name == "commands"]) >= 8
    assert "SKILL.md" in names
    assert VOICE_SKILL not in _pointed_files()


def _check_pointer(path: Path) -> None:
    assert _last_line(path) == POINTER, (
        f"{path.name}: the last line must be the pointer to the voice rules: {POINTER!r}")


@pytest.mark.parametrize("path", _pointed_files(), ids=_rel)
def test_each_command_and_skill_points_to_the_voice(path: Path) -> None:
    _check_pointer(path)


def test_a_file_without_the_pointer_fails(tmp_path: Path) -> None:
    command = PLUGIN / "commands" / "status.md"
    text = command.read_text(encoding="utf-8")
    copy = tmp_path / "status.md"
    copy.write_text(text, encoding="utf-8")
    _check_pointer(copy)
    copy.write_text(text.replace(POINTER, ""), encoding="utf-8")
    with pytest.raises(AssertionError):
        _check_pointer(copy)


@pytest.mark.parametrize("path", sorted((PLUGIN / "commands").glob("*.md")), ids=_rel)
def test_no_command_has_its_own_tone_note(path: Path) -> None:
    hits = [line for line in path.read_text(encoding="utf-8").splitlines()
            if TONE_WORDS.search(line) and line.strip() != POINTER]
    assert not hits, (
        f"{_rel(path)}: remove the tone note. The skill beancount-voice has the voice rules. "
        f"Lines: {hits}")


def test_the_load_matrix_links_to_the_voice_skill() -> None:
    matrix = LANGUAGE_STANDARD.read_text(encoding="utf-8").split("## Load matrix", 1)[1]
    assert "](../plugin/skills/beancount-voice/SKILL.md)" in matrix


def test_the_skill_has_good_examples() -> None:
    headings = {h for h, _ in _good_examples()}
    assert {"Question", "Choice", "Result", "Error", "The end user did not understand"} <= headings
    assert len(_good_examples()) >= 7


@pytest.mark.parametrize("heading, text", _good_examples(),
                         ids=[f"{h}-{n}" for n, (h, _) in enumerate(_good_examples())])
def test_good_example_keeps_the_budget(heading: str, text: str) -> None:
    sentences = _sentences(text)
    assert 1 <= len(sentences) <= MAX_SENTENCES, (
        f"Good example \"{heading}\": {len(sentences)} sentences, BU-12 allows {MAX_SENTENCES}.")
    long = [s for s in sentences if len(s.split()) > MAX_WORDS]
    assert not long, f"Good example \"{heading}\": more than {MAX_WORDS} words: {long}"
    questions = _running_text(text).count("?")
    assert questions <= MAX_QUESTIONS, (
        f"Good example \"{heading}\": {questions} questions, BU-12 allows {MAX_QUESTIONS}.")


@pytest.mark.parametrize("heading, text", _good_examples(),
                         ids=[f"{h}-{n}" for n, (h, _) in enumerate(_good_examples())])
def test_good_example_passes_the_text_rules(heading: str, text: str) -> None:
    findings = checker._check_text(text.replace("\n", " "))
    assert not findings, f"Good example \"{heading}\": {findings}"


def test_the_budget_check_finds_a_long_answer() -> None:
    long = " ".join(["Ich habe die Buchung gespeichert."] * 6)
    assert len(_sentences(long)) > MAX_SENTENCES
    assert _running_text("Womit beginnst du?\n1. Testbuch ansehen") == "Womit beginnst du?"
