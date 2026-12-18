# ADR 0007: Rebuild the report in plugin/ui with TimeChart and MonthGrid

Status: accepted, 2026-12-12. The warning callout of the second decision is changed by
[ADR 0018](0018-key-figures-page.md) (spec #135, V6): the warning of a low balance is a warning
badge with the cause as small text and a link (E-20a).

## Context

The developer asked to rebuild the report UI prototype from the reusable EUI components of spec #41
([ADR 0005](0005-eui-component-library.md)). The prototype is on the branch
`claude/wonderful-feynman-036dsc` (`plugin/report-ui-prototype/`). It shows one chart and one card
with the tabs "Ausgaben", "Einnahmen", "Abweichungen" and "Prognose". UI class K3: the rebuild adds
new pages to `plugin/ui`.

Three parts of the prototype have no component in `plugin/ui`: the chart of the expenses per month
against the budget, the balance forecast with the overdraft limit, and the grid of category × month.
`Sparkline` and `ThresholdChart` each build their own chart; there is no basic chart component.

## Decision

- The report lives in `plugin/ui` on `main`. `index.html` is the app "Haushaltsbuch" in `AppFrame`
  (PT-11) with the side menu "Übersicht › Bericht" and "Daten › Buchungen, Regeln". The catalog of
  the components moves to `katalog.html`.
- The page "Bericht" follows PT-1: one chart at full width, then one card with 4 tabs in the hash
  (PG-3). A warning callout under the page header shows on each tab when the forecast balance goes
  below zero (B-3).
- New base component `TimeChart`. Ticket #75 adds its pattern to `dev/design/patterns.md`. One
  configuration object sets the series (bars, lines, dashed lines), the bands above or below a
  threshold, the reference lines, the markers and the explanation line. The theme, the title and
  the accessible name and description are set once (D-1, D-2, D-31, D-33). Model: the Kibana alert page of REF-E5. `ThresholdChart` becomes a
  configuration of `TimeChart`.
- New component `MonthGrid` on a custom `EuiTable`. Ticket #77 adds its pattern to
  `dev/design/patterns.md`. It has group rows, a footer "Summe", a count line and all rows on one
  page (PG-4 to PG-8, PG-13). Not `EuiDataGrid`: it cuts amounts (PG-5).
- The lists use `ListTable` (PT-10); a difference to the budget opens `DetailFlyout` (PT-8) and
  then `EventDetailPage` (PT-9).
- The words come from the target group "Private" of the
  [glossary](../language-standard/glossary.md) and are plain words (V-6, V-11).
- The model of the report and the export of a local book to `local.json` are written again on
  `main` with tests (PT-0). `local.json` stays ignored by git.
- Ticket T0 (#74) adds the missing rules to the standards before the tickets T2 to T6 cite them:
  E-20, ST-2 "Action only in the chat", FL-8, PG-3, PG-9, PG-13, D-6a, D-29, D-37, F-5, HS-3.

## Alternatives

- Rebuild only on the prototype branch: no tickets, no reusable result. Not selected (R1).
- Separate chart components (`PlanActualChart`, extended `ThresholdChart`) without a base: each
  chart repeats the theme, the title and the accessible text. Not selected (Q3a).
- A report-only grid table: not reusable, no pattern. Not selected (Q3b).
- `ListTable` with group rows for the upcoming payments: more options in PT-10 for one list. Not
  selected (Q8).
- Controlling words "Ist", "Hochrechnung", "Abweichung": not words of a household. Not selected
  (Q11).
- Pagination in `MonthGrid`: cuts the groups apart. Not selected (Q12).
- A new prototype: the old prototype settled the layout. Not selected (Q10).

## Consequences

- The tickets T0 to T6 build in `plugin/ui` under production rules. They write the code again; they
  do not copy the prototype.
- `ThresholdChart` keeps its props; `#ereignis` on the catalog page looks the same after T1.
- `format.ts` gets `formatSignedAmount()`, `formatShortMonth()` and `formatAxisAmount()` (F-13).
- Accepted conflicts with the standards, each with a rule from T0:
  - FL-8: a second period control (the horizon) in the tab "Prognose" (Q7).
  - PG-9: planned payments sorted with the soonest first (Q8).
  - CR-9: `MonthGrid` without pagination (Q12). PG-13 sets the rule.
  - D-6a: a link in the panel header of `TimeChart` (Q3a).
  - D-29: the legend of `TimeChart` is under the chart at each width.
- After the merge of T0 to T6, the branch `claude/wonderful-feynman-036dsc` is deleted (R2).
- Two ADRs have the number 0005 (`0005-demo-books.md`, `0005-eui-component-library.md`). The
  number 0006 is `0006-spec-branch-and-coordinator.md`. This ADR takes the next free number, 0007.

## Sources

- Run folder: branch `claude/eui-design-patterns-hzmeoy`, folder
  `dev/design/runs/2026-12-11-report-rebuild/` (no prototype branch: Q10)
- Prototype: branch `claude/wonderful-feynman-036dsc`, folder `plugin/report-ui-prototype/`
- References: REF-E5 (Kibana alert page, the model of `TimeChart`), REF-E3 to REF-E8
