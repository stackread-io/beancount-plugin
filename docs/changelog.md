# Changelog

The changes of the plugin that you can see, for each release. The newest release is first.

## Unreleased

### Added

- The page of one difference of the page "Jahresbericht" ("Verlauf ansehen") has a search
  field above the table of the other months, for example `notiz:werkstatt` or `unterschied>100`.
  The page keeps the search in its address.
- Read the documentation as a website: <https://b0r1sp.github.io/beancount-plugin/>.
- [Learn](learn.md): the concepts of the plugin in learning order, from double-entry bookkeeping
  to the git history of the book.
- The [Guides](README.md#guides): one page for each task, for example
  [Import a bank statement](guides/import-a-bank-statement.md) and
  [Undo a change](guides/undo-a-change.md).
- The [Reference](README.md#reference): one page for each command.
- Two sections "Advanced" in the [index](README.md): "Advanced (needs a terminal)" has the
  guide [Examine the book in Fava](guides/examine-the-book-in-fava.md). "Advanced: how the
  plugin works" has one entry for each [MCP tool](reference/mcp-tools.md) and each
  [environment variable](reference/environment.md).
- The guide [Use the plugin from your phone](guides/use-the-plugin-from-your-phone.md): give a
  task to the Claude desktop app from the Claude app on your phone (not tested).
- A starter chart of accounts for a small business: an Einnahmen-Ausgaben-Rechnung with the
  Kleinunternehmerregelung. See the parameter `target_group` of
  [`starter_chart`](reference/mcp-tools.md#starter_chart).
- A Testbuch for a small business: a book with example data in its own directory, with dates up
  to the last full month. See [`create_demo_book`](reference/mcp-tools.md#create_demo_book).
- The guide [Try the plugin with a Testbuch](guides/try-the-plugin-with-a-testbuch.md): try
  the commands on example data, then go back to your own book.
- The page "Haushaltsbuch": [`/beancount:report`](reference/commands/report.md) opens your book
  in the browser, with the report "Jahresbericht", the accounts with their balances "Kontenplan",
  the list of all entries "Journal", the events "Ereignisse" and the list "Regeln". The page stays
  current while the Claude desktop app runs. See
  [The page in the browser](learn.md#the-page-in-the-browser).
- The page "Übersicht" in the section "Budget" of the page "Haushaltsbuch": the categories of a
  period of whole months by group, each with its budget, the spent amount and the remaining
  amount. Select the period next to the title, for example "Letzter Monat"; the default is the
  running year. A category over its budget has the mark "Über Budget". The page "Haushaltsbuch"
  opens with this page. See [The page in the browser](learn.md#the-page-in-the-browser).
- A search and filters on the page "Übersicht": search the categories with the search syntax of
  the list "Journal", for example `gruppe:variabel`. The filters "Über Budget" and "Ohne Budget"
  and the menu "Gruppe" write their condition into the search. A reload keeps the search and the
  collapsed groups. See [The page in the browser](learn.md#the-page-in-the-browser).
- A line chart on the page "Übersicht": the booked amount of each month, with one line for each
  group. With a search or a filter, the chart shows the categories of the result, at most the 5
  largest. A period of 1 month has no chart. See
  [The page in the browser](learn.md#the-page-in-the-browser).
- The page "Übersicht" without a budget: a period without months with a budget shows only the
  booked amounts, without the columns "Budget", "Übrig" and "Status". If only some months of the
  period have a budget, a line under the tables names these months, and the status counts only
  them. See [The page in the browser](learn.md#the-page-in-the-browser).
- A note on the page "Übersicht" when your last booking is older than today: it tells how many
  days ago it was. See [The page in the browser](learn.md#the-page-in-the-browser).
- A period and a line chart on the page "Kontenplan". See
  [The page in the browser](learn.md#the-page-in-the-browser).
- The page "Forecast" in the section "Budget". It shows each category with the booked amount up
  to your last booking. It adds the amounts of your active plan up to the end of the plan. The
  chart shows this part as dashed lines. Without an active plan, the page leads you to "Plan
  erstellen". See [The page in the browser](learn.md#the-page-in-the-browser).
- The page "Kennzahlen" in the section "Berichte": a line chart of your income and your expenses
  for each complete month of a period, and cards with the key figures of the period: "Einnahmen",
  "Ausgaben", "Überschuss" and "Ausgaben pro Monat". Select the title of a card with an arrow to
  open the "Jahresbericht". Select the period next to the title; the default is the running year.
  See [See the key figures of your book](guides/see-the-key-figures-of-your-book.md).
- The cards of the running month on the page "Kennzahlen": "Ausgaben im <Monat>" with the change to
  the same days of the last month, "Unterschied zum Budget" of your active plan, "Ausgaben pro
  Monat" of the last 3 complete months and "Nettovermögen". See
  [The cards of the running month](guides/see-the-key-figures-of-your-book.md#the-cards-of-the-running-month).
- The cards of the outlook on the page "Kennzahlen": "Schuldenfrei in", "Ziel des aktiven Plans"
  with a progress bar, "Erwarteter Überschuss bis Jahresende" and "Tiefster Kontostand". See
  [The cards of the outlook](guides/see-the-key-figures-of-your-book.md#the-cards-of-the-outlook).
- A note on the page "Übersicht" for a period without a budget: it tells you when your plan
  starts, or that no plan is active. See
  [The page in the browser](learn.md#the-page-in-the-browser).
- Write a goal for a plan in the page "Haushaltsbuch": "Neuer Plan" has a field for the goal
  and example goals. On a draft, answer a question of Claude with a button or in your own
  words. "Chat öffnen" opens the Claude desktop app with the message that starts Claude. See
  [Write the goal in the app](guides/create-a-plan-to-pay-off-debts.md#write-the-goal-in-the-app).
- Approve a draft of a plan in the page "Haushaltsbuch" with **Plan freigeben**. The page
  "Aktiver Plan" shows the approved plan with its chart and tables, and takes the approval back
  with **Freigabe rückgängig machen**. **Entwurf löschen** deletes a draft after a question. See
  [Approve the plan in the app](guides/create-a-plan-to-pay-off-debts.md#approve-the-plan-in-the-app).
- The page "Haushaltsbuch" shows each draft of a plan with its chat: your messages, the
  questions and the answers of Claude, and the state of the draft. The menu has one link for
  each draft in the section "Plan". See
  [The page in the browser](learn.md#the-page-in-the-browser).
- The book keeps the interest rate and the minimum payment of a debt. Claude reads them with
  [`list_debts`](reference/mcp-tools.md#list_debts) and writes them, after a preview, with
  [`set_debt_data`](reference/mcp-tools.md#set_debt_data).
- Drafts of a plan: Claude can store a proposal for a plan as a draft, list the drafts and
  delete one. A draft does not change the book. See
  [`save_plan_proposal`](reference/mcp-tools.md#save_plan_proposal).
- A plan to pay off your debts by a month: Claude calculates the payment, the interest and
  the balance of each debt for each month with a tested tool. If the month is not reachable,
  the tool gives the earliest month and the plan for it. See
  [`plan_debt_payoff`](reference/mcp-tools.md#plan_debt_payoff).
- The command [`/beancount:inbox`](reference/commands/inbox.md): Claude runs the messages that
  you wrote for it on a draft of a plan, and stores a question or a proposal on the draft.
- Approval of a plan: Claude can approve a draft after a preview. The plan is then the budget of
  the book from the next month. You can undo the approval. See
  [`approve_plan`](reference/mcp-tools.md#approve_plan) and
  [`active_plan`](reference/mcp-tools.md#active_plan).
- A guided plan to pay off debts: tell Claude a goal such as "Ich will in 2 Jahren schuldenfrei
  sein". Claude asks you which debts, by which month and where extra money can come from, and
  stores a proposal as a draft. See
  [Create a plan to pay off debts](guides/create-a-plan-to-pay-off-debts.md).
- The page "Haushaltsbuch" shows the proposal of a draft below its chat: the month of the goal,
  a chart of each debt for each month of the plan, and 3 tabs with your numbers of today next to
  the proposal. If the goal is not reachable, a message names the month that you wanted and the
  earliest month. See [The page in the browser](learn.md#the-page-in-the-browser).
- A search and filters on the tabs "Ausgaben" and "Einnahmen" of the page "Jahresbericht":
  search the categories with the search syntax of the list "Journal", for example
  `unterschied>0`, or select the filter "Status › Über Budget". The row "Summe" and the group
  rows add only the categories of the result. "Spalten auswählen" hides a year column. See
  [The page in the browser](learn.md#the-page-in-the-browser).
- The page "Einstellungen > Allgemein" of the page "Haushaltsbuch": the name, the folder and the
  currency of the book, the number of accounts and transactions, the first and the last
  transaction, the last change, and your name. The header of the page shows the name of the book
  and your name. Tell Claude your name in the chat, for example "Nenn mich Alex"
  ([`set_user_name`](reference/mcp-tools.md#set_user_name)).
- The page "Einstellungen > Daueraufträge" of the page "Haushaltsbuch": each payment that comes
  back, with its next date, its status ("Überfällig", "Fällig", "Geplant", "Bezahlt",
  "Beendet"), its amount and how often it comes. When the book has no schedule, the page shows
  the monthly payments that the plugin found in the transactions
  ([`list_schedules`](reference/mcp-tools.md#list_schedules)).
- Claude can read a folder of downloaded bank files and tell what is in it: the bank exports with
  their account and period, the PDF files, the images and the other files. The folder does not
  change ([`scan_folder`](reference/mcp-tools.md#scan_folder)).
- Claude can sort the files of a folder after your yes: bank exports go to
  `Umsatzlisten/<account>/<year>/`, PDF files and images to `Belege/`. No file gets a new name,
  and no file is overwritten or deleted. You can undo the sort
  ([`propose_sort`](reference/mcp-tools.md#propose_sort),
  [`sort_files`](reference/mcp-tools.md#sort_files),
  [`undo_sort`](reference/mcp-tools.md#undo_sort)).

### Changed

- The command `/beancount:init` is now
  [`/beancount:onboarding`](reference/commands/onboarding.md). Type the new name. The old name
  does not work any more.
- [`/beancount:onboarding`](reference/commands/onboarding.md) first asks how you start:
  „Eigene Umsatzlisten übernehmen“ or „Testbuch ansehen“. Then it asks for the target group,
  „Kleinunternehmen“ or „Private“. With „Testbuch ansehen“, Claude creates the Testbuch at once.
  Your own book gets the name and the starter chart of your target group, in euro. The command
  has no arguments any more. At the end, Claude offers to open the app "Haushaltsbuch" in the
  browser. The guide [Try the plugin with a Testbuch](guides/try-the-plugin-with-a-testbuch.md)
  starts with `/beancount:onboarding`.
- With „Eigene Umsatzlisten übernehmen“,
  [`/beancount:onboarding`](reference/commands/onboarding.md) asks for the folder of your bank
  files and creates the book in that folder. Claude reads the folder, proposes a name for each
  account and shows the sort of the files. After your yes, Claude sorts the files, offers the
  starter chart and takes over the transactions of each account after one preview. The
  transactions come in without a category. To undo the sort, write „Mach das Sortieren
  rückgängig“ or use [`/beancount:undo`](reference/commands/undo.md).
- The page "Jahresbericht" keeps the search of the tabs "Ausgaben", "Einnahmen", "Unterschiede"
  and "Forecast" in its address. A reload or a link shows the same search. The search stays when
  you select another year and drops when you select another tab. See
  [The page in the browser](learn.md#the-page-in-the-browser).
- Claude answers in the same way in each command and in a chat about the book: friendly, patient
  and short, in plain words. Claude answers in the language of your message. Claude says
  "Buchung", not "transaction", and "Umsatzliste", not "CSV". The plan to pay off debts uses
  these rules too.
- The charts over time of the page "Haushaltsbuch" draw no gray band at the pointer any more.
  Put the pointer on a date: a box shows the date and the value of each line at that date, in the
  order of the legend. An expected value shows only from its first expected date. A budget is a
  dashed line in steps, on top of the other lines.
- The month charts of the tabs "Ausgaben" and "Einnahmen" of the page "Jahresbericht" are lines,
  not bars. The running month is a dashed segment "Erwartet bis Monatsende".
- The page "Jahresbericht" counts a month as complete when the book has entries up to its last
  day. With entries up to 31 December, the year has no running month.
- The page "Haushaltsbuch" shows its headings in fewer, clearly different sizes. The title of a
  message such as "Noch keine Einnahmen" or "Keine Buchungen gefunden" is now as large as the
  title of a chart, not larger.
- The tab "Prognose" of the page "Jahresbericht" is now "Forecast", as the new page.
- The page "Jahresbericht" shows a low balance in the forecast as a small yellow label, not as a
  large yellow box. The cause and the link "Kommende Zahlungen ansehen" are next to it. The cause
  gives the date as "15. März 2027" and the amount in whole euros.
- The cause next to the label of a low balance names the larger sum before the lowest day. When
  the variable expenses of the budget take more money than the upcoming payments, the cause names
  the variable expenses. Otherwise it names the largest payment.
- The syntax reference of each list opens from the button "Suchsyntax anzeigen" under the search
  field. You can change its width. Close it with the button at the upper right or with Escape.
- To see the book in the browser, the plugin recommends the app "Haushaltsbuch"
  ([`/beancount:report`](reference/commands/report.md)) in place of Fava. The guide
  [Examine the book in Fava](guides/examine-the-book-in-fava.md) stays.
- You do not install the git program any more. The plugin keeps the history of the book itself, in the same
  hidden `.git` folder. Books that you made before keep their history and their undo. See
  [The book](learn.md#the-book).
- The [quick start](quick-start/claude-desktop.md) needs no terminal: Claude installs uv
  from the **Code** tab. The commands to install it yourself are in a closed block.
- The [guides](README.md#guides) use plain words. They tell how to copy the path of a file. Claude
  proposes the account of a statement. The word for the place of the book is "folder".
- [Learn](learn.md) and the command pages use plain words. Learn tells how to make a backup of
  the book and how to show hidden folders.
- The documentation for end users moved to `docs/`. The [index](README.md) links to each page.
- The [README of the repository](https://github.com/b0r1sp/beancount-plugin#readme) is a landing
  page with a section for users and a section for developers.
- The [quick start](quick-start/claude-desktop.md) covers only the Claude desktop app: Cowork, the
  new Claude experience and the **Code** tab. The install for Claude Code in a terminal moved to
  the developer docs:
  [Install for development](https://github.com/b0r1sp/beancount-plugin/blob/main/dev/README.md#install-for-development).

### Removed

- The HTML report. `/beancount:report` opens the page in the browser instead. The balance sheet
  and the income statement are in the Excel workbook: type `/beancount:report excel`. See
  [`generate_report`](reference/mcp-tools.md#generate_report).

## 0.3.0 - 2026-12-06

### Added

- Categorisation rules. A rule puts the rows of a counterparty on one account. The rules are in
  the file `rules.beancount`. See [Categorisation rules](reference/mcp-tools.md#add_rule).
- The MCP tools `add_rule`, `list_rules` and `remove_rule`. `commit_proposal` with
  `remember=true` keeps the accounts that you selected as rules.
- Account proposals from the history of the book. See
  [Proposed accounts](reference/mcp-tools.md#propose_transactions).
- The summary of an import shows the source of each account. See
  [Proposed accounts](reference/mcp-tools.md#propose_transactions).
- Starter charts of accounts in German (Austria) and English. `/beancount:init` offers
  them. See the MCP tool `starter_chart` in the [MCP tools](reference/mcp-tools.md#starter_chart).
- The skill `beancount-accounting` has conventions for a household book, for example loans,
  children and sinking funds.

### Changed

- `propose_transactions` reads a statement from its `file_path` in place. It does not copy the
  file into the book. See [Statement import](reference/mcp-tools.md#propose_transactions).
- Bank Austria: the payee of a payment through SumUp, PayPal or Klarna keeps the name of the
  merchant. Example: "SUMUP VETTORE" instead of "SUMUP".

### Fixed

- Bank Austria: the import finds the IBAN of the counterparty also in the "Belegdaten" and in the
  booking text, if the account columns are empty.
- An import into a book with its own included files no longer opens its accounts a second time.
- The month charts of the page "Jahresbericht" (tabs "Ausgaben" and "Einnahmen") and of the page
  "Kennzahlen" show a month with a negative sum under the zero line. Before, the line was cut. A
  sum is negative when money comes back, for example on a credit card account.

## 0.2.0 - 2026-12-02

### Added

- Import of the Bank Austria "Umsatzliste" (`.xls`). See
  [Bank Austria export](reference/mcp-tools.md#propose_transactions).
- `propose_transactions` reads a statement from a local file. Give the full path in `file_path`.
  The size of the file is not a problem for the model.
- The command `/beancount:location` and the MCP tool `set_book_location`. They set the directory
  of the book. See [Use a different folder for the book](guides/use-a-different-directory.md).

### Changed

- The import identifies a payee by the IBAN of the counterparty, not by the name. See
  [Statement import](reference/mcp-tools.md#propose_transactions).
- The import recognises column headers with umlauts in other spellings, for example `Waehrung`
  and `Empfaenger`.
