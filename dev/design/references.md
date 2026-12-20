# Reference catalog

Results of earlier research: what other products do for the tasks of this plugin. Each entry has
its source and the date when it was read. Write only facts from a source that you read. The
workflow adds new entries in step 3 (`.claude/skills/feature-design/research.md`).

The products in this catalog are examples. They are not the fixed sources of the workflow and not
a model to copy. Each run selects the sources for its request.

The Beancount ecosystem (Fava budgets, beanahead, beanhub-import, fava-dashboards and more) is in
`docs/research/plan-forecast-variance.md` on branch `feature/plan-forecast`.

## Actual Budget

Source: the documentation source in `github.com/actualbudget/docs` (folder `docs/`), the same text
as `actualbudget.org/docs`. Read 2026-12-07, REF-A7 read 2026-12-09.

- **REF-A1 Envelope budget** (`getting-started/envelope-budgeting.md`). Each category is an
  envelope. All income goes to categories until "To Budget" is 0 (zero-sum budgeting). Overspending
  is covered by moving money from a different category. Initial values: the average of the last 3
  to 6 months of statements. "Hold for next month" supports the month-ahead method.
- **REF-A2 Tracking budget** (`getting-started/tracking-budget.md`). Plan against actual without
  rollover. The month header shows budgeted and actual income and expenses and "Projected
  Savings"; after the month: "Saved" or "Overspent". Small pie charts show the progress: green
  incomplete, green complete, red when overspent. "Rollover Overspending" carries an overspent
  category into the next month. The closest model to plan against actual in this plugin.
- **REF-A3 Import** (`transactions/importing.md`). Formats QIF, OFX, QFX and CSV. For CSV: one
  select field for each target field ("Choose field…" leaves it blank), the interpreted date in
  green, a date format and a delimiter to select, the options "Flip amount", "Split amount into
  separate inflow/outflow columns" and "Add Multiplier". Duplicates: first the ID of OFX/QFX, then
  the same date range, the same amount and a similar payee. The imported transaction wins and sets
  the date of a matched manual entry.
- **REF-A4 Schedules** (`schedules.md`). One-time or recurring, several days in a month, "Last"
  day, every n months or years. "Move schedule" before or after a weekend; no holidays. Amount
  exact, "is approximately" (±7.5 %) or a range; "~" in the list marks an approximate amount. A
  transaction matches when its date is within 2 days of the scheduled date. "Change upcoming
  length": 1 day, 1 week, 2 weeks, 1 month, end of the current month, custom. "Find schedules"
  proposes schedules from recurring transactions with the same payee. "Skip Scheduled Date".
  "Edit as rule" connects a schedule to a rule.
- **REF-A5 Reconciliation** (`accounts/reconciliation.md`). The user enters the balance of the
  bank. The tool shows the difference to the cleared balance until it is 0, then locks the cleared
  transactions. "Create reconciliation transaction" books a difference, for example a new value of
  an asset.
- **REF-A6 Rules** (`budgeting/rules/index.md`). Conditions (is, contains, matches, one of; on
  imported payee, payee, account, category, date, notes, amount, inflow, outflow) and actions.
  Stages `pre`, `default`, `post`; automatic ranking from general to specific. Actual creates
  rules from the behavior of the user: rename a payee, categorize a transaction. The rule editor
  shows the transactions that match now, with "Apply actions".

- **REF-A7 Demo budget** (`actualbudget.org/docs/getting-started/roadmap-for-new-users`, read
  2026-12-09). The roadmap for new users sends a person who wants to try Actual without work or
  installation to the demo.

- **REF-A8 Budget automation and goal templates**
  (`actualbudget.org/docs/experimental/budget-automation`,
  `actualbudget.org/docs/experimental/goal-templates`, read 2026-12-13). Experimental. A rule of
  a category (for example `#template 10000 by 2025-12`) is separate from the budgeted amount.
  "Apply budget template" fills only categories with 0.00. "Overwrite with budget template"
  replaces amounts. A "save by date" rule computes the monthly amount again after each change.
- **REF-A9 Budget table and range reports** (`github.com/actualbudget/actual`, folders
  `packages/docs/docs/` and `packages/desktop-client/src/components/reports/`, read 2026-12-13).
  The budget table has the columns "Budgeted", "Spent" and "Balance" for each month. The screen
  width limits the number of months. An arrow at the group name collapses a group. "Add group" is
  at the end of the table. Only one income group exists. The user edits "Budgeted" in the cell.
  Reports select whole months by default, with presets such as "Last 6 months" and "Year to
  date". The experimental budget analysis report compares budgeted and spent over a start month
  and an end month. An account has no kind: only on-budget or off-budget.
- **REF-A10 Settings, rules list, schedules list** (`github.com/actualbudget/actual`, branch
  `master`: `packages/docs/docs/settings/index.md`, `packages/docs/docs/schedules.md`,
  `packages/desktop-client/src/components/settings/`, `.../rules/`, `.../schedules/`,
  `packages/loot-core/src/shared/schedules.ts`, read 2026-12-13; the repository
  `actualbudget/docs` is old). Settings: editable groups, a read-only block "About", and the
  read-only "Budget ID" under "Advanced". The sidebar shows Schedules; Rules are in the Settings
  navigation by default. Rules list: columns "Stage" and "Rule" (conditions, an arrow icon,
  actions), the text "Rules are always run in the order that you see them.", an automatic order.
  Schedules list: Name, Payee, Account, Next date, Status, Amount, Recurring. 6 statuses:
  `completed`, `paid`, `due` (today), `upcoming` (inside the upcoming length, default 7 days),
  `missed`, `scheduled`.
- **REF-A11 Accounts** (`actualbudget.org/docs/tour/user-interface/`, `/docs/accounts/`,
  `/docs/tour/accounts/`, read 2026-12-13). The sidebar lists the accounts with their balances
  under "On budget", "Off budget" and "Closed Accounts". The account page has the balance under
  the name, a filter, one search over all fields and a running balance toggle.

## YNAB

Read 2026-12-07.

- **REF-Y1 File-based import**
  (`support.ynab.com/en_us/file-based-import-a-guide-Bkj4Sszyo`). CSV is the recommended format.
  The preview maps each column to Date, Payee, Memo, Outflow or Inflow, with a select field to
  correct it. Options: "Swap Inflow and Outflow", "Import Memos", "Swap Payee and Memo", "No header
  row". A single amount column is selected for both Inflow and Outflow. Skipped transactions show
  above the options, with the reason. Only the transactions that the user confirms in the preview
  are saved. The preview shows the payee as the file has it; the clean-up comes after the import.
- **REF-Y2 Approve and reject**
  (`support.ynab.com/en_us/approving-and-matching-transactions-a-guide-ByYNZaQ1i`). Imported
  transactions wait for "Approve". "Reject" is possible only before the approval. Card mode on
  mobile: swipe to approve or to "Skip for Now", then "Revisit Skipped Transactions".
- **REF-Y3 Matching** (same page and REF-Y1). An imported transaction matches a manual one when
  the amount is the same and the dates are within 10 days. A match is approved automatically. The
  amount of the bank wins; date, payee and memo of the user stay. "Unmatch" and "Match details".
  Same date and same amount: the import skips it. A deleted imported transaction never imports
  again.
- **REF-Y4 Reconcile** (`support.ynab.com/en_us/reconciling-accounts-a-guide-BJFE3fHys`). Button
  "Reconcile"; reconciled transactions get a green lock. Afterwards, the import ignores
  transactions more than 3 days before the last reconciled transaction.
- **REF-Y5 Scheduled transactions**
  (`support.ynab.com/en_us/scheduled-transactions-a-guide-BygrAIFA9`). Entered in the account
  register with a repeat frequency. When it is entered, it is "uncleared"; an import matches and
  approves it.
- **REF-Y6 Linked account statuses**
  (`support.ynab.com/en_us/linked-account-statuses-an-overview-HJdL52Qyo`). Status icons in two
  groups: statuses that need an action, and statuses that only inform. A banner in the account
  register shows the status and, if possible, the action.
- **REF-Y7 Apple import**
  (`www.ynab.com/whats-new/effortlessly-import-your-apple-transactions-with-ynab`, 5 March 2024).
  Direct import of Apple Card, Apple Cash and Savings with Apple Card on iOS 17.4 and later. The
  transactions appear almost at once, ready to categorize. A release note; no rules for the UI.
- **REF-Y8 Targets** (`support.ynab.com/en_us/getting-started-with-targets-ryAEP08xC`, read
  2026-12-13). A target sets the amount to assign to a category. Cadences: weekly, monthly,
  yearly, custom. A dated target divides the amount over the months that remain: 600 by next
  year gives 50 for each month. Status: on track (green), needs attention (yellow).
- **REF-Y9 Debt targets and loan simulator**
  (`support.ynab.com/en_us/paired-targets-BJJI8rdC5`,
  `support.ynab.com/en_us/loan-accounts-a-guide-HkNSkPHJi`, read 2026-12-13). A credit card has
  "Pay Specific Amount Each Month" or "Pay off Balance by Date". The loan simulator gives the
  payoff date from a payment and the payment from a payoff date. A loan account needs the
  balance, the interest rate and the minimum payment.
- **REF-Y10 Cost to Be Me**
  (`support.ynab.com/en_us/plan-and-adjust-with-edit-plan-and-cost-to-be-me-ByR7vpqPyx`, read
  2026-12-13). The total of all targets of the month shows against an expected income that the
  user enters. It changes with the targets, not with spending.
- **REF-Y11 Automatic first plan**
  (`support.ynab.com/en_us/does-ynab-create-targets-automatically-HJ4k1nBWfg`, read 2026-12-13).
  The mobile onboarding reads 90 days of spending and creates targets, for the first plan only.
  The user changes them afterwards. Undo on the web stops after a page reload
  (`support.ynab.com/en_us/how-to-fix-mistakes-with-undo-and-redo-HJzO5CfA9`).

- **REF-Y15 Plan table, range report and account types**
  (`support.ynab.com/en_us/ynab-glossary-a-guide-BJd80SORq`,
  `support.ynab.com/en_us/spending-breakdown-H1H7YxmD0`,
  `support.ynab.com/en_us/account-types-an-overview-BkmGM0qCq`, `api.ynab.com/papi/open_api_spec.yaml`,
  read 2026-12-13). The plan table has the columns Assigned, Activity and Available for one month.
  Category groups collapse. The report "Spending Breakdown" selects a month or a range of months,
  with the presets last 3, 6 and 12 months, year to date and previous year. No view compares the
  assigned amounts with the spending over many months. Each account has a type: cash (checking,
  savings, cash), credit (credit card, line of credit), loans (mortgage, auto loan, student loan
  and more) and tracking (asset, liability). No type for a pension account.
- **REF-Y12 Plan settings** (`support.ynab.com/en_us/how-to-adjust-your-plan-settings-SyFt35cAq`,
  read 2026-12-13). Plan name, currency, number format, currency placement and date format. All
  fields are editable.
- **REF-Y13 Accounts and register** (`support.ynab.com/en_us/account-types-an-overview-BkmGM0qCq`,
  `support.ynab.com/en_us/searching-transactions-a-guide-r1gxyQryj`, read 2026-12-13 through the
  summaries of a search). Sidebar groups Cash, Credit, Loans, Tracking and Closed, each
  collapsible. The register has a search field and an option for a running balance.

## Firefly III

Source: `codeberg.org/firefly-iii/data-generator`, read through a mirror on 2026-12-09.

- **REF-F1 Data generator.** A separate tool creates the data. It has one data set for the demo
  site and one for the tests. The data sets are files that a person can edit. The generator
  deletes all data of the target database.

- **REF-F2 Budgets and account types** (`github.com/firefly-iii/docs`, files
  `explanation/financial-concepts/budgets.md`, `how-to/firefly-iii/finances/budgets.md`,
  `references/firefly-iii/account-types.md`, read 2026-12-13; the host `docs.firefly-iii.org` was
  blocked). A budget amount belongs to one fixed period (day, week, month, quarter, half year,
  year). The product does not prorate an amount to a different period. An account has a type
  (asset, loan, debt, mortgage and more) and an asset account has a role (default, shared,
  savings, credit card, cash wallet).
- **REF-F3 Navigation, rules, subscriptions** (`github.com/firefly-iii/firefly-iii`, branch
  `main`, `resources/views/`; `github.com/firefly-iii/docs`; read 2026-12-13;
  `docs.firefly-iii.org` gave HTTP 403). The sidebar has "Automation" with Rules and Recurring
  transactions, outside the preferences. Rules: groups, a manual order with a drag handle,
  columns name, triggers, actions, "See matching transactions". Subscriptions: Name, Amount,
  "Paid this period", "Next expected match" or "Not expected this period", Repeats; no status
  badge. A recurring transaction creates transactions; a subscription only expects them.

## Fava

Source: `github.com/beancount/fava`, branch `main`, read 2026-12-13.

- **REF-FV1 Options page** (`frontend/src/reports/options/`, `src/fava/help/options.md`). Two
  read-only tables with the columns "Key" and "Value": the Fava options and the Beancount
  options. The only control is the color scheme. The user changes an option in the ledger file.

## Beancount tools for schedules

- **REF-B1 beanahead and the forecast plugin** (`github.com/maread99/beanahead`, `README.md`;
  `beancount/plugins/forecast.py` on branch `v2` of `github.com/beancount/beancount`; read
  2026-12-13). beanahead: definitions as transactions in `rx_def.beancount` with the metadata
  `freq`, `roll` and `final`; generated transactions in `rx.beancount`. The forecast plugin: the
  flag `#` and a tag in the narration, "[MONTHLY UNTIL 2019-12-31]".

## Beancount tools: documents and filing

Read 2026-12-13 for spec #130 (a folder of downloaded files,
[ADR 0130](../adr/0130-onboarding-sorts-bank-files.md)). Spec #130 and its run folder name
REF-BD1 to REF-BD3 as REF-B1 to REF-B3. REF-B1 is taken by beanahead.

- **REF-BD1 Documents from a directory** (`beancount.github.io/docs/beancount_language_syntax/`,
  sections "Documents" and "Documents from a Directory";
  `beancount.github.io/docs/beancount_options_reference/`). `option "documents"` names a root
  folder. Its sub-folders mirror the account names. Beancount picks up each file with a name that
  starts with a date `YYYY-MM-DD`. Example: `stmts/Liabilities/CreditCard/2014-04-27.apr-2014.pdf`.
  The option can occur more than once. A root is relative to the working directory.
- **REF-BD2 beangulp archive** (`github.com/beancount/beangulp`, `beangulp/archive.py` and
  `beangulp/__init__.py`; `beancount.github.io/docs/importing_external_data/`). The command files
  a downloaded file to `<destination>/<Account/Parts>/<YYYY-MM-DD>.<name>`. The date comes from
  the importer, else from the modification date. `--dry-run` only prints the targets. The command
  checks all files first and moves all or nothing. It stops on a collision and on a target that
  exists, unless `--overwrite` is set. It writes no move log and has no undo.
- **REF-BD3 Fava upload** (`github.com/beancount/fava`, `src/fava/core/documents.py`,
  `src/fava/json_api.py`, `src/fava/help/features.md`). An upload goes to
  `<documents folder>/<account components>/<file name>`. Fava adds the current date as a prefix
  when the name has none. It refuses a target that exists.

## Paperless-ngx

Source: `github.com/paperless-ngx/paperless-ngx`, folder `docs/`. Read 2026-12-13.

- **REF-P1 File name handling** (`docs/advanced_usage.md`, `docs/usage.md`,
  `docs/administration.md`). Paperless-ngx moves a consumed file out of the consumption folder.
  The format of the path is a setting, for example `{{ created_year }}/{{ correspondent }}/{{ title }}`,
  or a storage path for each kind of document. On a collision it adds `_01`, `_02`. It never
  overwrites a file. The docs advise a backup before a mass rename.

## hledger

Source: `hledger.org/dev/hledger.html` (development manual). Read 2026-12-13.

- **REF-H1 init and import archiving.** `hledger init` creates a layout with `data/` for
  downloaded CSV files, `rules/` and `prices/`; the layout `years` gives one journal for each
  year. `init --dry-run` exists, and `init` never changes a file that exists. With the `archive`
  rule, `import` moves a data file to `data/archive/` after the import. `import --dry-run` moves
  nothing. Two files of the same day can overwrite each other in the archive.

## GnuCash

Source: `code.gnucash.org/docs/C/gnucash-guide`, read 2026-12-09.

- **REF-G1 Sample business and account templates.** The tutorial of the guide builds the account
  hierarchy of a sample business. The assistant for a new book offers account templates by use.

## Fava

Source: `github.com/beancount/fava`, folder `src/fava/`, read 2026-12-13.

- **REF-V1 Budgets for a range of days** (`help/budgets.md`, `core/budgets.py`, `help/filters.md`,
  `help/conversion.md`). A budget is a `custom "budget"` directive with an interval (daily to
  yearly). For a range of days, Fava adds for each day the amount divided by the real number of
  days of its period: 300 EUR per month gives 150 EUR for 1 to 15 June. The time filter takes
  years, quarters, months, weeks, days and ranges. "At Market Value" shows each position at the
  last price.

## Elastic UI (EUI)

Source: `eui.elastic.co/docs`, read 2026-12-07. The design and language standards are based on these pages.

- **REF-E1 Content, patterns, dataviz** (`/docs/content/`, `/docs/patterns/`, `/docs/dataviz/`,
  31 pages). Sections 1 to 16, 21 and 22 of the design and language standards cover them. Small differences: HS-8 (text tokens
  for status), the note at C-14 (direction of slices), the sparkline settings in section 22.
- **REF-E2 Components** (`/docs/components/`: empty prompt, skeleton, progress, toast, modal,
  steps, super date picker, page template, page header, breadcrumbs, tabs, basic table, table
  layout guidelines, health, badge). Sources of sections 18 to 20 of the design standard.

Source of REF-E3 to REF-E6: four Kibana screenshots from the developer, read 2026-12-10. The
images are not in the repository. The full descriptions are in the file `research.md` of the run
folder `dev/design/runs/2026-12-10-eui-patterns/` on branch `claude/eui-design-patterns-hzmeoy`.
The run folder is not on `main`.

- **REF-E3 Grouped table with trend** (Logs "Categories"). Each row is a group with a count, a
  sparkline, a change ("↑ +105 %", "↑ new"), a score as a dot and a number, and an expand arrow.
  An expanded row shows 5 example entries of the group. Pattern PT-7.
- **REF-E4 Detail flyout** (Security alert). The list stays visible. The flyout has a title, a
  date, header actions, tabs, a row of 4 key facts (status badge with a menu, severity, score, rule
  link), a reason sentence with value tokens, a field table and collapsible related sections. One
  action button with a menu in the footer. Pattern PT-8.
- **REF-E5 Event detail page and app frame** (Observability alert). Two header rows (dark: logo,
  search; light: breadcrumbs, one link). A side menu with a heading, groups with bold titles and
  the current link in blue. The title is a sentence with the value. A grid of facts (actual,
  expected, duration, status). A chart with a threshold band and a marker. A history panel.
  Pattern PT-9. Model of PT-11 until ADR 0010 (REF-E9).
- **REF-E6 List page** (Cases). Page header with a secondary and a primary button, an optional
  row of 4 counts, a search field, filter buttons with counts, "Showing 3 of 3", "Columns", a
  table with check boxes, badges, status, severity and a "…" menu. Pattern PT-10.
- **REF-E7 Private EUI project** (an earlier private project of the developer, read 2026-12-10).
  Its list page builds REF-E6 in one file. It has no reusable components. Model for the structure
  of PT-10, not for the code.
- **REF-E8 Page template and side nav** (`eui.elastic.co/docs/components/templates/page-template/`
  with its guidelines, `/docs/components/navigation/side-nav/`, read 2026-12-10). Use
  `EuiPageTemplate` with `.Sidebar`, `.Header` and `.Section`, not plain `EuiPage`.
  `EuiSideNav` takes `items`, a `heading` and `mobileTitle`. On small screens it becomes an
  accordion. Do not mix linked and not linked root items.
- **REF-E9 Header and display modes** (`eui.elastic.co/docs/components/layout/header/`,
  `/docs/utilities/provider/`, read 2026-12-12). `EuiHeaderLogo` shows only the Elastic logo. A
  popover of the header (user, book) opens from an `EuiHeaderSectionItemButton`; in a fixed
  header it needs `repositionOnScroll`. `EuiProvider` takes `colorMode` and `highContrastMode`.
  Both default to the system setting. The system setting `forced-colors` overrides
  `highContrastMode`. The
  "Complex side nav" of `EuiSideNav` has more than one top-level section and nested items
  (`forceOpen`, `emphasize`, `icon`).

- **REF-E10 Comment list, flyout and AI parts** (`eui.elastic.co/docs/components/display/comment-list/`,
  `/docs/components/containers/flyout/`, `/docs/components/containers/resizable-container/`,
  icon map of EUI 124.0.0, read 2026-12-13). EUI has no page and no component for a chat or an
  assistant. The comment list is for "comments or logged actions that either a user or a system
  has performed". A push flyout has no focus trap and does not close on Escape. A flyout takes
  `resizable` with `minWidth` and `maxWidth`. Icons: `sparkles`, `return`, `send`; `returnKey`
  does not exist. Color tokens: `textAssistance`, `backgroundBaseAssistance`.
- **REF-E11 Facts of one object** (docs source `github.com/elastic/eui`, `packages/website/docs/`,
  commit `9524f197`, read 2026-12-13: `components/display/description-list`,
  `components/forms/layouts/described-groups`, `utilities/copy`, `utilities/text-truncation`).
  `EuiDescriptionList` with `type="responsiveColumn"` and `columnWidths` shows keys and values.
  `EuiDescribedFormGroup` has a title, a description of 3 sentences at maximum and the fields; no
  panels inside panels. `EuiCopy` takes `textToCopy` and a render prop. `EuiTextTruncate` cuts a
  long text in the middle and gives the full text to a tooltip and a screen reader.
- **REF-E13 Timeline, flyout sizes, tree view** (`eui.elastic.co/docs/components/display/timeline/`,
  `/docs/components/containers/flyout/`, `/docs/components/navigation/tree-view/`, read
  2026-12-13). `EuiTimeline` has no pagination and no virtualisation. Its page points to
  `EuiCommentList` for logged actions. `EuiFlyout` has the sizes `s`, `m`, `l`; a push flyout is
  an overlay below `pushMinBreakpoint`. Flyout sessions and child flyouts are beta in EUI 124.
  A node of `EuiTreeView` has a `label` and no column for a number. EUI has no pattern for a tree
  table.

## Fava and Beancount

Source: `github.com/beancount/fava` at commit `9370388` and
`beancount.github.io/docs/beancount_language_syntax/`, read 2026-12-13.

- **REF-B2 Journal** (`frontend/src/reports/journal/`, `src/fava/templates/_journal_table.html`).
  One row for each entry, newest first. The journal does not show `commodity`, `event` and
  `price`. A toggle button for each type; `open`, `close`, `pad`, postings and metadata are
  hidden at first. The server sends pages of 1000 entries.
- **REF-B3 Events** (`frontend/src/reports/events/`). One scatter plot, then one table for each
  event type with the columns date and description. Beancount: `event` tracks the value of a
  variable over time, with one value per type and day.
- **REF-B4 Account page** (`frontend/src/reports/accounts/AccountReport.svelte`). The journal of
  the account with the columns "Change" and "Balance", sub-accounts included. Two more views with
  changes and balances per interval.
- **REF-B5 Tree table** (`frontend/src/tree-table/`, `src/fava/help/options.md`). A toggle for
  each parent. A collapsed node shows the sum with its children, an open node its own balance.
  One column for each operating currency and one column "Other". Closed accounts are hidden by
  default; an account with a balance always shows. A switch "At Cost", "At Market Value",
  "Units".

Sources of REF-B6, REF-A13 and REF-E18: read 2026-12-20 for spec #459 (run
`2026-12-20-split-kontenplan-ist`).

- **REF-B6 Account filter of Fava**
  (`raw.githubusercontent.com/beancount/fava/main/src/fava/help/filters.md`). Three text inputs
  above each report: time, account, filter. The account filter takes a full account name, a part
  of a name or a regular expression. It selects "any entry this account is part of". More than
  one filter selects the entries that match all of them.
- **REF-A13 Filters of the account register of Actual Budget**
  (`actualbudget.org/docs/transactions/filters`, `actualbudget.org/docs/tour/accounts`). A button
  "Filter" opens a list of the fields. Each active filter shows above the table with "×" to
  remove it. The user can save a set of filters under a name. A search field searches all fields.
- **REF-E18 Filter with many values, tooltip, flyout from a flyout**
  (`eui.elastic.co/docs/components/navigation/buttons/filter-group/`,
  `/docs/components/forms/selection/selectable/`, `/docs/components/containers/popover/`,
  `/docs/components/display/tooltip/`, `/docs/components/containers/flyout/`). A filter with many
  values is an `EuiFilterButton` in an `EuiPopover` with a searchable `EuiSelectable`. A tooltip
  holds only plain text. A popover is for a simple task, and a popover does not open a popover.
  `EuiSelectable` has group labels and no levels. A push flyout has no focus trap and does not
  close on Escape. The session management of flyouts (a child flyout, a back button) is beta.

Source of REF-E14 to REF-E16: the EUI docs and their source in `github.com/elastic/eui`, read
2026-12-14 for spec #236. Sources of the scale of headings
([ADR 0236](../adr/0236-heading-scale.md), PG-16 to PG-22).

- **REF-E14 Headings of the docs pages**
  (`https://eui.elastic.co/docs/components/navigation/pagination/`). The docs pages use `EuiTitle`
  `l`, `m` and `s` for `h1`, `h2` and `h3` (30, 24 and 20 px) and 16 px body text.
- **REF-E15 Flyout title**
  (`github.com/elastic/eui/blob/main/packages/website/docs/components/containers/flyout/index.mdx`).
  Each flyout example has `EuiTitle size="m"` with `h2` in `EuiFlyoutHeader`.
- **REF-E16 Empty prompt in a panel**
  (`github.com/elastic/eui/blob/main/packages/website/docs/components/display/empty-prompt/index.mdx`).
  An empty prompt in a panel uses `titleSize="xs"`.

## Key figures and report dashboards

Read 2026-12-13 for spec #135 (run `2026-12-13-reports-key-figures` on the branch
`proto/2026-12-13-reports-key-figures`). `docs.firefly-iii.org` and `help.monarchmoney.com`
returned HTTP 403; the Firefly III facts come from its source repository. The run used other IDs
for these entries; ticket #277 gave them free IDs. The merge with spec #133 moved REF-E13,
REF-A11 and REF-Y13 to REF-E17, REF-A12 and REF-Y14.

- **REF-E17 Metric chart** (`eui.elastic.co/docs/dataviz/types/metric-chart/`, source
  `packages/website/docs/dataviz/types/metric-chart.mdx` in `github.com/elastic/eui`; API of
  `@elastic/charts` 74.1.0 at tag `v74.1.0` of `github.com/elastic/elastic-charts`). One `Chart`
  with one `Metric` holds a grid of tiles (`data` is rows of tiles). A tile has `title`,
  `subtitle`, `value` with `valueFormatter`, `extra`, `icon`, and a trend or a progress bar, not
  both. `Settings onElementClick` makes the title a button; a tile has no `href`. A metric reads
  `ariaLabelledBy` and `ariaDescribedBy` of `Settings`, not `ariaLabel` and `ariaDescription`.
  The page has no "Do" and "Don't" blocks. The types have the tag `@alpha`.
- **REF-A12 Reports dashboard of Actual Budget** (`packages/docs/docs/reports/index.md`,
  `packages/loot-core/src/shared/dashboard.ts`, `…/reports/spreadsheets/summary-spreadsheet.ts` in
  `github.com/actualbudget/actual`). The user edits the dashboard: add, move and remove widgets.
  The default set: total income and total expenses of the year to date, average per month,
  average per transaction, net worth, cash flow, this month against the last month, budget
  overview, average of 3 months. The summary card counts the running month as a fraction of a
  month. "This Month" compares the sum up to the same day of the last month.
- **REF-FV2 Reports of Fava** (`frontend/src/reports/routes.ts`, `src/fava/help/filters.md` in
  `github.com/beancount/fava`). Fixed reports: income statement (the default page), balance
  sheet, trial balance, holdings, journal, events. One time filter and one interval for all
  reports.
- **REF-FD1 fava-dashboards** (`README.md`, `example/dashboards.tsx` in
  `github.com/andreasgerstmayr/fava-dashboards`). The example has the panels average income,
  average expenses and average savings per month (amount and percent), net worth, income against
  expenses. Savings rate: 1 minus average expenses divided by average income. A panel can have a
  link to a report.
- **REF-FF1 Summary boxes of Firefly III** (`resources/lang/en_US/firefly.php`,
  `app/Api/V1/Controllers/Summary/BasicController.php` in `github.com/firefly-iii/firefly-iii`).
  Fixed boxes: balance, spent, earned, subscriptions paid and unpaid, left to spend with "left to
  spend per day", net worth.
- **REF-Y14 Reflect tab of YNAB** (`support.ynab.com/en_us/reflect-in-ynab-B1GJsrWkj`,
  `…/spending-breakdown-H1H7YxmD0`, `…/income-v-expense-Byu1BYWRq`). Fixed reports: net worth
  (balances on the last day of each month), spending breakdown, spending trends, income against
  expense with an average column. A preset range includes the running month.
- **REF-LM1 Overview of Lunch Money** (`support.lunchmoney.app/home/overview`). A period control
  (default: this month) and a summary card with net income and the savings rate: income minus
  expenses, divided by income.

## Goals, debts and the route to Claude

Read 2026-12-13 for spec #134 (run `dev/design/runs/2026-12-13-plan-with-claude/`).

- **REF-O1 Monarch goals** (`www.monarch.com/blog/goals`, read 2026-12-13). A save-up goal has a
  balance, a monthly contribution, a target date and an on-track status. A pay-down goal projects
  a date for each debt, compares two orders of payment and lets the user save the scenario to
  the budget.
- **REF-C1 Orders of debt payment** (`www.consumerfinance.gov/about-us/blog/how-reduce-your-debt/`,
  CFPB, archived content of 2019, read 2026-12-13). Highest interest rate first: saves money in
  the long run. Smallest balance first ("snowball"): minimum payments on all debts, extra money
  to the smallest debt; it can cost more.
- **REF-M1 MCP sampling** (`modelcontextprotocol.io/specification/2026-07-28/client/sampling`,
  `claude.com/docs/connectors/building/index`, read 2026-12-13). The specification 2026-07-28
  deprecates sampling: new implementations should not adopt it. The Claude docs list sampling
  under the MCP features that Claude does not support.
- **REF-M2 MCP Apps** (`github.com/modelcontextprotocol/ext-apps`, file
  `specification/2026-01-26/apps.mdx`; `claude.com/docs/connectors/building/mcp-apps/send-messages`,
  read 2026-12-13). Stable since 2026-01-26. A tool links a `ui://` resource that the host shows
  in a sandboxed frame. `ui/message` sends a message to the chat; Claude acts on it only with the
  agreement of the user. Maximum 8,000 characters. Claude Desktop and Claude on the web support
  it.
- **REF-M3 Link that opens the Claude desktop app**
  (`support.claude.com/en/articles/14729294-open-claude-desktop-with-a-link`, read 2026-12-13).
  `claude://claude.ai/new?q=<text>` opens a new chat with the text in the prompt field. The user
  reviews and sends it. The text is cut at about 14,000 characters.
- **REF-U1 Carbon for AI** (`carbondesignsystem.com/guidelines/carbon-for-ai/`, read 2026-12-13).
  Each AI component has an AI label with an explanation. A value that the user edits loses the AI
  style and gets "revert to AI". The AI style is not decoration.
- **REF-U2 Microsoft guidance for generative AI**
  (`learn.microsoft.com/en-us/microsoft-cloud/dev/copilot/isv/ux-guidance`, read 2026-12-13).
  The person is in control. Give prompt suggestions. Keep a history of prompts and outputs. Add
  friction at save, share and copy. Add a notice to each output that it can be incorrect. Let the
  user edit an output. Use fixed texts for errors.
- **REF-U3 Guidelines for human-AI interaction** (`www.microsoft.com/en-us/haxtoolkit/library/`,
  read 2026-12-13). 18 guidelines. Used here: G1 and G2 (what the system can do and how well), G9
  (efficient correction), G11 (why), G16 (consequences of an action).
- **REF-U4 Errors and graceful failure** (`pair.withgoogle.com/chapter/errors-failing/`, read
  2026-12-13). After a failure, give a path forward and let the user take over.
- **REF-U5 Wording of the limit of advice** (`www.finanztip.de/nutzungsbedingungen-ki-assistent/`,
  `www.wealthsimple.com/en-ca/legal/ai-disclosure`, read 2026-12-13). Three parts recur: the
  answer is information and not advice on law, tax or investment; it can be incorrect or old;
  the user must check the numbers.
- **REF-E12 Date pickers and grouped tables** (`/docs/components/forms/date-and-time/date-picker/`,
  `/date-picker-range/`, `/super-date-picker/`, `/docs/components/tables/basic/`, `/custom/`,
  `/docs/components/data-grid/`, read 2026-12-13, EUI 124.0.0). `EuiDatePicker` has no calendar of
  months: the user selects a day. 5 texts of its calendar are English and have no i18n token.
  `EuiSuperDatePicker` selects times with the tabs "Absolute", "Relative" and "Now"; its texts
  have about 120 tokens. No table component of EUI has row grouping. A group row that collapses
  is a row of a custom `EuiTable` with a button that has `aria-expanded`.

## Local web servers

Source: the source code on GitHub, read 2026-12-11 (run `dev/design/runs/2026-12-11-ui-in-browser/`).

- **REF-L1 Fava, start and protection** (`github.com/beancount/fava`, `src/fava/cli.py`,
  `application.py`). `fava ledger.beancount` listens on `localhost:5000`; the CLI maps `localhost`
  to `127.0.0.1`. `_trusted_hosts` allows only requests for localhost, against DNS rebinding.
  `--read-only` refuses each request that is not GET (401). No CSRF token and no login found.
- **REF-L2 Fava, change of the ledger** (`src/fava/json_api.py`, `pyproject.toml`). The endpoint
  `get_changed` (`/<bfile>/api/changed`) returns `ledger.changed()`; each response has `mtime`.
  Fava depends on `watchfiles`. The frontend build is not in git: a build hook runs `npm` when
  the wheel is built (`hatch_build.py`).
- **REF-L3 Jupyter Server, local protection** (`github.com/jupyter-server/jupyter_server`,
  `serverapp.py`, `base/handlers.py`, `auth/login.py`). Default `ip` is `localhost`. A token in the
  URL (`?token=`) or in the header `Authorization: token` gives an `httponly` cookie. `check_host`
  answers 403 for a Host header that is not local. `xsrf_cookies: True` checks each request that
  is not GET, HEAD or OPTIONS.

## MCP sampling

Source: the MCP specification, the docs of Anthropic and GitHub, read 2026-12-13 (ticket #150,
[ADR 0012](../adr/0012-mcp-sampling-in-the-claude-desktop-app.md)).

- **REF-S1 MCP specification, sampling** (`modelcontextprotocol.io/specification/<revision>/client/sampling`,
  revisions 2025-06-18, 2025-11-25 and 2026-07-28). A client that supports sampling must declare
  the capability `sampling`. A human in the loop is a "SHOULD". The client selects the model;
  the hints of the server are advisory. A message can hold an image (base64 `data`, `mimeType`).
  A rejection by the user is the error code `-1`.
- **REF-S2 MCP specification, deprecation of sampling** (`specification/2026-07-28/client/sampling`,
  `/deprecated`, `/changelog`). Revision 2026-07-28 deprecates sampling (SEP-2577). The earliest
  removal is the first revision on or after 2027-07-28. The migration path is a direct call of
  the API of the model provider. A server no longer sends a request of its own: it returns an
  `InputRequiredResult` as the result of a request of the client.
- **REF-S3 MCP client matrix** (`modelcontextprotocol.io/extensions/client-matrix`, no date). It
  has rows for "Claude (web)", "Claude Desktop" and "Claude Code" and no column for sampling.
  The old feature matrix (`/clients`) redirects to the introduction.
- **REF-S4 Docs of Anthropic** (`code.claude.com/docs/en/mcp`, `code.claude.com/docs/en/desktop`,
  `claude.com/docs/third-party/claude-desktop/configuration`). No page has the word "sampling".
  The MCP page of Claude Code names `elicitation/create` and `roots/list` as the requests of a
  server that it serves.
- **REF-S5 Issues of `anthropics/claude-code`.** #1785 "Support for MCP Sampling": open since
  2025-06-08, one answer of a collaborator on 2025-06-09 ("We're looking into this!"). #31893, a
  list of gaps to the specification with sampling: closed as "not planned" on 2026-04-04.
- **REF-S6 Local servers in the Claude desktop app**
  (`modelcontextprotocol.io/docs/develop/connect-local-servers`, docs version 2026-07-28;
  `support.claude.com/en/articles/11175166`). The file `claude_desktop_config.json`, its paths on
  macOS and Windows, the menu **Settings**, **Developer**, **Edit Config**, the logs `mcp.log` and
  `mcp-server-<name>.log`. A Cowork session on the computer of the user can use these servers.
  A second article (`support.claude.com/en/articles/15811196`) lists local MCP servers as
  available to a Cowork session in the cloud while the desktop app is open and connected.
- **REF-S7 MCP Python SDK** (`github.com/modelcontextprotocol/python-sdk`, tag `v1.30.0`,
  `docs/server.md`, `src/mcp/server/session.py`, `src/mcp/shared/exceptions.py`). A tool sends the
  request with `ctx.session.create_message(...)`. `ctx.session.client_params.capabilities.sampling`
  is `None` without the capability. An error answer raises `McpError`. The client of the SDK
  without a sampling callback answers "Sampling not supported".

## Enforcement of design rules: diagram-design

Source: `github.com/cathrynlavery/diagram-design`, version 2.6 (installed plugin and `AGENTS.md`),
read 2026-12-07.

- **REF-D1** `SKILL.md` is a router with a byte limit (40,000, checked in CI). The `description`
  must name each diagram type, so that the skill starts (ADR 0004). Details load from
  `references/` by type.
- **REF-D2** A checklist before output ("taste gate"), an anti-pattern table and a complexity
  budget (9 nodes, 12 arrows, 2 accents).
- **REF-D3** Check scripts for the agent (`self_check.py`, `verify_geometry.py`). Each message says
  what to move where. The agent repeats until no message stays. Then "render and look": a PNG at
  scale 1, name at least one defect, 2 rounds at maximum.
- **REF-D4** Repository gates in CI on 3 operating systems: skin lint, contrast (4.5:1), render
  lint with headless Chromium, docs sync. Each verifier has a test with cases that must and must
  not fail. A baseline exempts old examples.

The decisions that this repository took from REF-D1 to REF-D4 are in
[`dev/adr/0001-design-workflow.md`](../adr/0001-design-workflow.md).

## Voice of a chat assistant

Read on 2026-12-13 for spec #129, through a fetch tool that summarises pages. Check the exact
wording on the page before you cite a quote. The decisions are in
[`dev/adr/0018-voice-of-claude.md`](../adr/0018-voice-of-claude.md).

- **REF-V2** Google conversation design, errors
  (`developers.google.com/assistant/conversation-design/errors`): when the user gives no usable
  answer, ask again in other words, then add options or examples. Stop after 2 attempts.
- **REF-V3** Alexa design guide, errors
  (`developer.amazon.com/en-US/alexa/alexa-haus/patterns-and-components/patterns-errors`): say
  again what is needed and why. Give an example format.
- **REF-V4** GOV.UK clear language
  (`guidance.publishing.service.gov.uk/writing-to-gov-uk-standards/writing-guidelines/clear-language/`):
  split a sentence of more than 25 words. A paragraph has at most 5 sentences.
- **REF-V5** Claude Code plugin components (`code.claude.com/docs/en/plugins/components.md`): a plugin
  gives instructions to Claude through a skill. A `CLAUDE.md` in the plugin root is not loaded.
- **REF-V6** EUI writing guidelines (`eui.elastic.co/docs/content/writing/guidelines`): the voice is
  "Clear and concise", "Consistent", "Conversational". "Friendly" is not an attribute; the page
  uses the word for the direct address. At most one exclamation mark on a page, none in an error.
