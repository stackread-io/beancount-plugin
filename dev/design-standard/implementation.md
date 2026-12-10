# Design standard: Implementation in this repository

This file is a module of the design standard. Read the core rules in
[`dev/design-standard.md`](../design-standard.md) first. The rules in this module are mandatory in the
same way. The section numbers and rule identifiers are the same as in the original single file.

## 16. Implementation in this repository

The prototypes and `plugin/ui/` (planned, spec #41) use React with the component library EUI and the chart library
Elastic Charts.

- **IM-1** Read the EUI page of each component before you design, plan, build or review with it.
  The table below gives the page of each component, under `https://eui.elastic.co/docs/`.
  Core rule CR-15 is the short form of this rule.
  1. Read the page and its guidelines tab, if the page has one.
  2. Use the props and the structure of the examples on the page. Do not write props from memory.
  3. Obey each "Do" and "Don't" item of the page.
  4. Name the pages that you read: in `research.md` and `plan.md` of the run, in the section
     "Rules" of the ticket, and in a comment at the top of each component.

  If the page and a rule of this standard do not agree, obey the rule of this standard. Record the
  difference in the plan. If a component is not in the table, find its page in the menu of
  `eui.elastic.co/docs` and add a row. If the host is blocked, tell the developer the host name.

Use these components for the patterns of this standard:

| Pattern | Component | EUI page |
| --- | --- | --- |
| Callout, error banner (E-16), validation summary (E-17) | `EuiCallOut` with `color="danger"` and `iconType="warning"` for errors | `components/display/callout/` |
| Toast, error warning (E-18) | `EuiToast` with `color="danger"` and `iconType="warning"` | `components/display/toast/` |
| Error page (E-15), empty state | `EuiEmptyPrompt` | `components/display/empty-prompt/` |
| Tooltip (H-4) | `EuiToolTip`, or `EuiIconTip` with `type="question"` | `components/display/tooltip/` |
| Popover (H-7) | `EuiPopover`, opened by an icon with `type="info"` | `components/containers/popover/` |
| Flyout (H-11) | `EuiFlyout` with `type="push"` | `components/containers/flyout/` |
| Hint text (H-16), field error (E-17) | `EuiFormRow` with `helpText`, `isInvalid` and `error` | `components/forms/layouts/row/`, `components/forms/layouts/validation/` |
| Chart theme (D-2) | `LIGHT_THEME` or `DARK_THEME` as `baseTheme` in `Settings` | `dataviz/theming/` |
| Chart name and description (D-31 to D-33) | `Settings` with `ariaLabel` or `ariaLabelledBy`, `ariaLabelHeadingLevel`, `ariaDescription` or `ariaDescribedBy`, `ariaUseDefaultSummary={false}` | `dataviz/accessibility-features/` |
| Hidden data table (D-34) | `Settings` with `ariaTableCaption` (partition charts only) | `dataviz/accessibility-features/` |
| Texture fill (D-35) | `texture` in the series style of area and bar series | `dataviz/accessibility-features/` |
| Color palettes (D-20 to D-23) | `euiPaletteColorBlind`, `euiPaletteForStatus`, `euiPaletteGreen`, `euiPaletteGray` and related functions | `utilities/color-palettes/` |
| Save button (S-5 to S-9) | `EuiButton` with `fill`, `color="primary"`, `size="m"` (or `"s"` in compressed forms), no `iconType`. Other actions: `EuiButtonEmpty`. | `patterns/save-buttons/`, `components/navigation/buttons/button/` |
| Table count, selection, pagination (TB-1 to TB-12) | `EuiBasicTable` or `EuiInMemoryTable` with `selection`, `pagination={{ pageSizeOptions: [10, 25, 50, 100], initialPageSize: 25 }}` | `components/tables/basic/`, `components/tables/in-memory/`, `patterns/tables/table-selection/`, `patterns/tables/table-pagination/` |
| Severity colors (HS-0 to HS-5) | `euiTheme.colors.severity.unknown`, `.success`, `.neutral`, `.warning`, `.risk`, `.danger` | `getting-started/theming/tokens/colors/` |
| Tree with "Move" action (N-3, N-4) | `EuiAccordion`, `EuiPopover` with `EuiContextMenu` in `extraAction` | `components/containers/accordion/`, `components/navigation/context-menu/` |
| Sparkline (C-18 to C-20) | `Settings` with `showLegend={false}`, `Tooltip` with `type="none"`, the sparkline theme overrides | `dataviz/sizing/` |
| Status text and background (HS-8) | `euiTheme.colors.textSuccess`, `.textWarning`, `.textRisk`, `.textDanger`, `.textNeutral`, `.textSubdued`; `euiTheme.colors.backgroundBaseWarning` and related tokens | `getting-started/theming/tokens/colors/` |
| Amount, difference, number, date (F-1 to F-14) | One shared module, `src/format.ts` in the prototype. Amounts: `Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR' })`, then replace "-" with "−" (U+2212). Month names: `Intl.DateTimeFormat('de-AT', …)` gives "Jänner". Do not use the `de-AT` number format (F-14). | none: no EUI component |
| Empty state (ST-1 to ST-3) | `EuiEmptyPrompt`; full page: `EuiPageTemplate.EmptyPrompt` | `components/display/empty-prompt/` |
| Loading (ST-4, ST-5) | `EuiSkeletonLoading` with `EuiSkeletonText`, `EuiSkeletonRectangle` and `contentAriaLabel`; `EuiProgress` with `value` and `max`, or without them for an unknown duration | `components/display/skeleton/`, `components/display/progress/` |
| Feedback toast (ST-6) | `EuiGlobalToastList` with one toast, `color="success"` | `components/display/toast/` |
| Confirmation (FL-1 to FL-3) | `EuiConfirmModal` with `buttonColor="danger"` for a destructive action, `cancelButtonText="Abbrechen"` | `containers/modal/` |
| Flow with steps (FL-5) | `EuiStepsHorizontal` with a `status` for each step | `components/navigation/steps/` |
| Period (FL-8) | `EuiSuperDatePicker` with `commonlyUsedRanges` in German, or `EuiSelect` for fixed ranges | `components/forms/date-and-time/super-date-picker/`, `components/forms/selection/basic-select/` |
| Page (PG-1, PG-2) | `Page` in `src/layout/Page.tsx` of the prototype (`EuiPageHeader` with `rightSideItems`); `EuiBreadcrumbs` in the header | `components/layout/page-header/`, `components/navigation/breadcrumbs/` |
| App frame with side menu (PG-2, PT-11) | `EuiPageTemplate` with `.Sidebar`, `.Header` and `.Section`, not plain `EuiPage`; `EuiSideNav` with `items`, `heading`, `mobileTitle`, `toggleOpenOnMobile` and `isOpenOnMobile`; `EuiHeader` | `components/templates/page-template/`, `components/templates/page-template/guidelines/`, `components/navigation/side-nav/`, `components/layout/header/` |
| Tabs (PG-3) | `EuiTabs` with `size="m"`; the selected tab in `location.hash` | `components/containers/tabs/` |
| Table layout (PG-4 to PG-8) | Column `align: 'right'` for amounts, `footer` for "Summe", `truncateText: false`, `width`/`minWidth` in `em`; `scrollableInline` and `tableLayout="auto"`; CSS `font-variant-numeric: tabular-nums` for tabular numerals | `components/tables/layout-guidelines/` |
| Status (PG-11) | `EuiHealth` or `EuiBadge` with a color from HS-0 to HS-5 and a text | `components/display/health/`, `components/display/badge/` |
