# Design standard: Implementation in this repository

This file is a module of the design standard. Read the core rules in
[`dev/design-standard.md`](../design-standard.md) first. The rules in this module are mandatory in the
same way. The section numbers and rule identifiers are the same as in the original single file.

## 16. Implementation in this repository

The prototypes and [`plugin/ui/`](../../plugin/ui/README.md) use React with the component library EUI and the chart library
Elastic Charts.

- **IM-1** Read the EUI page of each component before you design, plan, build or review with it.
  These tables give the page of each component, under `https://eui.elastic.co/docs/`:
  - section 21 of [`components.md`](components.md),
  - section 22 of [`components-charts.md`](components-charts.md) for a chart,
  - section 23 of [`components-chat.md`](components-chat.md) for a chat.
  Core rule CR-15 is the short form of this rule.
  1. Read the page and its guidelines tab, if the page has one.
  2. Use the props and the structure of the examples on the page. Do not write props from memory.
  3. Obey each "Do" and "Don't" item of the page.
  4. Name the pages that you read: in `research.md` and `plan.md` of the run, in the section
     "Rules" of the ticket, and in a comment at the top of each component.

  If the page and a rule of this standard do not agree, obey the rule of this standard. Record the
  difference in the plan. If a component is not in a table, find its page in the menu of
  `eui.elastic.co/docs` and add a row to the table of section 21. Add a row for an Elastic Charts
  component to the table of section 22, for example "Metric card" for the metric chart (`Chart`,
  `Settings`, `Metric`, page `dataviz/types/metric-chart/`). Add a row for a component of a chat
  (PT-14) to the table of section 23. If the host is blocked, tell the
  developer the host name.

- **IM-2** Use no custom CSS where EUI or Elastic Charts gives a component, a prop or a utility
  class for it. Custom CSS is: the `style` prop, the emotion `css` prop, `css` from `@emotion/css`
  or `@emotion/react`, a `className` that does not start with `eui-`, and an import of a `.css` or
  `.scss` file. Core rule CR-16 is the short form of this rule.
  1. Use an EUI or Elastic Charts component and its props. Layout: `EuiFlexGroup` (`gutterSize`,
     `alignItems`, `justifyContent`, `wrap`, `responsive`), `EuiFlexGrid` (`columns`,
     `gutterSize`), `EuiFlexItem` (`grow`), `EuiSpacer`, `EuiPanel` (`paddingSize`, `hasBorder`,
     `color`). Text: `EuiTitle` (`size`), `EuiText` (`size`, `color`, `textAlign`),
     `EuiTextColor`. Forms: `EuiFormRow` (`display`). Charts: `Chart` (`size`), `Settings`
     (`theme`, `baseTheme`).
  2. If no prop exists, use an EUI utility class (`getting-started/theming/utilities/typography/`),
     for example `eui-textNumber` for tabular numerals, `eui-textNoWrap` or `eui-textTruncate`.
  3. If neither exists, write custom CSS only for one of the kinds in the table below. Use theme
     tokens from `useEuiTheme()`, not fixed values (AP-15). A width in `em` or as a multiple of
     `euiTheme.size.base` is allowed. A fixed element, for example a plot, takes `px` (PG-6).
     Put the marker `ui-standard-ignore: IM-2 <kind>: <reason>` in a comment on the line that
     starts the custom CSS.

  | Kind | Custom CSS that is allowed | The reason names |
  | --- | --- | --- |
  | a | The EUI page of the component shows it in an example, for example `overflow: hidden` on `EuiPanel` in the metric chart examples. | The EUI page |
  | b | A workaround for a bug of EUI or Elastic Charts. | The library, its version and the bug |
  | c | A width, a minimum width or a maximum width of a content area, in `em` or as a multiple of `euiTheme.size.base`, where no prop exists. A fixed element, for example a plot, in `px` (PG-6). | The content that needs the width |
  | d | A CSS variable of EUI that the EUI page of the component names, for example `--euiTableCellStickyBackgroundColor`. | The EUI page |
  | e | Layout that the page needs and that no EUI prop gives, only with theme tokens. | The rule or the spec that requires it |

  Example: `<EuiFlexItem style={{ minWidth: '16em' }}> {/* ui-standard-ignore: IM-2 c: the chart
  title wraps at 16em */}`.

  Not custom CSS: the `style` prop of the Elastic Charts spec components (`LineAnnotation`,
  `RectAnnotation`, `LineSeries`, `BarSeries`, `AreaSeries`) and the `theme` of `Settings`. They
  are the chart API (D-2). Also not custom CSS: the `?inline` imports of the theme files of
  `@elastic/charts` in `plugin/ui/src/chart/ChartStyles.tsx`.

  Do not use a raw CSS grid (`display: grid`) for a layout. Use `EuiFlexGrid` with `columns`, or
  `EuiFlexGroup` with `wrap`.

  `tools/check_ui_standard.py` reports each place of custom CSS without the marker as IM-2.

### Props of the charts over time

`TimeChart` (`plugin/ui/src/chart/TimeChart.tsx`, PT-12) sets these props of Elastic Charts for
each chart over time. A caller does not set them again.

| Rule | Elastic Charts props |
| --- | --- |
| C-4: a line by default | A series without `type` is a `LineSeries`. |
| D-38: the rollover | `Tooltip type={TooltipType.VerticalCursor}`, `sort` in the order of the legend. `Settings theme`: `crosshair.line.visible: false`, `crosshair.band.visible: false`. |
| D-23: a budget or a plan | `LineSeries curve={CurveType.CURVE_STEP}`, `lineSeriesStyle.line.strokeWidth: 2.5`, a dash, no points. The spec is after the specs of the other series. |
| D-37: the joint between the actual and the projected part | Its own `LineSeries` with `filterSeriesInTooltip={() => false}`. A projected part with one point and no joint: `lineSeriesStyle.point.visible: 'always'`. |
