"""The docs and the plugin do not name Fava (spec #395, Q11; ticket #396).

The page "Haushaltsbuch" (`/beancount:report`) replaces Fava. The only allowed string is the
Beancount directive `fava-option`, which the plugin refuses. Not checked: the shipped page
`plugin/mcp/beancount_mcp/webui/` and the released entries in `docs/changelog.md`, which the
release fills from `changelog.d/`.
"""

from __future__ import annotations

import re
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parent.parent
CHECKED = [ROOT / "docs", ROOT / "plugin", ROOT / "README.md", ROOT / "dev" / "README.md"]
SKIPPED_DIRS = {"node_modules", ".venv", "__pycache__", "dist", ".pytest_cache"}
SKIPPED = [ROOT / "plugin" / "mcp" / "beancount_mcp" / "webui", ROOT / "docs" / "changelog.md"]
SUFFIXES = {".md", ".py", ".json", ".yml", ".yaml", ".toml", ".ts", ".tsx", ".js", ".html",
            ".css", ".txt", ".beancount", ".sh"}
FAVA = re.compile(r"fava(?!-option)", re.I)


def _files() -> list[Path]:
    files: list[Path] = []
    for place in CHECKED:
        paths = [place] if place.is_file() else sorted(place.rglob("*"))
        for path in paths:
            if not path.is_file() or path.suffix not in SUFFIXES:
                continue
            if SKIPPED_DIRS & set(path.relative_to(ROOT).parts):
                continue
            if any(path == skip or skip in path.parents for skip in SKIPPED):
                continue
            files.append(path)
    return files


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
    found = [f"{path.relative_to(ROOT)}:{n}"
             for path in _files()
             for n in matches(path.read_text(encoding="utf-8", errors="replace"))]
    assert found == [], "Remove the name Fava (spec #395): " + ", ".join(found)
