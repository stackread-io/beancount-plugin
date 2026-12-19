"""Keep the design and language standards, the workflows and AGENTS.md in sync.

These tests fail when a rule identifier is defined twice or referenced but not defined, when two
ADRs in dev/adr/ have the same number, when a PT number of dev/design/patterns.md or a REF
identifier of dev/design/references.md is defined twice, when a relative link breaks, when the
router files grow past their size limit, when the skill develop
loses its trigger words, when a load matrix and the module files differ, when the diagram of the
workflow misses a step of the skill develop, when dev/README.md misses the slash command of a
skill, when the skill write-docs loses a file, a trigger word or its connection to develop, when
the glossary of the language standard misses a target group or the load matrix, when the skill
beancount-voice of the plugin (a module of the language standard) loses its rules CH-1 to CH-9,
its row in the load matrix or the table "Words of the tools" of the glossary, when
AGENTS.md no longer points to the workflow, when AGENTS.md loses the rules for findings, when a
template of develop (also finding.md and the section "Findings" of the PR templates) is missing,
or when CLAUDE.md no longer imports AGENTS.md.
Each assertion message says what to repair.
"""

from __future__ import annotations

import re
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parent.parent
# The two standards: core file and module folder.
STANDARDS = {
    "design": (ROOT / "dev" / "design-standard.md", ROOT / "dev" / "design-standard"),
    "language": (ROOT / "dev" / "language-standard.md", ROOT / "dev" / "language-standard"),
}
SKILLS = ROOT / ".claude" / "skills"
SKILL_DIR = SKILLS / "feature-design"
SKILL = SKILL_DIR / "SKILL.md"
DEVELOP_DIR = SKILLS / "develop"
DEVELOP = DEVELOP_DIR / "SKILL.md"
WRITE_DOCS_DIR = SKILLS / "write-docs"
WRITE_DOCS = WRITE_DOCS_DIR / "SKILL.md"
WORKFLOW_DIAGRAM = ROOT / "dev" / "workflow.html"
DESIGN = ROOT / "dev" / "design"
ADR_DIR = ROOT / "dev" / "adr"
AGENTS_MD = ROOT / "AGENTS.md"
CLAUDE_MD = ROOT / "CLAUDE.md"
# The voice of Claude: a module of the language standard outside dev/, because the installed
# plugin holds only plugin/ (spec #129, Q5, Q23).
VOICE_SKILL = ROOT / "plugin" / "skills" / "beancount-voice" / "SKILL.md"

# Size limits in bytes. A router that grows is read less carefully; move details into a module.
SIZE_LIMITS = {SKILL: 15_000, DEVELOP: 15_000, WRITE_DOCS: 15_000,
               VOICE_SKILL: 20_000, **{core: 16_000 for core, _ in STANDARDS.values()}}
MODULE_LIMIT = 20_000

PREFIXES = "V|T|L|W|A|H|P|E|D|C|B|S|TB|HS|N|F|ST|FL|PG|CR|AP|BU|IM|CH"
DEFINITION = re.compile(r"^(?:- |\| )\*\*((?:" + PREFIXES + r")-\d+[a-z]?)\*\*", re.M)
REFERENCE = re.compile(r"(?<![\w-])((?:" + PREFIXES + r")-\d+[a-z]?)(?![\w-])")
PATTERN_DEF = re.compile(r"^## (PT-\d+):", re.M)
PATTERN_REF = re.compile(r"(?<![\w-])(PT-\d+)(?![\w-])")
# A reference of the catalog: "- **REF-A1 Envelope budget** …" or "- **REF-V2** …".
REF_DEF = re.compile(r"^- \*\*(REF-[A-Z]+\d+[a-z]?)\b", re.M)
# The number of an ADR: the first 4 digits of its file name (spec #336, Q6).
ADR_NUMBER = re.compile(r"^(\d{4})-")
LINK = re.compile(r"\]\(([^)\s]+)\)")

# General trigger words of the skill develop. It must start for any wording of a request, not only
# for the examples in the docs.
TRIGGER_WORDS = [
    "erstelle eine Funktion", "erstelle eine Übersicht", "füge", "ändere", "behebe", "Ansicht",
    "Bericht", "Dashboard", "Import", "Prüfung", "Abgleich", "Regel", "Meldung", "Refactoring",
    "create a function", "add a view", "build an overview", "fix a bug", "ticket", "developer",
]
# Trigger branches of the skill write-docs: each kind of documentation that must start it.
WRITE_DOCS_TRIGGER_WORDS = [
    "write", "change", "move", "review", "documentation", "README", "docs/", "dev/", "changelog",
    "command page", "guide", "reference", "ADR", "skill", "AGENTS.md", "CLAUDE.md", "step 8", "develop",
]
STEP = re.compile(r"^### (\d+)\. (.+)$", re.M)


def _modules(kind: str) -> list[Path]:
    return sorted(STANDARDS[kind][1].glob("*.md"))


def _standard_files() -> list[Path]:
    files = [p for kind, (core, _) in STANDARDS.items() for p in (core, *_modules(kind))]
    return files + [VOICE_SKILL]


def _workflow_files() -> list[Path]:
    files = _standard_files() + sorted(SKILL_DIR.rglob("*.md")) + sorted(DEVELOP_DIR.rglob("*.md"))
    files += sorted(WRITE_DOCS_DIR.rglob("*.md"))
    files += sorted(DESIGN.glob("*.md")) + sorted(ADR_DIR.glob("*.md"))
    return files + [AGENTS_MD, CLAUDE_MD]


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
    for prefix in ("CR", "AP", "BU", "V", "W", "F", "ST", "FL", "PG", "HS", "D", "E", "IM"):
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


def duplicate_adr_numbers(folder: Path) -> dict[str, list[str]]:
    """Return each 4-digit ADR number that more than one file in folder has, with the files."""
    files: dict[str, list[str]] = {}
    for path in sorted(folder.glob("*.md")):
        m = ADR_NUMBER.match(path.name)
        if m:
            files.setdefault(m.group(1), []).append(path.name)
    return {n: names for n, names in files.items() if len(names) > 1}


def duplicate_definitions(text: str, pattern: re.Pattern[str]) -> dict[str, int]:
    """Return each identifier that pattern finds more than once in text, with the count."""
    counts: dict[str, int] = {}
    for ident in pattern.findall(text):
        counts[ident] = counts.get(ident, 0) + 1
    return {ident: n for ident, n in counts.items() if n > 1}


def test_adr_numbers_are_unique() -> None:
    duplicates = duplicate_adr_numbers(ADR_DIR)
    assert not duplicates, (
        f"ADR numbers used by more than one file in dev/adr/: {duplicates}. Give the ADR of your "
        "spec the number of its spec issue, with 4 digits, and change each link to it.")


@pytest.mark.parametrize("name, pattern", [("patterns.md", PATTERN_DEF), ("references.md", REF_DEF)])
def test_catalog_ids_are_unique(name: str, pattern: re.Pattern[str]) -> None:
    duplicates = duplicate_definitions((DESIGN / name).read_text(encoding="utf-8"), pattern)
    assert not duplicates, (
        f"Identifiers defined more than once in dev/design/{name}: {duplicates}. Give the entry of "
        "your spec the next free identifier and change each reference to it.")


def test_duplicate_adr_number_is_found(tmp_path: Path) -> None:
    for name in ("0042-a.md", "0042-b.md", "0043-c.md"):
        (tmp_path / name).write_text("# ADR\n", encoding="utf-8")
    assert duplicate_adr_numbers(tmp_path) == {"0042": ["0042-a.md", "0042-b.md"]}


def test_duplicate_catalog_ids_are_found() -> None:
    patterns = "## PT-3: List\n\n## PT-4: Grid\n\n## PT-3: Other list\n"
    assert duplicate_definitions(patterns, PATTERN_DEF) == {"PT-3": 2}
    refs = "- **REF-A1 Envelope** (a)\n- **REF-B2** Tree\n- **REF-A1** Plan\n- see REF-A1\n"
    assert duplicate_definitions(refs, REF_DEF) == {"REF-A1": 2}


README_FILES = [ROOT / "README.md", ROOT / "dev" / "README.md", ROOT / "plugin" / "README.md",
                *sorted((ROOT / "docs").rglob("*.md"))]


@pytest.mark.parametrize("path", _workflow_files() + README_FILES, ids=_rel)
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
    for path in (p for kind in STANDARDS for p in _modules(kind)):
        size = len(path.read_bytes())
        assert size <= MODULE_LIMIT, (f"{_rel(path)} has {size} bytes, limit {MODULE_LIMIT}. "
                                      "Split the module and update the load matrix.")


def _front_matter(path: Path) -> str:
    m = re.search(r"^---\n(.*?)\n---", path.read_text(encoding="utf-8"), re.S)
    assert m, f"{_rel(path)} needs a front matter block."
    return m.group(1)


def test_skill_description_has_trigger_words() -> None:
    front = _front_matter(DEVELOP)
    assert re.search(r"^name: develop$", front, re.M), "develop/SKILL.md: name must be develop."
    desc = re.search(r"^description: (.+)$", front, re.M)
    assert desc, "develop/SKILL.md: the front matter needs a description."
    assert " #" not in desc.group(1), "A \" #\" in the description starts a YAML comment."
    lost = [w for w in TRIGGER_WORDS if w.lower() not in desc.group(1).lower()]
    assert not lost, f"The skill description lost trigger words; the skill may not start: {lost}"


def test_feature_design_is_a_phase_of_develop() -> None:
    front = _front_matter(SKILL)
    assert re.search(r"^name: feature-design$", front, re.M), "SKILL.md: name must be feature-design."
    assert "develop" in front, "The description of feature-design must name the skill develop."
    assert "feature-design" in DEVELOP.read_text(encoding="utf-8"), "develop must call feature-design."


@pytest.mark.parametrize("kind", sorted(STANDARDS))
def test_load_matrix_lists_each_module(kind: str) -> None:
    core, folder = STANDARDS[kind]
    matrix = core.read_text(encoding="utf-8").split("## Load matrix", 1)
    assert len(matrix) == 2, f"{_rel(core)} needs the section \"## Load matrix\"."
    listed = set(re.findall(r"\]\(" + folder.name + r"/([\w-]+\.md)\)", matrix[1]))
    present = {p.name for p in _modules(kind)}
    assert listed == present, (f"Load matrix of {_rel(core)} and module files differ. Only in the "
                               f"matrix: {listed - present}; only on disk: {present - listed}.")


@pytest.mark.parametrize("path", [p for k in sorted(STANDARDS) for p in _modules(k)], ids=_rel)
def test_module_points_to_core(path: Path) -> None:
    head = " ".join(path.read_text(encoding="utf-8").split("\n")[:8])
    assert f"(../{path.parent.name}.md)" in head and "mandatory" in head, (
        f"{_rel(path)} must start with the note that the core rules of its standard come first "
        "and that the module is mandatory.")


@pytest.mark.parametrize("kind", sorted(STANDARDS))
def test_core_has_the_mandatory_parts(kind: str) -> None:
    core = STANDARDS[kind][0]
    text = core.read_text(encoding="utf-8")
    for heading in ("## Core rules", "## Anti-patterns", "## Budget", "## Load matrix"):
        assert heading in text, f"{_rel(core)} lost the section \"{heading}\"."
    assert "tools/check_ui_standard.py" in text, f"{_rel(core)} must name the checker."


def test_language_standard_has_audiences() -> None:
    text = STANDARDS["language"][0].read_text(encoding="utf-8")
    for needle in ("## Audiences", "## Voice and tone", "## Developer text"):
        assert needle in text, f"dev/language-standard.md lost the section \"{needle}\"."


GLOSSARY = STANDARDS["language"][1] / "glossary.md"


def _table_after(text: str, marker: str) -> list[list[str]]:
    """Return the rows of the first Markdown table after marker, without the separator row."""
    rest = text.split(marker, 1)
    assert len(rest) == 2, f"Marker {marker!r} not found."
    rows = []
    for line in rest[1].split("\n"):
        if line.startswith("|"):
            rows.append([cell.strip() for cell in line.strip().strip("|").split("|")])
        elif rows:
            break
    return [r for r in rows if not all(set(c) <= set("-: ") for c in r)]


def _target_groups() -> list[str]:
    text = STANDARDS["language"][0].read_text(encoding="utf-8")
    audiences = text.split("## Audiences", 1)[1].split("\n## ", 1)[0]
    rows = _table_after(audiences, "### Target groups")
    assert rows and rows[0][0] == "German name", (
        "dev/language-standard.md, section \"Audiences\", needs the subsection \"### Target groups\" "
        "with a table whose first column is \"German name\".")
    return [r[0] for r in rows[1:]]


def test_glossary_has_a_column_for_each_target_group() -> None:
    groups = _target_groups()
    assert len(groups) >= 1, "The table of target groups in dev/language-standard.md is empty."
    assert GLOSSARY.exists(), f"{_rel(GLOSSARY)} is missing. It gives the term for each target group."
    rows = _table_after(GLOSSARY.read_text(encoding="utf-8"), "## Terms of the target groups")
    header, terms = rows[0], rows[1:]
    assert header[0] == "Term (Beancount)", f"{_rel(GLOSSARY)}: the first column must be \"Term (Beancount)\"."
    assert sorted(header[1:]) == sorted(groups), (
        f"Target groups and glossary columns differ. Only in \"Audiences\": "
        f"{set(groups) - set(header[1:])}; only in {_rel(GLOSSARY)}: {set(header[1:]) - set(groups)}. "
        "Add a column to the glossary for each target group, with its German name.")
    empty = [r[0] for r in terms if len(r) != len(header) or not all(r)]
    assert terms and not empty, f"{_rel(GLOSSARY)}: give a term in each column. Rows with gaps: {empty}"


def test_load_matrix_lists_the_glossary() -> None:
    matrix = STANDARDS["language"][0].read_text(encoding="utf-8").split("## Load matrix", 1)[1]
    assert "](language-standard/glossary.md)" in matrix, (
        "The load matrix of dev/language-standard.md must have a row for glossary.md.")


def test_voice_skill_is_a_module_of_the_language_standard() -> None:
    core = STANDARDS["language"][0].read_text(encoding="utf-8")
    matrix = core.split("## Load matrix", 1)[1]
    assert "](../plugin/skills/beancount-voice/SKILL.md)" in matrix, (
        "The load matrix of dev/language-standard.md must have a row for the skill beancount-voice.")
    front = _front_matter(VOICE_SKILL)
    assert re.search(r"^name: beancount-voice$", front, re.M), "beancount-voice/SKILL.md: wrong name."
    defs = {m.group(1) for m in DEFINITION.finditer(VOICE_SKILL.read_text(encoding="utf-8"))}
    missing = {f"CH-{n}" for n in range(1, 10)} - defs
    assert not missing, f"{_rel(VOICE_SKILL)} must define the rules CH-1 to CH-9. Missing: {missing}"
    assert "**BU-12**" in core, "The table \"Budget\" of dev/language-standard.md must define BU-12."


def test_voice_skill_repeats_the_words_of_the_tools() -> None:
    marker = "## Words of the tools"
    glossary = _table_after(GLOSSARY.read_text(encoding="utf-8"), marker)
    skill = _table_after(VOICE_SKILL.read_text(encoding="utf-8"), marker)
    assert len(glossary) == 16, f"{_rel(GLOSSARY)}: the table \"Words of the tools\" needs 15 rows."
    assert skill == glossary, (
        f"The table \"Words of the tools\" of {_rel(VOICE_SKILL)} and {_rel(GLOSSARY)} differ. "
        "Change both tables together.")


def test_agents_md_points_to_the_workflow() -> None:
    text = AGENTS_MD.read_text(encoding="utf-8")
    for needle in ("develop", "write-docs", "dev/design-standard.md", "dev/language-standard.md",
                   "tools/check_ui_standard.py", "tools/check.sh"):
        assert needle in text, f"AGENTS.md must mention {needle}, so that each session finds it."
    for skill in sorted(p.parent.name for p in SKILLS.glob("*/SKILL.md")):
        assert f".claude/skills/{skill}/SKILL.md" in text, (
            f"AGENTS.md must name the path .claude/skills/{skill}/SKILL.md, so that an agent "
            "without skill support can read the skill.")


def test_agents_md_has_the_finding_rules() -> None:
    text = AGENTS_MD.read_text(encoding="utf-8")
    for needle in ("`finding/<n>-<slug>`", "finding PR", "label `finding`",
                   ".claude/skills/develop/findings.md"):
        assert needle in text, (
            f"AGENTS.md must name {needle}: the branch, the merge rule and the triage of a finding "
            "(spec #378, Q1 to Q4).")


def test_claude_md_imports_agents_md() -> None:
    lines = CLAUDE_MD.read_text(encoding="utf-8").splitlines()
    assert "@AGENTS.md" in lines, (
        "CLAUDE.md must import the working rules with the line @AGENTS.md. AGENTS.md is their home.")


def test_dev_readme_names_the_slash_command_of_each_skill() -> None:
    text = (ROOT / "dev" / "README.md").read_text(encoding="utf-8")
    section = re.search(r"^### Skills and standards\n.+?(?=^##)", text, re.M | re.S)
    assert section, "dev/README.md lost the section \"Skills and standards\"."
    for skill in sorted(p.parent.name for p in SKILLS.glob("*/SKILL.md")):
        assert f"`/{skill}" in section.group(0), (
            f"dev/README.md, section \"Skills and standards\", must name the slash command "
            f"/{skill}, so that a developer knows how to call the skill.")


def test_develop_steps_are_numbered_in_order() -> None:
    numbers = [int(n) for n, _ in STEP.findall(DEVELOP.read_text(encoding="utf-8"))]
    assert numbers == list(range(1, len(numbers) + 1)), f"Steps of develop out of order: {numbers}"
    for phase in ("## Phase A", "## Phase B", "## Phase C"):
        assert phase in DEVELOP.read_text(encoding="utf-8"), f"develop/SKILL.md lost \"{phase}\"."


def test_workflow_diagram_shows_each_step() -> None:
    assert WORKFLOW_DIAGRAM.exists(), "dev/workflow.html is missing. Draw it with diagram-design."
    assert (ROOT / "dev" / "workflow.png").exists(), "dev/workflow.png is missing. Render it."
    html = WORKFLOW_DIAGRAM.read_text(encoding="utf-8")
    text = re.sub(r"\s+", " ", re.sub(r"<[^>]+>", " ", html)).replace("&amp;", "&")
    missing = [f"{n}. {name}" for n, name in STEP.findall(DEVELOP.read_text(encoding="utf-8"))
               if f"{n}. {name}" not in text]
    assert not missing, (f"dev/workflow.html does not show these steps of develop/SKILL.md: "
                         f"{missing}. Update the diagram and render dev/workflow.png again.")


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


def test_develop_templates_exist() -> None:
    needed = {
        "spec.md": ["## Decisions", "## Out of scope", "## Tickets"],
        "ticket.md": ["## Acceptance criteria", "## Docs", "- End-user docs:", "- Developer docs:",
                      "## Blocked by", "## Start prompt"],
        "pr.md": ["Closes #", "## Checks", "## Docs", "## Assumptions", "## Findings",
                  "## Open problems"],
        "spec-pr.md": ["Closes #", "## Tickets", "## Assumptions", "## Findings", "## Open problems",
                       "## Approval"],
        # The form of a finding issue (spec #378, Q5).
        "finding.md": ["## Where seen", "## What", "## Why not critical", "## Proposed fix",
                       "## Found in"],
    }
    for name, headings in needed.items():
        path = DEVELOP_DIR / "templates" / name
        assert path.exists(), f"Template {_rel(path)} is missing."
        text = path.read_text(encoding="utf-8")
        for heading in headings:
            assert heading in text, f"Template {_rel(path)} lost \"{heading}\"."


@pytest.mark.parametrize("skill_dir, names", [
    (SKILL_DIR, ("research.md", "grilling.md", "prototype.md", "review.md")),
    (DEVELOP_DIR, ("classify.md", "grilling.md", "spec.md", "afk.md", "coordinate.md",
                   "findings.md")),
    (WRITE_DOCS_DIR, ("end-user.md", "developer.md", "review.md")),
], ids=["feature-design", "develop", "write-docs"])
def test_skill_steps_name_their_files(skill_dir: Path, names: tuple[str, ...]) -> None:
    text = (skill_dir / "SKILL.md").read_text(encoding="utf-8")
    for name in names:
        assert name in text, f"{_rel(skill_dir)}/SKILL.md must link the step file {name}."
        assert (skill_dir / name).exists(), f"Step file {_rel(skill_dir)}/{name} is missing."


def test_write_docs_description_has_trigger_words() -> None:
    front = _front_matter(WRITE_DOCS)
    assert re.search(r"^name: write-docs$", front, re.M), "write-docs/SKILL.md: name must be write-docs."
    assert "disable-model-invocation" not in front, (
        "write-docs must stay model-invoked: step 8 of develop and AGENTS.md must reach it.")
    desc = re.search(r"^description: (.+)$", front, re.M)
    assert desc, "write-docs/SKILL.md: the front matter needs a description."
    assert " #" not in desc.group(1), "A \" #\" in the description starts a YAML comment."
    lost = [w for w in WRITE_DOCS_TRIGGER_WORDS if w.lower() not in desc.group(1).lower()]
    assert not lost, f"The description of write-docs lost trigger words; the skill may not start: {lost}"


def test_write_docs_has_its_templates() -> None:
    needed = {
        "command-page.md": ["## What it does", "## When to reach for it", "## Common questions",
                            "## It's working if", "## Where it fits"],
        "guide.md": ["## Before you start", "## Steps", "## Result"],
        "reference-entry.md": ["Concept:"],
        "changelog-entry.md": ["changelog.d/<spec-n>.md", "### Added", "### Changed",
                               "### Removed", "### Fixed"],
    }
    router = WRITE_DOCS.read_text(encoding="utf-8") + (WRITE_DOCS_DIR / "end-user.md").read_text(
        encoding="utf-8")
    for name, headings in needed.items():
        path = WRITE_DOCS_DIR / "templates" / name
        assert path.exists(), f"Template {_rel(path)} is missing."
        text = path.read_text(encoding="utf-8")
        for heading in headings:
            assert heading in text, f"Template {_rel(path)} lost \"{heading}\"."
        assert f"templates/{name}" in router, (
            f"write-docs must link the template {name} in SKILL.md or end-user.md.")


def test_write_docs_names_its_sources_and_licence() -> None:
    text = WRITE_DOCS.read_text(encoding="utf-8")
    for needle in ("## Sources and licence", "github.com/mattpocock/skills", "1.3.2",
                   "writing-docs.md", "writing-for-agents", "perfect-docs", "MIT License"):
        assert needle in text, f"write-docs/SKILL.md must name {needle} (licence of the sources)."


def test_develop_calls_write_docs() -> None:
    develop = DEVELOP.read_text(encoding="utf-8")
    step8 = re.search(r"^### 8\. .+?(?=^### 9\.)", develop, re.M | re.S)
    assert step8 and "write-docs" in step8.group(0), "Step 8 of develop must start write-docs."
    afk = (DEVELOP_DIR / "afk.md").read_text(encoding="utf-8")
    assert "write-docs/review.md" in afk, "The docs axis of the review in afk.md must use review.md."
    grilling = (DEVELOP_DIR / "grilling.md").read_text(encoding="utf-8")
    assert "docs-only change" in grilling, "grilling.md must have the roots for a docs-only change."


@pytest.mark.parametrize("path", [
    AGENTS_MD, STANDARDS["language"][0], DEVELOP, DEVELOP_DIR / "afk.md",
    DEVELOP_DIR / "grilling.md", SKILL,
], ids=_rel)
def test_no_rule_fixes_german_for_replies_to_the_developer(path: Path) -> None:
    text = path.read_text(encoding="utf-8")
    assert not re.search(r"(summar|repl|talk)\w* to the (user|developer) in German", text, re.I), (
        f"{_rel(path)} fixes German for the replies to the developer. Use the language of the "
        "developer's message (spec #5, Q12).")
    assert not re.search(r"to the developer in the chat \| Developer \| German", text), (
        f"{_rel(path)}: the table of audiences fixes German for the replies to the developer.")
    assert not re.search(r"(round|comment|recommendation)[^.]{0,60}\bin German\b", text, re.I), (
        f"{_rel(path)} fixes German for a round or a comment to the developer (spec #5, Q12).")
