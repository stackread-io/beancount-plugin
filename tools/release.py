"""Prepare a release in the working tree, or print the notes of a released version.

Usage:
    uv run --project plugin python tools/release.py <version> [--date YYYY-MM-DD]
    uv run --project plugin python tools/release.py --notes <version>

The script works on the working tree. It does not commit, push or tag. The procedure around it is
in dev/README.md, section "Make a release" (spec #336, decision Q13).

Mode <version>: prepare the release. It does these steps:

1. It reads the section "## Unreleased" of docs/changelog.md and each fragment
   changelog.d/<n>.md (format: changelog.d/README.md).
2. It writes the section "## <version> - <date>" under an empty "## Unreleased". The groups come
   in the order Added, Changed, Removed, Fixed. Each group holds the entries of "Unreleased"
   first, then the entries of the fragments in the order of their numbers.
3. It deletes the fragments. It keeps changelog.d/README.md.
4. It sets the version in plugin/.claude-plugin/plugin.json and in
   plugin/mcp/beancount_mcp/__init__.py (__version__).
5. It prints the section of the new version, for the text of the GitHub release. The printed
   text has absolute links to the docs site; docs/changelog.md keeps the relative links.

It stops with an error and changes no file when the version is not X.Y.Z, when the version is not
higher than the current version, or when there is no entry at all.

Mode --notes <version>: print the section "## <version> - <date>" of docs/changelog.md without
its heading line, with absolute links to the docs site. It changes no file. The workflow
.github/workflows/release.yml uses the printed text as the body of the GitHub release (spec #408,
decision Q15). It stops with an error when docs/changelog.md has no section of the version.

Exit code 0: the release is prepared, or the notes are printed. 1: an error, no file changed.
2: usage error (argparse).
"""

from __future__ import annotations

import argparse
import datetime
import json
import os
import re
import sys
from dataclasses import dataclass, field
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
GROUPS = ("Added", "Changed", "Removed", "Fixed")
VERSION = re.compile(r"^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$")
# The docs site publishes docs/ (mkdocs.yml, site_url). A page x/y.md is at x/y/.
DOCS_SITE = "https://b0r1sp.github.io/beancount-plugin/"
RELATIVE_LINK = re.compile(r"\]\((?![a-z][a-z0-9+.-]*:|#|/)([^)#\s]+)\.md(#[^)\s]*)?\)")
DATE = re.compile(r"^\d{4}-\d{2}-\d{2}$")
INIT_VERSION = re.compile(r'^__version__ = "([^"]*)"$', re.MULTILINE)

CHANGELOG = Path("docs/changelog.md")
FRAGMENTS = Path("changelog.d")
PLUGIN_JSON = Path("plugin/.claude-plugin/plugin.json")
INIT_PY = Path("plugin/mcp/beancount_mcp/__init__.py")


class ReleaseError(Exception):
    """An error that stops the release before it changes a file."""


@dataclass
class Entries:
    """The entries of each group. An entry is a list of lines: the bullet line, then its
    continuation lines."""

    groups: dict[str, list[list[str]]] = field(
        default_factory=lambda: {group: [] for group in GROUPS})

    def add(self, other: Entries) -> None:
        for group in GROUPS:
            self.groups[group].extend(other.groups[group])

    def count(self) -> int:
        return sum(len(entries) for entries in self.groups.values())


def parse_groups(lines: list[str], where: str) -> Entries:
    """Read the groups "### <group>" and their bullet entries. where names the source in an
    error, for example "changelog.d/336.md"."""
    entries = Entries()
    current: list[list[str]] | None = None
    entry: list[str] | None = None
    for number, line in enumerate(lines, start=1):
        if not line.strip():
            entry = None
            continue
        heading = re.fullmatch(r"### (\w+)\s*", line)
        if heading:
            group = heading.group(1)
            if group not in GROUPS:
                raise ReleaseError(f"{where}:{number}: \"{line.strip()}\" is not a group. Use only "
                                   f"{', '.join('### ' + g for g in GROUPS)}.")
            current = entries.groups[group]
            entry = None
            continue
        if line.startswith("- ") and current is not None:
            entry = [line.rstrip()]
            current.append(entry)
            continue
        if line.startswith("  ") and line.strip() and entry is not None:
            entry.append(line.rstrip())
            continue
        raise ReleaseError(f"{where}:{number}: \"{line.strip()}\" is not an entry under a group. "
                           f"Repair it before the release (format: changelog.d/README.md).")
    return entries


def split_changelog(text: str) -> tuple[list[str], list[str], list[str]]:
    """Split the changelog into the lines before "## Unreleased", the lines of the section
    "Unreleased" without its heading, and the lines from the next section on."""
    lines = text.splitlines()
    try:
        start = lines.index("## Unreleased")
    except ValueError:
        raise ReleaseError(f"{CHANGELOG}: the heading \"## Unreleased\" is missing.") from None
    end = next((i for i in range(start + 1, len(lines)) if lines[i].startswith("## ")),
               len(lines))
    return lines[:start], lines[start + 1:end], lines[end:]


def render_section(version: str, date: str, entries: Entries) -> list[str]:
    """Return the lines of the section of the new version, without a trailing blank line."""
    out = [f"## {version} - {date}"]
    for group in GROUPS:
        if not entries.groups[group]:
            continue
        out += ["", f"### {group}", ""]
        for entry in entries.groups[group]:
            out += entry
    return out


def absolute_links(text: str) -> str:
    """Replace each relative link to a page of docs/ with its address on the docs site. The
    changelog links relative to docs/. The GitHub release needs absolute links."""
    def replace(match: re.Match[str]) -> str:
        page, anchor = match.group(1), match.group(2) or ""
        if page == "README":
            path = ""
        elif page.endswith("/README"):
            path = page[: -len("README")]
        else:
            path = page + "/"
        return f"]({DOCS_SITE}{path}{anchor})"
    return RELATIVE_LINK.sub(replace, text)


def release_notes(root: Path, version: str) -> str:
    """Return the text of the section "## <version> - <date>" of the changelog, without its
    heading line and without blank lines at the start and the end. The links stay relative.
    Raise ReleaseError when the changelog has no section of the version or the section is
    empty."""
    parse_version(version)
    lines = (root / CHANGELOG).read_text(encoding="utf-8").splitlines()
    start = next((i for i, line in enumerate(lines)
                  if line == f"## {version}" or line.startswith(f"## {version} ")), None)
    if start is None:
        raise ReleaseError(f"{CHANGELOG} has no section \"## {version} - <date>\".")
    end = next((i for i in range(start + 1, len(lines)) if lines[i].startswith("## ")),
               len(lines))
    body = "\n".join(lines[start + 1:end]).strip("\n")
    if not body.strip():
        raise ReleaseError(f"The section \"## {version}\" of {CHANGELOG} is empty.")
    return body + "\n"


def _write_all(files: dict[Path, str], delete: list[Path]) -> None:
    """Write each file through a temporary file and os.replace, then delete the fragments. An
    error before the first os.replace changes no file."""
    temporary: dict[Path, Path] = {}
    try:
        for path, text in files.items():
            tmp = path.with_name(path.name + ".release-tmp")
            tmp.write_text(text, encoding="utf-8")
            temporary[path] = tmp
    except OSError:
        for tmp in temporary.values():
            tmp.unlink(missing_ok=True)
        raise
    for path, tmp in temporary.items():
        os.replace(tmp, path)
    for path in delete:
        path.unlink()


def parse_version(text: str) -> tuple[int, int, int]:
    match = VERSION.match(text)
    if not match:
        raise ReleaseError(f"The version \"{text}\" is not X.Y.Z, for example 0.4.0.")
    return int(match.group(1)), int(match.group(2)), int(match.group(3))


def current_versions(root: Path) -> tuple[str, str]:
    plugin = json.loads((root / PLUGIN_JSON).read_text(encoding="utf-8"))["version"]
    match = INIT_VERSION.search((root / INIT_PY).read_text(encoding="utf-8"))
    if not match:
        raise ReleaseError(f"{INIT_PY}: the line __version__ = \"X.Y.Z\" is missing.")
    return plugin, match.group(1)


def prepare(root: Path, version: str, date: str) -> str:
    """Prepare the release in root. Return the section of the new version. Raise ReleaseError
    and change no file on an error."""
    new = parse_version(version)
    if not DATE.match(date):
        raise ReleaseError(f"The date \"{date}\" is not YYYY-MM-DD.")
    try:
        datetime.date.fromisoformat(date)
    except ValueError:
        raise ReleaseError(f"The date \"{date}\" is not a valid date.") from None

    plugin_version, init_version = current_versions(root)
    if plugin_version != init_version:
        raise ReleaseError(f"The versions differ: {PLUGIN_JSON} has {plugin_version}, {INIT_PY} "
                           f"has {init_version}. Make them equal first.")
    if new <= parse_version(plugin_version):
        raise ReleaseError(f"The version {version} is not higher than the current version "
                           f"{plugin_version}.")

    changelog_path = root / CHANGELOG
    head, unreleased, rest = split_changelog(changelog_path.read_text(encoding="utf-8"))
    entries = parse_groups(unreleased, f"{CHANGELOG} (Unreleased)")

    fragments = sorted(
        (p for p in (root / FRAGMENTS).glob("*.md") if p.name != "README.md"),
        key=lambda p: (0, int(p.stem)) if p.stem.isdigit() else (1, p.stem))
    for path in fragments:
        if not path.stem.isdigit():
            raise ReleaseError(f"{FRAGMENTS / path.name}: the name must be <spec-n>.md.")
        lines = path.read_text(encoding="utf-8").splitlines()
        entries.add(parse_groups(lines, (FRAGMENTS / path.name).as_posix()))

    if entries.count() == 0:
        raise ReleaseError(f"There is no entry: \"## Unreleased\" in {CHANGELOG} is empty and "
                           f"{FRAGMENTS}/ has no fragment.")

    section = render_section(version, date, entries)
    new_changelog = head + ["## Unreleased", ""] + section + ([""] + rest if rest else [])
    plugin_text = (root / PLUGIN_JSON).read_text(encoding="utf-8")
    plugin_text, plugin_count = re.subn(r'("version":\s*")[^"]*(")', rf"\g<1>{version}\g<2>",
                                        plugin_text, count=1)
    init_text, init_count = INIT_VERSION.subn(f'__version__ = "{version}"',
                                              (root / INIT_PY).read_text(encoding="utf-8"))
    if plugin_count != 1 or init_count != 1:
        raise ReleaseError("The version line was not found in both version files.")

    # All checks passed. From here on, the script writes.
    _write_all({changelog_path: "\n".join(new_changelog) + "\n",
                root / PLUGIN_JSON: plugin_text,
                root / INIT_PY: init_text}, fragments)
    return "\n".join(section) + "\n"


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(
        description="Prepare a release in the working tree, or print the notes of a version.")
    mode = parser.add_mutually_exclusive_group(required=True)
    mode.add_argument("version", nargs="?", help="the new version, X.Y.Z, for example 0.4.0")
    mode.add_argument("--notes", metavar="VERSION",
                      help="print the section of a released version with absolute links; "
                           "change no file")
    parser.add_argument("--date", default=datetime.date.today().isoformat(),
                        help="the date of the release, YYYY-MM-DD (default: today)")
    parser.add_argument("--root", type=Path, default=ROOT,
                        help="the root of the repository (default: this repository)")
    args = parser.parse_args(argv)
    if args.notes is not None:
        try:
            notes = release_notes(args.root, args.notes)
        except ReleaseError as error:
            print(f"release.py: {error} No file changed.", file=sys.stderr)
            return 1
        except OSError as error:
            print(f"release.py: {error}.", file=sys.stderr)
            return 1
        print(absolute_links(notes), end="")
        return 0
    try:
        section = prepare(args.root, args.version, args.date)
    except ReleaseError as error:
        print(f"release.py: {error} No file changed.", file=sys.stderr)
        return 1
    except OSError as error:
        print(f"release.py: {error}. Check the files with git status and git diff.",
              file=sys.stderr)
        return 1
    print(absolute_links(section), end="")
    return 0


if __name__ == "__main__":
    sys.exit(main())
