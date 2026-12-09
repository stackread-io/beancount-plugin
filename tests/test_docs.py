"""Check the coverage and the links of the documentation (spec #5, Q8).

Coverage, both ways:

- each command in plugin/commands/ has a page in docs/reference/commands/, and each page names a
  command that exists;
- each MCP tool in server.py has an entry in docs/reference/mcp-tools.md, and each entry names a
  tool that exists;
- each BEANCOUNT_* variable that the code reads has an entry in docs/reference/environment.md,
  and each entry names a variable that the code reads.

Links: each relative link and each anchor in README.md, docs/**/*.md and dev/README.md resolves.
No relative link in docs/ leaves docs/: the docs site (mkdocs.yml) publishes only docs/.

Each check is a function that takes paths, so that the adversarial tests at the end can run it on
made-up files. A case that must fail and does not, or a case that must pass and does not, fails
here. Each assertion message says what to repair.
"""

from __future__ import annotations

import ast
import html
import json
import re
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parent.parent
COMMANDS = ROOT / "plugin" / "commands"
COMMAND_PAGES = ROOT / "docs" / "reference" / "commands"
SERVER = ROOT / "plugin" / "mcp" / "beancount_mcp" / "server.py"
MCP_TOOLS_DOC = ROOT / "docs" / "reference" / "mcp-tools.md"
CODE = ROOT / "plugin"
ENVIRONMENT_DOC = ROOT / "docs" / "reference" / "environment.md"
DOCS = ROOT / "docs"
REPO_URL = "https://github.com/b0r1sp/beancount-plugin"
LINKED_DOCS = [ROOT / "README.md", ROOT / "dev" / "README.md", *sorted(DOCS.rglob("*.md"))]

FENCE = re.compile(r"^ {0,3}(`{3,}|~{3,}).*?^ {0,3}\1[`~]*[^\S\n]*$", re.M | re.S)
INLINE_CODE = re.compile(r"`[^`\n]*`")
LINK = re.compile(r"\]\(([^)\s]+)(?:\s+\"[^\"]*\")?\)")
REF_DEFINITION = re.compile(r"^ {0,3}\[[^\]]+\]:[ \t]*<?([^\s>]+)>?", re.M)
HEADING = re.compile(r"^ {0,3}#{1,6}[ \t]+(.+?)[ \t#]*$", re.M)
HTML_ANCHOR = re.compile(r"<a\s+(?:id|name)=\"([^\"]+)\"", re.I)
ENTRY = re.compile(r"^## `([^`]+)`[ \t]*$", re.M)
ENV_NAME = re.compile(r"BEANCOUNT_[A-Z0-9_]+")


def _rel(path: Path) -> str:
    try:
        return path.relative_to(ROOT).as_posix()
    except ValueError:
        return path.name


def _without_code(text: str) -> str:
    """Text without fenced code blocks and code spans: a link or heading there is an example."""
    return INLINE_CODE.sub("", FENCE.sub("", text))


# --- Coverage ------------------------------------------------------------------------------------


def command_gaps(commands: Path, pages: Path) -> list[str]:
    """Each command needs a page, each page a command, and each page title names its command."""
    names = {p.stem for p in commands.glob("*.md")}
    page_names = {p.stem for p in pages.glob("*.md")}
    gaps = [f"command {n} has no page {_rel(pages)}/{n}.md" for n in sorted(names - page_names)]
    gaps += [f"page {_rel(pages)}/{n}.md names no command in {_rel(commands)}/"
              for n in sorted(page_names - names)]
    for name in sorted(names & page_names):
        first = (pages / f"{name}.md").read_text(encoding="utf-8").lstrip().splitlines()[:1]
        if first != [f"# /beancount:{name}"]:
            gaps.append(f"page {_rel(pages)}/{name}.md must start with '# /beancount:{name}'")
    return gaps


def server_tools(server: Path) -> set[str]:
    """Names of the functions that carry an @mcp.tool(...) decorator."""
    tools = set()
    for node in ast.walk(ast.parse(server.read_text(encoding="utf-8"))):
        if not isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef)):
            continue
        for deco in node.decorator_list:
            target = deco.func if isinstance(deco, ast.Call) else deco
            if isinstance(target, ast.Attribute) and target.attr == "tool":
                names = [k.value.value for k in getattr(deco, "keywords", [])
                         if k.arg == "name" and isinstance(k.value, ast.Constant)]
                tools.add(names[0] if names else node.name)
    return tools


def doc_entries(doc: Path) -> set[str]:
    """Names of the entries of a Reference page: each heading '## `name`'."""
    return set(ENTRY.findall(_without_fences(doc.read_text(encoding="utf-8"))))


def _without_fences(text: str) -> str:
    return FENCE.sub("", text)


def _source_files(code: Path, pattern: str) -> list[Path]:
    """Files of the code: not in tests, not in a hidden directory (.venv), not in node_modules."""
    skip = {"tests", "node_modules", "site-packages"}
    return sorted(p for p in code.rglob(pattern)
                  if not any(part in skip or part.startswith(".") for part in p.relative_to(code).parts[:-1]))


def code_env_vars(code: Path) -> set[str]:
    """BEANCOUNT_* names that the code reads: string literals in Python files, env keys in .mcp.json.

    Limit: a name that the code builds (f"BEANCOUNT_{x}") is not found. Write each name as one
    literal. A variable that the plugin sets for Beancount also counts: it needs an entry too.
    """
    names: set[str] = set()
    for path in _source_files(code, "*.py"):
        tree = ast.parse(path.read_text(encoding="utf-8"))
        for node in ast.walk(tree):
            if isinstance(node, ast.Constant) and isinstance(node.value, str):
                if ENV_NAME.fullmatch(node.value):
                    names.add(node.value)
    for path in _source_files(code, ".mcp.json"):
        for server in json.loads(path.read_text(encoding="utf-8")).get("mcpServers", {}).values():
            names.update(k for k in server.get("env", {}) if ENV_NAME.fullmatch(k))
    return names


def coverage_gaps(kind: str, in_code: set[str], doc: Path) -> list[str]:
    entries = doc_entries(doc)
    gaps = [f"{kind} {n} has no entry '## `{n}`' in {_rel(doc)}" for n in sorted(in_code - entries)]
    gaps += [f"entry '## `{n}`' in {_rel(doc)} names no {kind} in the code" for n in sorted(entries - in_code)]
    return gaps


def test_each_command_has_a_page_and_each_page_a_command() -> None:
    gaps = command_gaps(COMMANDS, COMMAND_PAGES)
    assert not gaps, "Add or remove the page, or correct its title: " + "; ".join(gaps)


def test_each_mcp_tool_has_an_entry_and_each_entry_a_tool() -> None:
    tools = server_tools(SERVER)
    assert tools, f"No @mcp.tool found in {_rel(SERVER)}."
    gaps = coverage_gaps("MCP tool", tools, MCP_TOOLS_DOC)
    assert not gaps, "Add or remove the entry: " + "; ".join(gaps)


def test_each_environment_variable_has_an_entry_and_each_entry_a_variable() -> None:
    names = code_env_vars(CODE)
    assert names, f"No BEANCOUNT_* variable found in {_rel(CODE)}."
    gaps = coverage_gaps("variable", names, ENVIRONMENT_DOC)
    assert not gaps, "Add or remove the entry: " + "; ".join(gaps)


# --- Links ---------------------------------------------------------------------------------------


def slug(heading: str) -> str:
    """The anchor that GitHub makes from a heading."""
    text = re.sub(r"!?\[([^\]]*)\]\([^)]*\)", r"\1", heading)  # link text only
    text = html.unescape(re.sub(r"<[^>]+>", "", text))
    text = re.sub(r"(\*{1,3})(\S(?:.*?\S)?)\1", r"\2", text)  # *emphasis*
    text = re.sub(r"(?<!\w)(_{1,3})(\S(?:.*?\S)?)\1(?!\w)", r"\2", text)  # _emphasis_, not snake_case
    text = text.strip().lower()
    text = re.sub(r"[^\w\- ]", "", text)
    return text.replace(" ", "-")


def anchors(path: Path) -> set[str]:
    """Each anchor of a Markdown file: headings (with -1, -2 for repeats) and <a id|name>."""
    text = _without_fences(path.read_text(encoding="utf-8"))
    found: set[str] = set(HTML_ANCHOR.findall(text))
    seen: dict[str, int] = {}
    for heading in HEADING.findall(text):
        base = slug(heading)
        n = seen.get(base, 0)
        seen[base] = n + 1
        found.add(base if n == 0 else f"{base}-{n}")
    return found


def broken_links(path: Path) -> list[str]:
    """Relative links of a Markdown file whose file or anchor does not exist."""
    broken = []
    text = _without_code(path.read_text(encoding="utf-8"))
    for target in LINK.findall(text) + REF_DEFINITION.findall(text):
        if re.match(r"[a-z][a-z0-9+.-]*:", target, re.I) or target.startswith("<"):
            continue  # external link (https:, mailto:) or a placeholder
        file_part, _, anchor = target.partition("#")
        dest = (path.parent / file_part).resolve() if file_part else path
        if not dest.exists():
            broken.append(f"{target} (no file)")
        elif anchor and dest.suffix == ".md" and anchor not in anchors(dest):
            broken.append(f"{target} (no heading #{anchor})")
    return broken


def links_out_of(path: Path, folder: Path) -> list[str]:
    """Relative links of a Markdown file whose target is outside the folder."""
    out = []
    text = _without_code(path.read_text(encoding="utf-8"))
    for target in LINK.findall(text) + REF_DEFINITION.findall(text):
        if re.match(r"[a-z][a-z0-9+.-]*:", target, re.I) or target.startswith("<"):
            continue  # external link (https:, mailto:) or a placeholder
        file_part = target.partition("#")[0]
        dest = (path.parent / file_part).resolve() if file_part else path.resolve()
        if not dest.is_relative_to(folder.resolve()):
            out.append(target)
    return out


@pytest.mark.parametrize("path", sorted(DOCS.rglob("*.md")), ids=_rel)
def test_no_relative_link_leaves_docs(path: Path) -> None:
    out = links_out_of(path, DOCS)
    assert not out, (f"{_rel(path)} links out of docs/, and the docs site does not publish the "
                     f"target. Use the GitHub URL, for example {REPO_URL}#readme: {out}")


@pytest.mark.parametrize("path", LINKED_DOCS, ids=_rel)
def test_relative_links_and_anchors_resolve(path: Path) -> None:
    broken = broken_links(path)
    assert not broken, f"{_rel(path)} has broken links; correct the path or the anchor: {broken}"


# --- Adversarial cases: each check must fail on a gap and pass without one -----------------------


def _write(path: Path, text: str) -> Path:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(text, encoding="utf-8")
    return path


@pytest.fixture
def commands(tmp_path: Path) -> tuple[Path, Path]:
    cmd, pages = tmp_path / "commands", tmp_path / "pages"
    for name in ("init", "status"):
        _write(cmd / f"{name}.md", "---\ndescription: x\n---\n")
        _write(pages / f"{name}.md", f"# /beancount:{name}\n\nText.\n")
    return cmd, pages


def test_commands_pass_when_each_has_a_page(commands: tuple[Path, Path]) -> None:
    assert command_gaps(*commands) == []


def test_commands_fail_for_a_command_without_a_page(commands: tuple[Path, Path]) -> None:
    cmd, pages = commands
    _write(cmd / "undo.md", "---\ndescription: x\n---\n")
    assert any("command undo has no page" in g for g in command_gaps(cmd, pages))


def test_commands_fail_for_a_page_without_a_command(commands: tuple[Path, Path]) -> None:
    cmd, pages = commands
    _write(pages / "old.md", "# /beancount:old\n")
    assert any("old.md names no command" in g for g in command_gaps(cmd, pages))


def test_commands_fail_for_a_page_with_a_wrong_title(commands: tuple[Path, Path]) -> None:
    cmd, pages = commands
    _write(pages / "status.md", "# /beancount:init\n")
    assert any("must start with '# /beancount:status'" in g for g in command_gaps(cmd, pages))


SERVER_SOURCE = '''
from mcp.server.fastmcp import FastMCP
mcp = FastMCP("x")

@mcp.tool(title="A")
def book_status() -> str:
    return ""

@mcp.tool
def history() -> str:
    return ""

@mcp.tool(name="revert")
def _revert_impl() -> str:
    return ""

@mcp.prompt()
def bookkeeping() -> str:
    return ""

def _helper() -> None:
    pass
'''

TOOLS_DOC = """# MCP tools

## Overview

## `book_status`

```markdown
## `not_an_entry`
```

## `history`

## `revert`
"""


def test_tools_pass_when_each_has_an_entry(tmp_path: Path) -> None:
    tools = server_tools(_write(tmp_path / "server.py", SERVER_SOURCE))
    assert tools == {"book_status", "history", "revert"}
    assert coverage_gaps("MCP tool", tools, _write(tmp_path / "tools.md", TOOLS_DOC)) == []


def test_tools_fail_for_a_tool_without_an_entry(tmp_path: Path) -> None:
    doc = _write(tmp_path / "tools.md", TOOLS_DOC.replace("## `history`\n", ""))
    gaps = coverage_gaps("MCP tool", {"book_status", "history", "revert"}, doc)
    assert gaps == [f"MCP tool history has no entry '## `history`' in {doc.name}"]


def test_tools_fail_for_an_entry_without_a_tool(tmp_path: Path) -> None:
    doc = _write(tmp_path / "tools.md", TOOLS_DOC + "\n## `removed_tool`\n")
    gaps = coverage_gaps("MCP tool", {"book_status", "history", "revert"}, doc)
    assert gaps == [f"entry '## `removed_tool`' in {doc.name} names no MCP tool in the code"]


def test_env_vars_found_in_code_and_mcp_json(tmp_path: Path) -> None:
    _write(tmp_path / "pkg" / "a.py", '# BEANCOUNT_COMMENT is not read\nENV = "BEANCOUNT_BOOK"\n')
    _write(tmp_path / "pkg" / "b.py", "x = {'BEANCOUNT_CACHE': '1'}\ny = 'see BEANCOUNT_TEXT'\n")
    _write(tmp_path / "tests" / "t.py", 'z = "BEANCOUNT_TEST_ONLY"\n')
    _write(tmp_path / ".venv" / "lib" / "v.py", 'z = "BEANCOUNT_VENV"\n')
    _write(tmp_path / ".mcp.json", json.dumps({"mcpServers": {"b": {"env": {"BEANCOUNT_JSON": ""}}}}))
    assert code_env_vars(tmp_path) == {"BEANCOUNT_BOOK", "BEANCOUNT_CACHE", "BEANCOUNT_JSON"}


def test_env_vars_fail_for_a_variable_without_an_entry(tmp_path: Path) -> None:
    doc = _write(tmp_path / "env.md", "# Environment variables\n\n## `BEANCOUNT_BOOK`\n")
    gaps = coverage_gaps("variable", {"BEANCOUNT_BOOK", "BEANCOUNT_NEW"}, doc)
    assert gaps == [f"variable BEANCOUNT_NEW has no entry '## `BEANCOUNT_NEW`' in {doc.name}"]


def test_env_vars_fail_for_an_entry_without_a_variable(tmp_path: Path) -> None:
    doc = _write(tmp_path / "env.md", "# Environment variables\n\n## `BEANCOUNT_BOOK`\n\n## `BEANCOUNT_OLD`\n")
    gaps = coverage_gaps("variable", {"BEANCOUNT_BOOK"}, doc)
    assert gaps == [f"entry '## `BEANCOUNT_OLD`' in {doc.name} names no variable in the code"]


@pytest.mark.parametrize(("heading", "expected"), [
    ("`book_location`", "book_location"),
    ("`BEANCOUNT_BOOK`", "beancount_book"),
    ("Beancount does the bookkeeping, not the LLM", "beancount-does-the-bookkeeping-not-the-llm"),
    ("Step 2: Import a file", "step-2-import-a-file"),
    ("Prompt and resource", "prompt-and-resource"),
    ("Use [Fava](https://beancount.github.io/fava/)", "use-fava"),
    ("Konto für Ausgaben", "konto-für-ausgaben"),
    ("_Note_", "note"),
    ("**Bold** text", "bold-text"),
    ("Q &amp; A", "q--a"),
    ("snake_case_name", "snake_case_name"),
])
def test_slug_matches_github(heading: str, expected: str) -> None:
    assert slug(heading) == expected


@pytest.fixture
def pages(tmp_path: Path) -> Path:
    _write(tmp_path / "docs" / "learn.md",
           "# Learn\n\n## Location of your data\n\n## Notes\n\n## Notes\n\n<a id=\"custom\"></a>\n")
    _write(tmp_path / "docs" / "image.png", "")
    return tmp_path


LINKS_THAT_PASS = [
    "[a](learn.md)",
    "[a](learn.md#location-of-your-data)",
    "[a](learn.md#notes-1)",
    "[a](learn.md#custom)",
    "[a](image.png)",
    "[a](#own-heading)",
    "[a](https://example.com/missing#nothing)",
    "[a](mailto:someone@example.com)",
    "[a](<book>/reports)",
    "`[a](missing.md)` in a code span",
    "```\n[a](missing.md)\n```",
    '[a](learn.md "Title")',
    "[a][r]\n\n[r]: learn.md#custom",
    "````markdown\n```\n[a](missing.md)\n```\n````",
]

LINKS_THAT_FAIL = [
    ("[a](missing.md)", "missing.md (no file)"),
    ("[a](learn.md#no-such-heading)", "learn.md#no-such-heading (no heading #no-such-heading)"),
    ("[a](learn.md#notes-2)", "learn.md#notes-2 (no heading #notes-2)"),
    ("[a](#missing-here)", "#missing-here (no heading #missing-here)"),
    ("[a](../learn.md)", "../learn.md (no file)"),
    ("[a][r]\n\n[r]: gone.md", "gone.md (no file)"),
]


@pytest.mark.parametrize("link", LINKS_THAT_PASS)
def test_link_passes(pages: Path, link: str) -> None:
    page = _write(pages / "docs" / "page.md", f"# Page\n\n## Own heading\n\n{link}\n")
    assert broken_links(page) == []


@pytest.mark.parametrize(("link", "finding"), LINKS_THAT_FAIL)
def test_link_fails(pages: Path, link: str, finding: str) -> None:
    page = _write(pages / "docs" / "page.md", f"# Page\n\n{link}\n")
    assert broken_links(page) == [finding]


@pytest.mark.parametrize("link", [
    "[a](learn.md#notes)",
    "[a](guides/page.md)",
    f"[a]({REPO_URL}#readme)",
    "`[a](../README.md)` in a code span",
])
def test_link_stays_in_docs(pages: Path, link: str) -> None:
    page = _write(pages / "docs" / "page.md", f"# Page\n\n{link}\n")
    assert links_out_of(page, pages / "docs") == []


@pytest.mark.parametrize(("link", "finding"), [
    ("[a](../README.md)", "../README.md"),
    ("[a](../dev/README.md#tests)", "../dev/README.md#tests"),
    ("[a][r]\n\n[r]: ../LICENSE", "../LICENSE"),
])
def test_link_leaves_docs(pages: Path, link: str, finding: str) -> None:
    page = _write(pages / "docs" / "page.md", f"# Page\n\n{link}\n")
    assert links_out_of(page, pages / "docs") == [finding]
