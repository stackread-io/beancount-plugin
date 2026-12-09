"""MkDocs hooks for the docs site (mkdocs.yml).

GitHub gives a repeated heading the anchors "added", "added-1", "added-2". Python-Markdown gives
"added", "added_1", "added_2". This hook writes the GitHub anchor as an explicit id
(attr_list: "## Added {#added-1}") on each repeated heading before MkDocs renders the page. Then a
link works on GitHub and on the site, and tests/test_docs.py checks the same anchors.
"""

from __future__ import annotations

import re

from pymdownx.slugs import slugify

SLUG = slugify(case="lower")
LINK = re.compile(r"!?\[([^\]]*)\]\([^)]*\)")
FENCE = re.compile(r"^ {0,3}(`{3,}|~{3,})")
HEADING = re.compile(r"^( {0,3}#{1,6}[ \t]+)(.+?)([ \t#]*)$")


def github_ids(markdown: str) -> str:
    """The Markdown with an explicit GitHub id on each repeated heading outside code fences."""
    seen: dict[str, int] = {}
    fence = ""
    lines = []
    for line in markdown.split("\n"):
        opening = FENCE.match(line)
        if fence:
            if opening and opening.group(1)[0] == fence[0] and len(opening.group(1)) >= len(fence):
                fence = ""
        elif opening:
            fence = opening.group(1)
        else:
            match = HEADING.match(line)
            if match and not match.group(2).rstrip().endswith("}"):
                base = SLUG(LINK.sub(r"\1", match.group(2)), "-")  # link text only, as GitHub
                count = seen.get(base, 0)
                seen[base] = count + 1
                if count:
                    line = f"{match.group(1)}{match.group(2)} {{#{base}-{count}}}"
        lines.append(line)
    return "\n".join(lines)


def on_page_markdown(markdown: str, **kwargs: object) -> str:
    return github_ids(markdown)
