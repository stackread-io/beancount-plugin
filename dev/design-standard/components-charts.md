# Design standard: Components for charts

This file is a module of the design standard. Read the core rules in
[`dev/design-standard.md`](../design-standard.md) first. The rules in this module are mandatory in the
same way. The rules for the use of these components are IM-1 and IM-2 in
[`implementation.md`](implementation.md). The other components are in section 21 of
[`components.md`](components.md) and section 23 of [`components-chat.md`](components-chat.md).

## 22. Components for charts

Use these Elastic Charts components and props for the charts of this standard:

| Pattern | Component | EUI page |
| --- | --- | --- |
| Chart theme (D-2) | `LIGHT_THEME` or `DARK_THEME` as `baseTheme` in `Settings` | `dataviz/theming/` |
| Chart name and description (D-31 to D-33) | `Settings` with `ariaLabel` or `ariaLabelledBy`, `ariaLabelHeadingLevel`, `ariaDescription` or `ariaDescribedBy`, `ariaUseDefaultSummary={false}` | `dataviz/accessibility-features/` |
| Hidden data table (D-34) | `Settings` with `ariaTableCaption` (partition charts only) | `dataviz/accessibility-features/` |
| Texture fill (D-35) | `texture` in the series style of area and bar series | `dataviz/accessibility-features/` |
| Color palettes (D-20 to D-23) | `euiPaletteColorBlind`, `euiPaletteForStatus`, `euiPaletteGreen`, `euiPaletteGray` and related functions | `utilities/color-palettes/` |
| Sparkline (C-18 to C-20) | `Settings` with `showLegend={false}`, `Tooltip` with `type="none"`, the sparkline theme overrides | `dataviz/sizing/` |
| Metric card (C-21 to C-31a, PT-19) | `Chart` with `size={{ height: 140 }}` (C-29). `Settings` with `baseTheme` (D-2), `theme={{ metric: { nonFiniteText: 'k. A.' } }}` (C-30) and `onElementClick` only for a card with a target (PG-12, A-13); the name of a row with `ariaLabelledBy` (a metric does not read `ariaLabel`, D-31). `Metric` with `data`: one row of one item, with `title`, `subtitle`, `value` as a number, `valueFormatter` from `plugin/ui/src/format.ts` (F-1, F-13), optional `extra` (for a comparison with a budget or a target only, C-26a: a status badge with `badgeColor` and `badgeTextColor` from `getEuiButtonColorValues` for the named badge color of the severity of `SEVERITY_BADGE_COLOR`, HS-9, and `icon` with `iconPosition: 'before'`; known limit: the library draws the icon as text without `aria-hidden`), `trend` with `trendShape`, `trendA11yTitle` and `trendA11yDescription` (D-33), or a progress bar with `progressBarDirection` `LayoutDirection.Horizontal`, `domainMin: 0`, `domainMax` and German `progressValueLabels` (L-1), never both, and `color`. Each card is one `EuiPanel` with `hasBorder` and `paddingSize="none"`; its `overflow: hidden` as on the EUI page has the marker of IM-2 kind a. The cards are `EuiFlexItem` children of one `EuiFlexGrid` with `gutterSize="m"`: `columns={4}` from the breakpoint `xl` (`useIsWithinBreakpoints(['xl'])`), `columns={2}` below; below `m`, the default `responsive` of `EuiFlexGrid` gives 1 column. No panel around a row, no raw CSS grid (IM-2). In `plugin/ui`: `MetricGrid` ([PT-19](../design/patterns.md#pt-19-metric-grid)) | `dataviz/types/metric-chart/`, `components/layout/flex/`, `components/containers/panel/`, `components/display/badge/` |
