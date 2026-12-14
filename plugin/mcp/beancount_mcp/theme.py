"""Design tokens for the Excel workbook of the report (reporting.py).

A report is a document, so it sits on PAPER (`LIGHT`). Ledger green/red colour
signed values only, always with a sign or parentheses. `xl()` turns a hex into
the RRGGBB form openpyxl wants.
"""

# Semantic roles on paper.
LIGHT = {
    "ground": "#FFFFFF",
    "text": "#143A73",
    "text_muted": "#5C6B7A",
    "rule": "#E4E0D8",
    "ledger_pos": "#2E7D52",
    "ledger_neg": "#A3341F",
}


def xl(hex_colour: str) -> str:
    """'#143A73' -> '143A73' (openpyxl Font/PatternFill colours)."""
    return hex_colour.lstrip("#").upper()
