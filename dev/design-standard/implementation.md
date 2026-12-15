# Design standard: Implementation in this repository

This file is a module of the design standard. Read the core rules in
[`dev/design-standard.md`](../design-standard.md) first. The rules in this module are mandatory in the
same way. The section numbers and rule identifiers are the same as in the original single file.

## 16. Implementation in this repository

The prototypes and [`plugin/ui/`](../../plugin/ui/README.md) use React with the component library EUI and the chart library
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
     `euiTheme.size.base` is allowed (PG-6). Put the marker
     `ui-standard-ignore: IM-2 <kind>: <reason>` in a comment on the line that starts the custom
     CSS.

  | Kind | Custom CSS that is allowed | The reason names |
  | --- | --- | --- |
  | a | The EUI page of the component shows it in an example, for example `overflow: hidden` on `EuiPanel` in the metric chart examples. | The EUI page |
  | b | A workaround for a bug of EUI or Elastic Charts. | The library, its version and the bug |
  | c | A width, a minimum width or a maximum width of a content area, in `em` or as a multiple of `euiTheme.size.base`, where no prop exists (PG-6). | The content that needs the width |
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

Use these components for the patterns of this standard:

| Pattern | Component | EUI page |
| --- | --- | --- |
| Callout, error banner (E-16), validation summary (E-17) | `EuiCallOut` with `color="danger"` and `iconType="warning"` for errors | `components/display/callout/` |
| Toast, error warning (E-18) | `EuiToast` with `color="danger"` and `iconType="warning"` | `components/display/toast/` |
| Error page (E-15), empty state | `EuiEmptyPrompt` | `components/display/empty-prompt/` |
| Tooltip (H-4, A-11) | `EuiToolTip`, or `EuiIconTip` with `type="question"`. Around an icon button: `EuiToolTip` with the accessible name as `content` and `disableScreenReaderOutput` | `components/display/tooltip/` |
| Popover (H-7) | `EuiPopover`, opened by an icon with `type="info"` | `components/containers/popover/` |
| Flyout (H-11) | `EuiFlyout` with `type="push"` | `components/containers/flyout/` |
| Hint text (H-16), field error (E-17) | `EuiFormRow` with `helpText`, `isInvalid` and `error` | `components/forms/layouts/row/`, `components/forms/layouts/validation/` |
| Chart theme (D-2) | `LIGHT_THEME` or `DARK_THEME` as `baseTheme` in `Settings` | `dataviz/theming/` |
| Chart name and description (D-31 to D-33) | `Settings` with `ariaLabel` or `ariaLabelledBy`, `ariaLabelHeadingLevel`, `ariaDescription` or `ariaDescribedBy`, `ariaUseDefaultSummary={false}` | `dataviz/accessibility-features/` |
| Hidden data table (D-34) | `Settings` with `ariaTableCaption` (partition charts only) | `dataviz/accessibility-features/` |
| Texture fill (D-35) | `texture` in the series style of area and bar series | `dataviz/accessibility-features/` |
| Color palettes (D-20 to D-23) | `euiPaletteColorBlind`, `euiPaletteForStatus`, `euiPaletteGreen`, `euiPaletteGray` and related functions | `utilities/color-palettes/` |
| Save button (S-5 to S-9) | `EuiButton` with `fill`, `color="primary"`, `size="m"` (or `"s"` in compressed forms), no `iconType`. Other actions: `EuiButtonEmpty`. | `patterns/save-buttons/`, `components/navigation/buttons/button/` |
| Table count, selection, pagination (TB-1 to TB-12) | `plugin/ui`: `ListTable` ([PT-10](../design/patterns.md#pt-10-list-page)). Prototype: `EuiBasicTable` or `EuiInMemoryTable` with `selection`, `pagination={{ pageSizeOptions: [10, 25, 50, 100], initialPageSize: 25 }}` | `components/tables/basic/`, `components/tables/in-memory/`, `patterns/tables/table-selection/`, `patterns/tables/table-pagination/` |
| Severity colors (HS-0 to HS-5) | `euiTheme.colors.severity.unknown`, `.success`, `.neutral`, `.warning`, `.risk`, `.danger`. Use them only for large areas. A status dot or a status badge uses other tokens ([HS-9](status.md#14-health-and-severity)). | `getting-started/theming/tokens/colors/` |
| Tree with "Move" action (N-3, N-4) | `EuiAccordion`, `EuiPopover` with `EuiContextMenu` in `extraAction` | `components/containers/accordion/`, `components/navigation/context-menu/` |
| Sparkline (C-18 to C-20) | `Settings` with `showLegend={false}`, `Tooltip` with `type="none"`, the sparkline theme overrides | `dataviz/sizing/` |
| Status text and background (HS-8) | `euiTheme.colors.textSuccess`, `.textWarning`, `.textRisk`, `.textDanger`, `.textNeutral`, `.textSubdued`; `euiTheme.colors.backgroundBaseWarning` and related tokens | `getting-started/theming/tokens/colors/` |
| Amount, difference, number, date (F-1 to F-14) | One shared module: `plugin/ui/src/format.ts` (`src/format.ts` in the prototype). Amounts: `Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR' })`, then replace "-" with "−" (U+2212). Month names: a fixed list with "Jänner" in `plugin/ui`; `Intl.DateTimeFormat('de-AT', …)` in the prototype. Do not use the `de-AT` number format (F-14). | none: no EUI component |
| Empty state (ST-1 to ST-3) | `EuiEmptyPrompt`; full page: `EuiPageTemplate.EmptyPrompt` | `components/display/empty-prompt/` |
| Loading (ST-4, ST-5) | `EuiSkeletonLoading` with `EuiSkeletonText`, `EuiSkeletonRectangle` and `contentAriaLabel`; `EuiProgress` with `value` and `max`, or without them for an unknown duration | `components/display/skeleton/`, `components/display/progress/` |
| Feedback toast (ST-6) | `EuiGlobalToastList` with one toast, `color="success"` | `components/display/toast/` |
| Confirmation (FL-1 to FL-3) | `EuiConfirmModal` with `buttonColor="danger"` for a destructive action, `cancelButtonText="Abbrechen"` | `containers/modal/` |
| Flow with steps (FL-5) | `EuiStepsHorizontal` with a `status` for each step | `components/navigation/steps/` |
| Period (FL-8) | A period of whole months: `EuiButtonEmpty` with `iconType="calendar"` and the period as its text, as the `button` of an `EuiPopover` with `EuiPopoverTitle`. In the popover: `EuiListGroup` with one `EuiListGroupItem` for each range (`label`, `onClick`; `isActive` and `iconType="check"` for the selected range), then two `EuiSelect` (`options`, `value`, `onChange`), each in an `EuiFormRow` with its `label`. `EuiFormRow` replaces the `id` of its control: give the field a ref (`inputRef`) to keep the focus after a change (PG-12). After the selection of a range, the focus goes back to the button. Not `EuiDatePicker` and not `EuiSuperDatePicker`: they select days and times, and their calendars show English text (REF-E12). Fixed ranges without month fields: one `EuiSelect`. The app has no period of days; a design that needs one reads the pages of the date pickers first and adds a row. Base: the period control that ticket #203 of spec #132 builds in `plugin/ui/src/budget/` | `components/containers/popover/`, `components/display/list-group/`, `components/forms/selection/basic-select/`, `components/forms/layouts/row/`, `components/navigation/buttons/button/` |
| Page (PG-1, PG-2) | `EuiPageTemplate.Header` with `pageTitle` and `rightSideItems` for the page header, inside `AppFrame` (`plugin/ui/src/frame/AppFrame.tsx`). No breadcrumbs. A sub-page: an `EuiLink` or an `EuiButtonEmpty` with `iconType="sortLeft"` (EUI 124 has no icon `arrowLeft`) and the text "Zurück zu (Seite)" above the title. A fully empty page: only `EuiPageTemplate.EmptyPrompt`. Prototype: `Page` in `src/layout/Page.tsx` | `components/layout/page-header/`, `components/templates/page-template/` |
| App frame with side menu (PG-2, PT-11) | One `EuiHeader` with `position="fixed"` and `theme="default"`: `EuiHeaderSection` (`side`), `EuiHeaderSectionItem`, `EuiHeaderSectionItemButton` for each icon button. `EuiPageTemplate` with `.Sidebar` (`sticky`), `.Header` and `.Section`, not plain `EuiPage`. `EuiSideNav` with `items` (root items with `icon` and `forceOpen`, links with `isSelected`), `aria-label="Navigation"`, `mobileTitle`, `toggleOpenOnMobile` and `isOpenOnMobile`. Exception to the page of `EuiSideNav`: no `heading` (PT-11). `headingProps.screenReaderOnly` also hides the text of the mobile button: do not use it. Base: `AppFrame` in `plugin/ui/src/frame/AppFrame.tsx` | `components/layout/header/`, `components/templates/page-template/`, `components/templates/page-template/guidelines/`, `components/navigation/side-nav/` |
| Popover of the header (PT-11) | `EuiPopover` with `repositionOnScroll` in a fixed header. A popover at the right edge of the header has `buffer={4}`. Without it, the popover opens at the side of its button. The `button` of an icon is an `EuiHeaderSectionItemButton`. The book button is an `EuiButtonEmpty` with its text and `iconSide="right"`. Each `button` has an accessible name and no `EuiToolTip` (A-11) | `components/containers/popover/`, `components/layout/header/` |
| Avatar of the user menu (PT-11) | `EuiAvatar` with `size="s"`. Inside a button that has an accessible name: `name=""`, `initials={toInitials(<name>)}` and `aria-hidden="true"`. `EuiAvatar` shows its `name` in a tooltip, and the button of a popover has no tooltip (A-11) | `components/display/avatar/` |
| Display modes (PG-14) | `EuiProvider` with `colorMode` (`light`, `dark`; not set: the system setting) and `highContrastMode` (not set: the system setting). The system setting `forced-colors` overrides `highContrastMode`. The charts get `LIGHT_THEME` or `DARK_THEME` and the CSS file of the active color mode (D-2) | `utilities/provider/` |
| Search and filters of a list (FL-9, PT-10, H-28 to H-34) | `EuiFieldSearch` in `EuiFormRow` (`isInvalid`, `error`) and `EuiScreenReaderLive` for the error; `EuiFilterGroup` with `EuiFilterButton` (`numFilters`, `hasActiveFilters`, `numActiveFilters`) and `EuiSelectable` in an `EuiPopover`; a toolbar whose filters are clauses of the search text needs no button "Filter zurücksetzen": the clear button of `EuiFieldSearch` (`isClearable`) removes the text and each filter (FL-9). If a toolbar has the button, it is an `EuiButtonEmpty`. Each button beside the search field sits in an `EuiFormRow` with `display="center"`, so it stays in line with the field when the error line opens. The empty state keeps the action "Filter zurücksetzen". The search syntax uses `EuiSearchBar.Query` (`Query.parse`, `Query.execute`), not the `EuiSearchBar` component ([ADR 0009](../adr/0009-list-query-syntax.md)). In `plugin/ui`: `ListTable`, `plugin/ui/src/list/querySyntax.ts` and `useQuerySearch()` in `plugin/ui/src/list/useQuerySearch.ts`; a page with its own table: `plugin/ui/src/budget/search.ts` | `components/forms/search-and-filter/search-bar/`, `components/forms/search-and-filter/search/`, `components/forms/layouts/row/`, `components/forms/layouts/validation/`, `utilities/accessibility/`, `components/navigation/buttons/filter-group/` |
| Toggle filter (FL-9) | `EuiFilterButton` with `isToggle`, `isSelected` and `hasActiveFilters`, in an `EuiFilterGroup`. The pressed state has `iconType="check"`. A count of rows is text in brackets in the label: "Über Budget (5)". Do not use `numFilters` for a count of rows: EUI reads it as a number of filters. `numFilters` and `numActiveFilters` are for a filter button that opens a menu of values | `components/navigation/buttons/filter-group/` |
| Syntax reference of a search field (H-15, H-21, H-22, H-24, PT-10) | `EuiButtonEmpty` with `iconType="documentation"`, `size="xs"` and `flush="left"` below the `EuiFormRow` of the field, with a space of size `s`; not an `EuiLink` in `helpText`. `EuiFlyout` with `type="push"`, `size="s"`, `resizable`, `minWidth={320}`, a numeric `maxWidth` so that the page behind stays usable, `ownFocus={false}` and `aria-labelledby`. No `EuiFlyoutFooter`: the close button at the upper right and Escape close the flyout. `EuiDescriptionList` (`type="column"`, `compressed`) with `EuiCode` for fields, operators and examples. In `plugin/ui`: `SyntaxHelp` and `SyntaxHelpButton` in `plugin/ui/src/list/SyntaxHelp.tsx` | `components/containers/flyout/`, `components/navigation/buttons/button/`, `components/display/description-list/`, `components/display/code/`, `components/display/title/` |
| German texts of EUI (CR-1, L-1) | `EuiContext` with `i18n={{ mapping }}`; the mapping is `plugin/ui/src/i18n.ts` | `utilities/i18n/` |
| Tabs (PG-3) | `EuiTabs` with `size="m"`; the selected tab in `location.hash` | `components/containers/tabs/` |
| Table layout (PG-4 to PG-8) | Column `align: 'right'` for amounts, `footer` for "Summe", `truncateText: false`, `width`/`minWidth` in `em`; `scrollableInline` and `tableLayout="auto"`; the EUI utility class `eui-textNumber` for tabular numerals. The actions column is the last column with `sticky: true`. In `plugin/ui`, the column type of `ListTable` sets these props | `components/tables/layout-guidelines/`, `getting-started/theming/utilities/typography/` |
| Grid of categories × periods (PG-13) | `plugin/ui`: `MonthGrid` ([PT-13](../design/patterns.md#pt-13-year-grid)) on a custom `EuiTable` with `EuiTableHeader`, `EuiTableBody`, `EuiTableFooter`, `mobileOptions.header` on each `EuiTableRowCell` and `sticky` on the cells of the first column. Not `EuiDataGrid` (PT-13) | `components/tables/custom/`, `components/tables/layout-guidelines/` |
| Grouped table for a period (PT-16) | `plugin/ui`: `GroupedPeriodTable` ([PT-16](../design/patterns.md#pt-16-grouped-table-for-a-period)) on a custom `EuiTable`, as the row before. A group row has an `EuiButtonIcon` (`iconType` `chevronSingleDown` or `chevronSingleRight`, `aria-label`, `aria-expanded`) in an `EuiToolTip` with `disableScreenReaderOutput` (A-11, A-12). The name cell of the footer row has `role="rowheader"`: `EuiTableFooterCell` is a `td` | `components/tables/custom/`, `components/tables/layout-guidelines/`, `components/navigation/buttons/button/`, `components/display/tooltip/` |
| Button group that selects a view (PG-3) | `EuiButtonGroup` with `legend`, `options` with a unique `id` each, `idSelected` and `onChange`; the selected view in `location.hash` | `components/navigation/buttons/group/` |
| Legend of definitions (H-25 to H-27) | `EuiButtonEmpty` with `iconType="list"` as the `button` of `EuiPopover`, `EuiPopoverTitle`, `EuiDescriptionList` with `listItems` | `components/containers/popover/`, `components/display/description-list/` |
| Status (PG-11, PG-12, HS-9) | `EuiHealth` or `EuiBadge` with the theme token of the level from HS-0 to HS-5 and a text. In `plugin/ui`, one mapping in `plugin/ui/src/list/columns.tsx`: `SEVERITY_TOKEN` gives the dot of `EuiHealth` the text token of the level (`euiTheme.colors.textSubdued`, `.textSuccess`, `.textNeutral`, `.textWarning`, `.textRisk`, `.textDanger`, 3:1 on the row). `SEVERITY_BADGE_COLOR` gives `EuiBadge` the named color of the level (`default` for HS-0, 4.5:1 for the text). The test `plugin/ui/src/list/statusContrast.test.tsx` computes both contrasts in the light and the dark mode | `components/display/health/`, `components/display/badge/` |
| Status badge with an icon (E-20, HS-3) | `EuiBadge` with the `color` of `SEVERITY_BADGE_COLOR` and `iconType="warning"` for the warning level. With a tooltip: the badge has `tabIndex={0}` and is the child of an `EuiToolTip`. In `plugin/ui`: the optional `icon` of `StatusValue` (`plugin/ui/src/list/types.ts`). `StatusCell` (`plugin/ui/src/list/columns.tsx`) shows it, so that a badge has the same look in each table | `components/display/badge/`, `components/display/tooltip/` |
| Messages of a chat (PT-14) | `EuiCommentList` with `aria-label`, and `comments` or `EuiComment` children. `EuiComment` with `username`, `timestamp`, `event`, `actions`, `children`, `eventColor`, `timelineAvatar` and `timelineAvatarAriaLabel` on each comment. A message is a regular comment (with `children`, `eventColor` `subdued`). A state or an event is an update comment (without `children`). The text is in `EuiText` with `size="s"`. An action of a comment is an `EuiButtonIcon` with an accessible name (A-11) | `components/display/comment-list/` |
| Two parts with a handle between them (PT-14) | `EuiResizableContainer` with `direction="vertical"` and a fixed height in `style`. Its render function gives `EuiResizablePanel` and `EuiResizableButton`. Each panel has `initialSize` in percent, `minSize` and, if it scrolls, `tabIndex={0}`. The input panel has `color="subdued"` | `components/containers/resizable-container/` |
| Examples for a text field (PT-14, H-18) | `EuiComboBox` with `singleSelection={{ asPlainText: true }}`, `options`, `selectedOptions` and `onChange`, in an `EuiFormRow` with a `label`. `onCreateOption` and `customOptionText` only if the combo box is the only field of the value: then the `helpText` tells that an own value is possible. The EUI page does not show a selected example that goes into a text area: this combination is a decision of [ADR 0013](../adr/0013-plan-from-a-chat-with-claude.md) | `components/forms/selection/combo-box/` |
| Text of more than one line (H-16 to H-18) | `EuiTextArea` with `fullWidth`, `rows` and `resize="vertical"`, in an `EuiFormRow` with `label`, `helpText` and `fullWidth`. `EuiTextArea` has no `prepend` and no `append`: a button is outside the field | `components/forms/text/`, `components/forms/layouts/row/` |
| Facts of one object (PT-14, BU-5) | `EuiDescriptionList` with `listItems`, `type="column"` and `compressed` | `components/display/description-list/` |
| Waiting in a small area (ST-4, PT-14) | `EuiLoadingSpinner` with `size`, and a text next to it. In a chat: the `timelineAvatar` of an update comment with the text "Claude antwortet…". The EUI page of the comment list shows only an icon or an `EuiAvatar` as `timelineAvatar`: this combination is a decision of [ADR 0013](../adr/0013-plan-from-a-chat-with-claude.md). The EUI page of the spinner says: "Use loading indicators sparingly". For content with a known shape, use a skeleton (ST-4) | `components/display/loading/` |
