# ADR 0395: The docs and the plugin do not name Fava

Status: accepted, 2026-12-19. Changes
[ADR 0011](0011-browser-ui-on-the-mcp-server.md), Q14 ("The guide for Fava stays."). It does not
change the other decisions of ADR 0011.

## Context

The docs and the plugin named Fava, a different program that shows a Beancount book in a browser:
the guide `docs/guides/examine-the-book-in-fava.md`, the section "Fava" of `docs/learn.md`, the
keyword `fava` in `plugin/.claude-plugin/plugin.json` and the command `uvx fava` in
`dev/README.md`. The page "Haushaltsbuch" (`/beancount:report`, tool `open_ui`) replaces Fava.

The developer asked to remove Fava completely, from the coordinator session of spec #131. The
developer decided: no note that other tools can also read the book.

The change is class K0: only docs, code comments, tests and plugin metadata change. The decisions
are in spec #395.

## Decision

| # | Decision |
| --- | --- |
| Q1 | Three readers: the end user (`docs/`), the developer (`dev/`, code comments, tests), the agent (`plugin/skills/beancount-accounting/SKILL.md`). The end user is first. |
| Q2 | Delete the guide `docs/guides/examine-the-book-in-fava.md`. No redirect page. Remove the section "Advanced (needs a terminal)" from `docs/README.md` and from the `nav` of `mkdocs.yml`. |
| Q3 | Delete the section "Fava" and each mention of Fava in `docs/learn.md`. "The page in the browser" is the last section. |
| Q4 | Accept the gap: the app has no page to browse all accounts yet. Write no text about it. |
| Q5 | Keep the released entries of `docs/changelog.md`. The fragment `changelog.d/395.md` has one entry under "Removed". |
| Q6 | Release impact: patch. |
| Q7 | Remove the keyword `fava` from `plugin/.claude-plugin/plugin.json`. |
| Q8 | `dev/README.md`, section "Testbücher": open a Testbuch in the page with `BEANCOUNT_BOOK` and `open_ui`, not with `uvx fava`. |
| Q9 | Code comments and the skill text use neutral words, for example "a Beancount viewer" or "an edit outside the plugin". The comment on the refusal of `custom "fava-option"` keeps the directive. No behaviour changes. |
| Q10 | The tests use neutral sample text. The `fava-option` tests stay. |
| Q11 | `tests/test_no_fava.py` fails when `docs/`, `plugin/` (except the shipped page `plugin/mcp/beancount_mcp/webui/`), `README.md` or `dev/README.md` names Fava. The only allowed string is `fava-option`. |
| Q12 | Keep the records of sources: `dev/design/references.md`, `dev/design/runs/`, `dev/research/`, ADR 0009, ADR 0011, ADR 0014, `.claude/skills/feature-design/research.md`. |
| Q13 | This ADR records the reversal. ADR 0011 stays unchanged. |
| Q14 | One ticket (#396) for Q2 to Q13. |

## Alternatives

- **Keep the guide for Fava** (ADR 0011, Q14). Not selected: the page "Haushaltsbuch" replaces
  Fava, and two ways to see the book confuse the end user.
- **A note that other tools can read the book.** Not selected by the developer.
- **A redirect page for the old address of the guide.** Not selected: the site has no redirect
  plugin. An old link gives 404.

## Consequences

- `/beancount:report` is the only way to see the book in the browser that the docs show.
- The released entries of `docs/changelog.md` still name the guide, as plain text without a link:
  a link to the deleted page breaks the link tests and `mkdocs build --strict`. The guard test does
  not check `docs/changelog.md`, because the release moves each fragment there.
- The Beancount directive `fava-option` is still refused, as each `custom` entry.

## Sources

- Spec #395, ticket #396.
- ADR 0011, Q14.
