#!/usr/bin/env python3
"""Check UI files against the text rules of dev/design-standard.md and dev/language-standard.md.

The checker finds patterns that break a rule of the UI standard: forbidden words, "OK" on a
button, a verb alone on a button, "Januar", Latin abbreviations, exclamation marks, the de-AT
currency format, a hyphen as minus sign, fixed colors and more. Each finding names the rule and
the repair:

    plugin/ui/src/app/App.tsx:41: W-34 Button label "OK". → Name the action, for
    example "Regel löschen".

It reads only the UI text of a file: string literals and JSX text in .ts/.tsx/.js/.jsx, string
literals (not docstrings) in .py, and the plain text of .html. Comments are skipped.

In .ts/.tsx/.js/.jsx it also reads the JSX elements over several lines and finds a heading size
outside the scale of dev/design-standard/pages.md, "Headings": EuiTitle size="l" (PG-16),
EuiTitle size="s" outside an EuiFlyout with size="s" (PG-16), EuiTitle size="m" inside one
(PG-16), and an EuiEmptyPrompt without titleSize (PG-17). EuiTitle without size is "m". It
reads only literal sizes; a spread {...props} can set each size. JSX in a template string is an
example and is not checked.

It cannot judge layout, the order of heading levels or charts; the review in
.claude/skills/feature-design/review.md does that.

Usage:
    python3 tools/check_ui_standard.py FILE...          check these files
    python3 tools/check_ui_standard.py --all            check the default UI files of the repo
    python3 tools/check_ui_standard.py --all --write-baseline
                                                        accept the current findings

Findings in tools/ui_standard_baseline.txt are known and do not fail (use --no-baseline to see
them). New or changed files must have no findings. To accept one finding in place, put
"ui-standard-ignore: <RULE> <reason>" in a comment on the same line, or on any line of the JSX
element for PG-16 and PG-17.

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

# Files that --all checks: the component package plugin/ui and the Excel report.
DEFAULT_GLOBS = (
    "plugin/ui/src/**/*.ts",
    "plugin/ui/src/**/*.tsx",
    "plugin/mcp/beancount_mcp/reporting.py",
    "plugin/mcp/beancount_mcp/charts.py",
)
UI_SUFFIXES = {".ts", ".tsx", ".js", ".jsx", ".mjs", ".py", ".html"}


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
     "Use the shared amount helper with \"1.234,56 €\" (F-1, section 16)."),
    ("F-2", re.compile(r"""\?\s*['"]\+['"]\s*:\s*['"]-['"]|\?\s*['"]-['"]\s*:\s*['"]\+['"]"""),
     "Hyphen \"-\" as minus sign.", "Use \"−\" (U+2212)."),
]
BUTTON_TEXT = re.compile(
    r"<(EuiButton(?:Empty)?|button)\b([^>]*)>\s*([^<>{}\n]+?)\s*</\1>")
BUTTON_PROP = re.compile(
    r"""\b(confirmButtonText|cancelButtonText)\s*=\s*(?:\{\s*)?["'`]([^"'`]+)["'`]""")
HEX_COLOR = re.compile(r"""["'`]#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})["'`]""")
IGNORE = re.compile(r"ui-standard-ignore:\s*([A-Z]{1,2}-\d+[a-z]?)")


# --------------------------------------------------------------------------- extraction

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


def _parse_tags(source: str) -> list[_Tag]:
    tags = []
    for m in JSX_TAG.finditer(source):
        end, _ = _scan(source, m.end(), True)
        attrs = source[m.end():end - 1]
        _, depths = _scan(attrs, 0, False)
        props: dict[str, str | None] = {}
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


def _heading_findings(rel: str, code: str, raw_lines: list[str]) -> list[Finding]:
    findings = []
    for start, end, rule, message, repair in _heading_hits(code):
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
    else:
        return []

    for lineno in range(1, len(raw_lines) + 1):
        raw = raw_lines[lineno - 1]
        code = code_lines[lineno - 1] if lineno - 1 < len(code_lines) else ""
        ignored = set(IGNORE.findall(raw))
        hits: list[tuple[str, str, str]] = []
        for text in texts_by_line.get(lineno, []):
            hits += _check_text(text)
        for rule, pattern, message, repair in CODE_RULES:
            if pattern.search(code):
                hits.append((rule, message, repair))
        hits += _check_buttons(code)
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
        findings += _heading_findings(rel, "\n".join(code_lines), raw_lines)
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
