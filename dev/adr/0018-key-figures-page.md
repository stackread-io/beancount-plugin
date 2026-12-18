# ADR 0018: The page "Kennzahlen" shows a line chart, then rows of metric cards

Status: accepted, 2026-12-16. Changes the warning callout of the second decision of
[ADR 0007](0007-report-in-plugin-ui.md) (V6, E-20a).

## Context

Spec #135 adds the page "Berichte › Kennzahlen" to the report UI in `plugin/ui`. The end user is a
private person who does not know Beancount. The person wants to know in less than one minute
whether the household spends less than it earns, and by how much. UI class K3: a new page with a
new pattern (a grid of metric cards). The design answered these questions: the order of the page,
the key figures and their definitions, the look of a card, the period, the targets of a click,
and the place in the menu.

## Decision

Variant D of the prototype (variant A and C combined, instruction of the developer, 2026-12-14):

1. The page header: the title "Kennzahlen", the date of the last booking, and the period control
   of spec #132 (`PeriodControl` in `plugin/ui/src/budget/`) with the period in the hash
   (`#berichte/kennzahlen?von=2026-01&bis=2026-12`). FL-8, PG-3.
2. A line chart of income and expenses per complete month of the period (`TimeChart`, PT-12). It
   shows only from 2 complete months on. The title tells measure, unit and period (D-7). AP-1 and
   B-3: the chart that answers the primary goal is first, not a row of tiles.
3. The row of the period: "Einnahmen", "Ausgaben" (extra "Fixkosten 62 %"), "Überschuss" (with a
   sign, extra "Sparquote 23 %"), "Ausgaben pro Monat". BU-5: 4 cards in a row.
4. The row of the running month, only when the period holds the running month and is longer than
   it: "Ausgaben im <Monat>" (change to the last month up to the same day, neutral), "Unterschied
   zum Budget" (status badge, or "Kein Budget" with a link to "Plan › Neuer Plan"), "Durchschnitt
   der letzten 3 Monate", "Nettovermögen".
5. The row "Ausblick": "Schuldenfrei in", "Ziel des aktiven Plans" (progress bar), "Erwarteter
   Überschuss bis Jahresende", "Tiefster Kontostand".
6. Each card is the metric chart of `@elastic/charts` in its own `EuiPanel` (`hasBorder`,
   `paddingSize="none"`, `overflow: hidden` as on the EUI page, IM-2 kind a), 140 px high, in an
   `EuiFlexGrid` (`gutterSize="m"`, 4 columns from the breakpoint `xl`, 2 below, 1 below `m`). The
   value is a number with `valueFormatter` (F-1). The trend is the gray area of the reference look
   (REF-E17). A card with a target page shows an arrow icon; a click sets the hash (PG-12, A-13).
7. The heading of a row is `EuiTitle size="m"`, the chart title `xs`. Spec #236 defines the
   heading hierarchy of the whole app; the build follows it when it is merged.

Rules that controlled the decision: AP-1, B-1, B-3, BU-5, C-24, C-27, C-29, C-30, CR-4, A-10,
AP-2, D-7, F-1, F-4, F-7, FL-8, IM-2, PG-3, PG-12, A-13.

## Alternatives

- Variant A (chart, then one panel with the tiles), variant B (tiles first) and variant C (tiles
  with strong colored trends): the developer combined A and C as variant D. B starts with a row of
  tiles (AP-1).
- Bars for the amounts per month: the developer asked for lines. Spec #272 makes the line the
  default for each chart over time, so this is no longer a conflict.
- The select "Jahr" (Q13): replaced by the period control of spec #132 (V4).
- One outer panel around the cards (B-6): no panel inside a panel; each card is its own panel (V9).

## Consequences

- Ticket #277 records the standards of this decision: the pattern
  [PT-19 "Metric grid"](../design/patterns.md#pt-19-metric-grid), the row "Metric card" for the
  metric chart in the [table of IM-1](../design-standard/components-charts.md#22-components-for-charts),
  the rules C-26, C-26a, C-27a, C-29 and C-31a in [`charts.md`](../design-standard/charts.md#metric-one-large-value),
  the badge form E-20a in [`messages.md`](../language-standard/messages.md#warnings-that-are-not-errors),
  and the terms "Überschuss", "Sparquote", "Nettovermögen", "Fixkosten", "Schuldenfrei in" and
  "Im Budget" in the [glossary](../language-standard/glossary.md#terms-of-the-target-groups).
- Accepted exceptions: the trend of a card has no tooltip (Q23; the library has none, C-20 keeps
  sparklines without a tooltip); the arrow icon of a card has no text (Q24; the title is a button
  with a name).
- The Jahresbericht shows the warning of a low balance as a warning badge with the cause as text
  and the link "Kommende Zahlungen ansehen", not as a callout (V6, E-20a). Its tests change. The
  line charts of the Jahresbericht come from spec #272 (#274).
- The card "Nettovermögen" uses `accountBalances()` of spec #133, which is on `main`.
- The build writes the code again under production rules. It does not copy the prototype or the
  folder `plugin/ui/src/kennzahlen/period132/` (a copy of spec #132; use `plugin/ui/src/budget/`).

## Sources

- Prototype and run folder: branch `proto/2026-12-13-reports-key-figures`, folder
  `dev/design/runs/2026-12-13-reports-key-figures/` (brief, research, plan, review). The run
  folder stays only on the prototype branch.
- References: REF-E17, REF-A12, REF-FV2, REF-FD1, REF-FF1, REF-Y14, REF-LM1 in
  [`references.md`](../design/references.md#key-figures-and-report-dashboards). The run folder
  uses REF-E10, REF-A8, REF-FV1 and REF-Y8 for REF-E17, REF-A12, REF-FV2 and REF-Y14; these IDs
  are taken on `main`.
- Note of 2026-12-18: the merge of `main` gave the items of this spec new IDs. The pattern
  "Metric grid" is PT-19: PT-17 and PT-18 are the patterns of spec #133. The tickets #277 to #281
  use PT-17, REF-E13, REF-A11 and REF-Y13. These are now PT-19, REF-E17, REF-A12 and REF-Y14.
