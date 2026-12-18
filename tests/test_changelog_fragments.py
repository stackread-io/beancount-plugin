"""Check the format of the changelog fragments in changelog.d/.

Each spec writes its changelog entries into changelog.d/<spec-n>.md, not into docs/changelog.md
(spec #336, decision Q7). A release collects the fragments. The format is in
changelog.d/README.md. Each assertion message names the file, the line and what to repair.
"""

from __future__ import annotations

import re
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parent.parent
FRAGMENTS = ROOT / "changelog.d"
# The groups of a fragment, in the order of a fragment.
GROUPS = ("Added", "Changed", "Removed", "Fixed")
NAME = re.compile(r"^\d+\.md$")
BULLET = re.compile(r"^- \S")
# The second line of a long entry, as in docs/changelog.md: two spaces, then text.
CONTINUATION = re.compile(r"^  \S")


def fragment_errors(path: Path) -> list[str]:
    """Return one message for each error of the fragment at path. An empty list: no error."""
    rel = path.relative_to(path.parent.parent).as_posix()
    errors: list[str] = []
    if not NAME.match(path.name):
        errors.append(f"{rel}: the name must be <spec-n>.md, for example 336.md.")
    seen: list[str] = []
    in_group = False
    after_bullet = False
    for number, line in enumerate(path.read_text(encoding="utf-8").splitlines(), start=1):
        where = f"{rel}:{number}"
        if not line.strip():
            after_bullet = False
            continue
        if line.startswith("#"):
            after_bullet = False
            match = re.fullmatch(r"### (\w+)", line.rstrip())
            group = match.group(1) if match else None
            if group not in GROUPS:
                errors.append(f"{where}: \"{line.strip()}\" is not a group. Use only the headings "
                              f"{', '.join('### ' + g for g in GROUPS)}. No \"## Unreleased\" and "
                              f"no version heading.")
            elif group in seen:
                errors.append(f"{where}: the group \"### {group}\" is there twice. Put all its "
                              f"entries under one heading.")
            elif seen and GROUPS.index(group) < GROUPS.index(seen[-1]):
                errors.append(f"{where}: the group \"### {group}\" must come before "
                              f"\"### {seen[-1]}\". The order is {', '.join(GROUPS)}.")
            if group in GROUPS and group not in seen:
                seen.append(group)
            # A wrong heading has its own error. Its bullets give no second error.
            in_group = True
            continue
        if BULLET.match(line) and in_group:
            after_bullet = True
            continue
        if CONTINUATION.match(line) and after_bullet:
            continue
        errors.append(f"{where}: \"{line.strip()}\" is not an entry under a group. Write each "
                      f"entry as a bullet line \"- …\" under a heading \"### <group>\".")
    return errors


def _fragments() -> list[Path]:
    return sorted(p for p in FRAGMENTS.iterdir() if p.is_file() and p.name != "README.md")


def test_the_folder_has_its_readme() -> None:
    readme = FRAGMENTS / "README.md"
    assert readme.exists(), "changelog.d/README.md is missing. It describes the format of a fragment."
    text = readme.read_text(encoding="utf-8")
    for group in GROUPS:
        assert f"### {group}" in text, f"changelog.d/README.md must name the group \"### {group}\"."


@pytest.mark.parametrize("path", _fragments(), ids=lambda p: p.name)
def test_each_fragment_has_the_format(path: Path) -> None:
    errors = fragment_errors(path)
    assert not errors, "\n".join(errors)


def test_no_rule_writes_into_the_changelog_directly() -> None:
    rules = [ROOT / "AGENTS.md", *sorted((ROOT / ".claude" / "skills").rglob("*.md"))]
    for path in rules:
        text = path.read_text(encoding="utf-8")
        assert not re.search(r"under\s+\"?#*\s*Unreleased", text), (
            f"{path.relative_to(ROOT).as_posix()} tells the writer to add entries under "
            f"\"Unreleased\" in docs/changelog.md. Point to changelog.d/<spec-n>.md instead.")


def _write(tmp_path: Path, name: str, text: str) -> Path:
    folder = tmp_path / "changelog.d"
    folder.mkdir(exist_ok=True)
    path = folder / name
    path.write_text(text, encoding="utf-8")
    return path


def test_a_correct_fragment_has_no_error(tmp_path: Path) -> None:
    path = _write(tmp_path, "336.md", "### Added\n\n- One entry that is long and\n  goes on.\n\n"
                                       "### Fixed\n\n- One fix.\n")
    assert fragment_errors(path) == []


@pytest.mark.parametrize(("text", "line", "words"), [
    ("## Unreleased\n\n### Added\n\n- Entry.\n", 1, "is not a group"),
    ("### Added\n\n- Entry.\n\n## 0.4.0 - 2026-12-18\n", 5, "is not a group"),
    ("### Security\n\n- Entry.\n", 1, "is not a group"),
    ("### Added\n\n- Entry.\n\n### Added\n\n- Entry.\n", 5, "twice"),
    ("### Fixed\n\n- Entry.\n\n### Added\n\n- Entry.\n", 5, "must come before"),
    ("### Added\n\nSome text.\n", 3, "is not an entry"),
    ("- Entry before a group.\n\n### Added\n", 1, "is not an entry"),
    ("### Added\n\n  Continuation without an entry.\n", 3, "is not an entry"),
    ("### Added\n\n- Entry.\n\n  Continuation after a blank line.\n", 5, "is not an entry"),
])
def test_an_error_names_the_file_and_the_line(tmp_path: Path, text: str, line: int,
                                               words: str) -> None:
    path = _write(tmp_path, "336.md", text)
    errors = fragment_errors(path)
    assert len(errors) == 1, errors
    assert errors[0].startswith(f"changelog.d/336.md:{line}: "), errors[0]
    assert words in errors[0], errors[0]


@pytest.mark.parametrize("name", ["spec-336.md", "336.txt", "Unreleased.md"])
def test_a_wrong_name_is_an_error(tmp_path: Path, name: str) -> None:
    path = _write(tmp_path, name, "### Added\n\n- Entry.\n")
    errors = fragment_errors(path)
    assert errors and "the name must be" in errors[0], errors
