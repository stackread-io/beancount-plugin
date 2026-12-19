"""Adversarial tests for tools/ui_look.mjs (render and look).

The tests need Node, and Playwright with its Chromium in plugin/ui (dev/README.md, section "Tests").
Without them they are skipped; the workflow then writes "automatisch geprüft, nicht visuell geprüft"
into the review.
"""

from __future__ import annotations

import json
import os
import re
import shutil
import subprocess
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parent.parent
SCRIPT = ROOT / "tools" / "ui_look.mjs"


def _browsers_path() -> str:
    """The folder of the Playwright browsers under the real HOME (default places of Playwright)."""
    if os.environ.get("PLAYWRIGHT_BROWSERS_PATH"):
        return os.environ["PLAYWRIGHT_BROWSERS_PATH"]
    home = Path.home()
    if os.name == "nt":
        return str(Path(os.environ.get("LOCALAPPDATA", home / "AppData" / "Local")) / "ms-playwright")
    if os.uname().sysname == "Darwin":
        return str(home / "Library" / "Caches" / "ms-playwright")
    return str(Path(os.environ.get("XDG_CACHE_HOME", home / ".cache")) / "ms-playwright")


# Read at import, before conftest.py gives each test its own HOME.
BROWSERS = _browsers_path()


@pytest.fixture(autouse=True)
def _real_browsers(monkeypatch):
    monkeypatch.setenv("PLAYWRIGHT_BROWSERS_PATH", BROWSERS)


# The probe loads the Playwright of plugin/ui by its path. A plain require('playwright') also finds a
# global Playwright through NODE_PATH. tools/check.sh can run npm ci in plugin/ui at the same time
# as pytest. Then the probe found the global Playwright of another build and passed, and the tests
# failed later with the Playwright of plugin/ui.
PLAYWRIGHT = (ROOT / "plugin" / "ui" / "node_modules" / "playwright").as_posix()


def _chromium_start_error(browsers: str) -> str | None:
    """Why the Playwright of plugin/ui cannot start its Chromium from the folder `browsers`, or None.

    The probe starts Chromium as tools/ui_look.mjs does. A check of the file at `executablePath()`
    is not enough: the headless start uses the separate headless shell. A folder with the full
    Chromium of the build and without its headless shell made the tests fail instead of skip
    (finding #385).
    """
    if not shutil.which("node"):
        return "Node is missing"
    try:
        probe = subprocess.run(
            ["node", "-e", f"require('{PLAYWRIGHT}').chromium.launch().then((b) => b.close(), (e) => {{"
             " console.error(e.message.split('\\n')[0]); process.exit(1); })"],
            cwd=ROOT / "plugin" / "ui", capture_output=True, text=True, timeout=60,
            env={**os.environ, "PLAYWRIGHT_BROWSERS_PATH": browsers})
    except subprocess.TimeoutExpired:
        return "the start of Chromium took more than 60 s"
    if probe.returncode == 0:
        return None
    lines = [line.strip() for line in probe.stderr.splitlines() if line.strip()]
    return lines[0][:300] if lines else f"exit code {probe.returncode}"


def _chromium_starts(browsers: str) -> bool:
    return _chromium_start_error(browsers) is None


_START_ERROR = _chromium_start_error(BROWSERS)
pytestmark = pytest.mark.skipif(
    _START_ERROR is not None,
    reason=f"Chromium of the Playwright of plugin/ui does not start: {_START_ERROR} "
           "(dev/README.md, section \"Tests\")")

CLEAN = """<!doctype html><html lang="de"><body>
<h1>Girokonto</h1><button type="button">Regel speichern</button>
<span style="position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)">Nur für Screenreader</span>
</body></html>"""

BROKEN = """<!doctype html><html lang="de"><body>
<div style="width:2400px">Zu breit</div>
<div style="width:60px;overflow:hidden;white-space:nowrap;text-overflow:ellipsis">Buchungen übernehmen</div>
<button type="button"></button>
<script>console.error('Fehler beim Laden der Daten')</script>
</body></html>"""


CLIPPED = """<!doctype html><html lang="de"><body>
<div style="position:relative;width:300px;height:120px;overflow:hidden">
<span style="position:absolute;right:-40px;top:10px;white-space:nowrap">Überziehungsrahmen</span>
</div>
</body></html>"""

SCROLLED = """<!doctype html><html lang="de"><body>
<div style="width:200px;height:60px;overflow:auto"><p style="width:600px;margin:0">Kontostand am Monatsende</p></div>
<div style="width:200px;height:60px;overflow:scroll"><p style="width:600px;margin:0">Fixkosten im Vergleich zum Vorjahr</p></div>
<div style="position:relative;width:200px;height:60px;overflow:hidden">
<span style="position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap">Nur für Screenreader</span>
</div>
<div title="Buchungen übernehmen" style="width:80px;overflow:hidden;white-space:nowrap;text-overflow:ellipsis"><span>Buchungen übernehmen</span></div>
<div style="width:120px;overflow:hidden"><span title="Fixkosten im Vergleich zum Vorjahr"
 style="display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">Fixkosten im Vergleich zum Vorjahr</span></div>
<p><span style="overflow:hidden">Saldo <b>1.234,56 €</b> heute</span></p>
<div style="width:100px;height:40px;overflow:hidden"><span style="position:absolute;left:300px;top:300px">Außerhalb</span></div>
</body></html>"""

MIXED_AXES = """<!doctype html><html lang="de"><body>
<div style="position:relative;width:200px;height:40px;overflow-x:hidden;overflow-y:auto">
<span style="position:absolute;left:180px;top:60px;white-space:nowrap">Rücklage für Reparaturen</span>
</div>
</body></html>"""

CONTAINED = """<!doctype html><html lang="de"><body>
<div style="contain:strict;width:100px;height:40px;overflow:hidden">
<span style="position:absolute;left:80px;top:5px;white-space:nowrap">Monatsbudget</span>
</div>
</body></html>"""


def _run(tmp_path: Path, html: str) -> tuple[int, dict]:
    page = tmp_path / "page.html"
    page.write_text(html, encoding="utf-8")
    png = tmp_path / "page.png"
    result = subprocess.run(
        ["node", str(SCRIPT), page.as_uri(), str(png), "1024"],
        cwd=ROOT, capture_output=True, text=True, timeout=90)
    assert png.exists(), result.stderr
    return result.returncode, json.loads(result.stdout)


def test_clean_page_has_no_findings(tmp_path: Path) -> None:
    code, summary = _run(tmp_path, CLEAN)
    assert code == 0, summary
    assert summary["width"] == 1024


def test_broken_page_reports_each_problem(tmp_path: Path) -> None:
    code, summary = _run(tmp_path, BROKEN)
    assert code == 1
    assert summary["horizontalOverflow"], "must report the page wider than the window"
    assert any("Buchungen" in c for c in summary["cutText"]), "must report the cut label"
    assert summary["controlsWithoutName"] == ["button"], "must report the button without a name"
    assert any("Fehler beim Laden" in e for e in summary["consoleErrors"]), "must report the console error"


def test_text_past_a_hidden_container_is_reported(tmp_path: Path) -> None:
    code, summary = _run(tmp_path, CLIPPED)
    assert code == 1
    assert len(summary["clippedText"]) == 1, summary["clippedText"]
    entry = summary["clippedText"][0]
    assert "Überziehungsrahmen" in entry
    assert "past the right edge" in entry
    assert re.search(r"\b\d+px past", entry), "must give the px"
    assert summary["cutText"] == [], "the label itself is not cut"


def test_scroll_container_screen_reader_text_and_titled_ellipsis_are_not_reported(tmp_path: Path) -> None:
    code, summary = _run(tmp_path, SCROLLED)
    assert summary["clippedText"] == [], summary["clippedText"]
    assert code == 0, summary


def test_only_the_clipped_axis_is_reported(tmp_path: Path) -> None:
    code, summary = _run(tmp_path, MIXED_AXES)
    assert code == 1
    assert len(summary["clippedText"]) == 1, summary["clippedText"]
    assert "right edge" in summary["clippedText"][0]
    assert "bottom edge" not in summary["clippedText"][0], "the y axis scrolls"


def test_containing_block_by_contain_is_followed(tmp_path: Path) -> None:
    code, summary = _run(tmp_path, CONTAINED)
    assert code == 1
    assert any("Monatsbudget" in c for c in summary["clippedText"]), summary["clippedText"]


INERT = """<!doctype html><html lang="de"><body>
<div inert style="height:0;overflow:hidden"><p>Weitere Buchungen bei Supermarkt Nord</p></div>
<div style="height:0;overflow:hidden"><p>Regel Supermarkt</p></div>
</body></html>"""


def test_text_in_an_inert_element_is_not_reported(tmp_path: Path) -> None:
    """A closed EuiAccordion has height 0 and is inert: the user does not see its content."""
    code, summary = _run(tmp_path, INERT)
    assert code == 1
    assert len(summary["clippedText"]) == 1, summary["clippedText"]
    assert "Regel Supermarkt" in summary["clippedText"][0]


def test_clean_and_broken_pages_have_no_clipped_text(tmp_path: Path) -> None:
    assert _run(tmp_path, CLEAN)[1]["clippedText"] == []
    assert _run(tmp_path, BROKEN)[1]["clippedText"] == []


def test_usage_error() -> None:
    result = subprocess.run(["node", str(SCRIPT)], cwd=ROOT, capture_output=True, timeout=30)
    assert result.returncode == 2
