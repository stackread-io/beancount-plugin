"""Keep the design and language standards, the workflow files of this repository and AGENTS.md in sync.

These tests fail when a rule identifier is defined twice or referenced but not defined, when two
ADRs in dev/adr/ have the same number, when a PT number of dev/design/patterns.md or a REF
identifier of dev/design/references.md is defined twice, when a relative link breaks, when a core
of a standard or a module grows past its size limit, when a load matrix and the module files
differ, when dev/README.md misses the slash command of a skill, when the glossary of the language
standard misses a target group or the load matrix, when the skill beancount-voice of the plugin
(a module of the language standard) loses its rules CH-1 to CH-9, its row in the load matrix or
the table "Words of the tools" of the glossary, when AGENTS.md no longer points to the workflow
or loses a rule of this repository, or when CLAUDE.md no longer imports AGENTS.md.

The skills in .claude/skills/ are a read-only copy of the package agent-dev-workflow. The package
checks their content; node .claude/workflow/scripts/check.mjs checks the copy (spec #408, Q2).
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
WORKFLOW_CONFIG = ROOT / ".claude" / "workflow" / "config.md"
DESIGN = ROOT / "dev" / "design"
ADR_DIR = ROOT / "dev" / "adr"
AGENTS_MD = ROOT / "AGENTS.md"
CLAUDE_MD = ROOT / "CLAUDE.md"
# The voice of Claude: a module of the language standard outside dev/, because the installed
# plugin holds only plugin/ (spec #129, Q5, Q23).
VOICE_SKILL = ROOT / "plugin" / "skills" / "beancount-voice" / "SKILL.md"

# Size limits in bytes. A core that grows is read less carefully; move details into a module.
SIZE_LIMITS = {VOICE_SKILL: 20_000, **{core: 16_000 for core, _ in STANDARDS.values()}}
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


def _modules(kind: str) -> list[Path]:
    return sorted(STANDARDS[kind][1].glob("*.md"))


def _standard_files() -> list[Path]:
    files = [p for kind, (core, _) in STANDARDS.items() for p in (core, *_modules(kind))]
    return files + [VOICE_SKILL]


def _workflow_files() -> list[Path]:
    """The workflow files of this repository, without the copy of the package in .claude/skills/."""
    files = _standard_files() + sorted(DESIGN.glob("*.md")) + sorted(ADR_DIR.glob("*.md"))
    return files + [AGENTS_MD, CLAUDE_MD, WORKFLOW_CONFIG]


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


def test_core_sizes() -> None:
    for path, limit in SIZE_LIMITS.items():
        size = len(path.read_bytes())
        assert size <= limit, (f"{_rel(path)} has {size} bytes, limit {limit}. "
                               "Move details into a module.")
    for path in (p for kind in STANDARDS for p in _modules(kind)):
        size = len(path.read_bytes())
        assert size <= MODULE_LIMIT, (f"{_rel(path)} has {size} bytes, limit {MODULE_LIMIT}. "
                                      "Split the module and update the load matrix.")


def _front_matter(path: Path) -> str:
    m = re.search(r"^---\n(.*?)\n---", path.read_text(encoding="utf-8"), re.S)
    assert m, f"{_rel(path)} needs a front matter block."
    return m.group(1)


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


def test_agents_md_has_the_rules_of_this_repository() -> None:
    text = AGENTS_MD.read_text(encoding="utf-8")
    for needle, why in (
        (".claude/skills/develop/rules.md", "the rules of the workflow, also for findings"),
        (".claude/workflow/config.md", "the facts of this repository for the workflow"),
        ("b0r1sp <b0r1sp@users.noreply.github.com>", "the commit author"),
        ("plugin/mcp/beancount_mcp/webui/", "the rule that only the release commits the page"),
        ("plugin/ui/src/data/local.json", "the rule that real book data stays local"),
        ("tests/test_webui.py", "the sandbox rule for the tests that open a port"),
    ):
        assert needle in text, (
            f"AGENTS.md must name {needle}: {why} (spec #408, Q5 and Q8).")


def test_agents_md_has_the_rules_for_pull_requests() -> None:
    text = AGENTS_MD.read_text(encoding="utf-8")
    login = re.search(r"Commit author: `(\S+) <", WORKFLOW_CONFIG.read_text(encoding="utf-8"))
    assert login, f"{_rel(WORKFLOW_CONFIG)} lost the key \"Commit author\"."
    for needle, why in (
        (f"select(.user.login == \"{login.group(1)}\")",
         "the --jq filter that keeps only the PR comments of the developer"),
        ("only in a cloud session", "the rule that a PR from a fork runs only in a cloud session"),
        ("dev/adr/0425-harden-tools-page-ci.md", "the ADR of the two rules"),
    ):
        assert needle in text, f"AGENTS.md must name {needle}: {why} (spec #425)."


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


# Only the files of this repository. The package agent-dev-workflow checks its skills (spec #408,
# Q2).
@pytest.mark.parametrize("path", [AGENTS_MD, STANDARDS["language"][0], WORKFLOW_CONFIG], ids=_rel)
def test_no_rule_fixes_german_for_replies_to_the_developer(path: Path) -> None:
    text = path.read_text(encoding="utf-8")
    assert not re.search(r"(summar|repl|talk)\w* to the (user|developer) in German", text, re.I), (
        f"{_rel(path)} fixes German for the replies to the developer. Use the language of the "
        "developer's message (spec #5, Q12).")
    assert not re.search(r"to the developer in the chat \| Developer \| German", text), (
        f"{_rel(path)}: the table of audiences fixes German for the replies to the developer.")
    assert not re.search(r"(round|comment|recommendation)[^.]{0,60}\bin German\b", text, re.I), (
        f"{_rel(path)} fixes German for a round or a comment to the developer (spec #5, Q12).")
