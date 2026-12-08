# Design standard: Implementation in this repository

This file is a module of the design standard. Read the core rules in
[`dev/design-standard.md`](../design-standard.md) first. The rules in this module are mandatory in the
same way. The section numbers and rule identifiers are the same as in the original single file.

## 16. Implementation in this repository

The prototypes use React with a component library and a chart library. Use these components for
the patterns of this standard:

| Pattern | Component |
| --- | --- |
| Callout, error banner (E-16), validation summary (E-17) | `EuiCallOut` with `color="danger"` and `iconType="warning"` for errors |
| Toast, error warning (E-18) | `EuiToast` with `color="danger"` and `iconType="warning"` |
| Error page (E-15), empty state | `EuiEmptyPrompt` |
| Tooltip (H-4) | `EuiToolTip`, or `EuiIconTip` with `type="question"` |
| Popover (H-7) | `EuiPopover`, opened by an icon with `type="info"` |
| Flyout (H-11) | `EuiFlyout` with `type="push"` |
| Hint text (H-16), field error (E-17) | `EuiFormRow` with `helpText`, `isInvalid` and `error` |
| Chart theme (D-2) | `LIGHT_THEME` or `DARK_THEME` as `baseTheme` in `Settings` |
| Chart name and description (D-31 to D-33) | `Settings` with `ariaLabel` or `ariaLabelledBy`, `ariaLabelHeadingLevel`, `ariaDescription` or `ariaDescribedBy`, `ariaUseDefaultSummary={false}` |
| Hidden data table (D-34) | `Settings` with `ariaTableCaption` (partition charts only) |
| Texture fill (D-35) | `texture` in the series style of area and bar series |
| Color palettes (D-20 to D-23) | `euiPaletteColorBlind`, `euiPaletteForStatus`, `euiPaletteGreen`, `euiPaletteGray` and related functions |
| Save button (S-5 to S-9) | `EuiButton` with `fill`, `color="primary"`, `size="m"` (or `"s"` in compressed forms), no `iconType`. Other actions: `EuiButtonEmpty`. |
| Table count, selection, pagination (TB-1 to TB-12) | `EuiBasicTable` or `EuiInMemoryTable` with `selection`, `pagination={{ pageSizeOptions: [10, 25, 50, 100], initialPageSize: 25 }}` |
| Severity colors (HS-0 to HS-5) | `euiTheme.colors.severity.unknown`, `.success`, `.neutral`, `.warning`, `.risk`, `.danger` |
| Tree with "Move" action (N-3, N-4) | `EuiAccordion`, `EuiPopover` with `EuiContextMenu` in `extraAction` |
| Sparkline (C-18 to C-20) | `Settings` with `showLegend={false}`, `Tooltip` with `type="none"`, the sparkline theme overrides |
| Status text and background (HS-8) | `euiTheme.colors.textSuccess`, `.textWarning`, `.textRisk`, `.textDanger`, `.textNeutral`, `.textSubdued`; `euiTheme.colors.backgroundBaseWarning` and related tokens |
| Amount, difference, number, date (F-1 to F-14) | One shared module, `src/format.ts` in the prototype. Amounts: `Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR' })`, then replace "-" with "−" (U+2212). Month names: `Intl.DateTimeFormat('de-AT', …)` gives "Jänner". Do not use the `de-AT` number format (F-14). |
| Empty state (ST-1 to ST-3) | `EuiEmptyPrompt`; full page: `EuiPageTemplate.EmptyPrompt` |
| Loading (ST-4, ST-5) | `EuiSkeletonLoading` with `EuiSkeletonText`, `EuiSkeletonRectangle` and `contentAriaLabel`; `EuiProgress` with `value` and `max`, or without them for an unknown duration |
| Feedback toast (ST-6) | `EuiGlobalToastList` with one toast, `color="success"` |
| Confirmation (FL-1 to FL-3) | `EuiConfirmModal` with `buttonColor="danger"` for a destructive action, `cancelButtonText="Abbrechen"` |
| Flow with steps (FL-5) | `EuiStepsHorizontal` with a `status` for each step |
| Period (FL-8) | `EuiSuperDatePicker` with `commonlyUsedRanges` in German, or `EuiSelect` for fixed ranges |
| Page (PG-1, PG-2) | `Page` in `src/layout/Page.tsx` of the prototype (`EuiPageHeader` with `rightSideItems`); `EuiBreadcrumbs` in the header |
| Tabs (PG-3) | `EuiTabs` with `size="m"`; the selected tab in `location.hash` |
| Table layout (PG-4 to PG-8) | Column `align: 'right'` for amounts, `footer` for "Summe", `truncateText: false`, `width`/`minWidth` in `em`; `scrollableInline` and `tableLayout="auto"`; CSS `font-variant-numeric: tabular-nums` for tabular numerals |
| Status (PG-11) | `EuiHealth` or `EuiBadge` with a color from HS-0 to HS-5 and a text |
