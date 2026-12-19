"""The docs and the plugin do not name Fava (spec #395, Q11; ticket #396).

The page "Haushaltsbuch" (`/beancount:report`) replaces Fava. The only allowed string is the
Beancount directive `fava-option`, which the plugin refuses. Not checked: the shipped page
`plugin/mcp/beancount_mcp/webui/` and the released entries in `docs/changelog.md`, which the
release fills from `changelog.d/`.
"""

from __future__ import annotations

import re
import subprocess
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parent.parent
CHECKED = ["docs", "plugin", "README.md", "dev/README.md"]
SKIPPED = ("plugin/mcp/beancount_mcp/webui/", "docs/changelog.md")
FAVA = re.compile(r"fava(?!-option)", re.I)


def _files() -> list[str]:
    """The tracked files only: local book data (AGENTS.md) stays out of the check."""
    out = subprocess.run(["git", "ls-files", "-z", "--", *CHECKED], cwd=ROOT, check=True,
                         capture_output=True).stdout.decode()
    return [name for name in out.split("\0") if name and not name.startswith(SKIPPED)]


def _text(name: str) -> str:
    try:
        return (ROOT / name).read_text(encoding="utf-8")
    except (UnicodeDecodeError, FileNotFoundError):
        return ""


def matches(text: str) -> list[int]:
    """The line numbers that name Fava, except the directive `fava-option`."""
    return [n for n, line in enumerate(text.splitlines(), 1) if FAVA.search(line)]


@pytest.mark.parametrize(("text", "expected"), [
    ("Open the book in Fava.", [1]),
    ("uvx fava main.beancount", [1]),
    ("ok\nFAVA", [2]),
    ('2026-12-01 custom "fava-option" "language" "de"', []),
    ('custom "fava-option" and Fava', [1]),
    ("The page Haushaltsbuch", []),
])
def test_matches_finds_fava_except_the_directive(text: str, expected: list[int]) -> None:
    assert matches(text) == expected


def test_the_docs_and_the_plugin_do_not_name_fava() -> None:
    names = _files()
    assert "docs/learn.md" in names and "plugin/mcp/beancount_mcp/ledger.py" in names
    found = [f"{name}:{n}" for name in names for n in matches(_text(name))]
    assert found == [], "Remove the name Fava (spec #395): " + ", ".join(found)
