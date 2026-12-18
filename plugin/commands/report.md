---
description: Open the report of the book in the browser, or make an Excel workbook with the balance sheet and the income statement.
argument-hint: "[excel] [as-of date YYYY-MM-DD] [period start YYYY-MM-DD]"
---

Show the report of the user's Beancount book. Arguments: `$ARGUMENTS`
(first token = `excel` or `xlsx` for the Excel workbook, else the page in the browser; the next
tokens apply only to the workbook: second token = optional as-of date `YYYY-MM-DD`, default
today; third token = optional first day of the income statement `YYYY-MM-DD`, default 1 January
of the as-of year).

1. Call `book_status`. If there is no book, tell the user to run `/beancount:onboarding`. If the
   book is empty, tell the user to import data with `/beancount:ingest`. In both cases, stop.

2. Select the branch from the first token:
   - `excel` or `xlsx`: go to step 4 (the Excel workbook).
   - No argument, or each other first token (for example `html`): go to step 3 (the page in
     the browser). The plugin makes no HTML file any more. The page replaces it.

3. **The page in the browser.** Call `open_ui`. Answer in German with these exact sentences.
   `<Name>` is the name of the book from `book_status`. `<URL>` is `url` from the result.
   - `opened` is true: "Die Seite ist im Browser offen. Sie zeigt das Buch <Name> und bleibt
     aktuell, solange die Claude-App läuft." Do not give the URL.
   - `opened` is false: "Der Browser hat sich nicht geöffnet. Öffne diese Adresse: <URL>" Then:
     "Die Seite zeigt das Buch <Name> und bleibt aktuell, solange die Claude-App läuft."
   - The page has no balance sheet and no income statement. If the user wants them, offer the
     Excel workbook: `/beancount:report excel`.
   Then stop. Do not do step 4.

4. **The Excel workbook.** Call
   `generate_report(format="xlsx", as_of=<date or "">, period_start=<date or "">)`.
   - Give the user the exact path that the tool returns.
   - Tell them that the workbook has four sheets: Balance sheet, Income statement, Transactions,
     and To check (the entries flagged `!`, waiting for an answer).
   - The income statement covers the period only (year to date unless a start was given). The
     balance sheet is cumulative. It carries the profit of the earlier years as an Equity row
     "Retained earnings (before <period start>)". An amount with no price into the currency of
     the book is listed as "not converted" and is in no total. If there are such amounts, name
     them.
   - Give the net worth and the net income of the period from `book_status`.

Take each number from the tools. Do not calculate a number yourself.

Write each answer to the user with the rules of the skill `beancount-voice`.
