"""Adversarial tests for tools/ui_look.mjs (render and look).

The tests need Node and Playwright with Chromium. Without them they are skipped; the workflow then
writes "automatisch geprüft, nicht visuell geprüft" into the review.
"""

from __future__ import annotations

import json
import shutil
import subprocess
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parent.parent
SCRIPT = ROOT / "tools" / "ui_look.mjs"


def _playwright_available() -> bool:
    if not shutil.which("node"):
        return False
    probe = subprocess.run(
        ["node", "-e", "require('playwright')"], cwd=ROOT, capture_output=True, timeout=30)
    return probe.returncode == 0


pytestmark = pytest.mark.skipif(not _playwright_available(), reason="Node with Playwright is missing")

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


def test_usage_error() -> None:
    result = subprocess.run(["node", str(SCRIPT)], cwd=ROOT, capture_output=True, timeout=30)
    assert result.returncode == 2
