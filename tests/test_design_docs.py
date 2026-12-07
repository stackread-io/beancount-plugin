"""Keep the UI standard, the design workflow and CLAUDE.md in sync.

These tests fail when a rule identifier is defined twice or referenced but not defined, when a
relative link breaks, when the router files grow past their size limit, when the skill loses its
trigger words, when the load matrix and the module files differ, or when CLAUDE.md no longer
points to the workflow. Each assertion message says what to repair.
"""

from __future__ import annotations

import re
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parent.parent
CORE = ROOT / "dev" / "ui-standard.md"
MODULES = ROOT / "dev" / "ui-standard"
SKILL_DIR = ROOT / ".claude" / "skills" / "feature-design"
SKILL = SKILL_DIR / "SKILL.md"
DESIGN = ROOT / "dev" / "design"
ADR_DIR = ROOT / "dev" / "adr"
CLAUDE_MD = ROOT / "CLAUDE.md"

# Size limits in bytes. A router that grows is read less carefully; move details into a module.
SIZE_LIMITS = {SKILL: 15_000, CORE: 16_000}
MODULE_LIMIT = 20_000

PREFIXES = "V|T|L|W|A|H|P|E|D|C|B|S|TB|HS|N|F|ST|FL|PG|CR|AP|BU"
DEFINITION = re.compile(r"^(?:- |\| )\*\*((?:" + PREFIXES + r")-\d+[a-z]?)\*\*", re.M)
REFERENCE = re.compile(r"(?<![\w-])((?:" + PREFIXES + r")-\d+[a-z]?)(?![\w-])")
PATTERN_DEF = re.compile(r"^## (PT-\d+):", re.M)
PATTERN_REF = re.compile(r"(?<![\w-])(PT-\d+)(?![\w-])")
LINK = re.compile(r"\]\(([^)\s]+)\)")

# General trigger words. The skill must start for any wording of a request, not only for the
# examples in the docs.
TRIGGER_WORDS = [
    "erstelle eine Funktion", "erstelle eine Übersicht", "füge", "Ansicht", "Bericht", "Dashboard",
    "Import", "Prüfung", "Abgleich", "Regel", "Meldung",
    "create a function", "add a view", "build an overview", "developer",
]


def _standard_files() -> list[Path]:
    return [CORE, *sorted(MODULES.glob("*.md"))]


def _workflow_files() -> list[Path]:
    files = _standard_files() + sorted(SKILL_DIR.rglob("*.md")) + sorted(DESIGN.glob("*.md"))
    files += sorted(ADR_DIR.glob("*.md"))
    return files + [CLAUDE_MD]


def _definitions() -> dict[str, list[str]]:
    defs: dict[str, list[str]] = {}
    for path in _standard_files():
        for m in DEFINITION.finditer(path.read_text(encoding="utf-8")):
            defs.setdefault(m.group(1), []).append(path.relative_to(ROOT).as_posix())
    return defs


def _rel(path: Path) -> str:
    return path.relative_to(ROOT).as_posix()


def test_rule_ids_are_unique() -> None:
    duplicates = {k: v for k, v in _definitions().items() if len(v) > 1}
    assert not duplicates, f"Rule identifiers defined more than once; rename one: {duplicates}"


def test_standard_has_rules() -> None:
    defs = _definitions()
    for prefix in ("CR", "AP", "BU", "V", "W", "F", "ST", "FL", "PG", "HS", "D", "E"):
        assert any(k.startswith(prefix + "-") for k in defs), f"No rule with prefix {prefix}- found."


def test_referenced_rule_ids_exist() -> None:
    defs = _definitions()
    missing: dict[str, set[str]] = {}
    for path in _workflow_files():
        for m in REFERENCE.finditer(path.read_text(encoding="utf-8")):
            if m.group(1) not in defs:
                missing.setdefault(m.group(1), set()).add(_rel(path))
    assert not missing, f"Rule identifiers referenced but not defined; define or correct them: {missing}"


def test_referenced_patterns_exist() -> None:
    defined = set(PATTERN_DEF.findall((DESIGN / "patterns.md").read_text(encoding="utf-8")))
    assert defined, "dev/design/patterns.md defines no pattern (## PT-n: …)."
    missing: dict[str, set[str]] = {}
    for path in _workflow_files():
        for ref in PATTERN_REF.findall(path.read_text(encoding="utf-8")):
            if ref not in defined:
                missing.setdefault(ref, set()).add(_rel(path))
    assert not missing, f"Patterns referenced but not in dev/design/patterns.md: {missing}"


@pytest.mark.parametrize("path", _workflow_files(), ids=_rel)
def test_relative_links_resolve(path: Path) -> None:
    broken = []
    for target in LINK.findall(path.read_text(encoding="utf-8")):
        if re.match(r"[a-z]+:", target) or target.startswith("#") or "<" in target:
            continue
        if not (path.parent / target.split("#")[0]).exists():
            broken.append(target)
    assert not broken, f"{_rel(path)} links to missing files: {broken}"


def test_router_sizes() -> None:
    for path, limit in SIZE_LIMITS.items():
        size = len(path.read_bytes())
        assert size <= limit, (f"{_rel(path)} has {size} bytes, limit {limit}. "
                               "Move details into a module or a step file.")
    for path in MODULES.glob("*.md"):
        size = len(path.read_bytes())
        assert size <= MODULE_LIMIT, (f"{_rel(path)} has {size} bytes, limit {MODULE_LIMIT}. "
                                      "Split the module and update the load matrix.")


def test_skill_description_has_trigger_words() -> None:
    text = SKILL.read_text(encoding="utf-8")
    m = re.search(r"^---\n(.*?)\n---", text, re.S)
    assert m, "SKILL.md needs a front matter block."
    front = m.group(1)
    assert re.search(r"^name: feature-design$", front, re.M), "SKILL.md: name must be feature-design."
    desc = re.search(r"^description: (.+)$", front, re.M)
    assert desc, "SKILL.md: the front matter needs a description."
    lost = [w for w in TRIGGER_WORDS if w.lower() not in desc.group(1).lower()]
    assert not lost, f"The skill description lost trigger words; the skill may not start: {lost}"


def test_load_matrix_lists_each_module() -> None:
    core = CORE.read_text(encoding="utf-8")
    matrix = core.split("## Load matrix", 1)
    assert len(matrix) == 2, "dev/ui-standard.md needs the section \"## Load matrix\"."
    listed = set(re.findall(r"\]\(ui-standard/([\w-]+\.md)\)", matrix[1]))
    present = {p.name for p in MODULES.glob("*.md")}
    assert listed == present, (f"Load matrix and module files differ. Only in the matrix: "
                               f"{listed - present}; only on disk: {present - listed}.")


@pytest.mark.parametrize("path", sorted(MODULES.glob("*.md")), ids=lambda p: p.name)
def test_module_points_to_core(path: Path) -> None:
    head = " ".join(path.read_text(encoding="utf-8").split("\n")[:8])
    assert "(../ui-standard.md)" in head and "mandatory" in head, (
        f"{_rel(path)} must start with the note that the core rules come first and that the "
        "module is mandatory.")


def test_core_has_the_mandatory_parts() -> None:
    core = CORE.read_text(encoding="utf-8")
    for heading in ("## Core rules", "## Anti-patterns", "## Budget", "## Load matrix"):
        assert heading in core, f"dev/ui-standard.md lost the section \"{heading}\"."
    assert "tools/check_ui_standard.py" in core, "dev/ui-standard.md must name the checker."


def test_claude_md_points_to_the_workflow() -> None:
    text = CLAUDE_MD.read_text(encoding="utf-8")
    for needle in ("feature-design", "dev/ui-standard.md", "tools/check_ui_standard.py"):
        assert needle in text, f"CLAUDE.md must mention {needle}, so that each session finds it."


def test_templates_exist() -> None:
    needed = {
        "brief.md": ["## Classification", "## Context"],
        "plan.md": ["## 5. Rules that apply", "## 9. Decisions"],
        "review.md": ["## 1. Automatic check", "## Render and look"],
        "research.md": ["## New references"],
        "adr.md": ["## Decision", "## Consequences"],
    }
    for name, headings in needed.items():
        path = SKILL_DIR / "templates" / name
        assert path.exists(), f"Template {_rel(path)} is missing."
        text = path.read_text(encoding="utf-8")
        for heading in headings:
            assert heading in text, f"Template {_rel(path)} lost the section \"{heading}\"."


def test_skill_steps_name_their_files() -> None:
    text = SKILL.read_text(encoding="utf-8")
    for name in ("classify.md", "research.md", "grilling.md", "prototype.md", "review.md"):
        assert name in text, f"SKILL.md must link the step file {name}."
        assert (SKILL_DIR / name).exists(), f"Step file {name} is missing."
