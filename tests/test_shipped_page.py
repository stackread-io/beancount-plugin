"""The shipped page "Haushaltsbuch": plugin/mcp/beancount_mcp/webui/ (spec #71, Q10 and Q30).

The end user has no Node.js. Git holds the built page as package data of `beancount_mcp`.
`npm run build:page` in plugin/ui writes it, with the hash of its sources in `sources.sha256`.

These tests use the directory that git holds. They do not compare its hash with the sources of
this branch: only the release commits the build. `tools/check.sh --page` does that.
"""
from __future__ import annotations

import asyncio
import fnmatch
import re
import shutil
import subprocess
import tomllib
from pathlib import Path

import httpx
import pytest

from beancount_mcp import webui

ROOT = Path(__file__).resolve().parent.parent
PACKAGE = ROOT / "plugin" / "mcp" / "beancount_mcp"
SHIPPED = PACKAGE / "webui"
HASH_SCRIPT = ROOT / "plugin" / "ui" / "scripts" / "page-hash.mjs"
ASSET = re.compile(r'(?:src|href)="(/[^"]+)"')


def shipped_files() -> list[str]:
    return sorted(p.relative_to(PACKAGE).as_posix() for p in SHIPPED.rglob("*") if p.is_file())


def test_the_shipped_page_has_few_files():
    files = shipped_files()
    assert "webui/index.html" in files, "Build the page: npm run build:page in plugin/ui."
    assert "webui/sources.sha256" in files
    assert len(files) < 20, f"A build with one file for each icon? {len(files)} files."


def test_each_shipped_file_is_package_data():
    with open(ROOT / "plugin" / "pyproject.toml", "rb") as file:
        patterns = tomllib.load(file)["tool"]["setuptools"]["package-data"]["beancount_mcp"]
    # A `*` of setuptools does not match a `/`.
    regexes = [re.compile(fnmatch.translate(p).replace(".*", "[^/]*")) for p in patterns]
    missing = [f for f in shipped_files() if not any(r.match(f) for r in regexes)]
    assert not missing, f"Add a package-data pattern to plugin/pyproject.toml for: {missing}"


def test_git_does_not_ignore_a_shipped_file():
    if not shutil.which("git") or not (ROOT / ".git").exists():
        pytest.skip("needs git and a clone")
    paths = [f"plugin/mcp/beancount_mcp/{name}" for name in shipped_files()]
    ignored = subprocess.run(
        ["git", "check-ignore", "--no-index", *paths], cwd=ROOT, capture_output=True, text=True)
    assert ignored.stdout == "", f"A .gitignore file ignores: {ignored.stdout}"


def test_open_ui_serves_the_shipped_page_without_a_build_in_the_clone(
        server, isolated_home, tmp_path, monkeypatch):
    """A clone without node_modules and without plugin/ui/dist/: the state of the end user."""
    monkeypatch.setattr(webui, "CLONE_PAGE", tmp_path / "no-dist")
    monkeypatch.setenv("BEANCOUNT_UI_NO_BROWSER", "1")
    server._create_demo_book("small-business", str(isolated_home / "testbuch"))
    assert webui.page_dir() == SHIPPED
    assert server.book_version().build

    async def main():
        try:
            result = await server.open_ui()
            async with httpx.AsyncClient(timeout=10, follow_redirects=True) as client:
                home = await client.get(result.url)
                assert home.status_code == 200 and "<title>Haushaltsbuch</title>" in home.text
                assert home.headers["cache-control"] == "no-cache"
                assets = ASSET.findall(home.text)
                assert assets, "index.html names no script and no stylesheet."
                for path in assets:
                    response = await client.get(str(home.url.join(path)))
                    assert response.status_code == 200 and response.content, path
                    # The file names have no hash: the browser must ask again.
                    assert response.headers["cache-control"] == "no-cache", path
        finally:
            await webui.stop()
    asyncio.run(main())


def test_the_shipped_page_has_one_chunk_for_the_icons():
    names = {Path(name).name for name in shipped_files()}
    assert "icons.js" in names and "index.js" in names, names
    # No hash in a file name: a new build changes the same files.
    assert not [n for n in names if re.search(r"[-.][A-Za-z0-9_-]{8}\.(js|css)$", n)], names


# ------------------------------------------------------------------- the hash script ---
@pytest.fixture
def ui_copy(tmp_path) -> Path:
    """A small plugin/ui with the hash script, a built page and a git repository."""
    if not shutil.which("node") or not shutil.which("git"):
        pytest.skip("needs Node.js and git")
    ui = tmp_path / "plugin" / "ui"
    (ui / "scripts").mkdir(parents=True)
    (ui / "src").mkdir()
    shutil.copy(HASH_SCRIPT, ui / "scripts")
    (ui / "src" / "main.tsx").write_text("export {};\n", encoding="utf-8")
    (ui / "index.html").write_text("<!doctype html>", encoding="utf-8")
    (ui / ".gitignore").write_text("src/data/local.json\n", encoding="utf-8")
    page = tmp_path / "plugin" / "mcp" / "beancount_mcp" / "webui"
    page.mkdir(parents=True)
    (page / "index.html").write_text("<!doctype html>", encoding="utf-8")
    subprocess.run(["git", "init", "-q"], cwd=tmp_path, check=True)
    return ui


def page_hash(ui: Path, mode: str) -> subprocess.CompletedProcess:
    return subprocess.run(
        ["node", str(ui / "scripts" / "page-hash.mjs"), mode], capture_output=True, text=True)


def test_the_check_fails_after_a_change_of_a_source_without_a_new_build(ui_copy):
    missing = page_hash(ui_copy, "--check")
    assert missing.returncode == 1  # no hash file
    assert page_hash(ui_copy, "--write").returncode == 0
    assert page_hash(ui_copy, "--check").returncode == 0

    (ui_copy / "src" / "main.tsx").write_text("export const a = 1;\n", encoding="utf-8")
    changed = page_hash(ui_copy, "--check")
    assert changed.returncode == 1
    assert "npm run build:page" in changed.stderr  # the message tells the command

    assert page_hash(ui_copy, "--write").returncode == 0
    (ui_copy / "src" / "new.ts").write_text("export {};\n", encoding="utf-8")
    assert page_hash(ui_copy, "--check").returncode == 1  # a new file is a change


def test_the_hash_ignores_a_local_book_and_the_line_endings(ui_copy):
    assert page_hash(ui_copy, "--write").returncode == 0
    (ui_copy / "src" / "data").mkdir()
    # Git ignores the local book. It holds real book data and is not a source of the build.
    (ui_copy / "src" / "data" / "local.json").write_text("{}", encoding="utf-8")
    (ui_copy / "src" / "main.tsx").write_bytes(b"export {};\r\n")  # a checkout on Windows
    assert page_hash(ui_copy, "--check").returncode == 0


def test_the_hash_script_without_a_built_page_tells_the_build_command(ui_copy):
    (ui_copy.parent / "mcp" / "beancount_mcp" / "webui" / "index.html").unlink()
    result = page_hash(ui_copy, "--write")
    assert result.returncode == 1 and "npm run build:page" in result.stderr
    assert page_hash(ui_copy, "--help").returncode == 2


def test_the_ci_checks_the_page_only_for_a_pull_request_from_a_release_branch():
    # Only the release builds and commits webui/ (spec #408, Q3; R3-Q6 of spec #336). So the job
    # ui runs --page only for a pull request from release/*, not for each pull request to main.
    workflow = (ROOT / ".github" / "workflows" / "tests.yml").read_text(encoding="utf-8")
    runs = [line.strip() for line in workflow.splitlines() if "tools/check.sh --part ui" in line]
    assert len(runs) == 1, runs
    run = runs[0]
    assert "--page" in run
    assert "startsWith(github.head_ref, 'release/')" in run
    assert "base_ref" not in run


# ------------------------------------------------------ the comparison with a fresh build ---
BUILD_SCRIPT = ROOT / "tools" / "check_page_build.mjs"


@pytest.fixture
def two_pages(tmp_path) -> tuple[Path, Path]:
    """A shipped page and a fresh build with the same files."""
    if not shutil.which("node"):
        pytest.skip("needs Node.js")
    shipped, built = tmp_path / "webui", tmp_path / "build"
    for page in (shipped, built):
        (page / "assets").mkdir(parents=True)
        (page / "index.html").write_text("<!doctype html>", encoding="utf-8")
        (page / "assets" / "index.js").write_bytes(b"export {};\n")
    # page-hash.mjs writes sources.sha256, not the build: the comparison leaves it out.
    (shipped / "sources.sha256").write_text("abc\n", encoding="utf-8")
    return shipped, built


def compare_pages(shipped: Path, built: Path) -> subprocess.CompletedProcess:
    return subprocess.run(
        ["node", str(BUILD_SCRIPT), "--compare", str(shipped), str(built)],
        capture_output=True, text=True)


def test_the_build_check_passes_when_the_shipped_page_is_the_build(two_pages):
    result = compare_pages(*two_pages)
    assert result.returncode == 0, result.stderr


def test_the_build_check_fails_on_one_changed_byte_and_names_the_file(two_pages):
    shipped, built = two_pages
    before = {p: p.read_bytes() for p in shipped.rglob("*") if p.is_file()}
    (built / "assets" / "index.js").write_bytes(b"export {}:\n")
    result = compare_pages(shipped, built)
    assert result.returncode == 1
    assert "assets/index.js (other bytes)" in result.stderr
    assert "npm --prefix plugin/ui run build:page" in result.stderr  # the message tells the repair
    # The comparison writes nothing into the shipped page.
    assert {p: p.read_bytes() for p in shipped.rglob("*") if p.is_file()} == before


def test_the_build_check_names_a_missing_and_an_extra_file(two_pages):
    shipped, built = two_pages
    (built / "LICENSES.txt").write_text("MIT\n", encoding="utf-8")
    (shipped / "assets" / "old.js").write_text("", encoding="utf-8")
    result = compare_pages(shipped, built)
    assert result.returncode == 1
    assert "LICENSES.txt (missing in webui/)" in result.stderr
    assert "assets/old.js (not in the fresh build)" in result.stderr


def test_the_build_check_tells_its_usage():
    if not shutil.which("node"):
        pytest.skip("needs Node.js")
    result = subprocess.run(["node", str(BUILD_SCRIPT), "--help"], capture_output=True, text=True)
    assert result.returncode == 2 and "Usage" in result.stderr


def test_check_page_runs_the_build_check_after_the_hash_check():
    script = (ROOT / "tools" / "check.sh").read_text(encoding="utf-8")
    body = script.split("shipped_page() {", 1)[1].split("\n}\n", 1)[0]
    assert body.index("page-hash.mjs --check") < body.index("tools/check_page_build.mjs")
