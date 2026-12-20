# plugin/ui: the app "Haushaltsbuch" and its reusable EUI components

This package holds one reusable React component for each of the patterns PT-7 to PT-13, PT-16 and PT-17
([`dev/design/patterns.md`](../../dev/design/patterns.md)). Each component applies the
[design standard](../../dev/design-standard.md) and the
[language standard](../../dev/language-standard.md) once. The decisions are in spec #41 and
[ADR 0041](../../dev/adr/0041-eui-component-library.md). `TimeChart` (PT-12) and `MonthGrid` (PT-13) come from spec #73. `GroupedPeriodTable` (PT-16) comes from spec #132
([ADR 0014](../../dev/adr/0014-budget-pages-grouped-period-table-and-forecast.md)). `TreeTable` (PT-17) comes from
spec #133 and [ADR 0019](../../dev/adr/0019-accounts-tree-journal-events.md).

The package has two pages:

| Page | Entry | Content |
| --- | --- | --- |
| `index.html` | `src/main.tsx` | The app "Haushaltsbuch": the pages "Übersicht", "Forecast", "Kennzahlen", "Jahresbericht", "Kontenplan", "Journal", "Ereignisse" and "Regeln" inside `AppFrame`. The start page is "Budget > Übersicht" ([The budget folder](#the-budget-folder)). Each other link of the side menu shows an empty state until its page exists (spec #131, [Contents](#contents), row `src/app/`). The pages "Kontenplan", "Journal" and "Ereignisse" show the accounts, the entries and the events of the book ([The konten folder](#the-konten-folder)). The page "Regeln" shows the rules of the book ([Data of the book](#data-of-the-book)). The pages "Übersicht", "Kennzahlen", "Jahresbericht", "Kontenplan", "Journal" and "Ereignisse" show the book of the MCP tool `report_book`. In `npm run dev` they show a demo household, or a local book ([Show a local book](#show-a-local-book)). The decisions are in spec #73, [ADR 0073](../../dev/adr/0073-report-in-plugin-ui.md) and [ADR 0011](../../dev/adr/0011-browser-ui-on-the-mcp-server.md). The frame is in [ADR 0010](../../dev/adr/0010-app-frame-one-header-five-sections.md). |
| `katalog.html` | `src/katalog.tsx` | The catalog page: each component with demo data. |

The tool `open_ui` of the MCP server serves the built app to the browser of the end user
([Start the server](../../dev/README.md#start-the-server)). The repository has no real book data:
git ignores the export of a local book.

## Commands

Run these commands in `plugin/ui/`:

| Command | Result |
| --- | --- |
| `npm ci` | Installs the dependencies from `package-lock.json`. |
| `npm run dev` | Starts both pages. The app is on <http://localhost:5173/>: the page "Übersicht" on `#budget/uebersicht` and without a hash, a period of it on `#budget/uebersicht?von=2026-11&bis=2026-11`, the page "Forecast" on `#budget/forecast` (approve the demo draft "Schuldenfrei in 24 Monaten" first: the demo starts without an active plan), the page "Kennzahlen" on `#berichte/kennzahlen` and a period of it on `#berichte/kennzahlen?von=2026-01&bis=2026-03`, the page "Jahresbericht" on `#bericht/ausgaben`, `#bericht/einnahmen` and `#bericht/unterschiede`, a view of its year grid on `#bericht/ausgaben/unterschied`, the page "Kontenplan" on `#konten/kontenplan`, a period with the selected row "Ausgaben" on `#konten/kontenplan/Expenses?von=2026-07&bis=2026-12`, the page "Journal" on `#konten/journal`, the page "Ereignisse" on `#konten/ereignisse`, the page "Regeln" on `#regeln`, the page "Allgemein" on `#einstellungen/allgemein`, the page "Daueraufträge" on `#einstellungen/dauerauftraege`. `src/app/menu.ts` has the hash of each link of the side menu. A hash without a page shows "Seite nicht gefunden", for example `#budget/xyz`. The catalog page is on <http://localhost:5173/katalog.html#rahmen>: the lists on `#buchungen` and `#regeln`, the grouped table with trend on `#trend`, the four time charts on `#zeitverlauf`, the two year grids on `#monatsraster`, the tree table on `#baumtabelle`, the two tables of a period on `#zeitraumtabelle`. `#details` opens the details of the newest transaction. |
| `npm test` | Runs the unit tests (Vitest, Testing Library). The tests run on Node 22.12 or later 22, 24 and 26 without `NODE_OPTIONS` (the Node versions of Vitest 5, [ADR 0359](../../dev/adr/0359-vitest-5-and-ui-on-macos.md)). A `*.test.ts` file runs without a DOM. Add a `*.test.ts` file that needs `window` or `document` to `DOM_LOGIC_TESTS` in [`vite.config.ts`](vite.config.ts). |
| `npm run build` | Runs the type check, then builds `index.html` and `katalog.html` into `dist/`. |
| `npm run build:page` | Runs the type check, then builds the shipped page into `plugin/mcp/beancount_mcp/webui/` ([The shipped page](#the-shipped-page)). |

`tools/check.sh` runs `npm run build` and `npm test` in its part `ui`
([Tests](../../dev/README.md#tests)). `tools/check_ui_standard.py --all` checks the text and the custom CSS (IM-2)
of `src/**/*.ts` and `src/**/*.tsx`.

## Contents

| Path | Content |
| --- | --- |
| `src/frame/AppFrame.tsx` | `AppFrame` (PT-11): one header and the side menu. The header has the logo link, the book button, the two toggles of the display modes, the language control, two links that leave the app and the user menu. Below the breakpoint `m`, the user menu holds the controls that the header does not show ([PT-11](../../dev/design/patterns.md#pt-11-app-frame)). No breadcrumbs. |
| `src/frame/display.tsx` | `DisplayProvider`: `EuiProvider` with the color mode and the high contrast mode of the user. `useDisplay()` changes the modes. See [Display modes](#display-modes). |
| `src/frame/menu.ts` | Types of the menu configuration (`MenuConfig`, `MenuGroup` for one section with its `icon`, `MenuLink`) and `menuLinks()`. |
| `src/list/ListTable.tsx` | `ListTable` (PT-10): toolbar, count line, table, pagination, empty states, row and bulk actions, expandable rows. A tab uses it without a page header. |
| `src/list/ListPage.tsx` | `ListPage` (PT-10): page header with the buttons in the order of S-9, optional callout, optional metric row, `ListTable`. A list without items shows only the empty state, without the page header (ST-3). It keeps the search text in the URL hash ([Search text in the URL](#search-text-in-the-url)). Optional: `headerBadge` shows a badge in the page header, for example "Testbuch", and `banner` shows content above the list or above the empty state, for example `LoadErrorBanner`. |
| `src/list/types.ts` | Types of the list configuration (`ListConfig`, `ListColumn`, `ListFilter`, `ItemAction`, `BulkAction`, `HeaderActions`, `ActionResult`, `Confirmation`). |
| `src/list/columns.tsx` | The EUI column for each column type: alignment, width in `em` with a maximum width for text (PG-6), the sparkline in px, tabular numerals, format function, status (one mapping of the status colors: `SEVERITY_TOKEN` for the dot, `SEVERITY_BADGE_COLOR` for the badge; `StatusCell` shows the optional `icon` of a `StatusValue` in a badge, and a badge with a tooltip gets the keyboard focus), sparkline, change, the link of a row that opens its details. |
| `src/list/querySyntax.ts` | The search syntax `feld:wert` of `ListTable` ([ADR 0009](../../dev/adr/0009-list-query-syntax.md)): the fields from the columns, the parse with `EuiSearchBar.Query`, the German error messages, the evaluation, and the clause of a filter button. |
| `src/list/SyntaxHelp.tsx` | `SyntaxHelp`: the reference of the search syntax of one list in a push flyout that the user can resize (H-21, H-22, V31 of spec #132), and `syntaxExamples()`. `SyntaxHelpButton`: the button "Suchsyntax anzeigen" under a search field that opens it. |
| `src/list/TableToolbar.tsx` | The search toolbar of each table (TB-13): `useTableSearch()` (the search text, the query, the error, the matching rows), `TableToolbar` (search field, "Suchsyntax anzeigen", filters, "Filter zurücksetzen", optional "Spalten auswählen") and `TableCount` ("5 von 14 Kategorien"). `ListTable` uses them. See [Search on a page without ListTable](#search-on-a-page-without-listtable). |
| `src/list/useQuerySearch.ts` | `useQuerySearch()`: the parsed search text, the query of the last text without an error, and the error after a pause of 700 ms. `useTableSearch()` and `OverviewView` use it. |
| `src/list/hashQuery.ts` | The search text in the URL hash: `splitHashQuery()`, `withHashQuery()`, `joinHashQuery()`, `readHashQuery()`, `replaceHash()`, `writeHashQuery()`, `keepHashQuery()`. |
| `src/list/pageSize.ts` | 25 rows, the options 10, 25, 50, 100 and the number of rows in `localStorage` (TB-7 to TB-10). |
| `src/list/useResultToast.tsx` | The toast after an action, with "Rückgängig machen" (ST-6, FL-1). |
| `src/trend/GroupedTrendTable.tsx` | `GroupedTrendTable` (PT-7): a configuration of `ListTable` with one row for each group, a sparkline, the change and an expanded row with the newest 5 entries. |
| `src/trend/Sparkline.tsx` | `Sparkline` (PT-7): one series of 12 values or fewer, without axes, labels, tooltips and legend (C-18 to C-20). The plot is 128 × 32 px (PG-6). |
| `src/trend/ChangeIndicator.tsx` | `ChangeIndicator` (PT-7): the change with an arrow icon and the text of `formatChangeOrNew()`. |
| `src/detail/DetailFlyout.tsx` | `DetailFlyout` (PT-8): push flyout with title, date, header actions, tabs, key facts, reason sentence with value tokens, field table, related sections, one primary action in the footer. |
| `src/event/EventDetailPage.tsx` | `EventDetailPage` (PT-9): optional link back to the parent page (PG-2), title sentence, status badge, one optional primary action, tabs, facts, chart panel, history panel. |
| `src/event/ThresholdChart.tsx` | `ThresholdChart` (PT-9): actual and plan over time, a band above the threshold and a marker. A configuration of `TimeChart`. |
| `src/chart/TimeChart.tsx` | `TimeChart` (PT-12): a panel with a header, one chart over time, a legend from 2 entries and a text line. One configuration object sets the series, the bands, the reference lines and the markers. Each series has its own hue with a contrast of 3:1 on the panel (`seriesColor()`), and a time axis of more than one calendar year shows the years (`yearMarks()`). |
| `src/chart/ChartStyles.tsx` | `ChartStyles`: loads the CSS file of `@elastic/charts` for the active color mode. `DisplayProvider` renders it. |
| `src/grid/MonthGrid.tsx` | `MonthGrid` (PT-13): a grid of rows × the 12 months of one year on a custom `EuiTable`, with year columns, group rows with sums, a footer row, a count line, an optional popover with terms and, with the prop `search`, the search toolbar (TB-13). `monthGridSearch()` gives the `SearchSchema` and the items of the search. `sumRows()` gives the sums of some rows. `TermsPopover` is the link with the popover of the terms (H-25 to H-27); the page "Übersicht" uses it too. |
| `src/tree/TreeTable.tsx` | `TreeTable` (PT-17): a tree of rows with one amount for each row on a custom `EuiTable`, with the roles and the keys of a tree grid (N-5), an arrow button on each parent, a count line and an empty state. See [Use TreeTable](#use-treetable). |
| `src/tree/accountToken.tsx` | `AccountToken`: the `EuiToken` of an account type. `ACCOUNT_TOKEN` is the one mapping of a type to its icon, shape, color and name. `accountToken.test.tsx` computes the contrast of each token in the four display modes. |
| `src/budget/GroupedPeriodTable.tsx` | `GroupedPeriodTable` (PT-16): a table of rows by group with one set of amount columns for a period, on a custom `EuiTable`. A group row collapses its rows and shows the count, the sums and an optional warning badge. A row can have a status badge. An optional footer row has the sums. See [Use GroupedPeriodTable](#use-groupedperiodtable). |
| `src/budget/` | The pages "Budget > Übersicht" and "Budget > Forecast" and their models (PT-0). See [The budget folder](#the-budget-folder). |
| `src/kennzahlen/` | The page "Berichte > Kennzahlen" (spec #135, [ADR 0135](../../dev/adr/0135-key-figures-page.md)). `KennzahlenPage.tsx` has the states of the data and `KennzahlenView`: the page header with `PeriodControl` (the period in the hash `#berichte/kennzahlen?von=…&bis=…`; the running year has no query), then the line chart of the income and the expenses of the complete months, or an empty state, then the row of the period, the row of the running month (V8; it reads the active plan and the balances of the accounts) and the row "Ausblick" (it reads the active plan, the debts and the usual month). `keyFigures.ts` has the model without an EUI component: `monthFigures()` (the income, the expenses and the group "Fixkosten" of each month of a period, from `periodRows()` of `src/budget/model.ts`), `incomeExpensesChart()` (the `TimeChart` configuration; `null` below 2 complete months, V5), `periodKeyFigures()` and `periodCards()` (the key figures and the cards of the row of the period), `showsMonthRow()` and `monthCards()` (the cards of the running month: `monthToDate()`, `budgetDifference()` with `forecastRows()` of `src/budget/forecast.ts`, `lastCompleteMonths()`, `netWorth()`), `outlookCards()` (the cards of the row "Ausblick": `debtFree()` with `monthsToDebtFree()`, the simulation of [`dev/debt-plan.md`](../../dev/debt-plan.md#simulation-of-the-debts); `planProgress()`; `yearSurplus()` with `forecastRows()`; `lowestBalance()` with `dailyBalance()` of `src/report/forecast.ts`), the UI texts, `KENNZAHLEN_TITLE` and `KENNZAHLEN_HASH`. `MetricGrid.tsx` is the row of metric cards ([Use MetricGrid](#use-metricgrid)). |
| `src/format.ts` | Shared format functions for amounts, units with a currency code (`formatUnits()`, F-6), amounts in a different currency (`formatCurrencyAmount()`, F-6), whole amounts, signed differences (`formatSignedAmount()`), amounts on an axis (`formatAxisAmount()`), counts, count ranges, changes, changes or "Neu", the values of a metric card (`formatMetricAmount()`, `formatSignedMetricAmount()`, `formatShare()`, `formatChangeWithArrow()` with `changeArrow()`, and `NOT_AVAILABLE` "k. A.", C-30), dates, long dates, months, month names without the year (`formatMonthName()`), short months (`formatShortMonth()`), days without the year on a time axis (`formatShortDate()`) and ranges of months (F-13), and `dayTimestamp()` for the x values of a time chart. |
| `src/i18n.ts` | German texts for the English defaults of EUI (CR-1). |
| `src/mount.tsx` | `mount()`: the shared start of the two pages with `DisplayProvider` and the German texts. |
| `src/app/` | The app "Haushaltsbuch". `App.tsx` follows `location.hash`; `appPages` maps the first part of a hash to its page, for example `#bericht`. A page of a section with a path below it has a key of 2 parts: `#konten/journal`. `sectionPages` maps the full hash of a page under a section of the menu to its page, for example `#budget/uebersicht`: such a page gets the query of the hash and has no page below it. `resolveHash()` finds the link of the side menu for a hash. The header shows the title of the book and the name of the user from `bookInfo` (`useBookData` with `{ inFrame: true }`: the data of the frame does not count for the error banner); the words "Haushaltsbuch" and "Benutzer" while it loads, on an error and without a value. `menu.ts` has the side menu: 5 sections with 12 links (spec #131, Q7; "Kennzahlen" of spec #135), and `APP_HOME`, the start page `#budget/uebersicht` (spec #132, Q19): the logo link, an address without a hash and the action "Übersicht öffnen" of the page "Seite nicht gefunden" open it. `App.tsx` adds one link for each draft of a plan ([The pages of "Plan"](#the-pages-of-plan)). `planned.ts` has one entry for each link whose page a later spec builds. It has no entry today: specs #133 and #136 built the last pages. An entry has 2 sentences. It has `reportHash` if a tab of the page "Jahresbericht" has the values: the action "Jahresbericht öffnen" opens that tab. `PlannedPage.tsx` shows an entry as the empty state "(Seite) ist noch nicht verfügbar" without a page header (ST-1, ST-3). A spec that builds a page adds it to `appPages` or `sectionPages` and removes its entry from `planned.ts`. Each other hash shows "Seite nicht gefunden" (PG-15), also a hash below a planned page or below a page with a key of 2 parts. The pages "Journal" and "Kontenplan" are the exceptions (`pagesWithSubPath`): "Journal" keeps the open row below its hash, `#konten/journal/<id>`, and "Kontenplan" the selected account, `#konten/kontenplan/<account>`. `#konten/ereignisse` has a key of 2 parts and no path below it. `#buchungen`, the address of the journal before spec #133, shows "Seite nicht gefunden". `RegelnPage.tsx` and `regeln.ts` are the list "Regeln" with the rules of the book. `AllgemeinPage.tsx` is the page "Einstellungen > Allgemein" (PT-15): the facts of the book and the name of the user from the tool `book_info`, one panel for each group, read only. `DauerauftraegePage.tsx` and `dauerauftraege.ts` are the list "Einstellungen > Daueraufträge" with the schedules of the tool `list_schedules`: the status of the next payment comes from `upcomingPayments()` (`src/report/forecast.ts`), its texts from `src/report/paymentStatus.ts`. With found schedules, the callout "Aus den Buchungen erkannt" stands between the page header and the list. `PageState.tsx` has the states of a page without data, `ConnectionBanner.tsx` the error banner of the app, `bundledIcons.ts` the icons that show without a server. |
| `src/konten/` | The pages of the section "Konten" (spec #133, [ADR 0019](../../dev/adr/0019-accounts-tree-journal-events.md)). See [The konten folder](#the-konten-folder). |
| `src/chat/Chat.tsx` | `ChatPanel`, `Chat` and `ChatStateBadge` (PT-14): the panel "Chat mit Claude", the messages with the state of the task above a handle, and an input area below it. See [Use Chat](#use-chat). |
| `src/chat/claudeLink.ts` | `claudeChatLink(prompt)`: the link `claude://claude.ai/new?q=<prompt>` that opens the Claude desktop app with a prepared message. `openClaudeChat(prompt)` opens it. |
| `src/plan/PlanPages.tsx` | The pages "Neuer Plan" and the page of each draft of a plan, and `menuWithDrafts()`. See [The pages of "Plan"](#the-pages-of-plan). |
| `src/plan/PlanChat.tsx` | `NewPlanChat` and `DraftChat`: the chat of the pages of "Plan" with the input of each state. See [The pages of "Plan"](#the-pages-of-plan). |
| `src/plan/ProposalView.tsx`, `src/plan/proposal.ts` | The results below the chat of a draft with a proposal: the facts, the chart of the debts and 3 tabs. `proposal.ts` has the model without an EUI component. See [The pages of "Plan"](#the-pages-of-plan). |
| `src/api/` | The client of the MCP tools: `callTool()` in `client.ts` and the generated types in `types.gen.ts`. See [Data of the book](#data-of-the-book). |
| `src/data/` | The data layer: the interface `DataSource`, `httpSource`, `demoSource`, `BookDataProvider` and the hooks `useBookData()`, `useWorkingData()` and `useBookWrite()`. See [Data of the book](#data-of-the-book). |
| `src/account.ts` | `accountLabels()`: the label of each account of one list (F-12). The label is the last part of the account, or more parts when two accounts of the list have the same last part. |
| `src/layers.test.ts` | The check of the layers: `fetch(` only in `src/api/`, `callTool(` only in `src/api/` and `src/data/`. |
| `src/report/` | The page "Jahresbericht" (PT-1) and its model (PT-0). See [The report folder](#the-report-folder). |
| `src/catalog/` | The catalog page. It follows `location.hash`. `catalogPages` in `Catalog.tsx` maps each hash to its page. The part of the hash after `/` goes to the page as `subPath`, for example the tab in `#ereignis/plan`. The router ignores the part after `?`. |
| `src/demo/` | Demo data, the demo menu, the list configurations "Buchungen" and "Regeln" and the grouped table "Ausgaben nach Empfänger" of the catalog page. `haushalt.ts` has the demo household of the page "Jahresbericht": `demoHousehold()` gives the same book on each load. `journal.ts` has the entries and the events of the demo household: `demoEntries()` makes one entry for each transaction of the report, and adds the opened accounts, the entries of the opening balances (the current account, a depot in units, a credit card, a loan), the balance checks, a closed account, a document and a note. `demoEvents()` gives 5 events of 3 types. `demoAccounts()` gives the accounts with their balances: the sum of the postings up to `today`, the units at a fixed price. `kontenbaum.tsx` has the demo accounts of the catalog page "Baumtabelle". `plan.ts` has the 2 demo drafts of a plan: `demoDrafts()`. |
| `src/catalog/BuchungDetails.tsx` | The demo details of one transaction in `DetailFlyout`. The hash keeps the open row and its tab: `#buchungen/b-60/verlauf`. |
| `src/test/setup.ts` | Setup of the tests in jsdom (Vitest project `dom`): DOM matchers, cleanup, `matchMedia` and `ResizeObserver` for jsdom. |
| `src/test/renderWithEui.tsx` | Renders a component with `EuiProvider` and the German texts of `src/i18n.ts`. |
| `src/test/iconTypes.ts` | The names of the EUI icons, for a test of a configuration that names an icon. |
| `src/test/chartSize.ts` | `stubChartSize()`: gives a chart a size in jsdom, so that it renders its accessible elements. |
| `src/test/systemSettings.ts` | `stubSystem()`: sets the system settings of a test, for example a system in the dark mode. |
| `src/test/fakeSource.ts` | `FakeSource`: a `DataSource` for the unit tests. A test sets each answer or its kind of error. `setTabVisible()` makes the tab visible or hidden. `planDraft()` gives one draft of a plan. `sendMessage()` stores the message in the fake drafts and records the call in `sent`. `sendError` makes it fail. `activeAnswer` sets the active plan. `approvePlan()`, `revert()` and `deleteDraft()` record each call in `writes`; `writeError` makes them fail. |
| `src/test/textMeasure.ts` | `stubTextMeasure()`: lets `EuiComboBox` measure its text in jsdom. A test file with a combo box calls it, after `stubChartSize()`. |

## The budget folder

`src/budget/` holds the pages "Budget > Übersicht" and "Budget > Forecast" of the app (PT-16, spec #132,
[ADR 0014](../../dev/adr/0014-budget-pages-grouped-period-table-and-forecast.md)). Both pages are
one view in two modes. They show the categories of a period of whole months by group. The default
period of "Übersicht" is the running year. "Forecast" adds the amounts of the active plan after the
last booked day; its default period is "Nächste 12 Monate". Both pages read the same data as the
page "Jahresbericht": `loadReportData()` with the key `REPORT_KEY`
([Data of the book](#data-of-the-book)). They read the active plan as the page "Aktiver Plan":
`loadActivePlan()` with the key `ACTIVE_PLAN_KEY` ([The pages of "Plan"](#the-pages-of-plan)).

| Path | Content |
| --- | --- |
| `model.ts` | `bookRows()` gives the budget entries and the booked amounts of each category and month, not rounded; `periodRows()` and the forecast use it. `periodRows(books, period)` gives one row for each category with a budget or a booked amount in a period of whole months: the label, the account, the group, the kind, the budget, the booked amount, the remaining amount, the status and the amounts of each month. The period can span the books of more than one year. `periodGroups()` gives the groups of one kind with their sums, `sumRows()` the sums of some rows. `runningYearPeriod()` gives the running year up to the running month, `lastBookedDay()` the last booked day. `hasBudgetEntries()` tells if the books have budget entries for a month, and `budgetMonths()` gives these months of a period (V5, V20). `monthRuns()` joins months that follow each other into periods. `daysSinceLastBooking()` gives the days from the last booked day to today (Q16), and `isoDay()` the date of today in the browser. The comment at the top of the file defines each value and the rounding. |
| `overview.ts` | The UI texts of the page and `overviewTables()`: the two `GroupedPeriodTable` configurations. `BUDGET_STATUS` has the statuses "Im Budget", "Über Budget" and "Ohne Budget". `OVERVIEW_TERMS` has the terms of the columns; `overviewTerms()` gives the terms of the columns that show. `budgetMonthsText()` gives the text line about the months with a budget. `staleDataTitle()` and `STALE_DATA_TEXT` give the callout of old data. `OVERVIEW_TITLE` is the title of the page and the label of its link in the side menu. For "Forecast": `forecastTables()`, `FORECAST_TERMS`, `forecastTerms()`, `planBasisFacts()` (the block "Grundlage: dein aktiver Plan"), the empty state without a plan, the callouts "Kein Plan aktiv" and "Dein Plan gilt ab (Monat)" of "Übersicht" (`planLaterTitle()`, `planLaterText()`), `FORECAST_TITLE` and `FORECAST_HASH`. |
| `forecast.ts` | The model of "Forecast" (V21, V22). `ForecastPlan` is the part of `ActivePlan` (the result of the tool `active_plan`) that it reads. `forecastRows(books, plan, period, running)` gives each category with its budget, its booked amount ("Gebucht"), its forecast ("Forecast") and its status, and the amounts of each month. A month before the running month has the booked amount; the running month has its budget or the higher booked amount when the plan covers it, else the booked amount; a later month has the amount of the plan. The status compares the forecast of the budget months with their budget. `planEnd()`, `planPeriod()` and `forecastStart()` give the last month of the plan, its months and the first month of the expected part. `forecastRanges()` gives the ranges "Bis Jahresende", "Nächste 12 Monate" and "Bis Planende (Monat)"; `forecastLast()` the last month of the fields. `forecastBudgetMonths()` gives the budget months: the months of the plan and the months with budget entries in the book. |
| `GroupedPeriodTable.tsx` | The table component. See [Use GroupedPeriodTable](#use-groupedperiodtable). |
| `period.ts` | The period of a page without EUI: `actualRanges()` gives the 5 ranges of FL-8 up to the running month, `parsePeriod()` reads `von` and `bis` of the hash (a wrong value gives the default period), `periodQuery()` writes them and keeps each other parameter, `withFirstMonth()` and `withLastMonth()` give the period after a change of a month field, `fieldMonths()` the months of the fields. |
| `search.ts` | The search of the page without EUI: `CATEGORY_SEARCH` (a `ListConfig` only for the fields of the search and for `SyntaxHelp`), `NO_BUDGET_SEARCH` (the same without the fields of the budget, for a period without budget months), `categorySearch()` (the configuration and the fields for a period with or without budget months), `categoryItems()`, for "Forecast" `FORECAST_SEARCH`, `forecastItems()` and `forecastSearch()` with the fields `kategorie`, `gruppe`, `budget`, `gebucht`, `forecast` and `status`, the toggles (`toggleStatus()`, `pressedStatuses()`, `toggleCounts()`), the menu "Gruppe" (`selectedGroups()`, `setGroups()`) and the hash (`parseViewState()`, `viewQuery()`, `periodViewQuery()`). See [Search on a page without ListTable](#search-on-a-page-without-listtable). |
| `PeriodControl.tsx` | `PeriodControl` (FL-8): the button with the period as text and the popover with the ranges and the fields "Erster Monat" and "Letzter Monat". See [Use PeriodControl](#use-periodcontrol). |
| `overviewChart.ts` | `overviewChartConfig(rows, period, bySearch, bookedUntil)`: the `TimeChart` configuration of the line chart (V7 to V9). Without a search, one line for each group. With a search or a filter, one line for each category of the result, the 5 with the largest booked amounts (`MAX_LINES`, BU-1). It gives the title (D-7), the description with the sums (D-33) and the text line about the running month (V4). It gives `null` for a period of 1 month. `forecastChartConfig()`: the chart of "Forecast": the booked amount up to the start of the expected part, then the forecast as a dashed part with its own name in the legend ("Einnahmen, Forecast", D-37), the vertical line "Gebucht bis (date)" and the text line with the months of the plan. |
| `OverviewPage.tsx` | `OverviewPage`: reads the book with `useBookData()` and the active plan with `useWorkingData(ACTIVE_PLAN_KEY, loadActivePlan)` (the load of the page "Aktiver Plan"), and shows the skeleton, `PageState` or `OverviewView`. `ForecastPage`: the same for "Forecast"; without an active plan it shows only the empty state "Kein Plan aktiv" with the action "Plan erstellen" (Q1a). `ForecastView`: the page "Forecast" for loaded data and a plan, with the block of the plan below the page header (V26). Both views show `BudgetLayout`, the parts of both pages (V10, V11). `OverviewView`: the page header with "Gebucht bis (date)" and `PeriodControl`, then the search with its filters, then the line chart in its own panel, then one panel with the count line, the link "Begriffe anzeigen" and the two tables. Its prop `today` sets the date of today for the callout of old data (default: the date of the browser). It reads the period, the search and the collapsed groups from its `subPath`. It writes a new period with `onNavigate` (default: `location.hash`), and the search and the collapsed groups with `onReplace` (default: `history.replaceState`). |

The model rounds in this way (F-5): a row rounds its budget and its booked amount to whole euros.
The remaining amount and the status use the rounded values. A group sum and the footer add the
rounded rows. So each sum agrees with the rows that the page shows.

The period of the page is in the hash: `#budget/uebersicht?von=2026-01&bis=2026-12` (PG-3). Without
`von` and `bis`, or with a wrong value, the period is the running year up to the month of the last
booked day (Q11). No period ends after that month. The running month counts with its full budget.
The search and the collapsed groups are also in the hash:
`#budget/uebersicht?von=2026-01&bis=2026-12&q=gruppe%3Avariabel&zu=Einnahmen,Variabel`. A new
period keeps them.

"Forecast" has the same parameters on `#budget/forecast`. Without `von` and `bis`, or with a wrong
value, its period is "Nächste 12 Monate": from Jänner of the running year to 12 months after the
running month. No period of "Forecast" ends after the last month of the active plan (V21). Its
search has the fields `kategorie`, `gruppe`, `budget`, `gebucht`, `forecast` and `status`.

The page has these states:

| State | Result |
| --- | --- |
| The data loads | The page header and a skeleton with the label "Übersicht wird geladen" (ST-4). |
| The book directory has no book, or the load fails | The page header and `PageState` (E-15). |
| No category has a budget or a booked amount in the period | The page header and the empty state "Keine Buchungen in diesem Zeitraum". For a period other than the running year, it has the action "Dieses Jahr anzeigen". For the running year, it has no button: the body tells what to do in the chat (ST-2). |
| The book has no income category, or no expense category | The page shows only the other table. |
| An expense category has a booked amount above its budget | The status badge "Über Budget" with a warning icon and a tooltip. Its group row shows the count, for example "2 über Budget" (E-20). |
| An expense category has no budget in the period | The status badge "Ohne Budget". |
| No month of the period has budget entries | The tables show only "Eingenommen" and "Ausgegeben": no columns "Budget", "Übrig" and "Status", no toggles. The search has only the fields of these columns. "Begriffe anzeigen" lists only their terms (V5). |
| Only some months of the period have budget entries | A text line under the tables: "Budget und Status zählen nur die Monate mit Budget: (months)." The status compares only these months (V20, F-11). |
| Today is later than the last booked day | An information callout below the page header: "Letzte Buchung vor 6 Tagen", "Importiere im Chat einen Kontoauszug, dann sind die Werte aktuell." No button (Q16, ST-2). |
| The search and the filters find no category | The search with its filters and the empty state "Keine Kategorie gefunden" with the action "Filter zurücksetzen" (ST-2). |
| The search has an error | After 700 ms the error under the field. The tables keep the last valid result; the count line adds "Ergebnis der letzten gültigen Suche". |
| "Übersicht": no month of the period has budget entries, and no plan is active | An information callout "Kein Plan aktiv" with the link "Plan erstellen" (`#plan/neu`) (V20, V23). |
| "Übersicht": no month of the period has budget entries, and the active plan starts after the period | An information callout "Dein Plan gilt ab (Monat)" (V20). |
| "Forecast": no plan is active | Only the empty state "Kein Plan aktiv" with the filled action "Plan erstellen"; no page header (Q1a, ST-3). |
| "Forecast": the active plan cannot load | The page header and `PageState` (E-15). |
| "Forecast" with an active plan | Below the page header the block "Grundlage: dein aktiver Plan" with "Ziel", "Freigegeben am", "Gilt", "Forecast ab" and the link "Aktiven Plan ansehen" (V26). The columns are "Budget", "Gebucht", "Forecast" and "Status" (V32). The chart shows the expected part of each line dashed, with the vertical line "Gebucht bis (date)". |
| `npm run dev`: `local.json` exists and cannot be read | The error banner of the page "Jahresbericht" above the panel. The page shows the demo household (E-16). |

## The report folder

`src/report/` holds the page "Jahresbericht" of the app. The page shows one book of a household for one
year. It reads the book through the data layer ([Data of the book](#data-of-the-book)): the method
`reportBook()` of `DataSource`.

| Path | Content |
| --- | --- |
| `types.ts` | The type `Book`: the year, `today` (the last booked day), the categories with a group and 12 budget values, the transactions, the schedules, the notes, the opening balance and the overdraft limit. `entries` (the type `Entry`) has each transaction, balance check, note, document, opened and closed account of the book, of all years, with its postings (the type `Posting`: the full account, the amount, the currency). `events` (the type `BookEvent`) has each event of the book. `accounts` (the type `BookAccount`) has each opened account of the book except Equity, with its type, the dates of `open` and `close`, the balance in euro at the end of `today` and the units in other currencies. The three lists hold data of the book, not the form of a page. The types come from the generated type `ReportBook` of the tool `report_book` (`src/api/types.gen.ts`). The file keeps the types that the tool does not give: `ReportData` holds one book for each year, `isDemo` and `loadError` (the type `LoadError`) for a `local.json` that cannot be read. |
| `model.ts` | `categoryRows()` gives one row for each category with 12 month cells: budget, spent, expected by the end of the month (running month only) and difference. The row has the budget, the spent amount, the amount expected by the end of the year and the difference of the year. `monthTotals()` adds the rows of each month. `monthState()` and `runningMonth()` give the state of each month and the running month: a month is complete when `today` is after it or on its last day, and the running month is the first month that is not complete (Q5 of spec #119). The other pages keep the month of the last booked day as the running month (Q11 of ADR 0014), and `forecast.ts` starts the forecast on the day after `today`. The comment at the top of the file defines each value. |
| `loadBook.ts` | `loadReportData(source)`: the data loader. It reads the book with `source.reportBook()` and gives `ReportData`. `ReportPage`, `OverviewPage`, `KennzahlenPage`, `KontenplanPage`, `JournalPage` and `EreignissePage` call it with `useBookData()`. |
| `localBook.ts` | `parseLocalBook()`: reads the text of `local.json` and checks it against the type `Book`. It gives the book, or the line of a syntax error, or the first entry with a different form. `bookOfResult()` makes the book of the page from the result of the tool: the tool gives null for a value that is not set (the year of a schedule of each year, the flag of an entry that is not a transaction, the amount and the currency of a posting without an amount); the book has no key for it. A file without `entries`, `events` or `accounts` loads: the book has the list empty. The result of the tool passes `parseLocalBook()`: `localBook.test.ts` checks it with `src/test/report_book.json`. After a change of the models of `plugin/mcp/beancount_mcp/reportbook.py`, write this file again: `uv run --project plugin python tests/report_books.py` in the root directory of the repository. |
| `entries.ts` | Pure functions on the entries of a book, for the pages of the section "Konten". `entriesOfAccount()` gives the entries of an account and of the accounts below it. `entriesOfPeriod()` gives the entries of a period of whole months. `shortName()` gives the short name of an account (F-12). |
| `LoadErrorBanner.tsx` | `LoadErrorBanner`: the error banner "Das Buch kann nicht gelesen werden" (E-16). `shownBy` is the subject of the last sentence: "der Bericht" (default), "das Journal", "die Seite". Only the demo source gives this error. |
| `monthChart.ts` | `monthChartConfig()`: the `TimeChart` configuration of the tabs "Ausgaben" and "Einnahmen", with the title (D-7) and the description (D-33). |
| `monthGrid.ts` | `monthGridConfig()`: the `MonthGrid` configuration of the tabs "Ausgaben" and "Einnahmen" for one view. `gridViews()`, `parseGridView()` and `gridViewPath()` give the views and their part of the hash. The comment of `monthGridConfig()` tells when a month has no value, an arrow or a note. |
| `YearGridTab.tsx` | `YearGridTab`: the button group "Werte der Tabelle" and `MonthGrid` with the search toolbar. It is the content of the tabs "Ausgaben" and "Einnahmen". `query` and `onQueryChange` keep the search text in the hash. |
| `differences.ts` | `differences()`: the differences to the budget of the complete months, the largest first. The comment at the top of the file defines which month is in the list. `monthTransactions()` gives the transactions of one category in one month. |
| `differenceText.ts` | The UI texts of one difference: the titles, the sentence about the difference and the note, the statuses "Notiz fehlt" and "Mit Notiz". |
| `differenceChart.ts` | `differenceChartConfig()`: the `TimeChart` configuration of the event page of one difference, with the sum of the expenses up to each day, the budget, the band and the marker. |
| `DifferencesTab.tsx` | `DifferencesTab`: the list "Unterschiede zum Budget" in `ListTable` and the details of one difference in `DetailFlyout` (PT-8). |
| `DifferenceEventPage.tsx` | `DifferenceEventPage`: the event page of one difference in `EventDetailPage` (PT-9). |
| `forecast.ts` | The model of the balance forecast. `upcomingPayments()` gives the payments of the schedules with a status and the balance after each payment. `variableBudget()` gives the budget of the expense categories without a schedule for each month. `dailyBalance()` gives the balance of each day: booked up to `today`, expected after it. `plannedOutflowsUntil()` and `variableExpensesUntil()` give the two sums for the cause of the warning. The comment at the top of the file defines each value. |
| `paymentStatus.ts` | `PAYMENT_STATUS_VALUES`: the text, the severity and the tooltip of each status of a payment. The list "Kommende Zahlungen" and the page "Daueraufträge" use the same objects (V-11). |
| `balanceChart.ts` | `balanceChartConfig()`: the `TimeChart` configuration of the tab "Forecast". `balanceWarning()`: the text of the warning badge (E-20a). The cause compares two sums up to the lowest day: the upcoming payments that are not paid, and the variable expenses by budget after `today`. If the payments are larger, the cause names the largest payment. If not, it names the variable expenses (spec #119, Q2). |
| `ForecastTab.tsx` | `ForecastTab`: the lists "Kommende Zahlungen" and "Variable Ausgaben laut Budget" as configurations of `ListTable`. `HorizonControl`: the button group "Zeitraum des Forecasts". |
| `ReportPage.tsx` | `ReportPage`: reads the book with `useBookData()` and shows the skeleton, `PageState` or `ReportView`. `ReportView`: page header, warning badge, chart panel, tab panel and the states of loaded data. `REPORT_TITLE` is the title of the page and the label of its link in the side menu. |

The page keeps its state in the hash (PG-3): `#bericht/<tab>` with the tabs `ausgaben`,
`einnahmen`, `unterschiede` and `prognose`. The view of the year grid follows the tab: `#bericht/ausgaben/budget` and
`#bericht/ausgaben/unterschied`. The view "Ausgegeben" or "Eingenommen" is the default and has no
part in the hash. If the data has more than one year, the page header shows the select "Jahr", and the
hash holds a year that is not the newest year: `#bericht/einnahmen?jahr=2025`. The year comes
after the view: `#bericht/einnahmen/budget?jahr=2025`. The search text of the table of a tab
comes after the year: see [Search text in the URL](#search-text-in-the-url).

The tab `unterschiede` shows the chart of the last selected tab `ausgaben` or `einnahmen`. Its
hash holds the open row and the event page:

| Hash | The page shows |
| --- | --- |
| `#bericht/unterschiede` | The list "Unterschiede zum Budget". |
| `#bericht/unterschiede/<id>` | The list and the details of the difference `<id>`, for example `Expenses:Auto-04`. |
| `#bericht/unterschiede/<id>/verlauf` | The event page of the difference `<id>` in place of the report. The link "Zurück zu Jahresbericht" above the title goes back to the open row (PG-2). |

For an `<id>` that the book does not have, the page goes to `#bericht/unterschiede`.

The tab "Forecast" also keeps its view and its horizon in the hash:
`#bericht/prognose/<view>/<months>`. The views are `zahlungen` and `variabel`. The horizons are
`3`, `6` and `12` months. The defaults are `zahlungen` and `6`. The other tabs keep the last view
and horizon while the page stays open.

The comments at the top of `forecast.ts` and at `PaymentStatus` define the rules of the forecast:
the status of a payment, the range of the list and the expected balance.

The page has these states:

| State | Result |
| --- | --- |
| The data loads | A skeleton with the label "Jahresbericht wird geladen" (ST-4). |
| No book has a transaction | The empty state "Noch keine Buchungen" fills the page (ST-3). |
| No category of the book has a budget | The info callout "Noch kein Budget". |
| No category of the tab has a budget | The chart shows only the booked amounts, and its title has no "Budget". |
| The year has no running month: `today` is after the year, on 31. Dezember of the year, or before 31. Dezember of the year before | The chart and its title have no expected amount. The year grid has no gray column. On 31. Dezember, the tab "Forecast" starts the forecast on 1. Jänner of the next year. |
| The tab has no booked amount | The empty state "Noch keine Ausgaben" or "Noch keine Einnahmen" replaces the chart. |
| The tab has no category with a budget or a booked amount | The empty state "Noch keine Kategorien" replaces the year grid. |
| The book has no difference to the budget | The tab label is "Unterschiede (0)". The empty state "Keine Unterschiede zum Budget" replaces the list (ST-1). |
| The data is the demo household | The badge "Testbuch" in the page header. |
| The book changes | The page shows the new data without a skeleton and without a toast. It keeps its tab, its view and its open row (HS-10). |
| "Übersicht": no month of the period has budget entries, and no plan is active | An information callout "Kein Plan aktiv" with the link "Plan erstellen" (`#plan/neu`) (V20, V23). |
| "Übersicht": no month of the period has budget entries, and the active plan starts after the period | An information callout "Dein Plan gilt ab (Monat)" (V20). |
| "Forecast": no plan is active | Only the empty state "Kein Plan aktiv" with the filled action "Plan erstellen"; no page header (Q1a, ST-3). |
| "Forecast": the active plan cannot load | The page header and `PageState` (E-15). |
| "Forecast" with an active plan | Below the page header the block "Grundlage: dein aktiver Plan" with "Ziel", "Freigegeben am", "Gilt", "Forecast ab" and the link "Aktiven Plan ansehen" (V26). The columns are "Budget", "Gebucht", "Forecast" and "Status" (V32). The chart shows the expected part of each line dashed, with the vertical line "Gebucht bis (date)". |
| The expected balance goes below zero within the horizon | The warning badge "Kontostand sinkt im … auf …" under the page header, on each tab (E-20a). The text next to it names the cause: the largest payment, or the variable expenses by budget when they are the larger sum. The link "Kommende Zahlungen ansehen" opens the list of payments. |
| `today` is not in the year of the book | The tab "Forecast" shows only the booked balance of the year and the empty state "Kein Forecast für …". The page shows no warning badge. |
| No schedule has a payment within the horizon | The empty state "Keine kommenden Zahlungen" replaces the list. The control of the horizon stays. |

To add a tab, add an entry to `TABS` in `ReportPage.tsx` and render its content in
`ReportContent`. Do not show a tab without content.

## The konten folder

`src/konten/` has the pages of the section "Konten" of the side menu. The decisions are in spec
#133 and [ADR 0019](../../dev/adr/0019-accounts-tree-journal-events.md). The pages read the lists
`accounts`, `entries` and `events` of the book ([The report folder](#the-report-folder), rows `types.ts` and
`entries.ts`).

| File | Content |
| --- | --- |
| `entryList.ts` | The list of entries (PT-10). `entryRows()` makes one row (`EntryRow`) for each entry of a book, the newest first. `entryListConfig()` gives the `ListConfig`: the columns "Datum", "Art", "Beschreibung", "Konto", "Status" and "Betrag", the filters "Art" and "Status". The filter "Art" hides the types "Konto eröffnet" and "Konto geschlossen" at first (`hiddenValues`). The comments of `transactionAmount()`, `rowAccount()` and `rowDescription()` tell the value of each cell. Only a transaction has a status and an amount (PG-23). |
| `EntryDetails.tsx` | `EntryDetails`: the details of one entry in `DetailFlyout` (PT-8): the fields of the entry and, for a transaction, the table of its postings. No action: the UI only reads. |
| `JournalPage.tsx` | The page "Journal" on `#konten/journal`: `ListPage` with each entry of the book. It reads the book with `useBookData()` and `loadReportData()` ([Data of the book](#data-of-the-book)). The hash keeps the open row and the search text: `#konten/journal/<id>?q=…`. A demo household shows the badge "Testbuch"; a local book that cannot be read shows `LoadErrorBanner`. |
| `accountTree.ts` | Pure functions for the page "Kontenplan". `accountTree()` makes the 2 groups from the list `accounts`: "Konten" (the accounts of assets and liabilities, below their first level) with the sum of the balances, and "Kategorien" ("Einnahmen" and "Ausgaben") without a sum (spec #133, Q2, Q19). A part of an account name without an account is a parent row. A category has the sum of `period` up to `today`, positive (F-3); the default period is `runningYear(today)`, "Dieses Jahr" (ticket #173). An account has the balance of `today` in each period (F-11). `balanceAtMonthEnd()` gives the balance of an account at the end of a month: the balance of `today` minus the later postings in euro. `categoryMonthAmount()` gives the amount of a category in a month. `shownTree()` hides a closed account without a balance (Q10). `entriesOfNode()` and `amountInNode()` give the entries of a row and their amounts: an account has the sign of the money that moves, a category is positive, a group keeps the amount of the journal. |
| `KontenplanPage.tsx` | The page "Kontenplan" on `#konten/kontenplan`: `TreeTable` in a panel, then `ListTable` with the entries of the selected row (`entryListConfig()`), the link "Alle Konten anzeigen" and "Saldo: …" or "Summe: …". From the breakpoint `l` the tree is a column on the left; below it, the tree is above the entries. The hash keeps the selected row and the search text: `#konten/kontenplan/Assets:Bank:Giro?q=…`, and `#konten/kontenplan/Konten` for a group. An unknown account shows "Seite nicht gefunden". The switch "Geschlossene Konten anzeigen" shows only when the book has a closed account. The open entry is not in the hash. Ticket #173: `PeriodControl` of [the budget folder](#the-budget-folder) is in the page header, "Dieses Jahr" at first. The hash keeps the period next to the selection: `#konten/kontenplan/Assets:Bank:Giro?von=2026-07&bis=2026-12`. The links of the tree keep a period of the hash. The period applies to the entries, to the sums of the categories and to the chart, not to the balances of the accounts. The chart (`TimeChart`, `kontenplanChart.ts`) is above the tree and the entries. A period without an entry of the selected row shows "Keine Einträge in diesem Zeitraum" with the action "Dieses Jahr anzeigen" (FL-8: one period control on the page). |
| `kontenplanChart.ts` | `kontenplanChartConfig()`: the `TimeChart` configuration of the page "Kontenplan" (ticket #173). One line for each row directly below the selected row, or one line for a row without rows below it. Without a selection, the rows of "Konten". An account shows its balance at the end of each month, a category its amount of each month. An account with units, or with a later posting in another currency, has no line: the price of an earlier month is not in the data. At most 5 lines, the largest; the title then ends with "die 5 größten Konten" or "die 5 größten Kategorien" (D-7). A period of 1 month, or a period without data, gives `null`: no chart. |
| `EreignissePage.tsx` | The page "Ereignisse" ([PT-18](../../dev/design/patterns.md#pt-18-timeline-of-events), spec #133): the events of the newest book in an `EuiTimeline`, the newest first. It has a count line, the filter "Art" and two empty states. The hash keeps the filter: `#konten/ereignisse?art=Wohnort`. It reads the book with `useBookData()` and `loadReportData()`. The data are `Book.events` (`src/report/types.ts`); the demo events are in `src/demo/journal.ts`. |

A page that shows the entries of one account uses `entriesOfAccount()` of `src/report/entries.ts`,
then `entryRows()` and `entryListConfig()` with its own title.

## The shipped page

The end user has no Node.js. So git holds the built app "Haushaltsbuch" as package data of
`beancount_mcp`: `plugin/mcp/beancount_mcp/webui/`. The tool `open_ui` serves this directory. The
decisions are Q10 and Q30 of [spec #71](https://github.com/b0r1sp/beancount-plugin/issues/71).

`npm run build:page` writes the directory. The mode `page` in `vite.config.ts` sets the build:

| File | Content |
| --- | --- |
| `index.html` | The app. The build has no catalog page. |
| `assets/index.js`, `assets/index.css` | The code and the styles of the app. |
| `assets/icons.js` | All icons of EUI in one chunk. Without this rule, each icon is one file. |
| `LICENSES.txt` | The licence notice of each npm package in the bundle. `scripts/pageLicenses.mjs` writes it. |
| `sources.sha256` | The hash of the sources of the build. `scripts/page-hash.mjs` writes it. |

The file names have no hash, so a new build changes the same files. The server sends
`Cache-Control: no-cache` with each file, so the browser does not use a file of an old build.

The sources of the hash are the files in `src/`, `scripts/`, `index.html`, `package.json`,
`package-lock.json`, `tsconfig.json` and `vite.config.ts` that git does not ignore.

Rules:

- Only the release builds and commits `webui/`
  ([Make a release](../../dev/README.md#make-a-release)).
- A spec PR and a ticket PR do not commit `webui/`. Each build adds some megabytes to the
  repository, and two builds on two branches give a merge conflict.
- `tools/check.sh --page` fails when `sources.sha256` does not match the sources.
- After a pass of the hash check and of the install of `plugin/ui`, `tools/check.sh --page` builds
  the page into a temporary folder (`tools/check_page_build.mjs`). It compares each file with
  `webui/`, without `sources.sha256`. It fails with the list of the files that differ. So a file
  in `webui/` that is not the build of the sources fails, also with a correct `sources.sha256`.
  The comparison writes nothing into `webui/`.
- The repair of both checks is `npm --prefix plugin/ui ci`, then
  `npm --prefix plugin/ui run build:page`. The
  CI runs `--page` only for a pull request from `release/*`
  ([Tests](../../dev/README.md#tests)).
- Two builds of the same sources give the same bytes. A change of the build must keep this, or
  the comparison fails.
- Do not change a file in `webui/` by hand. Build it again.

To see a change of `src/` through `open_ui` in a clone, run `npm run build:page`. Before a commit
outside a release, undo the build: `git checkout -- ../mcp/beancount_mcp/webui`.

## Data of the book

A page of the app reads the book through three layers
([ADR 0011](../../dev/adr/0011-browser-ui-on-the-mcp-server.md), layers L4 to L6):

| Layer | Path | Content |
| --- | --- | --- |
| Client | `src/api/client.ts` | `callTool(name, args)`: one `POST /mcp` for one MCP tool. It gives the typed result of the tool, or throws a `ToolError` with a kind: `noAnswer`, `refused` (403 or 421) or `tool`. A call without an answer within 20 seconds is `noAnswer`. Each call sends the XSRF value of the page as a header ([Start the server](../../dev/README.md#start-the-server)). |
| Client | `src/api/types.gen.ts` | The result type and the argument type of each tool of `HTTP_TOOLS`. `tools/gen_ui_types.py` writes the file from the Pydantic models of the tools. Do not edit it. |
| Data layer | `src/data/DataSource.ts` | The interface `DataSource`: one method for each kind of data (`bookInfo()`, `rules()`, `schedules()`, `transactions()`, `reportBook()`, `planDrafts()`, `claudeTasks()`, `usualMonth()`, `debts()`, `accountBalances()`), `bookVersion()` and `workingStateVersion()`, `activePlan()`, and the methods that write: `sendMessage(text, draftId)`, `approvePlan(draftId)`, `revert(commit)` and `deleteDraft(draftId)`. |
| Data layer | `src/data/httpSource.ts` | `httpSource`: each method calls one tool. The built page uses it (`src/main.tsx`). |
| Data layer | `src/data/demoSource.ts` | `demoSource`: demo data without a server. `npm run dev` and the unit tests use it. `createDemoSource()` gives a source with its own working state: `sendMessage()` changes the demo drafts in the memory of the page, and no Claude answers. `demoReportBook()` gives the report the local book of `src/data/local.json` when the file exists, else the demo household. For a file that it cannot read, it gives the demo household and `loadError`. The unit tests do not read the file. The catalog page does not read the book. |
| Data layer | `src/data/BookData.tsx` | `BookDataProvider` and the hooks `useBookData(key, load, options)`, `useWorkingData(key, load, options)` and `useBookWrite()`. `options.inFrame` marks a hook of the frame: its data does not count for the error banner. The comment at the top of the file tells how they work. |
| Page | `src/app/`, `src/report/`, `src/konten/`, `src/list/`, `src/plan/` | A page calls only `useBookData()`, `useWorkingData()` or `useBookWrite()`. It has no `fetch` and no tool name. It makes its rows from the data. |

`useBookData()` gives a page one of four states:

| State | The page shows |
| --- | --- |
| `loading` | A skeleton (ST-4). Only the first load has this state. |
| `ready` | The data. After a change of the book, the hook gives the new data without a `loading` state (HS-10). When the server gives no answer, the hook keeps the last data, and `AppFrame` shows the error banner `ConnectionBanner` (E-16). |
| `noBook` | The page header and `PageState`: the empty state "Noch kein Buch". |
| `error` | The page header and `PageState`: the error state of the kind `noAnswer`, `refused` or `tool` (E-15). The banner does not show. The load runs again with each answer of `bookVersion()`. |

`BookDataProvider` calls `bookVersion()` and `workingStateVersion()` each 5 seconds while the tab
is visible. A different `version` of the book loads the data of the page again. A different
`build` loads the page again.

The working state of the book holds the drafts of a plan and the tasks for Claude. It is outside
the book ([ADR 0013](../../dev/adr/0013-plan-from-a-chat-with-claude.md)), so a change of a draft
does not change the version of the book. A page reads data of the working state with
`useWorkingData()`:

- The hook gives the same four states as `useBookData()`.
- The data loads again after a change of the working state and after a change of the book. A
  change of the working state does not load the data of `useBookData()` again.
- Two hooks with the same key share one load. Example: the side menu and the page of a draft
  read the key `planDrafts`.
- With the option `inFrame`, the data shows in the frame of the app, not in the page. The error
  banner does not count it as data of the page (HS-10).

To give a new page the data of the book:

1. Give the MCP tool a Pydantic model as its result, and add the tool to `HTTP_TOOLS` in
   `plugin/mcp/beancount_mcp/server.py` ([Start the server](../../dev/README.md#start-the-server)).
   The result holds data of the book, not the form of a page.
2. Write the types again: `uv run --project plugin python tools/gen_ui_types.py` in the root
   directory of the repository.
3. Add a method to `DataSource`, to `httpSource` and to `demoSource`. Add it to `FakeSource` in
   `src/test/fakeSource.ts`.
4. In the page, call `useBookData('<key>', (source) => source.<method>())`. Give each kind of data
   its own key. For data of the working state, call `useWorkingData()` with the same arguments.
5. For a state without data, show the page header and `PageState`:
   `if (hasNoData(data)) return <><EuiPageTemplate.Header … /><PageState state={data} /></>`.
   Example: `src/app/RegelnPage.tsx`. A page that reads the book of `report_book` calls `useBookData(REPORT_KEY, loadReportData)`: `src/konten/JournalPage.tsx`.
6. Show the short name of an account with `accountLabels()` and the full account in a tooltip:
   `tooltip` of a `text` column (F-12).

To let a page write:

1. Add the tool as a tool that writes: the steps are in
   [Start the server](../../dev/README.md#start-the-server).
2. Add a method to `DataSource`, to `httpSource`, to `createDemoSource()` and to `FakeSource`.
3. In the page, call `const write = useBookWrite()` and then
   `const result = await write((source) => source.<method>(…))`. The function does not throw.
   `result.ok` is true with `result.value`, or false with `result.kind`.
4. After a write that worked, the provider asks for the versions at once. The data of
   `useBookData()` and `useWorkingData()` loads again when the write changed it.
5. For `result.kind` `noAnswer`, the app shows its error banner: show nothing more. For each
   other kind, show an error banner in the page (E-16). Keep the input of the end user in each
   case. Example: `src/plan/PlanChat.tsx`.

## Show a local book

The built page shows the current book of the MCP server: the tool `open_ui` serves it, and the
page "Jahresbericht" calls the tool `report_book`
([Open the page "Haushaltsbuch" from a clone](../../dev/README.md#open-the-page-haushaltsbuch-from-a-clone)).
This section is for `npm run dev`, which has no MCP server.

In `npm run dev`, the page "Jahresbericht" can show a Beancount book of your computer in place of the
demo household. `tools/export_report_ui.py` reads the book and writes `src/data/local.json`. The
tool does not change the book. It calls the same function as the tool `report_book`.

1. Use this command in the root directory of the repository. Give the main file of the book and
   its bank account. Without `--account`, the tool takes the Assets account with the most
   transactions of the year:

   ```bash
   uv run --project plugin python tools/export_report_ui.py ~/path/to/main.beancount --account Assets:Bank:Giro
   ```

2. Read the notes that the tool prints. They tell each default that the tool used, for example a
   budget from the average of the year before.
3. Use `npm run dev` in `plugin/ui/` and open <http://localhost:5173/#bericht/ausgaben>. The page
   header shows the year of the book and no badge "Testbuch". The page "Übersicht" shows the same
   book.
4. To show the demo household again, delete `src/data/local.json`.

Rules:

- Do not commit `src/data/local.json`. It holds real payees and amounts. `plugin/ui/.gitignore`
  ignores the file, and the tool refuses an output file that git does not ignore.
- `npm run build` does not put the local book into `dist/`. Only `npm run dev` reads the file.
- Export the book again after each change of the book. The page does not read the book itself.

The docstring of `plugin/mcp/beancount_mcp/reportbook.py` is the home of the details: the `custom`
entries for the budget (`plan`), the schedules (`schedule`) and the notes (`variance-note`), the
metadata `gruppe:` and `rahmen:`, the entries, the events and the accounts of the book, and each
default. `tools/export_report_ui.py --help` lists the options. To try the export without a book
of your own, export a Testbuch ([Testbücher](../../dev/README.md#testbücher)) with its bank account
`Assets:Bank:Geschaeftskonto`.

## Use AppFrame

1. Wrap the app in `DisplayProvider` and in `EuiContext` with `i18n={{ mapping: euiI18nMapping }}`
   (see `src/mount.tsx`). `DisplayProvider` holds `EuiProvider`. Without it, the two toggles of
   the header change nothing ([Display modes](#display-modes)).
2. Write the menu as a `MenuConfig` object. Give each section a title and the name of an EUI
   icon. The title labels the section and is not a link.
3. Give `AppFrame` the menu, the hash of the current link (`currentHash`), the home hash and the
   name of the open book (`bookName`). If no link has the hash, the menu marks no link.
   The user menu shows the prop `userName` (default "Benutzer") and opens the prop `settingsHash`
   (default `#einstellungen/allgemein`) with "Einstellungen öffnen".
4. Put `EuiPageTemplate.Header` and `EuiPageTemplate.Section` elements into `AppFrame` as children.
5. For a sub-page, show the link "Zurück zu (Seite)" above the title (PG-2). `EventDetailPage` has
   the prop `backLink` for it. `AppFrame` has no breadcrumbs.
6. Optional: give `banner` one `EuiPageTemplate.Section` with the error banner of the app. It
   shows above the page header (E-16).

## Display modes

The app has four display modes (PG-14): the light mode and the dark mode, each with and without
the high contrast mode. `DisplayProvider` (`src/frame/display.tsx`) sets them on `EuiProvider`.

- **First value:** each mode follows the system setting (`prefers-color-scheme`,
  `prefers-contrast`) until the user selects a value.
- **Choice of the user:** the two toggles of the header call `useDisplay()`. The provider saves
  the choice in `localStorage`: `beancount-plugin.display.colorMode` (`light` or `dark`) and
  `beancount-plugin.display.highContrast` (`true` or `false`). If the storage is blocked, the
  choice stays until the page closes.
- **Forced colors:** with the system setting `forced-colors`, the toggle says "Hohen Kontrast
  ausschalten", and a click does not change the display. The rule is in the row "Display modes"
  of [`components.md`](../../dev/design-standard/components.md).
- **Charts:** `ChartStyles` (`src/chart/ChartStyles.tsx`) puts the text of
  `theme_only_light.css` or `theme_only_dark.css` of `@elastic/charts` into one style element. The
  tooltip, the legend and the annotation markers of a chart get their colors from this file.
  `TimeChart` and `Sparkline` select `LIGHT_THEME` or `DARK_THEME` for the drawing.

Rules for a component:

1. Read the active modes from `useEuiTheme()`: `colorMode` (`LIGHT` or `DARK`) and
   `highContrastMode` (`false`, `preferred` or `forced`).
2. Apply PG-14 of [`pages.md`](../../dev/design-standard/pages.md) to each new or changed view.
3. `src/list/statusContrast.test.tsx` computes the contrast of the status dot and of the status
   badge in each of the four display modes (HS-9). Add each new status color to it.

The unit tests of a component render in the light mode (`src/test/renderWithEui.tsx`). A test of
the modes renders in `DisplayProvider`, as `src/frame/display.test.tsx` does.

## Add a list for a new data type

A list is a configuration of `ListPage` or `ListTable` (PT-10). Do not write a new table
component. Examples: `src/demo/buchungen.ts` and `src/demo/regeln.ts`.

1. Write the type of one item. Give it a field with a unique id.
2. Write a `ListConfig` object for the type (`src/list/types.ts`):
   1. `title`, an optional `description` of one sentence (PG-1), and `itemId`.
   2. `texts`: singular and plural for the count line, the accessible name of the search field
      (`searchPlaceholder`), and the two empty states (ST-1, ST-2). The plural also names the
      skeleton, "Buchungen werden geladen" (ST-4), and the title of the syntax reference,
      "Suchsyntax der Buchungen". The placeholder of the search field is the first example of the
      syntax reference (H-20b).
   3. `columns`: one entry for each field with a column type. The comment of `ColumnType` in
      `src/list/types.ts` lists the types and their formats. Give `widthEm` to `text` and
      `tags` columns. Such a column is at most 2 × `widthEm` wide, and its text is cut after
      4 lines (PG-5, PG-6). Give `maxWidthEm` for a different limit. Give `ariaLabel` and
      `ariaDescription` to a `sparkline` column (D-31, D-33). Set `visible: false` for a
      column that "Spalten auswählen" shows on request. An `amount` or `number` cell with the value
      `null` is empty. Give `help` to a column that needs an explanation: the title gets a question-mark
      icon with a tooltip (PG-5, H-4 to H-6). Give `tooltip` to a `text` column whose cell shows a
      short text: the tooltip of each cell shows the full text (F-12). The search syntax takes its field names
      from the columns: the title "Empfänger" gives the field `empfänger` (H-28). A `text`,
      `status`, `tags`, `number`, `amount`, `wholeAmount`, `signedAmount`, `date` or `month`
      column is a field, also when it is hidden. A
      list needs no other configuration for the search syntax. Give each column its own title:
      of two columns with the same title, only the first is a field.
   4. `searchFields`, `filters` and `status` (each status value with a text and a severity, HS-0 to
      HS-5). Give a warning status a `tooltip` that tells where the user repairs the object (HS-3).
      When the text depends on the item, give `status.tooltip`: a function of the item.
      A value of the status field without a status value shows as plain text. A word without a
      field searches the `searchFields`. A filter button writes the clause of its field into the
      search text. A filter without a column is a field with the name of its `label`. The search
      reads the text of a status, not its value.
      Give a filter `hiddenValues` for the values that the list does not show at first, for
      example the type "Konto eröffnet" in a list of entries (spec #133, Q5). An item with such a
      value shows when the search text has a clause of the field of the filter. Until then, the
      count line and the search do not have these items. If each item has such a value, the list
      shows all items.
   5. `defaultSort`: transactions by date, the newest first (PG-9). The comment of `defaultSort`
      in `src/list/types.ts` tells where an item without a value stands.
   6. `rowActions`: verb and noun for each label (CR-2). The first 2 actions show in the row; more
      go into "…" (PG-10).
   7. `bulkActions` for the selected rows (TB-4). Without bulk actions, the table has no check
      boxes.
   8. `headerActions`: `empty`, `secondary` and one `primary` (CR-8, S-9, BU-4).
   9. `expandedRow`: optional. It gives each row the button "Zeile aufklappen" and returns the
      content of the expanded row.
3. For a change that the book can undo, return `{ message, undo }` from the action: the toast shows
   "Rückgängig machen" (FL-1, ST-6). For an action that cannot be undone, add `confirm` with a
   question as title, one sentence with the consequence and the label of the danger button
   (FL-2, FL-3).
4. Add `metrics` only if a metric answers the primary goal of the page (B-1). Give 4 metrics at
   maximum (BU-5). Write the reason in the plan.
5. Put `ListPage` into `AppFrame`. Inside a tab, use `ListTable`. A list without items is a
   fully empty page: `ListPage` shows only `EuiPageTemplate.EmptyPrompt` with the texts of
   `firstUse`, without the page header (ST-3, PG-1, spec #136 R9). A callout for the whole list
   goes into the prop `callout`: it stands between the page header and the list (spec #136 Q9).
6. For details of a row, set `linkField` and see [Use DetailFlyout](#use-detailflyout).
7. Do not set the number of rows. `ListTable` shows 25 rows and saves the choice of the user
   (CR-9, TB-7 to TB-10).

## Search text in the URL

`ListPage` and the tabs of the page "Jahresbericht" keep the search text of their table in the URL
hash, in the parameter `q` after the path of the page (PG-3,
[ADR 0009](../../dev/adr/0009-list-query-syntax.md)). Other parameters of the page stay, for
example `jahr=`:

| Hash | Meaning |
| --- | --- |
| `#konten/journal?q=betrag%3E100` | The page `#konten/journal` with the search text `betrag>100`. |
| `#konten/journal/t-014?q=status%3Aoffen` | The same page with the open row `t-014` and the search text `status:offen`. |
| `#konten/journal` | The page without a search. |
| `#bericht/unterschiede?jahr=2025&q=kategorie%3Aauto` | The tab "Unterschiede" of the year 2025 with the search text `kategorie:auto`. |
| `#bericht/prognose/zahlungen/6?q=miete` | The view "Kommende Zahlungen" of the tab "Forecast" with the search text `miete`. |
| `#bericht/unterschiede/Expenses:Auto-04/verlauf?q=notiz%3Afehlt` | The event page of the difference `Expenses:Auto-04` with the search text `notiz:fehlt` in its history table. |

- When the page opens, the search field shows the text of `?q=` and the table shows its result.
- Each change of the search text writes `q` with `history.replaceState` (`replaceHash()`). The
  browser history gets no entry for each key. An empty search text removes `q`.
  `withHashQuery(hash, text)` sets or removes `q` and keeps each other parameter.
- `ListPage` follows the `hashchange` event: a link or the "back" button of the browser sets the
  search text.
- A page that writes its own path into the hash uses `keepHashQuery(path)`, so that `q` and the
  other parameters stay. Example: `BuchungenPage` in `src/catalog/ListDemoPage.tsx`.
- The router of the catalog reads the page from `splitHashQuery(hash).path`: `splitHash()` in
  `src/catalog/Catalog.tsx`. A page gets its sub path without the part after `?`.
- The router of the app keeps the part after `?` in the sub path, because the page "Jahresbericht"
  reads `?jahr=` from it: `splitHash()` and `findPage()` in `src/app/App.tsx`. A list page
  removes this part before it reads its path. Example: `openRowId()` in
  `src/konten/JournalPage.tsx`.
- The page "Jahresbericht" has more than one table, so it does not use `ListPage`. `ReportView`
  in `src/report/ReportPage.tsx` keeps the search text of the selected tab and gives it to the
  `ListTable` of the tab with `query` and `onQueryChange`. `reportHash(tab, year, view, q)`
  writes the hash. The prop `onReplace(hash)` of `ReportPage` and `ReportView` writes the hash
  for each key; the default is `replaceHash()`. The search text stays for a change of the year,
  of the view of the year grid, of the horizon and of the open row of "Unterschiede". It drops for
  a change of the tab and of the view of "Forecast": the lists "Kommende Zahlungen" and "Variable
  Ausgaben laut Budget" have other search fields.
- The event page of a difference (`#bericht/unterschiede/<id>/verlauf`) does not get the search
  text of the list. Its history table has its own search text in `q`: `ReportView` gives it to
  `DifferenceEventPage` with `query` and `onQueryChange`.

`ListTable` alone does not read the URL: a page can have two tables. Give it `query` and
`onQueryChange` to keep its search text in a different place. Without them, `ListTable` keeps the
search text itself.

## Search on a page without ListTable

Each table of a page or a tab has the search toolbar (TB-13). A table that cannot use `ListTable`,
for example a grid with group rows, uses the toolbar of `ListTable` (`src/list/TableToolbar.tsx`):

1. Write a `SearchSchema<T>`: `texts` (`singular`, `plural`, `pluralDative`,
   `searchPlaceholder`), `columns`, `searchFields`, and the optional `filters` and `status`. A `ListConfig<T>` is a
   `SearchSchema<T>`. Give a column with a long title a short field name in `searchName`, for
   example `erwartet` for "Erwartet bis Jahresende" (H-28).
2. Call `useTableSearch({ schema, items, query, onQueryChange, onChange })`. Give `query` and
   `onQueryChange` to keep the search text in the URL hash (PG-3). `onChange` runs after each
   change of the text by the user, for example to go to page 1.
3. Render `<TableToolbar search={…} />` above the table. Give `columns` for "Spalten auswählen",
   `controls` for a control at the left of the field, `extra` for an element at the right end,
   and `openItemId` with `onCloseItem` when a row opens its details in a flyout (PT-8).
4. Show the rows of `search.matches`: the result of the last valid search (FL-9).
5. Render `<TableCount search={…} />` above a table without pages: "5 von 14 Kategorien", with
   "Ergebnis der letzten gültigen Suche" during an error.
6. Render `<EuiScreenReaderLive>{search.queryError ?? ''}</EuiScreenReaderLive>` once, outside
   of each conditional wrapper, so that a screen reader reads the error.

`tools/check_ui_standard.py` checks TB-13. The markers for a sub-table and for a table that an
open issue changes are in [TB-13](../../dev/design-standard/pages.md#toolbar-of-each-table).

The page "Budget > Übersicht" has its own toolbar from before TB-13. It uses the parts of
`ListTable` one by one (`src/budget/search.ts` and `src/budget/OverviewPage.tsx`):

- A `ListConfig`, used as a `SearchSchema`: only the columns, `searchFields`, `status` and
  `texts`. `queryFields()` gives the fields of the search from it, and `SyntaxHelp` reads it. Give a field the name of its
  column (H-28), also for a value that is a group row and not a column, for example `gruppe`.
- `useQuerySearch(text, fields)` gives `validQuery` and `queryError`. Filter the rows with
  `executeQuery(validQuery, …)`, so that the table keeps the last valid result.
- `EuiFieldSearch` in an `EuiFormRow` with `error`, then `SyntaxHelpButton`, then `SyntaxHelp`
  with the same `ListConfig`, and `EuiScreenReaderLive` with the error.
- Each filter writes one clause with `setFieldValues()`. A toggle is pressed for the options of
  `selectedOptions()`: a clause value that finds this option alone. A count of a toggle counts on
  the search without the clause of its field. Do not give `numFilters` a count of rows.
- No button "Filter zurücksetzen" in the toolbar: the clear button of the field removes each
  filter (V28). The empty state of no result has the action.

## Syntax reference of a list

The button "Suchsyntax anzeigen" (`SyntaxHelpButton`) under the search field opens `SyntaxHelp`, a
push flyout with the title "Suchsyntax der Buchungen". A list needs no configuration for it:

- The fields come from `queryFields()`, each with its type and the formats of its values.
- The examples come from `syntaxExamples()`: 3 at maximum, built from the fields and the first
  item of the list. The example of a text field and the example of a number find the first item.
- A status value with a space shows as code in quotes, for example `"über budget"`.
- The user can resize the flyout from 320 px to `SYNTAX_HELP_MAX_WIDTH` (640 px) with the mouse or
  the arrow keys. The handle has a German name (`src/i18n.ts`).
- The focus goes to the title when the flyout opens. Escape closes the flyout when the focus is in
  the flyout, on the button or on no element. The close button "Suchsyntax schließen" at the upper
  right also closes it. The flyout has no footer (V31). The focus goes back to the button.
- One flyout shows next to the list. The flyout closes when the details of a row open
  (`openItemId`). Give `onCloseItem` together with `onOpenItem`: the button closes the details
  before it opens the flyout.

## Use DetailFlyout

`DetailFlyout` (PT-8) shows the details of one row next to the list. The list stays visible and
usable (`type="push"`, H-11). Example: `BuchungenPage` in `src/catalog/ListDemoPage.tsx` and
`src/catalog/BuchungDetails.tsx`.

1. Set `linkField` in the `ListConfig`: the text column whose value is the link of the row, for
   example the payee.
2. Give `ListPage` (or `ListTable`) `onOpenItem`, `openItemId`, `onCloseItem` and `renderDetails`. `renderDetails`
   gets the function that shows a result in the toast of the page (ST-6).
3. Render `DetailFlyout` in `renderDetails` for the open row. Give it `itemId`, `title`, the date
   as `subtitle` and `onClose`.
4. Give `returnFocusTo={() => findItemLink(id)}` (`src/list/columns.tsx`), so that the focus goes
   back to the link of the row after the flyout closes (PG-12).
5. Fill `overview`: `status`, at most 3 more `keyFacts` (BU-5), `reason` with value tokens
   (`{ value }`), `fields` and `related` sections. Format each value with `src/format.ts` (F-13).
   Set `initialIsOpen` on the first related section when it has entries
   ([PT-8](../../dev/design/patterns.md#pt-8-detail-flyout-from-a-list)).
6. Give more tabs in `tabs`: 6 tabs at maximum, "Übersicht" included (BU-6). Keep the selected tab
   in the hash with `selectedTabId` and `onTabChange`, for example `#buchungen/b-60/verlauf`
   (PG-3).
7. Give one `primaryAction` with verb and noun (CR-2). It is at the right end of the footer (S-9).

The focus goes to the title when the flyout opens. Escape closes the flyout when the focus is in
the flyout or on no element. Escape in the list, for example in a filter popover, stays with the
list. Below the breakpoint `l` of EUI, the flyout covers the list, and EUI closes it on each Escape.
`DetailFlyout` calls `onClose` once for one Escape.

An open related section gets the height of its content from a CSS rule of `DetailFlyout`
(`relatedSectionClass`), not from the measurement of `EuiAccordion`. Under `StrictMode` of React 18
(`npm run dev`), EUI 124 loses this measurement and gives the content the height 0.

## Use GroupedTrendTable

`GroupedTrendTable` (PT-7) shows one row for each group, for example the expenses of each payee.
Example: `src/demo/empfaenger.ts` and `src/catalog/TrendPage.tsx`.

1. Render the app in `DisplayProvider`, as step 1 of
   [Use EventDetailPage and ThresholdChart](#use-eventdetailpage-and-thresholdchart) tells.
2. Compute the groups outside the component: a `TrendGroup` for each group with `value`, `trend`
   (12 values or fewer, the oldest first), `change` in percent and `entries`. Give `change: null`
   for a group without a value in the last period: the table shows "Neu".
3. Write a `GroupedTrendConfig`: the column titles, the column titles of the expanded row, the
   texts of `ListTable`, `trendLabel` and `trendDescription`. `trendLabel` gives the accessible
   name of each sparkline with the group and the period (D-31). `trendDescription` gives its main
   values in one sentence (D-33).
4. Tell the period of the values in the page description (D-7).
5. Do not sort the groups. The table sorts by value, the largest first (PG-9, C-7). It drops each
   group without entries and shows the empty state when no group is left (ST-1).

`Sparkline` throws an error for more than 12 values (C-19, BU-3). A `sparkline` column throws an
error without `ariaLabel` or `ariaDescription`.

## Use EventDetailPage and ThresholdChart

1. Render the app in `DisplayProvider`. It loads the CSS file of `@elastic/charts` for the active
   color mode ([Display modes](#display-modes)). Without the file, the chart stays empty.
2. Format each value of the title, the facts and the chart with `src/format.ts` before you give it
   to the page (F-13). Use `formatWholeAmount()` (F-5). The history takes typed values (step 5).
3. Give `EventDetailPage` 3 facts at maximum. The page adds the status as the fourth fact (BU-5).
   Leave out `primaryAction` when the user can do the action only in the chat (BU-4).
4. Give `tabHref` a function that puts the tab into the hash, so a reload shows the same tab
   (PG-3).
5. Give the history typed values: `period` as an ISO month ("2026-07"), `event` as text, `value`
   as a number. The table formats each value with `format.ts` (F-13). Set `valueType` to
   `signedAmount` for a difference; the default is `wholeAmount`. Give `texts` for the search
   field and the count line, and `noResults` for a search without a result (ST-2). The history
   has the search toolbar of `TableToolbar` (TB-13): the column titles are the field names (H-28),
   and a word without a field searches the event. Give `query` and `onQueryChange` to keep the
   search text in the hash (PG-3).
6. Give `ThresholdChart` a title with the measure, the unit and the period (D-7), a description
   with the main message (D-33) and a text that explains the band without color (CR-4, D-36).

## Use TimeChart

`TimeChart` (PT-12) shows each chart over time. Do not build a new chart over time with
`@elastic/charts`: write a configuration of `TimeChart`. Examples: `src/catalog/TimeChartPage.tsx`
(4 charts), `src/event/ThresholdChart.tsx` and `src/report/balanceChart.ts`.

1. Render the app in `DisplayProvider`, as step 1 of
   [Use EventDetailPage and ThresholdChart](#use-eventdetailpage-and-thresholdchart) tells.
2. Write a `title` with the measure, the unit, the period and the split (D-7), for example
   "Ausgaben in € je Monat, 2026: ausgegeben, erwartet und Budget". The axes have no title. Give a
   `description` with the main message in one or two sentences (D-33). Set `titleLevel` when the
   page needs a level other than 2 (D-32).
3. Set `unit`: `day` for one value per day (ISO date "2026-11-18"), `month` for one value per
   month ("2026-11").
4. Give one entry in `series` for each series. A series without `type` is a line (C-4):
   - Set `type: 'bar'` only with a reason in a code comment, for example stacked parts (C-5).
   - For a budget or a plan, set `type: 'dashedLine'` and `tone: 'neutral'`. `TimeChart` draws it
     as a step line on top of the other series (D-23).
   - For a value and its average, give both the same `hue`. Set `tone: 'light'` on the value and
     `tone: 'dark'` on the average (D-23).
   - For projected values, set `projected` with the first projected date and a name for the
     legend, for example "Erwartet bis Monatsende" (D-37).
   - Give 5 series at maximum (BU-1). Each series gets its own hue: one of the 5 hues of the
     chart theme, in the order of the series. Set `hue` (0 to 4) only when 2 series need the
     same hue.
5. Optional: give `bands` (`above` or `below` a threshold, from a date), `referenceLines` (at a
   value or at a date) and `markers` (date, icon, label, optional count as text). Give each one a
   text label (D-36). The text line under the chart shows the label of each band. If you give an
   `explanation`, it replaces the band labels: name each band in it (CR-4). If two date lines
   are near, set `labelAlign: 'end'` on the first line and `labelAlign: 'start'` on the second
   line, so that the labels do not overlap.
6. Optional: give `subtitle` and a `link` with verb and noun, for example "Verlauf ansehen"
   (D-6a, CR-2). Give `control` for a control that applies only to this chart, for example the
   `EuiButtonGroup` of its period (FL-8). Write the selected period into the title (D-7).
7. Format each text with `src/format.ts` before you give it to the chart (F-13). The value axis
   uses `formatAxisAmount()` ("12 Tsd. €") and the tooltip uses `formatWholeAmount()` (F-5). Give
   `valueFormat` only for a different axis format.
8. Set `panel={false}` only when the page already puts the chart into a panel, for example
   `EventDetailPage`.

`TimeChart` sets these parts itself:

- **Colors.** `seriesColor()` gives each series its hue in its tone and changes it until it has
  a contrast of 3:1 on the panel, in each display mode (PG-12, D-20). The palette of the chart
  theme has pairs of a strong and a light color of one hue. `seriesHues()` takes only the strong
  colors, so 2 series do not look like 2 steps of one value. `TimeChart.test.tsx` computes the
  contrast of each hue and tone in the 4 display modes.
- **Months and years on the time axis.** The axis has one level with the short month names of
  `src/format.ts` ("Jän.", F-9). With `unit: 'day'`, `dayAxisTicks()` asks for one tick for each
  month over about 2 months or more; a shorter period shows the days with `formatShortDate()`
  ("08.11."). When the values cover more than one calendar year, `yearMarks()` adds the second
  level for both units: a darker line at the first value of each year and the year under the
  labels of the first level (D-12, D-12a). A first year with fewer than 3 months has no label
  of its own: the title names the first month. The library cannot draw this level itself: its
  axis with two levels ignores the tick format and writes "Jul", not "Juli".
- **Rollover.** The tooltip shows the date and each series at that date, in the order of the
  legend, without a crosshair line or band (D-38). Do not add a `Tooltip`. The props are in
  [`implementation.md`](../../dev/design-standard/implementation.md#props-of-the-charts-over-time).

The legend comes from `TimeChart`, not from `@elastic/charts`. It shows the line style and the
texture of each entry, so a projected part differs from its series without color (CR-4). The
legend of the library stays at the right side in React `StrictMode` (`npm run dev`).

`TimeChart` mounts its chart again when its set of specs changes: a series, a projected part, a
band, a reference line or a marker. Without that, a new series under React `StrictMode` leaves the
plot empty: the second run of the effects of a new spec makes `@elastic/charts` drop the other
specs. A change of the values only keeps the chart. So give each series an `id` that stays the
same while the series stays.

## Use MonthGrid

`MonthGrid` (PT-13) shows rows × the 12 months of one year, with year columns. Use it for a grid
of categories × months. Use `ListTable` for each other list. Example: `src/report/monthGrid.ts`
writes the configuration of the page "Jahresbericht", and `src/report/YearGridTab.tsx` renders it.

1. Write a `MonthGridConfig` object. Give a `title` with the measure, the unit and the period. It
   is the caption of the table for a screen reader.
2. Give the `groups` in their order. A group with a `name` shows a group row with the sums of its
   rows. A group without a `name` shows only its rows. Sort the rows yourself: the grid keeps the
   order of the configuration (PG-9).
3. Give each row 12 cells in `months` and one value for each entry of `yearColumns` in `years`.
   A cell with the value `null` is empty. The grid computes the sums of the group rows and of the
   footer row.
4. Set `monthFormat` and the `format` of each year column: `amount` for whole euros, `signed` for
   a difference with its sign (F-4, F-5).
5. Optional: set `overBudget` or `note` on a month cell. The grid shows an icon with the text of
   `texts.overBudget` or `texts.withNote`. The note is the tooltip of its icon (A-2, CR-4).
6. Set `runningMonth` to mark the column of the running month. Give `texts.runningMonth` for a
   screen reader and `texts.explanation` for the text line under the grid (CR-4).
7. Give all `texts`: the nouns of the count line, the name of the footer row and the empty state.
   Optional: `texts.terms` adds one link at the upper right that opens a popover with a definition
   list (H-25 to H-27).
8. Optional: give `controls`, for example a button group that selects the values. Keep the
   selected view in the hash (PG-3).
9. Give `search` for the search toolbar of each table of a page or a tab (TB-13). Give
   `search.label`, the name of the search field ("Kategorien durchsuchen"), and
   `search.noResults`, the empty state when no row matches ("Keine Kategorie gefunden"). Give
   `search.query` and `search.onQueryChange` to keep the search text in the hash (PG-3); without
   them, the grid keeps it. `GRID_SEARCH_TEXTS` in `src/report/monthGrid.ts` has the texts of the
   categories. Give a `searchName` to a year column with a
   long title, for example `erwartet` for "Erwartet bis Jahresende" (H-28). With `search`,
   `controls` must be one React element: the toolbar shows it at the left of the search field.
10. Give `MonthGrid` (or `YearGridTab`) the prop `emptyTitleLevel` when the heading above the
    grid is not the `h1` of the page or a tab label. The title of the empty state is one level
    under that heading, for example `3` under a panel title `h2` (PG-18, PG-21). The default is
    `2`, the first heading in a tab (PG-20).

The grid shows all rows on one page and has no pagination (PG-13). It scrolls horizontally in its
panel, and the first column stays visible. During a search, it shows the matching rows, the group
rows of these rows and their sums ([PT-13](../../dev/design/patterns.md#pt-13-year-grid)).

## Use TreeTable

`TreeTable` (PT-17) shows a tree of rows with one amount for each row. Use it for a hierarchy
with amounts, for example the chart of accounts. Use `MonthGrid` for categories × months and
`ListTable` for each other list. Example: `src/catalog/TreeTablePage.tsx` renders the demo
accounts of `src/demo/kontenbaum.tsx`.

1. Give the `rows` of the first level in their order. A row has an `id` that is unique in the
   tree, a `name` (F-12) and optional `children`. A row with children gets an arrow button.
2. Give each row its `amount` in euro. The tree formats it with `formatAmount()` (F-13). Omit the
   amount for an empty cell, for example a group without a sum (PG-23). The tree computes no sum:
   give a parent the sum of the rows below it.
3. Optional: give `amountNote` for a second line under the amount, for example
   `formatUnits(12, 'FONDS')` (F-6). Give `badge` for a status text after the name (PG-11).
4. Optional: give `token`, for example `<AccountToken type="asset" />`. `AccountToken` has the
   props `inUnits` and `closed`. Do not write a second mapping of the account types.
5. Give all `texts`: the accessible name of the tree, the titles of the two columns, the count
   line (TB-2), the names of the arrow button ("Bank zuklappen", "Bank aufklappen", A-11) and the
   empty state. Optional: `explanation` tells under the tree which amount a row shows (F-11).
6. Give `selectedId` and `rowHref`. The name of a row is a link to its address, and a click on
   the row or the Enter key opens that address. Keep the selected row in the hash (PG-3).
   Optional: `onSelect` runs for each selection.

The tree has one tab stop. The arrow keys, Home and End move the focus between the rows, and the
right and the left arrow open and close a parent (N-5). The tree shows all rows on one page
(PG-13). All parents are open at first, and the tree opens the rows above the selected row.

The accessible name of a row header is its token, its name and its badge: "Vermögen Altes
Sparbuch Geschlossen". The arrow button is not in that name: the row has `aria-expanded`. When the
user closes a row above the selected row, the closed row gets the line of the selection, but not
`aria-current` (CR-4). In the
dark mode, `AccountToken` uses the `dark` fill of `EuiToken`: the `light` fill gives the icon less
than 3:1 against the row (PG-12).

## Use GroupedPeriodTable

`GroupedPeriodTable` (PT-16) shows rows by group with one set of amount columns for a period. Use
it for the categories of a period by category group. Use `MonthGrid` for a grid with one column
for each month. Example: `src/budget/overview.ts` writes the two configurations of the page
"Übersicht", and `src/budget/OverviewPage.tsx` renders them.

1. Write a `GroupedPeriodTableConfig` object. Give a `title` with the content and the period. It
   is the caption of the table for a screen reader.
2. Give the `columns`: each one has a `name` and a `format`. `amount` shows whole euros, `signed`
   shows a difference with its sign (F-4, F-5). A remaining amount uses `amount`: it has no "+".
3. Give the `groups` in their order. A group has its `rows` and its `sums`, one value for each
   column. Compute the sums yourself from the rounded rows (F-5): the table does not add them.
   Sort the rows yourself (PG-9).
4. Give each row a `name` and its `values`. Optional: `nameTooltip` shows the account of a
   category as a tooltip of the name (F-12).
5. Optional: set `statusColumn` to `show` and give `status` with the column title and one
   `StatusValue` for each value. Give each row its `status`. A warning status has an `icon` and a
   `tooltip` that tells the next step (CR-4, HS-3).
6. Optional: give a group a `warning` with a label and a tooltip, for example the count of its
   rows over the budget (E-20).
7. Optional: give a `footer` with a name and the sums of all rows (PG-8).
8. Give `texts.collapseGroup` and `texts.expandGroup`: the labels of the button of a group row
   (A-12).
9. Keep the collapsed groups in the page: give `collapsed` and `onToggleGroup`.

To align the columns of two tables, give both tables the same number of columns. Set
`statusColumn` to `space` in the table that has no status: it keeps an empty column of the same
width.

The table shows all rows on one page and has no pagination (PG-13). It scrolls horizontally in its
panel, and the first column stays visible.

## Use PeriodControl

`PeriodControl` (FL-8, PT-16) selects a period of whole months. Use it in the page header of a page
whose amounts are amounts of a month. Example: `src/budget/OverviewPage.tsx`.

1. Keep the period in the hash of the page (PG-3). Read it with `parsePeriod(subPath, fallback,
   last)` and write it with `periodQuery(period, subPath)` from `src/budget/period.ts`.
2. Give `ranges`: an array of `PeriodRange` with an `id`, a German `label` and a `period`. A page of
   the actual state uses `actualRanges(running)`. A forecast gives its own ranges, for example
   "Bis Planende (Juni 2028)".
3. Give `first` and `last`: the first and the last month that the month fields offer. A period
   before `first` stays in the fields.
4. Give `period` and `onChange`. `onChange` gets the new period after a range or a month field.
5. Put the control into `rightSideItems` of `EuiPageTemplate.Header`.

The control does the rest. The selected range has a check icon (CR-4). With more than 12 months,
each month field has two selects: the month and the year. After a range, the focus goes back to
the button. After a change of a field, the focus stays in that field (PG-12).

## Use MetricGrid

`MetricGrid` (PT-19, [ADR 0135](../../dev/adr/0135-key-figures-page.md)) shows one row of metric
cards with the heading of the row. Put it below the chart of an overview page, never as the first
element (AP-1). Example: `src/kennzahlen/KennzahlenPage.tsx`.

1. Give `heading`: it names the period of the row, for example "Kennzahlen Jänner–Dezember 2026".
2. Give `description`: the main message of the row for screen readers (D-33).
3. Give `cards`: an array of `MetricCard`, 4 at maximum (BU-5). Build them in the model of the
   page, without an EUI component. Examples: `periodCards()`, `monthCards()` and `outlookCards()` in
   `src/kennzahlen/keyFigures.ts`.
   - `value`: a number with `format`, a function of `src/format.ts` (default
     `formatMetricAmount`). NaN shows "k. A." (C-30). A text shows as it is.
   - `subtitle`: what the value is exactly (C-22, C-31a).
   - `extra`: a second fact, for example `{ label: 'Sparquote', value: '23 %' }`. `icon` is the
     arrow of a negative value (C-26). It shows before the text of the extra. Give `status`
     (a severity of `src/list/types.ts`, not `unknown`) only for a comparison with a budget or a
     target (C-26a): the extra is then a status badge in the badge color of `SEVERITY_BADGE_COLOR`
     (HS-9) and `icon` in it, for example `{ value: 'Über Budget', status: 'warning', icon: '⚠︎' }`.
   - `trend` and `trendDescription`: the values of the complete months and a text that names
     them (C-27a, D-33).
   - `progress`: `{ max }` for a progress bar from 0 to `max` below the value, for example the
     progress to the goal of a plan in percent. Only with a finite number value, not with `trend`:
     the metric chart has one or the other. Example: `outlookCards()`.
   - `href`: the hash of the page that explains the value. Only a card with `href` is a button
     (PG-12).
4. Give `onNavigate` for a test. The default sets `location.hash`.

The component does the rest: the heading as an `h2` with the spacers of V10, 4 columns from the
breakpoint `xl` and 2 below (C-29), a chart of 140 px in its own panel for each card, and the
arrow icon of a card with a target.

## Use Chat

`Chat` (PT-14) shows a chat between the end user and Claude in a page. The page has no model: a
message is a task that Claude runs in the Claude desktop app
([ADR 0013](../../dev/adr/0013-plan-from-a-chat-with-claude.md)). Example:
`src/plan/PlanPages.tsx`. The catalog page `#chat` shows the 4 states.

1. Put the chat into `ChatPanel`. It is the panel with the title "Chat mit Claude". Put the panel
   at the top of the page content, not into a flyout (B-3).
2. Give `Chat` the `messages`, the oldest first. A message has `author` (`du` or `claude`), `time`
   (an ISO date with a time and a time zone), `text` and, for a question of Claude, `answers`.
   The chat shows the answers as a numbered list (V-16).
3. Give the `state` of the task. `CHAT_STATES` has the text and the level of each state (HS-11):

   | `state` | Badge | The list of messages shows at its end |
   | --- | --- | --- |
   | `waiting` | "Wartet auf Claude" | A clock and "Claude hat noch nicht geantwortet" |
   | `answering` | "Claude antwortet" | A spinner and "Claude antwortet…" |
   | `question` | "Claude fragt" | The question of Claude |
   | `result` | "Vorschlag liegt vor" | The answer of Claude |

4. Show `ChatStateBadge` with the same state in the page header (PG-11).
5. Give `label`, the accessible name of the list of messages, and `inputLabel`, the accessible
   name of the area below the handle.
6. Put the field and the send action into the children of `Chat`. They show in the subdued area
   below the handle. Each send action is a text button (CR-2).
7. Give `onAnswer` to let the end user answer a question with a button. While the state is
   `question`, the last message then has one button for each of its answers: "Antwort 1 senden"
   (V-17). `onAnswer` gets the text of the answer without "(empfohlen)". `isAnswerDisabled`
   makes the buttons not available, for example while a message is sent.
8. For a start state without messages, put `ChatPanel.Intro` with one sentence into `ChatPanel`,
   without `Chat`. Put the first field and its button into `ChatPanel.Input` below it, with a
   `label` as its accessible name. It is the same subdued area, without a handle.

The messages, the handle and the input area have a fixed height together: `CHAT_HEIGHT`, 520 px.
The list of messages scrolls inside its part and shows its end after each new message. The
keyboard reaches the list, the handle and the input area. The arrow keys move the handle (PG-12).
The chat shows a whole message. It does not stream text (D-3).

## The pages of "Plan"

`src/plan/PlanPages.tsx` has the pages of the section "Plan" that show a draft of a plan (spec
#134, [PT-14](../../dev/design/patterns.md#pt-14-chat-with-claude-in-a-page)). `appPages` maps
`#plan` to `PlanPages`.

| Hash | Page |
| --- | --- |
| `#plan/neu` | "Neuer Plan": the page header and `NewPlanChat`: one sentence, the combo box "Beispiel (optional)", the text area "Ziel" with the limit of the plan, and "Plan erstellen". |
| `#plan/entwurf/<id>` | The page of one draft: its name and `ChatStateBadge` in the page header, `DraftChat` with the messages of the draft and the input of its state, and below the chat `ProposalView` for a draft with a proposal, or the empty state "Noch kein Vorschlag". A hash without a draft shows "Entwurf nicht gefunden" with the action "Plan erstellen" (PG-15). |
| `#plan/entwurf/<id>?ansicht=<tab>&jahr=<year>` | The same page with a tab of the results (`monate`, `konten`) and a year of the tab "Kategorien und Monate" (PG-3). The first tab and the first year of the plan have no part in the hash. `draftViewHash()` writes the hash, `parseDraftView()` reads it. |
| `#plan/aktiv` | "Aktiver Plan": the page header with the period of the plan and "Freigabe rückgängig machen", and `ProposalView` of the approved plan with the noun "Plan". Without an active plan: only the empty state "Kein Plan aktiv" with "Plan erstellen" (ST-1 to ST-3). |
| `#plan/aktiv?ansicht=<tab>&jahr=<year>` | The same page with a tab and a year, as for a draft. `viewHash()` writes the hash. |

- The pages read the drafts with `useWorkingData('planDrafts', loadDrafts)`. They show a new
  message without a reload ([Data of the book](#data-of-the-book)).
- `DRAFT_STATES` maps the state of a draft (`wartet`, `rechnet`, `frage`, `vorschlag`) to the
  state of `Chat`.
- `menuWithDrafts()` adds one link for each draft to the side menu, between "Neuer Plan" and
  "Aktiver Plan". `App.tsx` calls it. `resolveHash(hash, menu)` finds the link of the open draft.
- A draft with a proposal shows its results below the chat (`ProposalView`), in this order:
  1. A warning callout directly under the page header, when the goal is not reachable (E-20).
     `notReachable()` gives its text with the wanted month and the earliest month.
  2. The panel "Vorschlag" with the facts of `proposalFacts()`.
  3. The chart of the debts: `debtChart()` gives the `TimeChart` configuration. A proposal
     without `debts` has no chart.
  4. 3 tabs. "Übersicht": `overview()` gives 2 tables, "Einnahmen" and "Ausgaben", with the usual
     month, the budget and the first month of the plan. "Kategorien und Monate": `planGrid()`
     gives the `MonthGrid` configuration of one year. "Konten und Schulden": `accountRows()` and
     `debtRows()`.
- The chart and the facts come from the proposal of the draft. The tabs also need the numbers
  of today: `usualMonth()`, `debts()`, `accountBalances()` and `reportBook()` of the data layer,
  each with `useBookData()`. The report gives the label, the group and the budget of a category.
  When one of them does not load, the tab shows an error banner and the chart stays (E-16).
- Each amount of the results is in whole euros, because the chart shows whole euros (F-5).
- The demo source has 2 drafts with a proposal: `#plan/entwurf/schulden-24` (24 months) and
  `#plan/entwurf/schulden-3` (a goal that is not reachable). `src/demo/plan.ts` calculates them
  from the demo household.
- `isPlanPath()` tells which sub paths of `#plan` are a page. Each other hash of the section
  shows "Seite nicht gefunden".
- The page of a draft with a proposal in the state `vorschlag` has "Plan freigeben" in the page header. `PlanActions.tsx`
  has the actions of a plan: `useApprove()` calls `approvePlan()`, opens `#plan/aktiv` and
  shows the toast "Plan freigegeben" with "Rückgängig machen" (FL-1). `useUndoApproval()` calls
  `revert()` with the commit of the active plan. `DeleteDraftButton` asks with `EuiConfirmModal`
  first; the focus is on "Abbrechen" (CR-11). A write that fails shows `WriteFailed`, an error
  banner with the command for the chat (E-16).
- `src/app/AppToast.tsx` has the one toast list of the app: `useAppToast()` shows a toast for
  10 seconds. A reload of the page shows no old toast (ST-7).

`src/plan/PlanChat.tsx` has the input of the chat. Each message of the end user is one call of
`DataSource.sendMessage()` through `useBookWrite()`: the tool
[`request_claude_task`](../../docs/reference/mcp-tools.md#request_claude_task) stores it.

| State of the draft | Input area |
| --- | --- |
| No draft ("Neuer Plan") | The examples, the text area "Ziel" and "Plan erstellen". The button stores the goal, calls `openClaudeChat()` with the prompt of the task and opens the page of the new draft. |
| `wartet` | "Claude antwortet in der Claude-App", "Nachricht kopieren" and "Chat öffnen". The link has the prompt of the newest open task of the draft, from `DataSource.claudeTasks()`. A draft without an open task shows the field "Nachricht". |
| `rechnet` | One sentence. No field. |
| `frage` | One button for each answer of the question, the text area "Antwort" and "Antwort senden". |
| `vorschlag` | The text area "Nachricht" and "Nachricht senden". The button has no fill when `hasPrimaryAction` is true: "Plan freigeben" is then the primary action of the page (S-9). |

- A write that fails keeps the text of the field. A server that does not answer shows the error
  banner of the app. Each other error shows the error banner "Die Nachricht ist nicht
  gespeichert" above the chat (E-16).
- The link to the Claude desktop app is shorter than `CLAUDE_LINK_LIMIT`, 14,000 characters: the
  app cuts a longer text (REF-M3). The prompt names the draft and the command, not the message.
- No test opens the Claude desktop app. The developer checks the link by hand (spec #134,
  "Checks that only the developer can do").

## Add a component

1. Read the EUI page of each component that you use (CR-15, IM-1). The pages are in these tables:
   - section 21 of [`components.md`](../../dev/design-standard/components.md),
   - section 22 of [`components-charts.md`](../../dev/design-standard/components-charts.md) for a chart,
   - section 23 of [`components-chat.md`](../../dev/design-standard/components-chat.md) for a chat.
2. Start the file with a comment that names the EUI pages and the rules that it applies.
3. Import only React, `@elastic/eui` and `@elastic/charts`. Do not import an app framework.
4. Format each value with a function of `src/format.ts`. Do not format inside a component (F-13).
5. Use only theme tokens for colors, fonts and spacing (AP-15, B-7). Use the props and the
   utility classes of EUI, not custom CSS (IM-2, CR-16).
6. Add the EUI tokens that the component renders to `src/i18n.ts`. The tokens are in
   `node_modules/@elastic/eui/i18ntokens.json`.
7. Add a test next to the file: `<Name>.test.tsx`.
8. Add a page to `src/catalog/`, its hash to `catalogPages` in `src/catalog/Catalog.tsx` and its
   link to `src/demo/menu.ts`.
9. Run `python3 tools/check_ui_standard.py <files>` and `tools/check.sh`.
