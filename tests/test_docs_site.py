"""Check the docs site: mkdocs.yml and tools/mkdocs_hooks.py (spec #19, Q1; ticket #20).

These tests need the dependency group "docs". Step 1 (Tests) of tools/check.sh leaves this file out
with --ignore. Step 2 (Docs site) of tools/check.sh runs it with the group "docs".

The adversarial tests build a small site with the configuration of mkdocs.yml. The strict build
must fail for a broken anchor and for a link that leaves docs/, and must pass without one.
"""

from __future__ import annotations

import re
import subprocess
import sys
from pathlib import Path

import pytest

pytest.importorskip("mkdocs", reason="needs the dependency group docs: tools/check.sh, step Docs site")

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "tools"))
from mkdocs_hooks import github_ids  # noqa: E402
from test_docs import anchors  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent
CONFIG = ROOT / "mkdocs.yml"


def _write(path: Path, text: str) -> Path:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(text, encoding="utf-8")
    return path


def test_each_page_of_docs_is_in_the_navigation() -> None:
    nav = set(re.findall(r"^\s*-\s+(?:[^:\n]+:\s+)?([\w/.-]+\.md)\s*$", CONFIG.read_text(), re.M))
    pages = {p.relative_to(ROOT / "docs").as_posix() for p in (ROOT / "docs").rglob("*.md")}
    assert pages - nav == set(), "Add each page of docs/ to nav in mkdocs.yml"
    assert nav - pages == set(), "Remove each nav entry of mkdocs.yml that names no page"


def test_repeated_headings_get_the_github_ids() -> None:
    text = ("# Log\n\n## Added\n\n## Added\n\n```\n## Added\n```\n\n## Added\n\n## Own {#own}\n\n"
            "## Use [Viewer](https://x.org/)\n\n## Use [Viewer](https://x.org/)\n")
    assert github_ids(text) == (
        "# Log\n\n## Added\n\n## Added {#added-1}\n\n```\n## Added\n```\n\n## Added {#added-2}\n\n"
        "## Own {#own}\n\n## Use [Viewer](https://x.org/)\n\n## Use [Viewer](https://x.org/) {#use-viewer-1}\n")


def test_the_site_ids_are_the_github_anchors(tmp_path: Path) -> None:
    page = _write(tmp_path / "docs" / "changelog.md",
                  "# Changelog\n\n## 1.0\n\n### Added\n\n### Changed\n\n## 0.9\n\n### Added\n\n"
                  "### Changed\n\n## Konto für Ausgaben\n\n## Use [Viewer](https://example.com/)\n")
    html = _build(tmp_path, {"changelog.md": page.read_text(encoding="utf-8")})
    assert html.returncode == 0, html.stdout
    site = set(re.findall(r'id="([^"]+)"', (tmp_path / "site" / "changelog" / "index.html")
                          .read_text(encoding="utf-8")))
    assert anchors(page) <= site


def _build(tmp_path: Path, pages: dict[str, str]) -> subprocess.CompletedProcess[str]:
    """Build pages with the configuration of mkdocs.yml, without its navigation."""
    for name, text in pages.items():
        _write(tmp_path / "docs" / name, text)
    config = CONFIG.read_text(encoding="utf-8")
    config = re.sub(r"^nav:\n(?:[ #].*\n|\n)*?(?=^\S)", "", config, flags=re.M)
    config = config.replace("tools/mkdocs_hooks.py", str(ROOT / "tools" / "mkdocs_hooks.py"))
    _write(tmp_path / "mkdocs.yml", config)
    return subprocess.run(
        [sys.executable, "-m", "mkdocs", "build", "--strict", "-f", str(tmp_path / "mkdocs.yml")],
        capture_output=True, text=True, env={"NO_MKDOCS_2_WARNING": "1", "PATH": ""}, check=False)


PAGE = "# Learn\n\n## Notes\n\n## Notes\n"


@pytest.mark.parametrize("link", ["[a](learn.md#notes)", "[a](learn.md#notes-1)", "[a](learn.md)"])
def test_strict_build_passes_for_a_good_link(tmp_path: Path, link: str) -> None:
    result = _build(tmp_path, {"learn.md": PAGE, "README.md": f"# Home\n\n{link}\n"})
    assert result.returncode == 0, result.stdout + result.stderr


@pytest.mark.parametrize("link", ["[a](learn.md#no-such-heading)", "[a](../README.md)", "[a](gone.md)"])
def test_strict_build_fails_for_a_broken_link(tmp_path: Path, link: str) -> None:
    result = _build(tmp_path, {"learn.md": PAGE, "README.md": f"# Home\n\n{link}\n"})
    assert result.returncode != 0, f"mkdocs build --strict must fail for {link}"
