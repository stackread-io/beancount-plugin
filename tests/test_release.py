"""Tests of tools/release.py on a temporary copy of the release files (spec #336, ticket #340).

The script merges "## Unreleased" of docs/changelog.md and the fragments changelog.d/<n>.md into
the section of a new version, deletes the fragments and sets the version in both version files.
On an error it changes no file.
"""

from __future__ import annotations

import importlib.util
import json
import sys
from pathlib import Path

import pytest

_ROOT = Path(__file__).resolve().parents[1]
_spec = importlib.util.spec_from_file_location("release", _ROOT / "tools" / "release.py")
release = importlib.util.module_from_spec(_spec)
sys.modules[_spec.name] = release
_spec.loader.exec_module(release)

CHANGELOG = """\
# Changelog

The changes of the plugin that you can see, for each release. The newest release is first.

## Unreleased

### Added

- Entry A1 of Unreleased.
- Entry A2 of Unreleased, which is long and
  goes on in a second line.

## 0.3.0 - 2026-12-06

### Added

- Old entry.
"""

FRAGMENT_337 = """\
### Added

- Entry A of fragment 337.

### Fixed

- Fix of fragment 337.
"""

FRAGMENT_1000 = """\
### Changed

- Change of fragment 1000.

### Fixed

- Fix of fragment 1000.
"""

INIT_PY = '"""Beancount MCP server package."""\n__version__ = "0.3.0"\n'


def _plugin_json(version: str = "0.3.0") -> str:
    return json.dumps({"name": "beancount", "version": version, "license": "MIT"}, indent=2) + "\n"


@pytest.fixture
def root(tmp_path: Path) -> Path:
    """A temporary copy of the files that the release reads and writes."""
    (tmp_path / "docs").mkdir()
    (tmp_path / "docs" / "changelog.md").write_text(CHANGELOG, encoding="utf-8")
    fragments = tmp_path / "changelog.d"
    fragments.mkdir()
    (fragments / "README.md").write_text("# Changelog fragments\n", encoding="utf-8")
    # 1000 after 337: the order is by number, not by name.
    (fragments / "1000.md").write_text(FRAGMENT_1000, encoding="utf-8")
    (fragments / "337.md").write_text(FRAGMENT_337, encoding="utf-8")
    (tmp_path / "plugin" / ".claude-plugin").mkdir(parents=True)
    (tmp_path / "plugin" / ".claude-plugin" / "plugin.json").write_text(_plugin_json(),
                                                                         encoding="utf-8")
    (tmp_path / "plugin" / "mcp" / "beancount_mcp").mkdir(parents=True)
    (tmp_path / "plugin" / "mcp" / "beancount_mcp" / "__init__.py").write_text(INIT_PY,
                                                                                encoding="utf-8")
    return tmp_path


def _snapshot(root: Path) -> dict[str, str]:
    return {p.relative_to(root).as_posix(): p.read_text(encoding="utf-8")
            for p in sorted(root.rglob("*")) if p.is_file()}


def _run(root: Path, *args: str) -> int:
    return release.main([*args, "--root", str(root)])


def _changelog(root: Path) -> str:
    return (root / "docs" / "changelog.md").read_text(encoding="utf-8")


def test_the_release_merges_unreleased_and_the_fragments(root: Path, capsys) -> None:
    assert _run(root, "0.4.0", "--date", "2026-12-20") == 0
    expected_section = """\
## 0.4.0 - 2026-12-20

### Added

- Entry A1 of Unreleased.
- Entry A2 of Unreleased, which is long and
  goes on in a second line.
- Entry A of fragment 337.

### Changed

- Change of fragment 1000.

### Fixed

- Fix of fragment 337.
- Fix of fragment 1000.
"""
    text = _changelog(root)
    assert "## Unreleased\n\n" + expected_section + "\n## 0.3.0 - 2026-12-06\n" in text
    assert text.startswith("# Changelog\n")
    assert text.endswith("- Old entry.\n")
    assert capsys.readouterr().out == expected_section


def test_the_new_unreleased_is_empty(root: Path) -> None:
    assert _run(root, "0.4.0", "--date", "2026-12-20") == 0
    lines = _changelog(root).splitlines()
    start = lines.index("## Unreleased")
    assert lines[start + 1] == ""
    assert lines[start + 2] == "## 0.4.0 - 2026-12-20"


def test_the_groups_keep_their_order(root: Path) -> None:
    # A fragment with Removed and an Unreleased without groups: the order stays fixed.
    (root / "changelog.d" / "1000.md").write_text("### Removed\n\n- Gone.\n", encoding="utf-8")
    assert _run(root, "0.4.0", "--date", "2026-12-20") == 0
    text = _changelog(root)
    positions = [text.index(f"### {group}\n") for group in ("Added", "Removed", "Fixed")]
    assert positions == sorted(positions)
    assert "### Changed" not in text.split("## 0.3.0")[0]


def test_the_release_deletes_the_fragments_but_not_the_readme(root: Path) -> None:
    assert _run(root, "0.4.0", "--date", "2026-12-20") == 0
    assert sorted(p.name for p in (root / "changelog.d").iterdir()) == ["README.md"]


def test_the_release_sets_the_version_in_both_files(root: Path) -> None:
    assert _run(root, "0.4.0", "--date", "2026-12-20") == 0
    plugin = json.loads((root / "plugin/.claude-plugin/plugin.json").read_text(encoding="utf-8"))
    assert plugin["version"] == "0.4.0"
    assert plugin["name"] == "beancount"
    init = (root / "plugin/mcp/beancount_mcp/__init__.py").read_text(encoding="utf-8")
    assert '__version__ = "0.4.0"' in init
    assert init.startswith('"""Beancount MCP server package."""\n')


def test_fragments_alone_are_enough(root: Path) -> None:
    (root / "docs" / "changelog.md").write_text(
        "# Changelog\n\n## Unreleased\n\n## 0.3.0 - 2026-12-06\n\n### Added\n\n- Old entry.\n",
        encoding="utf-8")
    assert _run(root, "0.4.0", "--date", "2026-12-20") == 0
    assert "## 0.4.0 - 2026-12-20\n\n### Added\n\n- Entry A of fragment 337.\n" in _changelog(root)


@pytest.mark.parametrize(("link", "address"), [
    ("[Learn](learn.md)", "[Learn](https://b0r1sp.github.io/beancount-plugin/learn/)"),
    ("[Guides](README.md#guides)", "[Guides](https://b0r1sp.github.io/beancount-plugin/#guides)"),
    ("[`list_debts`](reference/mcp-tools.md#list_debts)",
     "[`list_debts`](https://b0r1sp.github.io/beancount-plugin/reference/mcp-tools/#list_debts)"),
    ("[Ref](reference/README.md)", "[Ref](https://b0r1sp.github.io/beancount-plugin/reference/)"),
    ("[Site](https://example.org/a.md)", "[Site](https://example.org/a.md)"),
    ("[Anchor](#make-a-release)", "[Anchor](#make-a-release)"),
])
def test_the_printed_section_has_absolute_links(link: str, address: str) -> None:
    assert release.absolute_links(f"- See {link}.\n") == f"- See {address}.\n"


def test_the_changelog_keeps_relative_links(root: Path, capsys) -> None:
    (root / "changelog.d" / "337.md").write_text("### Added\n\n- See [Learn](learn.md#the-book).\n",
                                                 encoding="utf-8")
    assert _run(root, "0.4.0", "--date", "2026-12-20") == 0
    assert "- See [Learn](learn.md#the-book).\n" in _changelog(root)
    assert "(https://b0r1sp.github.io/beancount-plugin/learn/#the-book)" in capsys.readouterr().out


def test_the_release_leaves_no_temporary_file(root: Path) -> None:
    assert _run(root, "0.4.0", "--date", "2026-12-20") == 0
    assert not list(root.rglob("*.release-tmp"))


@pytest.mark.parametrize("version", ["0.3.0", "0.2.9", "1.0", "v0.4.0", "0.4.0-rc1", "0.4",
                                     "0.04.0"])
def test_a_wrong_version_fails_and_changes_no_file(root: Path, version: str, capsys) -> None:
    before = _snapshot(root)
    assert _run(root, version, "--date", "2026-12-20") == 1
    assert _snapshot(root) == before
    assert "No file changed." in capsys.readouterr().err


def test_no_entry_fails_and_changes_no_file(root: Path, capsys) -> None:
    (root / "docs" / "changelog.md").write_text(
        "# Changelog\n\n## Unreleased\n\n## 0.3.0 - 2026-12-06\n\n### Added\n\n- Old entry.\n",
        encoding="utf-8")
    for name in ("337.md", "1000.md"):
        (root / "changelog.d" / name).unlink()
    before = _snapshot(root)
    assert _run(root, "0.4.0", "--date", "2026-12-20") == 1
    assert _snapshot(root) == before
    assert "There is no entry" in capsys.readouterr().err


@pytest.mark.parametrize(("name", "text", "words"), [
    ("337.md", "## Unreleased\n\n- Entry.\n", "is not an entry"),
    ("337.md", "### Security\n\n- Entry.\n", "is not a group"),
    ("notes.md", "### Added\n\n- Entry.\n", "the name must be"),
])
def test_a_wrong_fragment_fails_and_changes_no_file(root: Path, name: str, text: str,
                                                   words: str, capsys) -> None:
    (root / "changelog.d" / name).write_text(text, encoding="utf-8")
    before = _snapshot(root)
    assert _run(root, "0.4.0", "--date", "2026-12-20") == 1
    assert _snapshot(root) == before
    assert words in capsys.readouterr().err


def test_a_wrong_date_fails_and_changes_no_file(root: Path) -> None:
    before = _snapshot(root)
    assert _run(root, "0.4.0", "--date", "2026-13-01") == 1
    assert _run(root, "0.4.0", "--date", "20.12.2026") == 1
    assert _snapshot(root) == before


def test_different_versions_in_the_two_files_fail(root: Path, capsys) -> None:
    (root / "plugin/.claude-plugin/plugin.json").write_text(_plugin_json("0.3.1"),
                                                            encoding="utf-8")
    before = _snapshot(root)
    assert _run(root, "0.4.0", "--date", "2026-12-20") == 1
    assert _snapshot(root) == before
    assert "The versions differ" in capsys.readouterr().err


def test_the_two_version_files_of_the_repository_agree() -> None:
    plugin, init = release.current_versions(_ROOT)
    assert plugin == init, (
        f"plugin/.claude-plugin/plugin.json has {plugin}, plugin/mcp/beancount_mcp/__init__.py has "
        f"{init}. Set both with tools/release.py (dev/README.md, section \"Make a release\").")


# Mode --notes (spec #408, ticket #410): the body of the GitHub release.

NOTES_CHANGELOG = """\
# Changelog

## Unreleased

### Added

- Not released yet.

## 0.4.0 - 2026-12-20

### Added

- See [Learn](learn.md#the-book).

### Fixed

- A fix.

## 0.3.0 - 2026-12-06

### Added

- Old entry.
"""


def test_notes_print_the_section_without_its_heading(root: Path, capsys) -> None:
    (root / "docs" / "changelog.md").write_text(NOTES_CHANGELOG, encoding="utf-8")
    assert _run(root, "--notes", "0.4.0") == 0
    assert capsys.readouterr().out == (
        "### Added\n\n"
        "- See [Learn](https://b0r1sp.github.io/beancount-plugin/learn/#the-book).\n\n"
        "### Fixed\n\n"
        "- A fix.\n")


def test_notes_of_the_last_section(root: Path, capsys) -> None:
    (root / "docs" / "changelog.md").write_text(NOTES_CHANGELOG, encoding="utf-8")
    assert _run(root, "--notes", "0.3.0") == 0
    assert capsys.readouterr().out == "### Added\n\n- Old entry.\n"


def test_notes_change_no_file(root: Path) -> None:
    (root / "docs" / "changelog.md").write_text(NOTES_CHANGELOG, encoding="utf-8")
    before = _snapshot(root)
    assert _run(root, "--notes", "0.4.0") == 0
    assert _snapshot(root) == before


@pytest.mark.parametrize("version", ["0.5.0", "0.4", "Unreleased"])
def test_notes_of_an_unknown_version_fail(root: Path, version: str, capsys) -> None:
    (root / "docs" / "changelog.md").write_text(NOTES_CHANGELOG, encoding="utf-8")
    before = _snapshot(root)
    assert _run(root, "--notes", version) == 1
    captured = capsys.readouterr()
    assert captured.out == ""
    assert "No file changed." in captured.err
    assert _snapshot(root) == before


def test_notes_and_a_version_together_are_a_usage_error(root: Path) -> None:
    with pytest.raises(SystemExit) as exit_info:
        _run(root, "0.5.0", "--notes", "0.4.0")
    assert exit_info.value.code == 2


def test_notes_of_the_newest_release_of_the_repository(capsys) -> None:
    # The workflow release.yml prints the notes of the version in plugin.json.
    version, _ = release.current_versions(_ROOT)
    assert release.main(["--notes", version]) == 0
    out = capsys.readouterr().out
    assert out.startswith("### ")
    assert "](learn.md" not in out


# The workflow .github/workflows/release.yml (spec #408, ticket #410). The checks read the text,
# so they need no PyYAML and run in step 1 of tools/check.sh.

RELEASE_YML = _ROOT / ".github" / "workflows" / "release.yml"


def _workflow() -> str:
    return RELEASE_YML.read_text(encoding="utf-8")


def test_the_workflow_runs_on_a_push_to_main() -> None:
    text = _workflow()
    assert "\non:\n  push:\n    branches: [main]\n" in text
    assert "pull_request" not in text.split("\njobs:")[0]


def test_the_workflow_writes_only_contents() -> None:
    text = _workflow()
    assert "\npermissions:\n  contents: write\n\njobs:" in text
    assert text.count("permissions:") == 1


def test_the_workflow_reads_the_version_from_plugin_json() -> None:
    assert 'json.load(open("plugin/.claude-plugin/plugin.json"))["version"]' in _workflow()


def test_the_workflow_checks_for_an_existing_tag() -> None:
    text = _workflow()
    assert 'git ls-remote origin "refs/tags/v$VERSION^{}"' in text
    assert 'echo "create=false" >> "$GITHUB_OUTPUT"' in text
    # Each step that writes runs only when the tag check allows it.
    for step in ("Write the notes of the release", "Create the annotated tag on the pushed commit",
                 "Create the GitHub release"):
        block = text.split(f"- name: {step}\n", 1)[1]
        assert block.lstrip().startswith("if: steps.tag.outputs.create"), step


def test_the_workflow_creates_the_annotated_tag_and_the_release() -> None:
    text = _workflow()
    assert 'git tag -a "v$VERSION" -m "Release $VERSION" "$SHA"' in text
    assert 'gh release create "v$VERSION" --verify-tag --title "$VERSION"' in text


def test_the_workflow_uses_the_notes_of_release_py() -> None:
    text = _workflow()
    assert 'python3 tools/release.py --notes "$VERSION" > "$RUNNER_TEMP/notes.md"' in text
    assert '--notes-file "$RUNNER_TEMP/notes.md"' in text


def test_the_workflow_tags_only_the_commit_that_changes_the_version() -> None:
    # A failed or skipped release run must not put the tag on a later push.
    text = _workflow()
    assert "fetch-depth: 2" in text
    assert "git show HEAD^1:plugin/.claude-plugin/plugin.json" in text
    assert 'if [ "$before" = "$VERSION" ]; then' in text
    # A concurrency group cancels a pending run, for example the run of the release merge.
    assert "concurrency:" not in text
