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
as `actualbudget.org/docs`. Read 2026-12-07.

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
  installation to the demo. The demo budget is apart from the own budget.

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

## Firefly III

Source: `codeberg.org/firefly-iii/data-generator`, read through a mirror on 2026-12-09.

- **REF-F1 Data generator.** A separate tool creates the data. It has one data set for the demo
  site and one for the tests. The data sets are files that a person can edit. The generator
  deletes all data of the target database before it writes. The demo data is in its own database.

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
