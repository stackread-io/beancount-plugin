# ADR 0272: Charts over time use lines and show a rollover

Status: accepted, 2026-12-15

Ticket #273 of spec #272 copied this file from the run folder (`adr.md`, see "Sources"). The
number in the run folder and in the spec was 0014. ADR 0014 already existed on `main`, so this ADR
first had the next free number, 0015. Spec #336 gave it the number of spec #272, 0272, because a
second ADR had the number 0015.

## Context

The developer asked that the charts show a rollover and use lines by default, and that the design
standard tells this. Before, the month charts of the tabs "Ausgaben" and "Einnahmen" were bars,
C-4 made the line an exception ("for small changes"), and no rule told what a chart shows when the
pointer is on a date. The library drew a gray band at the pointer. UI class K2: the change alters
elements of existing views.

## Decision

Variant A of the prototype:

- Each series of a chart over time (PT-12) is a line by default. A caller can still select bars,
  with a reason in the code, for example stacked parts (C-5, C-2a). C-4 changes accordingly.
- Each chart over time has a rollover (D-38): when the pointer is on a date, the tooltip shows the
  date (F-8, F-10) and the value of each series at that date in whole euros (F-5), in the order of
  the legend. The chart draws no vertical line and no band; the pointer stays the normal pointer.
  The points of the date are highlighted. The sparkline keeps no tooltip (C-20).
- A projected part of a line is a dashed segment from the last actual value (D-37). The tooltip
  shows a projected value only from its first projected date.
- Keyboard and screen-reader access stay as the EUI docs show them: the accessible name and the
  description (D-31, D-33). EUI gives a hidden data table only for partition charts.

## Alternatives

- Variant B: a line with a light area of its hue below the main series. The developer selected A.
  The area adds weight without a meaning (D-3), and it is near to the anti-pattern of areas over
  time (AP-4, C-1).
- A vertical crosshair line at the pointer (the default of the library): the developer wants the
  normal pointer without a line.

## Consequences

- `TimeChart`: `type` of a series is optional, default `line`. Theme: `crosshair.line.visible` and
  `crosshair.band.visible` are `false`. `Tooltip type="vertical"`.
- `monthChart.ts`: the booked amounts are a line, the running month a dashed projected segment
  (ticket #274).
- `dev/design-standard/charts.md`: C-4 changes, the new rule D-38 for the rollover in "Legends
  and tooltips", D-23 tells the step line of a budget, D-37 tells the tooltip of a projected line.
  `implementation.md` names the props.
- A budget or a plan is a neutral dashed step line on top of the actual line (review R1, D-23,
  CR-4). Equal values still overlap; the tooltip shows both.
- A projected part with one point shows its point (review R6, D-37).

## Sources

- Prototype and run folder: branch `proto/2026-12-15-chart-lines-rollover`, folder
  `dev/design/runs/2026-12-15-chart-lines-rollover/`
- References: `https://eui.elastic.co/docs/dataviz/types/time-series/`,
  `https://eui.elastic.co/docs/dataviz/accessibility-features/`
