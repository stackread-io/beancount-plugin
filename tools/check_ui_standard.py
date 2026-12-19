#!/usr/bin/env python3
"""Check UI files against the text rules of dev/design-standard.md and dev/language-standard.md.

The checker finds patterns that break a rule of the UI standard: forbidden words, "OK" on a
button, a verb alone on a button, "Januar", Latin abbreviations, exclamation marks, the de-AT
currency format, a hyphen as minus sign, fixed colors and more. Each finding names the rule and
the repair:

    plugin/ui/src/app/App.tsx:41: W-34 Button label "OK". → Name the action, for
    example "Regel löschen".

It reads only the UI text of a file: string literals and JSX text in .ts/.tsx/.js/.jsx, string
literals (not docstrings) in .py, the plain text of .html, and the fenced code blocks with the
language `text` in .md. Such a block holds an example of UI text, for example a chat answer in a
skill of the plugin. The other text of a .md file is text for an agent or a developer and is not
checked. Comments are skipped.

It also finds custom CSS in the code of .ts/.tsx/.js/.jsx (IM-2): the `style` prop (not on the
Elastic Charts spec components), the emotion `css` prop, `css` from `@emotion/css` or
`@emotion/react`, `display: grid`, a `className` with a class that does not start with `eui-`, and
an import of a .css or .scss file (not the `?inline` theme files of `@elastic/charts`).

In .ts/.tsx/.js/.jsx it also reads the JSX elements over several lines and finds a heading size
outside the scale of dev/design-standard/pages.md, "Headings": EuiTitle size="l" (PG-16),
EuiTitle size="s" outside an EuiFlyout with size="s" (PG-16), EuiTitle size="m" inside one
(PG-16), and an EuiEmptyPrompt without titleSize (PG-17). EuiTitle without size is "m". It
reads only literal sizes; a spread {...props} can set each size. JSX in a template string is an
example and is not checked.

It finds only these patterns. It cannot judge the quality of a layout, the order of heading
levels or a chart; the review in .claude/skills/feature-design/review.md does that.

It also finds a table without the search toolbar (TB-13): a .tsx/.jsx file that renders `<EuiTable`
or `<EuiBasicTable` and imports neither `ListTable` nor `TableToolbar`. The finding is on the line
of the table.

It also finds a data table with the mobile card view (PG-24): in a .tsx/.jsx file, an opening tag
`<EuiBasicTable`, `<EuiInMemoryTable` or `<EuiTable` without the literal prop
`responsiveBreakpoint={false}`. It reads the whole tag with the parser of PG-16, also over many
lines. The finding is on the first line of the tag.

Usage:
    python3 tools/check_ui_standard.py FILE...          check these files
    python3 tools/check_ui_standard.py --all            check the default UI files of the repo
    python3 tools/check_ui_standard.py --all --write-baseline
                                                        accept the current findings

Findings in tools/ui_standard_baseline.txt are known and do not fail (use --no-baseline to see
them). New or changed files must have no findings. To accept one finding in place, put
"ui-standard-ignore: <RULE> <reason>" in a comment on the same line, or on any line of the JSX
element for PG-16 and PG-17. For IM-2, the reason starts with the kind of the exception:
"ui-standard-ignore: IM-2 c: the chart title wraps at 16em". For TB-13, the reason starts with
"sub-table" or "pending": "ui-standard-ignore: TB-13 sub-table: the postings of one transaction
in a flyout", "ui-standard-ignore: TB-13 pending: #250 adds the toolbar".

Exit code: 0 without findings, 1 with findings, 2 for a usage error.
"""

from __future__ import annotations

import argparse
import ast
import hashlib
import re
import subprocess
import sys
from dataclasses import dataclass
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
BASELINE = ROOT / "tools" / "ui_standard_baseline.txt"

# Files that --all checks: the component package plugin/ui, the Excel report and the examples of
# chat answers in the skills of the plugin.
DEFAULT_GLOBS = (
    "plugin/skills/*/SKILL.md",
    "plugin/ui/src/**/*.ts",
    "plugin/ui/src/**/*.tsx",
    "plugin/mcp/beancount_mcp/reporting.py",
    "plugin/mcp/beancount_mcp/charts.py",
)
UI_SUFFIXES = {".ts", ".tsx", ".js", ".jsx", ".mjs", ".py", ".html", ".md"}


@dataclass(frozen=True)
class Finding:
    path: str
    line: int
    rule: str
    message: str
    repair: str
    source: str  # the stripped source line, for the baseline key

    def key(self) -> str:
        digest = hashlib.sha1(self.source.encode("utf-8")).hexdigest()[:12]
        return f"{self.path}|{self.rule}|{digest}"

    def __str__(self) -> str:
        return f"{self.path}:{self.line}: {self.rule} {self.message} → {self.repair}"


# --------------------------------------------------------------------------- text rules
# Each rule: identifier, compiled pattern (searched in UI text), message, repair.
# Patterns use word boundaries so that "Januar" does not match "January" and "OK" does not
# match "Oktober".

def _w(words: str) -> re.Pattern[str]:
    return re.compile(r"(?<![\w-])(?:" + words + r")(?![\w-])", re.IGNORECASE)


TEXT_RULES: list[tuple[str, re.Pattern[str], str, str]] = [
    ("W-22", _w(r"abort|kill|terminate|abbrechen lassen"), "Word \"{m}\".",
     "Use \"stop\", \"cancel\" or \"end\" (German: \"stoppen\", \"abbrechen\", \"beenden\")."),
    ("W-23", _w(r"execute|boot"), "Word \"{m}\".", "Use \"run\" or \"start\" (German: \"ausführen\", \"starten\")."),
    ("W-26", _w(r"invalid|ungültig(?:e[mnrs]?)?"), "Word \"{m}\".",
     "Tell what is incorrect, for example \"Das Datum muss in der Vergangenheit liegen\" (E-8)."),
    ("W-27", _w(r"enable[ds]?|disable[ds]?"), "Word \"{m}\".",
     "Use \"turn on\", \"allow\", \"turn off\", \"hide\" (German: \"einschalten\", \"ausschalten\")."),
    ("W-29", _w(r"whitelist|blacklist"), "Word \"{m}\".", "Use \"allow list\" or \"blocked list\"."),
    ("W-30", _w(r"easy|easily|simply|einfach"), "Word \"{m}\".", "Remove the word."),
    ("W-31", _w(r"please|bitte"), "Word \"{m}\".",
     "Remove the word. Use it only when the user must wait or do something inconvenient."),
    ("W-33", _w(r"success(?:ful(?:ly)?)?|erfolgreich"), "Word \"{m}\".",
     "Remove the word. Tell the result: \"42 Buchungen übernommen\" (ST-6)."),
    ("E-7", _w(r"oops|uh-oh|ups|something went wrong|etwas ist schiefgelaufen"), "Phrase \"{m}\".",
     "Tell exactly what went wrong: \"Wir konnten die Regel nicht speichern\" (E-12)."),
    ("E-10", _w(r"sorry|leider|entschuldigung"), "Word \"{m}\".",
     "Do not apologize, except for an outage that the product caused (E-10)."),
    ("FL-2", _w(r"are you sure|sind sie sicher|bist du sicher"), "Question \"{m}\".",
     "Ask a question with context: \"Diese Regel löschen?\"."),
    ("A-4", _w(r"click here|read more|learn more|hier klicken|mehr erfahren|weiterlesen"),
     "Link text \"{m}\".", "Tell what the link opens: \"Mehr über Regeln erfahren\"."),
    ("L-1", _w(r"Januar|Jan\."), "Month \"{m}\".", "Write \"Jänner\" or \"Jän.\" (F-9)."),
    ("L-20", re.compile(r"(?<![\w.])(?:z\.\s?B\.|d\.\s?h\.|usw\.|etc\.|e\.g\.|i\.e\.|via)(?![\w])",
                        re.IGNORECASE),
     "Latin or abbreviated form \"{m}\".",
     "Write \"zum Beispiel\", \"das heißt\", \"und mehr\", \"über\" or \"mit\"."),
]

EXCLAMATION = re.compile(r"[A-Za-zÄÖÜäöüß0-9)\"'»“]!(?=\s|$|[\"'«”])")
# A hyphen before an amount; not a date part such as "-01-01" or a range such as "2-3".
LEADING_HYPHEN_NUMBER = re.compile(r"(?:^|\s)-\d[\d.,]*(?![\d-])")
# A line of CSS inside a string: a selector with "{", a declaration "name: value;" or "}".
CSS_LINE = re.compile(r"^\s*(?:[^{}]*\{[^{}]*\}?\s*$|[-\w]+\s*:[^;]*;|\}|@media\b)")
ASTERISK_LABEL = re.compile(r"[A-Za-zÄÖÜäöüß]\s?\*$")
ONLY_OK = re.compile(r"^\s*(?:OK|Ok|okay)\s*$")

# A verb alone on a button. German infinitives and English verbs that appear alone.
SINGLE_VERBS = {
    "speichern", "löschen", "entfernen", "hinzufügen", "anlegen", "erstellen", "bearbeiten",
    "senden", "absenden", "übernehmen", "importieren", "bestätigen", "weiter", "fertig",
    "save", "delete", "remove", "add", "create", "edit", "submit", "send", "confirm", "import",
}

# --------------------------------------------------------------------------- code rules
# Searched in code lines (comments removed), not only in UI text.
CODE_RULES: list[tuple[str, re.Pattern[str], str, str]] = [
    ("F-14", re.compile(r"""(?:NumberFormat\(\s*['"]de-AT['"]|toLocaleString\(\s*['"]de-AT['"])"""),
     "Number format \"de-AT\" gives \"€ 1.234,56\" and \"1 234,5\".",
     "Use the shared amount helper with \"1.234,56 €\" (F-1, section 21)."),
    ("F-2", re.compile(r"""\?\s*['"]\+['"]\s*:\s*['"]-['"]|\?\s*['"]-['"]\s*:\s*['"]\+['"]"""),
     "Hyphen \"-\" as minus sign.", "Use \"−\" (U+2212)."),
]
BUTTON_TEXT = re.compile(
    r"<(EuiButton(?:Empty)?|button)\b([^>]*)>\s*([^<>{}\n]+?)\s*</\1>")
BUTTON_PROP = re.compile(
    r"""\b(confirmButtonText|cancelButtonText)\s*=\s*(?:\{\s*)?["'`]([^"'`]+)["'`]""")
HEX_COLOR = re.compile(r"""["'`]#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})["'`]""")
IGNORE = re.compile(r"ui-standard-ignore:\s*([A-Z]{1,2}-\d+[a-z]?)")

# IM-2: custom CSS where EUI or Elastic Charts gives a component, a prop or a utility class.
IM2_SUFFIXES = {".ts", ".tsx", ".js", ".jsx"}
IM2_MESSAGE = "Custom CSS."
IM2_REPAIR = ("Use the EUI component and its prop or an EUI utility class (IM-2). For an exception, "
              "add `ui-standard-ignore: IM-2 <kind a–e>: <reason>`.")
# The style prop of these Elastic Charts spec components is the chart API (D-2), not custom CSS.
CHART_SPEC_COMPONENTS = {"LineAnnotation", "RectAnnotation", "LineSeries", "BarSeries", "AreaSeries"}
JSX_PROP = re.compile(r"(?<![\w.$-])(style|css|className)\s*=(?![=>])")
COMPARISON = re.compile(r"[!=]==?")
# A class that the checker cannot see: a call (`cx(…)`, `classNames(…)`) or a concatenation.
COMPUTED_CLASS = re.compile(r"[\w$\]]\s*\(|\+")
IM2_IMPORTS = (
    re.compile(r"""\bimport\b[^;'"]*?\bfrom\s*['"]@emotion/css['"]|\bimport\s*['"]@emotion/css['"]"""),
    re.compile(r"""\bimport\s*\{[^}]*\bcss\b[^}]*\}\s*from\s*['"]@emotion/react['"]"""),
)
DISPLAY_GRID = re.compile(r"""\bdisplay\s*:\s*['"]?grid\b""")
CSS_IMPORT = re.compile(r"""\bimport\s+(?:[^'";]*?\bfrom\s*)?['"]([^'"]+\.s?css(?:\?[^'"]*)?)['"]""")
CHART_THEME_CSS = re.compile(r"^@elastic/charts/dist/theme_only_[\w-]+\.css\?inline$")
TAG_NAME = re.compile(r"<([A-Za-z][\w.]*)")
# The marker of IM-2 names the kind of the exception: "ui-standard-ignore: IM-2 c: <reason>".
IM2_MARKER = re.compile(r"ui-standard-ignore:\s*IM-2\s+[a-e]:\s*\S")

# TB-13: each table of a page or a tab has the search toolbar of PT-10. A .tsx/.jsx file that
# renders EuiTable or EuiBasicTable must import ListTable or TableToolbar.
TB13_SUFFIXES = {".tsx", ".jsx"}
TB13_TABLE = re.compile(r"<(?:EuiTable|EuiBasicTable)(?=[\s>/<]|$)")
TB13_IMPORT = re.compile(r"\bimport\b[^;]*?\b(?:ListTable|TableToolbar)\b[^;]*?\bfrom\b")
TB13_MESSAGE = "Table without the search toolbar."
TB13_REPAIR = ("Use ListTable, or TableToolbar with useTableSearch (TB-13, PT-10). For a sub-table in a flyout "
               "or an expanded row, add `ui-standard-ignore: TB-13 sub-table: <reason>`.")
# The marker of TB-13 names the kind and the reason: "sub-table" (the exception of TB-13) or
# "pending" (an open issue adds the toolbar; the reason starts with its number "#250").
TB13_MARKER = re.compile(r"ui-standard-ignore:\s*TB-13\s+(?:sub-table:\s*\S|pending:\s*#\d+)")


def _mask_strings(text: str) -> str:
    """The text with the content of each string literal replaced by spaces. The length stays."""
    return JS_STRING.sub(lambda m: m.group(0)[0] + re.sub(r"[^\n]", " ", m.group(0)[1:-1]) + m.group(0)[-1], text)


def _jsx_element(text: str, pos: int) -> str | None:
    """The name of the JSX element whose opening tag holds the prop at ``pos``, or None.

    ``text`` has masked strings. The walk goes back from the prop and skips the values in braces.
    A ">" outside braces ends the walk: the prop is not inside an opening tag.
    """
    depth = 0
    i = pos - 1
    while i >= 0:
        c = text[i]
        if c == "}":
            depth += 1
        elif c == "{":
            depth -= 1
            if depth < 0:
                return None  # the prop is inside braces, for example a default value
        elif depth == 0 and c == ">" and (i == 0 or text[i - 1] != "="):
            return None
        elif depth == 0 and c == "<":
            m = TAG_NAME.match(text, i)
            return m.group(1) if m else None
        i -= 1
    return None


def _class_value(line: str, start: int) -> str:
    """The value of a className prop: a quoted string, or the braces of an expression."""
    rest = line[start:].lstrip()
    if rest[:1] in "'\"":
        end = rest.find(rest[0], 1)
        return rest if end == -1 else rest[:end + 1]
    if rest[:1] == "{":
        depth = 0
        for i, c in enumerate(rest):
            depth += c == "{"
            depth -= c == "}"
            if depth == 0:
                return rest[:i + 1]
    return rest


def _custom_class(value: str) -> bool:
    """True if a className value has a class that does not start with ``eui-``, or a class that
    the checker cannot see."""
    if value.startswith("{") and COMPUTED_CLASS.search(_mask_strings(value)):
        return True
    literals = []
    for m in JS_STRING.finditer(value):
        # A string next to a comparison is a value of the condition, not a class:
        # `align !== 'center' ? 'eui-textNoWrap' : undefined`.
        before = value[:m.start()].rstrip().rstrip("(").rstrip()
        after = value[m.end():].lstrip().lstrip(")").lstrip()
        if COMPARISON.search(before[-3:]) or COMPARISON.match(after):
            continue
        literals.append(next(g for g in m.groups() if g is not None))
    if not literals:
        return True  # an identifier: the class is not visible
    for literal in literals:
        if "${" in literal:
            return True  # a template literal with a computed class
        if any(not name.startswith("eui-") for name in literal.split()):
            return True
    return False


def _im2_lines(code_lines: list[str]) -> set[int]:
    """The numbers of the lines with custom CSS (IM-2). Comments are already removed."""
    text = "\n".join(code_lines)
    masked = _mask_strings(text)
    masked_lines = masked.split("\n")
    starts = [0]
    for line in code_lines:
        starts.append(starts[-1] + len(line) + 1)

    def line_of(pos: int) -> int:
        return text.count("\n", 0, pos) + 1

    found: set[int] = set()
    for pattern in IM2_IMPORTS:
        found.update(line_of(m.start()) for m in pattern.finditer(text))
    for m in CSS_IMPORT.finditer(text):
        if not CHART_THEME_CSS.match(m.group(1)):
            found.add(line_of(m.start()))
    for lineno, line in enumerate(code_lines, start=1):
        if DISPLAY_GRID.search(line):
            found.add(lineno)
        for m in JSX_PROP.finditer(masked_lines[lineno - 1]):
            element = _jsx_element(masked, starts[lineno - 1] + m.start())
            if element is None:
                continue  # not a prop of a JSX element, for example a variable
            prop = m.group(1)
            if prop == "className":
                if _custom_class(_class_value(line, m.end())):
                    found.add(lineno)
            elif prop == "css" or element not in CHART_SPEC_COMPONENTS:
                found.add(lineno)
    return found


# --------------------------------------------------------------------------- extraction

def _tb13_lines(code_lines: list[str]) -> set[int]:
    """The numbers of the lines that render a table without the toolbar of TB-13."""
    if TB13_IMPORT.search("\n".join(code_lines)):
        return set()
    return {i + 1 for i, line in enumerate(code_lines) if TB13_TABLE.search(line)}


def _strip_js_comments(source: str) -> list[str]:
    """Return the lines of a JS/TS file with comments blanked out, strings kept.

    A small scanner: it knows strings ('…', "…", `…`) and comments (// and /* */). It does not
    know regular-expression literals; a "//" inside one is rare in UI files.
    """
    out: list[str] = []
    i, n = 0, len(source)
    quote: str | None = None
    while i < n:
        c = source[i]
        if quote:
            out.append(c)
            if c == "\\" and i + 1 < n:
                out.append(source[i + 1])
                i += 2
                continue
            if c == quote:
                quote = None
            i += 1
            continue
        if c in "'\"`":
            quote = c
            out.append(c)
            i += 1
            continue
        if source.startswith("//", i):
            j = source.find("\n", i)
            j = n if j == -1 else j
            out.append(" " * (j - i))
            i = j
            continue
        if source.startswith("/*", i):
            j = source.find("*/", i + 2)
            j = n if j == -1 else j + 2
            out.append("".join(ch if ch == "\n" else " " for ch in source[i:j]))
            i = j
            continue
        out.append(c)
        i += 1
    return "".join(out).split("\n")


JS_STRING = re.compile(r"""'((?:[^'\\\n]|\\.)*)'|"((?:[^"\\\n]|\\.)*)"|`((?:[^`\\]|\\.)*)`""")
JSX_TEXT = re.compile(r">([^<>{}]*[A-Za-zÄÖÜäöüß][^<>{}]*)<")
HTML_TEXT = re.compile(r">([^<>]*[A-Za-zÄÖÜäöüß][^<>]*)<")
IMPORT_LINE = re.compile(r"^\s*(?:import|export\s+\*\s+from|export\s+\{[^}]*\}\s+from)\b")


def _js_texts(line: str) -> list[str]:
    if IMPORT_LINE.match(line):
        return []
    texts = [next(g for g in m.groups() if g is not None) for m in JS_STRING.finditer(line)]
    no_strings = JS_STRING.sub('""', line)
    texts += [m.group(1).strip() for m in JSX_TEXT.finditer(no_strings) if m.group(1).strip()]
    return texts


def _py_texts(source: str) -> dict[int, list[str]]:
    """String literals by line, without docstrings, f-string parts included."""
    try:
        tree = ast.parse(source)
    except SyntaxError:
        return {}
    docstrings: set[int] = set()
    for node in ast.walk(tree):
        if isinstance(node, (ast.Module, ast.ClassDef, ast.FunctionDef, ast.AsyncFunctionDef)):
            body = getattr(node, "body", [])
            if body and isinstance(body[0], ast.Expr) and isinstance(body[0].value, ast.Constant) \
                    and isinstance(body[0].value.value, str):
                docstrings.add(id(body[0].value))
    texts: dict[int, list[str]] = {}
    for node in ast.walk(tree):
        if isinstance(node, ast.Constant) and isinstance(node.value, str) and id(node) not in docstrings:
            # A string over several lines: give each line its own line number.
            for offset, part in enumerate(node.value.split("\n")):
                if not part.strip() or CSS_LINE.match(part):
                    continue
                # HTML markup inside a string: check the text between the tags only.
                if "<" in part and ">" in part:
                    parts = [m.group(1).strip() for m in HTML_TEXT.finditer(">" + part + "<")]
                else:
                    parts = [part]
                texts.setdefault(node.lineno + offset, []).extend(p for p in parts if p)
    return texts


def _py_code_lines(source: str) -> list[str]:
    lines = []
    for line in source.split("\n"):
        # Drop a trailing comment that is outside a string (simple quote count).
        idx = line.find("#")
        while idx != -1:
            before = line[:idx]
            if before.count('"') % 2 == 0 and before.count("'") % 2 == 0:
                line = before
                break
            idx = line.find("#", idx + 1)
        lines.append(line)
    return lines


MD_FENCE = re.compile(r"^\s*(`{3,}|~{3,})\s*([^\s`]*)[^`]*$")
MD_LIST_MARKER = re.compile(r"^\s*(?:\d+\.|[-*])\s+")


def _md_texts(lines: list[str]) -> dict[int, list[str]]:
    """The lines of each fenced code block with the language ``text``, by line number.

    A fence can have an indent, for example in a list, and an info string after its language.

    A list marker ("1. ", "- ") is not part of the text: "- 80 €" in a list is not a minus sign.
    """
    texts: dict[int, list[str]] = {}
    fence: str | None = None
    checked = False
    for lineno, line in enumerate(lines, start=1):
        m = MD_FENCE.match(line)
        if fence is None:
            if m:
                fence, checked = m.group(1), m.group(2).lower() == "text"
        elif m and m.group(1)[0] == fence[0] and len(m.group(1)) >= len(fence) and not m.group(2):
            fence = None
        elif checked and line.strip():
            texts[lineno] = [MD_LIST_MARKER.sub("", line).strip()]
    return texts


# --------------------------------------------------------------------------- checks

# A single lowercase token such as 'success', 'danger' or 'is-disabled' is a value for code (an
# EUI color, a key, a CSS class), not text that a person reads.
CODE_TOKEN = re.compile(r"^[a-z][\w.-]*$")


def _check_text(text: str) -> list[tuple[str, str, str]]:
    hits: list[tuple[str, str, str]] = []
    if CODE_TOKEN.match(text):
        return hits
    for rule, pattern, message, repair in TEXT_RULES:
        m = pattern.search(text)
        if m:
            hits.append((rule, message.format(m=m.group(0)), repair))
    if EXCLAMATION.search(text) and "!=" not in text:
        hits.append(("L-9", "Exclamation mark.", "Remove it. Use a period, or nothing in a label."))
    if ONLY_OK.match(text):
        hits.append(("W-34", "Label \"OK\".", "Name the action, for example \"Regel löschen\"."))
    if LEADING_HYPHEN_NUMBER.search(text) and re.search(r"\d", text):
        hits.append(("F-2", "Hyphen \"-\" before a number.", "Use \"−\" (U+2212): \"−80 €\"."))
    if ASTERISK_LABEL.search(text.strip()):
        hits.append(("P-3", "Asterisk for a required field.",
                     "All fields are required. Write \"(optional)\" after optional labels."))
    return hits


def _check_buttons(line: str) -> list[tuple[str, str, str]]:
    hits = []
    labels = [(m.group(3).strip(), m.group(2)) for m in BUTTON_TEXT.finditer(line)]
    labels += [(m.group(2).strip(), "") for m in BUTTON_PROP.finditer(line)]
    for label, attrs in labels:
        if label.lower() in SINGLE_VERBS:
            hits.append(("V-10", f"Button label \"{label}\" has no noun.",
                         f"Add the object: \"Regel {label.lower()}\" (S-4)."))
        if "fill" in attrs and "iconType" in attrs and re.search(r"speichern|save", label, re.I):
            hits.append(("S-8", f"Save button \"{label}\" with an icon.", "Remove the icon."))
    return hits


# --------------------------------------------------------------------------- heading rules
# PG-16 and PG-17 need the whole file: a JSX element can span lines, and the size of a title
# depends on the flyout around it. The scale is in dev/design-standard/pages.md, "Headings".

JSX_TAG = re.compile(r"<(EuiTitle|EuiEmptyPrompt|EuiFlyout(?:Resizable)?)(?![\w.])")
FLYOUT_CLOSE = re.compile(r"</EuiFlyout(?:Resizable)?\s*>")
SIZE_PROP = re.compile(
    r"""(?<![\w-])(size|titleSize)\s*=\s*(?:"([^"]*)"|'([^']*)'|\{\s*["'`]([^"'`]*)["'`]\s*\})""")
PROP_NAME = re.compile(r"(?<![\w-])(size|titleSize)\s*=")
SPREAD = re.compile(r"\{\s*\.\.\.")
TEMPLATE_STRING = re.compile(r"`(?:[^`\\]|\\.)*`")
# PG-24: each data table sets responsiveBreakpoint={false}, so it has no mobile card view. The
# check reads the whole opening tag with the parser of PG-16, also over many lines. Only the literal
# prop counts: a spread {...props} does not show the value.
TABLE_TAG = re.compile(r"<(EuiBasicTable|EuiInMemoryTable|EuiTable)(?![\w.])")
RESPONSIVE_FALSE = re.compile(r"(?<![\w-])responsiveBreakpoint\s*=\s*\{\s*false\s*\}")
PG24_SUFFIXES = {".tsx", ".jsx"}
PG24_MESSAGE = "Table without responsiveBreakpoint={false}."
PG24_REPAIR = "Set responsiveBreakpoint={false}: a data table has no mobile card view (PG-24)."
# A quote starts a string only after one of these characters. After a letter it is an apostrophe
# in JSX text, for example "Gibt's".
STRING_START_AFTER = set("=({[,:?+!&|;<>") | {""}


@dataclass(frozen=True)
class _Tag:
    name: str
    start: int  # offset of "<"
    end: int  # offset after ">"
    self_closing: bool
    props: dict[str, str | None]  # top-level props; None for a value that is not a literal


def _scan(text: str, start: int, stop_at_tag_end: bool) -> tuple[int, list[int]]:
    """Walk the attributes of a JSX tag from start.

    Return the offset after the ">" that ends the tag (or len(text)) and the depth of {…} at each
    offset. Strings are skipped; a quote after a letter is an apostrophe, not a string.
    """
    depths: list[int] = []
    depth = 0
    quote: str | None = None
    prev = ""  # the last character that is not a space, outside strings
    i, n = start, len(text)
    while i < n:
        c = text[i]
        depths.append(depth)
        if quote:
            if c == "\\":
                depths.append(depth)
                i += 2
                continue
            if c == quote:
                quote = None
                prev = c
        elif c in "'\"`" and (depth == 0 or prev in STRING_START_AFTER):
            quote = c
        elif c == "{":
            depth += 1
        elif c == "}":
            depth = max(0, depth - 1)
        elif c == ">" and depth == 0 and stop_at_tag_end:
            return i + 1, depths
        if not quote and not c.isspace():
            prev = c
        i += 1
    return n, depths


def _skip_type_arguments(source: str, pos: int) -> int:
    """The offset after the type arguments of a JSX tag (`<EuiBasicTable<Row>`), or pos."""
    if pos >= len(source) or source[pos] != "<":
        return pos
    depth = 0
    for i in range(pos, len(source)):
        if source[i] == "<":
            depth += 1
        elif source[i] == ">":
            depth -= 1
            if depth == 0:
                return i + 1
    return pos


def _parse_tags(source: str, pattern: re.Pattern[str] = JSX_TAG) -> list[_Tag]:
    tags = []
    for m in pattern.finditer(source):
        attrs_start = _skip_type_arguments(source, m.end())
        end, _ = _scan(source, attrs_start, True)
        attrs = source[attrs_start:end - 1]
        _, depths = _scan(attrs, 0, False)
        props: dict[str, str | None] = {}
        for pm in RESPONSIVE_FALSE.finditer(attrs):
            if depths[pm.start()] == 0:
                props["responsiveBreakpoint"] = "false"
        # Keep a prop only when it is at the top level of this tag, not in a nested element.
        for pm in SIZE_PROP.finditer(attrs):
            if depths[pm.start()] == 0:
                props.setdefault(pm.group(1), next(g for g in pm.groups()[1:] if g is not None))
        for pm in PROP_NAME.finditer(attrs):
            if depths[pm.start()] == 0:
                props.setdefault(pm.group(1), None)  # set, but not to a literal
        if any(depths[pm.start()] == 0 for pm in SPREAD.finditer(attrs)):
            props.setdefault("size", None)  # a spread can set each prop
            props.setdefault("titleSize", None)
        tags.append(_Tag(m.group(1), m.start(), end, attrs.rstrip().endswith("/"), props))
    return tags


def _flyouts(source: str, tags: list[_Tag]) -> list[tuple[int, int, str | None]]:
    """Return each flyout as (start, end, size), from the opening to the closing tag."""
    flyouts = [t for t in tags if t.name.startswith("EuiFlyout") and not t.self_closing]
    events = sorted([(t.start, 1) for t in flyouts]
                    + [(m.start(), -1) for m in FLYOUT_CLOSE.finditer(source)])
    ranges = []
    for tag in flyouts:
        # The matching closing tag: count the nested flyouts. Without one, the file ends it.
        depth, end = 0, len(source)
        for offset, kind in events:
            if offset < tag.start:
                continue
            depth += kind
            if depth == 0:
                end = offset
                break
        ranges.append((tag.start, end, tag.props.get("size", "m")))
    return ranges


def _heading_hits(source: str) -> list[tuple[int, int, str, str, str]]:
    """Findings of PG-16 and PG-17 as (start, end, rule, message, repair) with offsets."""
    # JSX in a template string is an example text, not an element of the page.
    source = TEMPLATE_STRING.sub(lambda m: re.sub(r"[^\n]", " ", m.group(0)), source)
    tags = _parse_tags(source)
    flyouts = _flyouts(source, tags)
    hits = []
    for tag in tags:
        around = [f for f in flyouts if f[0] < tag.start < f[1]]
        # The innermost flyout decides.
        in_small = bool(around) and max(around, key=lambda f: f[0])[2] == "s"
        if tag.name == "EuiTitle":
            size = tag.props.get("size", "m")  # the default size of EuiTitle is m
            if size == "l":
                hits.append((tag.start, tag.end, "PG-16", 'EuiTitle size="l".',
                             "The page header sets the page title (pageTitle). Use `m` for a "
                             "section heading."))
            elif size == "s" and not in_small:
                hits.append((tag.start, tag.end, "PG-16",
                             'EuiTitle size="s" outside a flyout with size="s".',
                             "Use `m` for a section heading or `xs` for a panel title."))
            elif size == "m" and in_small:
                hits.append((tag.start, tag.end, "PG-16",
                             'EuiTitle size="m" in a flyout with size="s".',
                             "Use `s` for the title of a small flyout."))
        elif tag.name == "EuiEmptyPrompt" and "titleSize" not in tag.props:
            hits.append((tag.start, tag.end, "PG-17", "EuiEmptyPrompt without titleSize.",
                         'Use titleSize="xs" in a section, a panel, a grid or a tab. An empty '
                         "page uses EuiPageTemplate.EmptyPrompt."))
    return hits


def _table_hits(source: str) -> list[tuple[int, int, str, str, str]]:
    """Findings of PG-24 as (start, end, rule, message, repair) with offsets."""
    source = TEMPLATE_STRING.sub(lambda m: re.sub(r"[^\n]", " ", m.group(0)), source)
    return [(tag.start, tag.end, "PG-24", PG24_MESSAGE, PG24_REPAIR)
            for tag in _parse_tags(source, TABLE_TAG)
            if tag.props.get("responsiveBreakpoint") != "false"]


def _heading_findings(rel: str, code: str, raw_lines: list[str], tables: bool = False) -> list[Finding]:
    """Findings of the rules that read a whole JSX tag: PG-16, PG-17 and, with tables, PG-24."""
    findings = []
    hits = _heading_hits(code) + (_table_hits(code) if tables else [])
    for start, end, rule, message, repair in hits:
        first = code.count("\n", 0, start) + 1
        last = code.count("\n", 0, end) + 1
        # An ignore comment on any line of the element counts.
        ignored = {r for raw in raw_lines[first - 1:last] for r in IGNORE.findall(raw)}
        if rule in ignored:
            continue
        # The baseline key uses the whole opening tag, so that two elements differ.
        tag = " ".join(code[start:end].split())
        findings.append(Finding(rel, first, rule, message, repair, tag))
    return findings


def check_file(path: Path, rel: str) -> list[Finding]:
    try:
        source = path.read_text(encoding="utf-8")
    except (OSError, UnicodeDecodeError) as exc:
        return [Finding(rel, 0, "IO", f"Cannot read the file: {exc}.", "Check the path.", "")]
    suffix = path.suffix.lower()
    raw_lines = source.split("\n")
    findings: list[Finding] = []

    if suffix in {".ts", ".tsx", ".js", ".jsx", ".mjs"}:
        code_lines = _strip_js_comments(source)
        texts_by_line = {i + 1: _js_texts(line) for i, line in enumerate(code_lines)}
        hex_allowed = False
    elif suffix == ".py":
        code_lines = _py_code_lines(source)
        texts_by_line = _py_texts(source)
        hex_allowed = True  # theme modules define the colors
    elif suffix == ".html":
        code_lines = raw_lines
        texts_by_line = {i + 1: [m.group(1).strip() for m in HTML_TEXT.finditer(line)]
                         for i, line in enumerate(raw_lines)}
        hex_allowed = True
    elif suffix == ".md":
        code_lines = [""] * len(raw_lines)  # no code rules: a .md file has no code of the UI
        texts_by_line = _md_texts(raw_lines)
        hex_allowed = True
    else:
        return []

    im2_lines = _im2_lines(code_lines) if suffix in IM2_SUFFIXES else set()
    tb13_lines = _tb13_lines(code_lines) if suffix in TB13_SUFFIXES else set()
    for lineno in range(1, len(raw_lines) + 1):
        raw = raw_lines[lineno - 1]
        code = code_lines[lineno - 1] if lineno - 1 < len(code_lines) else ""
        ignored = set(IGNORE.findall(raw))
        if "IM-2" in ignored and not IM2_MARKER.search(raw):
            ignored.discard("IM-2")  # the marker of IM-2 must name the kind and the reason
        if "TB-13" in ignored and not TB13_MARKER.search(raw):
            ignored.discard("TB-13")  # the marker of TB-13 must name the kind and the reason
        hits: list[tuple[str, str, str]] = []
        for text in texts_by_line.get(lineno, []):
            hits += _check_text(text)
        for rule, pattern, message, repair in CODE_RULES:
            if pattern.search(code):
                hits.append((rule, message, repair))
        hits += _check_buttons(code)
        if lineno in im2_lines:
            hits.append(("IM-2", IM2_MESSAGE, IM2_REPAIR))
        if lineno in tb13_lines:
            hits.append(("TB-13", TB13_MESSAGE, TB13_REPAIR))
        if not hex_allowed and HEX_COLOR.search(code):
            hits.append(("AP-15", "Fixed color value.",
                         "Use a token of the theme (D-2, HS-7), for example euiTheme.colors.primary."))
        seen = set()
        for rule, message, repair in hits:
            if rule in ignored or (rule, message) in seen:
                continue
            seen.add((rule, message))
            findings.append(Finding(rel, lineno, rule, message, repair, raw.strip()))
    if suffix in {".ts", ".tsx", ".js", ".jsx", ".mjs"}:
        findings += _heading_findings(rel, "\n".join(code_lines), raw_lines, suffix in PG24_SUFFIXES)
        findings.sort(key=lambda f: f.line)
    return findings


# --------------------------------------------------------------------------- main

def _default_files() -> list[Path]:
    files: set[Path] = set()
    for pattern in DEFAULT_GLOBS:
        files.update(p for p in ROOT.glob(pattern) if p.is_file())
    return sorted(files)


def _rel(path: Path) -> str:
    try:
        return path.resolve().relative_to(ROOT).as_posix()
    except ValueError:
        return path.as_posix()


def load_baseline(path: Path) -> set[str]:
    if not path.exists():
        return set()
    return {line.strip() for line in path.read_text(encoding="utf-8").splitlines()
            if line.strip() and not line.startswith("#")}


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    parser.add_argument("files", nargs="*", type=Path)
    parser.add_argument("--all", action="store_true", help="check the default UI files")
    parser.add_argument("--baseline", type=Path, default=BASELINE)
    parser.add_argument("--no-baseline", action="store_true", help="report known findings too")
    parser.add_argument("--write-baseline", action="store_true",
                        help="write the current findings into the baseline and exit 0")
    args = parser.parse_args(argv)

    files = list(args.files)
    if args.all:
        files += _default_files()
    if not files:
        parser.print_usage(sys.stderr)
        print("Give files or --all.", file=sys.stderr)
        return 2

    findings: list[Finding] = []
    for path in files:
        if path.suffix.lower() not in UI_SUFFIXES:
            continue
        findings += check_file(path, _rel(path))

    if args.write_baseline:
        keys = sorted({f.key() for f in findings})
        header = ("# Known findings of tools/check_ui_standard.py. Format: path|rule|hash of line\n"
                  "# (of the opening tag for PG-16 and PG-17).\n"
                  "# New and changed lines must have no findings. Remove an entry when you repair it.\n")
        args.baseline.write_text(header + "".join(k + "\n" for k in keys), encoding="utf-8")
        print(f"Wrote {len(keys)} entries to {_rel(args.baseline)}.")
        return 0

    known = set() if args.no_baseline else load_baseline(args.baseline)
    new = [f for f in findings if f.key() not in known]
    for f in new:
        print(f)
    skipped = len(findings) - len(new)
    summary = f"{len(new)} finding(s) in {len(files)} file(s)"
    if skipped:
        summary += f"; {skipped} known finding(s) in the baseline"
    print(summary + ".", file=sys.stderr)
    return 1 if new else 0


if __name__ == "__main__":
    sys.exit(main())
