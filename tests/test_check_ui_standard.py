"""Adversarial tests for tools/check_ui_standard.py.

Each rule has cases that must fire and cases that must not fire. A change to the checker that
makes it silent on a "must fire" case, or noisy on a "must not fire" case, fails here.
"""

from __future__ import annotations

import importlib.util
import sys
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parent.parent
_spec = importlib.util.spec_from_file_location("check_ui_standard", ROOT / "tools" / "check_ui_standard.py")
checker = importlib.util.module_from_spec(_spec)
assert _spec.loader is not None
sys.modules["check_ui_standard"] = checker
_spec.loader.exec_module(checker)


def _rules(tmp_path: Path, source: str, suffix: str = ".tsx") -> list[str]:
    path = tmp_path / f"sample{suffix}"
    path.write_text(source, encoding="utf-8")
    return [f.rule for f in checker.check_file(path, path.name)]


MUST_FIRE = [
    ("W-34", "<EuiButton fill>OK</EuiButton>"),
    ("V-10", "<EuiButton>Speichern</EuiButton>"),
    ("V-10", '<EuiConfirmModal confirmButtonText="Löschen" />'),
    ("W-33", "const t = 'Daten erfolgreich gespeichert';"),
    ("W-31", "const t = 'Bitte wählen Sie ein Konto';"),
    ("W-26", "const t = 'Ungültiges Datum';"),
    ("W-27", "const t = 'Regel disabled';"),
    ("E-7", "const t = 'Etwas ist schiefgelaufen';"),
    ("E-10", "const t = 'Leider fehlt die Datei';"),
    ("FL-2", "const t = 'Sind Sie sicher?';"),
    ("A-4", "<EuiLink>Mehr erfahren</EuiLink>"),
    ("L-9", "const t = 'Fertig!';"),
    ("L-1", "const t = 'Saldo am 1. Januar';"),
    ("L-1", "const t = 'Jan. 2026';"),
    ("L-20", "const t = 'Ausgaben, z. B. Miete';"),
    ("L-20", "const t = 'Import via CSV';"),
    ("F-14", "const f = new Intl.NumberFormat('de-AT', { style: 'currency' });"),
    ("F-14", "const s = value.toLocaleString('de-AT');"),
    ("F-2", "const t = 'Saldo -80 €';"),
    ("F-2", "const sign = v > 0 ? '+' : '-';"),
    ("AP-15", "const color = '#ff0000';"),
    ("P-3", "const label = 'Betrag *';"),
    ("S-8", '<EuiButton fill iconType="save">Regel speichern</EuiButton>'),
]

MUST_NOT_FIRE = [
    # A word inside a longer word, other months, other languages.
    "const t = 'Oktober';",
    "const t = 'January';",
    "const t = 'Bitterschokolade';",
    "const t = 'Erfolg der Woche';",
    # Code, not UI text.
    "if (a != b) { run(); }",
    "import { EuiButton } from '@elastic/eui';",
    "// Januar, OK, erfolgreich, #ff0000 in a comment",
    "/* Bitte nicht ändern! */",
    # Correct UI text.
    "<EuiButton fill>Regel speichern</EuiButton>",
    "const t = 'Saldo −80 €';",
    "const t = 'Jänner 2026';",
    "const t = 'zum Beispiel Miete';",
    "const color = euiTheme.colors.primary;",
    "const t = 'Betrag (optional)';",
    "const f = new Intl.DateTimeFormat('de-AT', { month: 'long' });",
    "const range = '2026-01-01';",
    "const sign = v < 0 ? '−' : '';",
    # Values for code: EUI colors, keys, CSS classes.
    '<EuiCallOut color="success" title="42 Buchungen übernommen" />',
    "const s = { level: 'success', label: 'Bezahlt' };",
    "const cls = 'is-disabled';",
]


@pytest.mark.parametrize("rule,source", MUST_FIRE)
def test_rule_fires(tmp_path: Path, rule: str, source: str) -> None:
    assert rule in _rules(tmp_path, source), f"{rule} must fire on: {source}"


@pytest.mark.parametrize("source", MUST_NOT_FIRE)
def test_rule_does_not_fire(tmp_path: Path, source: str) -> None:
    assert _rules(tmp_path, source) == [], f"no rule may fire on: {source}"


def test_inline_ignore(tmp_path: Path) -> None:
    source = "const c = '#ff0000'; // ui-standard-ignore: AP-15 logo color of the bank"
    assert _rules(tmp_path, source) == []


def test_python_docstrings_are_skipped(tmp_path: Path) -> None:
    source = '"""Bitte beachten: einfach erfolgreich!"""\n\ndef f():\n    """Januar."""\n    return 1\n'
    assert _rules(tmp_path, source, ".py") == []


def test_python_strings_are_checked(tmp_path: Path) -> None:
    source = 'LABEL = "Saldo am 1. Januar"  # Januar in a comment\n'
    assert _rules(tmp_path, source, ".py") == ["L-1"]


def test_python_markup_and_css_are_not_ui_text(tmp_path: Path) -> None:
    source = (
        'START = f"{year}-01-01"\n'
        'BUTTON = \'<button type="button" disabled>Ask your adviser</button>\'\n'
        'CSS = r"""\n.btn[disabled] { color: red; }\n.a { grid-column: 1 / -1; }\n"""\n'
    )
    assert _rules(tmp_path, source, ".py") == []


def test_python_markup_text_is_checked(tmp_path: Path) -> None:
    source = 'HTML = "<p>Saldo am 1. Januar</p>"\n'
    assert _rules(tmp_path, source, ".py") == ["L-1"]


def test_python_hex_colors_are_allowed(tmp_path: Path) -> None:
    assert _rules(tmp_path, 'ACCENT = "#0b64dd"\n', ".py") == []


def test_message_names_rule_and_repair(tmp_path: Path) -> None:
    path = tmp_path / "x.tsx"
    path.write_text("<EuiButton>OK</EuiButton>\n", encoding="utf-8")
    (finding,) = checker.check_file(path, "x.tsx")
    text = str(finding)
    assert text.startswith("x.tsx:1: W-34 ")
    assert " → " in text


def test_baseline_hides_known_findings(tmp_path: Path, capsys: pytest.CaptureFixture[str]) -> None:
    path = tmp_path / "x.tsx"
    path.write_text("const t = 'Fertig!';\n", encoding="utf-8")
    baseline = tmp_path / "baseline.txt"
    assert checker.main([str(path), "--baseline", str(baseline)]) == 1
    assert checker.main([str(path), "--baseline", str(baseline), "--write-baseline"]) == 0
    assert checker.main([str(path), "--baseline", str(baseline)]) == 0
    # A changed line is a new finding.
    path.write_text("const t = 'Fertig, los!';\n", encoding="utf-8")
    assert checker.main([str(path), "--baseline", str(baseline)]) == 1
    capsys.readouterr()


def test_usage_error_without_files() -> None:
    assert checker.main([]) == 2


def test_repository_has_no_new_findings() -> None:
    """The UI files in this branch must have no findings beyond the baseline."""
    assert checker.main(["--all"]) == 0


# --------------------------------------------------------------------------- headings (PG-16, PG-17)

HEADING_FINDINGS = [
    ("section title s outside a flyout",
     '<EuiTitle size="s">\n  <h2>Ausgaben</h2>\n</EuiTitle>\n', ["PG-16"]),
    ("page title l",
     '<EuiTitle size="l"><h1>Berichte</h1></EuiTitle>\n', ["PG-16"]),
    ("title m in a small flyout",
     '<EuiFlyout size="s" onClose={() => close()}>\n'
     '  <EuiFlyoutHeader>\n'
     '    <EuiTitle size="m"><h2>Details</h2></EuiTitle>\n'
     '  </EuiFlyoutHeader>\n'
     '</EuiFlyout>\n', ["PG-16"]),
    ("title s on the page next to a small flyout",
     '<EuiFlyout size="s" onClose={close}>\n'
     '  <EuiTitle size="s"><h2>Details</h2></EuiTitle>\n'
     '</EuiFlyout>\n'
     '<EuiTitle size="s"><h2>Ausgaben</h2></EuiTitle>\n', ["PG-16"]),
    ("empty prompt over several lines without titleSize",
     '<EuiEmptyPrompt\n'
     '  title={<h3>Keine Buchungen</h3>}\n'
     '  body={<p>Wähle einen anderen Zeitraum.</p>}\n'
     '/>\n', ["PG-17"]),
    ("title without size in a small flyout is m",
     '<EuiFlyout size="s" onClose={close}>\n  <EuiTitle><h2>Details</h2></EuiTitle>\n</EuiFlyout>\n',
     ["PG-16"]),
    ("apostrophe in JSX text of a prop does not hide the flyout size",
     '<EuiFlyout aria-label={<span>Gibt\'s</span>} size="m" onClose={close}>\n'
     '  <EuiTitle size="s"><h2>Details</h2></EuiTitle>\n'
     '</EuiFlyout>\n', ["PG-16"]),
    ("titleSize in a nested element is not the titleSize of the prompt",
     '<EuiEmptyPrompt title={<Heading titleSize="xs" />} />\n', ["PG-17"]),
]

NO_HEADING_FINDINGS = [
    ("section title m outside a flyout",
     '<EuiTitle size="m"><h2>Ausgaben</h2></EuiTitle>\n'),
    ("panel title xs and sub-heading xxs",
     '<EuiTitle size="xs"><h3>Saldo</h3></EuiTitle>\n<EuiTitle size="xxs"><h4>Konto</h4></EuiTitle>\n'),
    ("title s in a small flyout",
     '<EuiFlyout\n'
     '  type="push"\n'
     '  size="s"\n'
     '  onClose={close}\n'
     '>\n'
     '  <EuiFlyoutHeader>\n'
     '    <EuiTitle size="s"><h2>Details</h2></EuiTitle>\n'
     '  </EuiFlyoutHeader>\n'
     '</EuiFlyout>\n'),
    ("title m in a medium flyout",
     '<EuiFlyout size="m" onClose={close}>\n'
     '  <EuiFlyoutHeader>\n'
     '    <EuiTitle size="m"><h2>Details</h2></EuiTitle>\n'
     '  </EuiFlyoutHeader>\n'
     '</EuiFlyout>\n'),
    ("empty prompt of a full page",
     '<EuiPageTemplate.EmptyPrompt\n  title={<h2>Keine Buchungen</h2>}\n/>\n'),
    ("empty prompt with titleSize xs",
     '<EuiEmptyPrompt\n  titleSize="xs"\n  title={<h3>Keine Buchungen</h3>}\n/>\n'),
    ("size in a nested element is not the size of the flyout",
     '<EuiFlyout banner={<EuiCallOut size="s" title="Hinweis" />} size="m" onClose={close}>\n'
     '  <EuiTitle size="m"><h2>Details</h2></EuiTitle>\n'
     '</EuiFlyout>\n'),
    ("a size that is not a literal",
     '<EuiTitle size={compact ? "xs" : "m"}><h2>Ausgaben</h2></EuiTitle>\n'),
    ("apostrophe in JSX text of a prop does not hide titleSize",
     '<EuiEmptyPrompt\n  title={<h3>Gibt\'s nicht</h3>}\n  titleSize="xs"\n/>\n'),
    ("medium flyout inside a small flyout",
     '<EuiFlyout size="s" onClose={close}>\n'
     '  <EuiFlyout size="m" onClose={close}>\n'
     '    <EuiTitle size="m"><h2>Details</h2></EuiTitle>\n'
     '  </EuiFlyout>\n'
     '</EuiFlyout>\n'),
    ("resizable small flyout",
     '<EuiFlyoutResizable size="s" onClose={close}>\n'
     '  <EuiTitle size="s"><h2>Details</h2></EuiTitle>\n'
     '</EuiFlyoutResizable>\n'),
    ("props from a spread",
     '<EuiEmptyPrompt {...promptProps} />\n'),
    ("JSX in a template string",
     'const sample = `\n<EuiTitle size="s"><h2>Beispiel</h2></EuiTitle>\n`;\n'),
    ("a heading tag in a comment",
     '// <EuiTitle size="s"> was the old size\n/* <EuiEmptyPrompt /> */\n'),
]


@pytest.mark.parametrize("name,source,rules", HEADING_FINDINGS, ids=[c[0] for c in HEADING_FINDINGS])
def test_heading_rule_fires(tmp_path: Path, name: str, source: str, rules: list[str]) -> None:
    assert _rules(tmp_path, source) == rules, f"{rules} must fire: {name}"


@pytest.mark.parametrize("name,source", NO_HEADING_FINDINGS, ids=[c[0] for c in NO_HEADING_FINDINGS])
def test_heading_rule_does_not_fire(tmp_path: Path, name: str, source: str) -> None:
    assert _rules(tmp_path, source) == [], f"no rule may fire: {name}"


def test_heading_finding_names_line_rule_and_repair(tmp_path: Path) -> None:
    path = tmp_path / "x.tsx"
    path.write_text('const a = 1;\n<EuiTitle size="s">\n  <h2>Ausgaben</h2>\n</EuiTitle>\n',
                    encoding="utf-8")
    (finding,) = checker.check_file(path, "x.tsx")
    assert str(finding).startswith("x.tsx:2: PG-16 ")
    assert "Use `m` for a section heading or `xs` for a panel title" in finding.repair


def test_heading_ignore_on_a_line_of_the_element(tmp_path: Path) -> None:
    source = ('<EuiEmptyPrompt\n'
              '  title={<h2>Seite nicht gefunden</h2>} // ui-standard-ignore: PG-17 full page\n'
              '/>\n')
    assert _rules(tmp_path, source) == []
    assert _rules(tmp_path, '<EuiTitle size="l"> {/* ui-standard-ignore: PG-16 demo */}\n') == []


def test_heading_baseline_key_uses_the_whole_tag(tmp_path: Path) -> None:
    path = tmp_path / "x.tsx"
    path.write_text('<EuiEmptyPrompt\n  title={<h3>A</h3>}\n/>\n<EuiEmptyPrompt\n  title={<h3>B</h3>}\n/>\n',
                    encoding="utf-8")
    keys = {f.key() for f in checker.check_file(path, "x.tsx")}
    assert len(keys) == 2


def test_heading_ignore_does_not_hide_other_rules(tmp_path: Path) -> None:
    source = ('<EuiEmptyPrompt title="Fertig!"\n'
              '  body={<p>x</p>} // ui-standard-ignore: L-9 not here\n'
              '  titleSize="xs"\n/>\n')
    assert _rules(tmp_path, source) == ["L-9"]
