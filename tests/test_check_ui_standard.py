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


# --- Markdown: only the fenced code blocks with the language "text" are UI text -------------------

MARKDOWN = """\
# A skill

Simply call the tool. Please do not kill the process! Januar.

```text
Für Januar fehlt der Zinssatz.

1. Bitte Werte speichern (empfohlen)
- 80 € pro Monat
```

```python
print("Januar!")
```

~~~text
Daten erfolgreich gespeichert
~~~
"""


def test_markdown_checks_only_the_text_blocks(tmp_path):
    path = tmp_path / "SKILL.md"
    path.write_text(MARKDOWN, encoding="utf-8")
    findings = [(f.line, f.rule) for f in checker.check_file(path, path.name)]
    # Line 6: "Januar". Line 8: "Bitte". Line 17: "erfolgreich". The prose, the python block and
    # the list marker "- 80 €" give no finding.
    assert findings == [(6, "L-1"), (8, "W-31"), (17, "W-33")]


def test_markdown_without_a_text_block_has_no_finding(tmp_path):
    assert _rules(tmp_path, "Simply execute it! Januar.\n\n```\nJanuar\n```\n", ".md") == []


def test_all_checks_the_skills_of_the_plugin():
    files = {p.relative_to(ROOT).as_posix() for p in checker._default_files()}
    assert "plugin/skills/debt-plan/SKILL.md" in files
    assert "plugin/skills/beancount-accounting/SKILL.md" in files


def test_markdown_reads_an_indented_block_and_skips_a_block_with_a_different_language(tmp_path):
    source = (
        "1. A step:\n\n"
        "    ```text title=example\n    Saldo im Januar\n    ```\n\n"
        "```c++\nJanuar\n```\n\n"
        "```text\nDaten erfolgreich gespeichert\n```\n"
    )
    path = tmp_path / "guide.md"
    path.write_text(source, encoding="utf-8")
    assert [(f.line, f.rule) for f in checker.check_file(path, path.name)] == [(4, "L-1"), (12, "W-33")]


# --- IM-2: no custom CSS where EUI or Elastic Charts gives a component, a prop or a class ---------

IM2_MUST_FIRE = [
    "<EuiFlexItem style={{ minWidth: '16em' }}>",
    "<div style={{ display: 'grid' }}>",
    "<EuiPanel css={{ display: 'grid' }}>",
    "const layout = { display: 'grid' };",
    "import { css } from '@emotion/css';",
    "import { css, Global } from '@emotion/react';",
    '<div className="metric-card">',
    '<span className="eui-textNumber metric-card">',
    "<div className={`eui-yScroll ${focusRing}`}>",
    "<div className={cardClass}>",
    "import './page.css';",
    "import styles from './page.module.scss';",
    "import {\n  css,\n  Global,\n} from '@emotion/react';",
    "<span className={cx('eui-textNumber', styles.card)}>",
    "<span className={'eui-textNumber ' + extra}>",
    "<span className={classNames({ 'eui-textNumber': a, card: b })}>",
    "<EuiPanel style={x} /* ui-standard-ignore: IM-2 */>",
]

IM2_MUST_NOT_FIRE = [
    "<LineAnnotation style={{ line: { strokeWidth: 1 } }} />",
    "<RectAnnotation id='band' style={{ fill: euiTheme.colors.danger }} />",
    '<span className="eui-textNumber eui-textNoWrap">',
    "<EuiText className={align !== 'center' ? 'eui-textNoWrap' : undefined}>",
    "import darkStyles from '@elastic/charts/dist/theme_only_dark.css?inline';",
    "const style = getComputedStyle(element);",
    "const f = new Intl.NumberFormat('de-DE', { style: 'currency' });",
    "let style; style = computeStyle();",
    "function A({ style = {} }) { return null; }",
    "const html = '<div style=\"color: red\">';",
    "<LineAnnotation\n  id=\"a>b\"\n  style={{ line: { strokeWidth: 1 } }}\n/>",
]


def test_im2_reports_an_inline_style(tmp_path: Path) -> None:
    findings = [f for f in checker.check_file(_write(tmp_path, "<EuiFlexItem style={{ minWidth: '16em' }}>"), "a.tsx")]
    assert [(f.line, f.rule) for f in findings] == [(1, "IM-2")]
    assert findings[0].message == "Custom CSS."
    assert "ui-standard-ignore: IM-2 <kind a–e>: <reason>" in findings[0].repair


@pytest.mark.parametrize("source", IM2_MUST_FIRE)
def test_im2_fires(tmp_path: Path, source: str) -> None:
    assert "IM-2" in _rules(tmp_path, source), f"IM-2 must fire on: {source}"


@pytest.mark.parametrize("source", IM2_MUST_NOT_FIRE)
def test_im2_does_not_fire(tmp_path: Path, source: str) -> None:
    assert "IM-2" not in _rules(tmp_path, source), f"IM-2 may not fire on: {source}"


def test_im2_marker_accepts_the_finding(tmp_path: Path) -> None:
    source = "<EuiFlexItem style={{ minWidth: '16em' }}> {/* ui-standard-ignore: IM-2 c: title width */}"
    assert _rules(tmp_path, source) == []


def test_im2_style_on_a_chart_spec_over_more_lines(tmp_path: Path) -> None:
    source = (
        "<LineAnnotation\n"
        "  id={`year-${mark.year}`}\n"
        "  dataValues={[{ dataValue: 1, details: label }]}\n"
        "  style={{ line: { strokeWidth: 1 } }}\n"
        "  marker={<EuiText size=\"xs\" style={{ color: 'red' }}>x</EuiText>}\n"
        "/>\n"
    )
    findings = checker.check_file(_write(tmp_path, source), "a.tsx")
    # The style of the chart spec is the chart API; the style of the EuiText in it is custom CSS.
    assert [(f.line, f.rule) for f in findings if f.rule == "IM-2"] == [(5, "IM-2")]


def test_im2_skips_comments(tmp_path: Path) -> None:
    assert _rules(tmp_path, "// <div style={{ display: 'grid' }}>\n/* className=\"card\" */") == []


def test_im2_checks_only_code_files(tmp_path: Path) -> None:
    assert "IM-2" not in _rules(tmp_path, "html = '<div style=\"display: grid\">'", ".py")


def test_im2_has_no_baseline_entry() -> None:
    assert "IM-2" not in (ROOT / "tools" / "ui_standard_baseline.txt").read_text(encoding="utf-8")


def _write(tmp_path: Path, source: str) -> Path:
    path = tmp_path / "sample.tsx"
    path.write_text(source, encoding="utf-8")
    return path


# --------------------------------------------------------------------------- TB-13

TB13_MUST_FIRE = [
    "<EuiBasicTable items={rows} columns={columns} />",
    "<EuiBasicTable<Row>\n  items={rows}\n  columns={columns}\n/>",
    "<EuiTable tableLayout=\"auto\">\n  <EuiTableBody />\n</EuiTable>",
    "<EuiTable>",
    # A marker without the kind and the reason does not accept the finding.
    "<EuiBasicTable items={rows} /> {/* ui-standard-ignore: TB-13 */}",
    "<EuiBasicTable items={rows} /> {/* ui-standard-ignore: TB-13 other: a reason */}",
    # A pending marker names the issue that adds the toolbar.
    "<EuiTable /* ui-standard-ignore: TB-13 pending: a follow-up adds the toolbar */>",
    # An import of a different name that holds "ListTable" is no import of ListTable.
    "import { ListTableProps } from './types';\n<EuiBasicTable items={rows} />",
]

TB13_MUST_NOT_FIRE = [
    "import { ListTable } from '../list/ListTable';\n<ListTable config={config} items={rows} />\n<EuiBasicTable items={sub} />",
    "import { TableToolbar, useTableSearch } from '../list/TableToolbar';\n<EuiTable>",
    "import {\n  TableCount,\n  TableToolbar,\n} from '../list/TableToolbar';\n<EuiBasicTable items={rows} />",
    "<EuiTableHeader>",
    "<EuiTableRow>",
    "<EuiBasicTableColumn />",
    "const columns: Array<EuiBasicTableColumn<Row>> = [];",
    "<EuiBasicTable items={rows} /> {/* ui-standard-ignore: TB-13 sub-table: the postings in a flyout */}",
    "<EuiTable /* ui-standard-ignore: TB-13 pending: #250 adds the toolbar */>",
    "// <EuiBasicTable items={rows} />",
]


def test_tb13_reports_a_table_without_the_toolbar(tmp_path: Path) -> None:
    findings = checker.check_file(
        _write(tmp_path, "const a = 1;\n<EuiBasicTable items={rows} responsiveBreakpoint={false} />"), "a.tsx")
    assert [(f.line, f.rule) for f in findings] == [(2, "TB-13")]
    assert findings[0].message == "Table without the search toolbar."
    assert "ui-standard-ignore: TB-13 sub-table: <reason>" in findings[0].repair


@pytest.mark.parametrize("source", TB13_MUST_FIRE)
def test_tb13_fires(tmp_path: Path, source: str) -> None:
    assert "TB-13" in _rules(tmp_path, source), f"TB-13 must fire on: {source}"


@pytest.mark.parametrize("source", TB13_MUST_NOT_FIRE)
def test_tb13_does_not_fire(tmp_path: Path, source: str) -> None:
    assert "TB-13" not in _rules(tmp_path, source), f"TB-13 may not fire on: {source}"


def test_tb13_checks_only_tsx_and_jsx_files(tmp_path: Path) -> None:
    assert "TB-13" in _rules(tmp_path, "<EuiBasicTable items={rows} />", ".jsx")
    assert "TB-13" not in _rules(tmp_path, "const html = '<EuiBasicTable />';", ".ts")
    assert "TB-13" not in _rules(tmp_path, "html = '<EuiTable>'", ".py")


def test_tb13_has_no_baseline_entry() -> None:
    assert "TB-13" not in (ROOT / "tools" / "ui_standard_baseline.txt").read_text(encoding="utf-8")


# --------------------------------------------------------------------------- PG-24

PG24_MUST_FIRE = [
    "<EuiBasicTable items={rows} columns={columns} />",
    "<EuiInMemoryTable items={rows} columns={columns} />",
    "<EuiTable tableLayout=\"auto\">\n  <EuiTableBody />\n</EuiTable>",
    "<EuiBasicTable responsiveBreakpoint={true} items={rows} />",
    "<EuiBasicTable responsiveBreakpoint=\"m\" items={rows} />",
    # A spread does not show the value of the prop.
    "<EuiBasicTable {...props} />",
    # The prop of an element inside a prop value is not the prop of the table.
    "<EuiBasicTable\n  noItemsMessage={<Inner responsiveBreakpoint={false} />}\n  items={rows}\n/>",
]

PG24_MUST_NOT_FIRE = [
    "<EuiBasicTable items={rows} columns={columns} responsiveBreakpoint={false} />",
    "<EuiInMemoryTable responsiveBreakpoint={ false } items={rows} />",
    "<EuiTable tableLayout=\"auto\" scrollableInline responsiveBreakpoint={false}>",
    "<EuiTableRow>",
    "<EuiBasicTableColumn />",
    "const columns: Array<EuiBasicTableColumn<Row>> = [];",
    "// <EuiBasicTable items={rows} />",
    "const example = `<EuiBasicTable items={rows} />`;",
    "<EuiBasicTable items={rows} /> {/* ui-standard-ignore: PG-24 demo of the card view */}",
]


@pytest.mark.parametrize("source", PG24_MUST_FIRE)
def test_pg24_fires(tmp_path: Path, source: str) -> None:
    assert "PG-24" in _rules(tmp_path, source), f"PG-24 must fire on: {source}"


@pytest.mark.parametrize("source", PG24_MUST_NOT_FIRE)
def test_pg24_does_not_fire(tmp_path: Path, source: str) -> None:
    assert "PG-24" not in _rules(tmp_path, source), f"PG-24 may not fire on: {source}"


def test_pg24_reads_a_tag_across_many_lines(tmp_path: Path) -> None:
    with_prop = (
        "const a = 1;\n"
        "<EuiBasicTable<Row> /* ui-standard-ignore: TB-13 sub-table: the postings */\n"
        "  items={rows}\n"
        "  columns={columns}\n"
        "  onChange={({ page }) => setPage(page.index > 0 ? page.index : 0)}\n"
        "  responsiveBreakpoint={false}\n"
        "/>\n"
    )
    assert "PG-24" not in _rules(tmp_path, with_prop)
    without_prop = with_prop.replace("  responsiveBreakpoint={false}\n", "")
    findings = checker.check_file(_write(tmp_path, without_prop), "a.tsx")
    assert [(f.line, f.rule) for f in findings] == [(2, "PG-24")]
    assert findings[0].message == "Table without responsiveBreakpoint={false}."
    assert "responsiveBreakpoint={false}" in findings[0].repair


def test_pg24_checks_only_tsx_and_jsx_files(tmp_path: Path) -> None:
    assert "PG-24" in _rules(tmp_path, "<EuiBasicTable items={rows} />", ".jsx")
    assert "PG-24" not in _rules(tmp_path, "const html = '<EuiBasicTable />';", ".ts")


def test_pg24_has_no_baseline_entry() -> None:
    assert "PG-24" not in (ROOT / "tools" / "ui_standard_baseline.txt").read_text(encoding="utf-8")
