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

- **REF-A8 Accounts** (`actualbudget.org/docs/tour/user-interface/`, `/docs/accounts/`,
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

- **REF-Y8 Accounts and register** (`support.ynab.com/en_us/account-types-an-overview-BkmGM0qCq`,
  `support.ynab.com/en_us/searching-transactions-a-guide-r1gxyQryj`, read 2026-12-13 through the
  summaries of a search). Sidebar groups Cash, Credit, Loans, Tracking and Closed, each
  collapsible. The register has a search field and an option for a running balance.

## Firefly III

Source: `codeberg.org/firefly-iii/data-generator`, read through a mirror on 2026-12-09.

- **REF-F1 Data generator.** A separate tool creates the data. It has one data set for the demo
  site and one for the tests. The data sets are files that a person can edit. The generator
  deletes all data of the target database.

## GnuCash

Source: `code.gnucash.org/docs/C/gnucash-guide`, read 2026-12-09.

- **REF-G1 Sample business and account templates.** The tutorial of the guide builds the account
  hierarchy of a sample business. The assistant for a new book offers account templates by use.

## Elastic UI (EUI)

Source: `eui.elastic.co/docs`, read 2026-12-07. The design and language standards are based on these pages.

- **REF-E1 Content, patterns, dataviz** (`/docs/content/`, `/docs/patterns/`, `/docs/dataviz/`,
  31 pages). Sections 1 to 16 of the design and language standards cover them. Small differences: HS-8 (text tokens
  for status), the note at C-14 (direction of slices), the sparkline settings in section 16.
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

- **REF-E10 Timeline, flyout sizes, tree view** (`eui.elastic.co/docs/components/display/timeline/`,
  `/docs/components/containers/flyout/`, `/docs/components/navigation/tree-view/`, read
  2026-12-13). `EuiTimeline` has no pagination and no virtualisation. Its page points to
  `EuiCommentList` for logged actions. `EuiFlyout` has the sizes `s`, `m`, `l`; a push flyout is
  an overlay below `pushMinBreakpoint`. Flyout sessions and child flyouts are beta in EUI 124.
  A node of `EuiTreeView` has a `label` and no column for a number. EUI has no pattern for a tree
  table.

## Fava and Beancount

Source: `github.com/beancount/fava` at commit `9370388` and
`beancount.github.io/docs/beancount_language_syntax/`, read 2026-12-13.

- **REF-B1 Journal** (`frontend/src/reports/journal/`, `src/fava/templates/_journal_table.html`).
  One row for each entry, newest first. The journal does not show `commodity`, `event` and
  `price`. A toggle button for each type; `open`, `close`, `pad`, postings and metadata are
  hidden at first. The server sends pages of 1000 entries.
- **REF-B2 Events** (`frontend/src/reports/events/`). One scatter plot, then one table for each
  event type with the columns date and description. Beancount: `event` tracks the value of a
  variable over time, with one value per type and day.
- **REF-B3 Account page** (`frontend/src/reports/accounts/AccountReport.svelte`). The journal of
  the account with the columns "Change" and "Balance", sub-accounts included. Two more views with
  changes and balances per interval.
- **REF-B4 Tree table** (`frontend/src/tree-table/`, `src/fava/help/options.md`). A toggle for
  each parent. A collapsed node shows the sum with its children, an open node its own balance.
  One column for each operating currency and one column "Other". Closed accounts are hidden by
  default; an account with a balance always shows. A switch "At Cost", "At Market Value",
  "Units".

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
