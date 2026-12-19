"""The skip probe of tests/test_ui_look.py (finding #385).

The tests of tests/test_ui_look.py must skip, not fail, when Chromium of Playwright does not start.
These tests need Node and the package playwright in plugin/ui, but no browser.
"""

from __future__ import annotations

import os
import shutil
import subprocess
from pathlib import Path

import pytest

from test_ui_look import PLAYWRIGHT, ROOT, _chromium_starts

UI = ROOT / "plugin" / "ui"


def _playwright_module() -> bool:
    if not shutil.which("node"):
        return False
    probe = subprocess.run(["node", "-e", f"require('{PLAYWRIGHT}')"], cwd=UI, capture_output=True, timeout=30)
    return probe.returncode == 0


pytestmark = pytest.mark.skipif(not _playwright_module(), reason="Node with the package playwright is missing")


def _chromium_path(browsers: Path) -> Path:
    result = subprocess.run(
        ["node", "-e", f"process.stdout.write(require('{PLAYWRIGHT}').chromium.executablePath())"],
        cwd=UI, capture_output=True, text=True, timeout=30, check=True,
        env={**os.environ, "PLAYWRIGHT_BROWSERS_PATH": str(browsers)})
    return Path(result.stdout)


def test_an_empty_browser_folder_does_not_start(tmp_path: Path) -> None:
    assert not _chromium_starts(str(tmp_path))


def test_a_file_at_the_executable_path_alone_does_not_start(tmp_path: Path) -> None:
    """A cloud container had the full Chromium of build 1259 without its headless shell. The old
    probe checked only the file at executablePath() and let 8 tests fail.

    The fake file stands for the full Chromium. The folder has no headless shell, so the headless
    start fails. The fake also exits with code 1, so no real browser starts by mistake.
    """
    chrome = _chromium_path(tmp_path)
    assert chrome.is_relative_to(tmp_path)
    chrome.parent.mkdir(parents=True)
    chrome.write_text("#!/bin/sh\nexit 1\n", encoding="utf-8")
    chrome.chmod(0o755)
    assert not _chromium_starts(str(tmp_path))
