# ADR 0002: Developer docs in dev/, requests and sources as examples, amount format confirmed

Status: accepted, 2026-12-07

## Context

The review of ADR 0001 by the developer found four problems:

1. `docs/` is for end users. ADR 0001 put developer documents there: the UI standard, the design
   catalogs, the ADRs. The architecture diagram was there too.
2. The three requests of the original task ("erstelle eine Funktion für das Importieren von
   Daten", "… regelmäßige Daten-Checks …", "… Übersicht des Girokontos") were examples. The skill
   description, `classify.md`, `patterns.md` and a test treated them as a fixed list.
3. Actual Budget and YNAB were examples of sources for one request. `research.md` named them as a
   fixed step of the search, and `patterns.md` copied their values (tolerances) into the typical
   decisions.
4. Requests come from developers, not from end users. The word "user" in the workflow did not
   tell which person it means.

ADR 0001 also recorded a wrong statement about the format of the prototype. The developer asked
again which side leads: the prototype or the rules.

## Decision

1. **Folder `dev/`** for documentation for developers: `dev/ui-standard.md` and
   `dev/ui-standard/`, `dev/design/`, `dev/adr/`, `dev/architecture.html` and
   `dev/architecture-v4.png`. Research documents go to `dev/research/`. `docs/` holds only
   documentation for end users. `CLAUDE.md` states this rule.
2. **Requests are examples.** The skill description has general trigger words. `classify.md` and
   `patterns.md` have sections "Examples" with different requests and the note that each request
   is classified on its own. The test checks the general trigger words only.
3. **Sources are examples.** Each run selects its external sources for the request: primary
   sources, 2 or more independent products for a design decision. `references.md` holds results
   of earlier runs, not a list of sources to use. `patterns.md` names no values of other products.
4. **Terms.** `SKILL.md` defines "developer" (writes the request, answers the questions, knows the
   code) and "end user" (uses the plugin). In the UI standard, "user" means the end user.
5. **The rules lead.** A prototype follows the UI standard. If a prototype shows a better
   solution, change the rule first with an ADR, then the code.
6. **Amount format "1.234,56 €" confirmed** (F-1, F-2, F-3, F-14), with the correct facts: the
   prototype showed "-€ 1.180,00" and "6 000" through `Intl.NumberFormat('de-AT')`.
   The prototype now uses `de-DE` and replaces "-" with "−" in `src/format.ts`. In a view with
   inflows and outflows, inflows have no sign (F-3); the function `money2Signed` with "+" became
   `money2Flow`.

## Alternatives

- **`docs/dev/`.** Not selected: `docs/` is only for end users.
- **`.claude/`** for all developer documents. Not selected: ADRs and the UI standard are for
  people too, not only for agents.
- **Format "€ 1.234,56"** (the CLDR format of `de-AT`). Not selected: `de-AT` groups plain numbers
  with a space ("6 000"). The page would show two groupings.

## Consequences

- The branch `claude/wonderful-feynman-036dsc` must take the move to `dev/` with a merge of
  `main`.
- `docs/research/` on branch `feature/plan-forecast` moves to `dev/research/` when the branch is
  merged.
- `tools/ui_standard_baseline.txt` has 8 entries (fixed colors in `src/chartTheme.ts`, AP-15). The
  6 entries for F-14 are gone.
- Open in the prototype: dates as "1.12." instead of "01.12.2026" (F-8), and the label
  "Überziehungsrahmen" is cut at the right edge of the balance chart.

## Sources

- ADR 0001, `dev/adr/0001-design-workflow.md`.
- Review of the developer in the session of 2026-12-07.
