# ADR 0236: One scale of heading sizes and levels for the app

Status: accepted, 2026-12-14. Changed to variant B on 2026-12-15. Spec #236, ticket #237.

## Context

The developer found that the row headings of the prototype "Berichte › Kennzahlen" (spec #135)
were as large as the card titles, so the page had no clear hierarchy. The reference is the EUI
docs: page `h1` 30 px, section `h2` 24 px, sub-section `h3` 20 px, text 16 px. The design
standard had no rule for heading sizes or levels. UI class K2: the change affects existing
elements on each page of `plugin/ui`.

## Decision

Variant B of the prototype. One scale of `EuiTitle` sizes for the whole app (EUI 124, Borealis):

| Kind of heading | Level | Size |
| --- | --- | --- |
| Page title (`EuiPageTemplate.Header`) | `h1` | `l`, 30 px (fixed by EUI) |
| Section heading on a page | `h2` | `m`, 24 px; `EuiSpacer` `xxl` above, `m` below |
| Panel or chart title (D-6a) | `h2` without sections, `h3` under a section heading | `xs`, 16 px, bold |
| Sub-heading in a panel | one level under the panel title | `xxs`, 14 px, bold |
| Flyout title | `h2` | `m` (24 px) in a flyout `m` or `l`; `s` (20 px) in a flyout `s` |
| Sub-heading in a flyout | `h3` | `xxs`, 14 px |
| Empty state of a full page | `h2` | `titleSize` default `m` |
| Empty state in a section, panel, grid or tab | one level under the heading above | `titleSize="xs"` |
| Tab label | not a heading | `EuiTabs size="m"` |

The steps 30 → 24 → 16 → 14 px follow the font scale. The section heading has the size of each
`h2` of the EUI docs (REF-E14). The body text of the app is 14 px (`EuiText size="s"`). New
rules PG-16 to PG-22 in `dev/design-standard/pages.md`, core rule CR-17, a row in the table of
[`components.md`](../design-standard/components.md) and a check in `tools/check_ui_standard.py`.

## Alternatives

- Variant A: section heading `s` (20 px) with `EuiSpacer` `xl` above. Selected first, then changed
  by the developer on 2026-12-15: the app follows the `h2` of the EUI docs (24 px).
- Variant H (the code of today): no section headings; empty states in panels at 24 px, larger than
  their panel title. Not selected: no clear hierarchy.

## Consequences

- The pages and shared components on `main` change their sizes and levels (ticket 2).
- Specs #132 to #136 adopt the rule when their spec branches are brought up to date with `main`.
  Spec #135 keeps its row headings at `m` with `xxl` above.
- Accepted conflicts: the metric of `@elastic/charts` renders each tile title as `h2` with a size
  from the tile (D-32, D-6; exception for metric tiles). A small flyout uses `s` instead of the `m`
  of the EUI examples (IM-1).

## Sources

- Prototype and run folder: branch `proto/2026-12-14-heading-sizes`, folder
  `dev/design/runs/2026-12-14-heading-sizes/`, catalog page `#ueberschriften`.
- References: REF-E14 to REF-E16 in
  [`dev/design/references.md`](../design/references.md#elastic-ui-eui).
- Rules: PG-16 to PG-22 in [`dev/design-standard/pages.md`](../design-standard/pages.md#headings),
  core rule CR-17 in [`dev/design-standard.md`](../design-standard.md#core-rules).
