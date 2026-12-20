# Plan: Show the correct balance of each account over time

Status: draft. The grilling (step 5) is open. Section 9 has no decision yet.

## 1. Goal

- End user: a person who keeps a household book, also with a broker account.
- Time of the end user: some minutes, some times in a month.
- Primary goal: see how the balance of an account, or of a group of accounts, changes from month
  to month.
- Secondary goals: trust the value. The last point of the chart, the line "Saldo" and the column
  "Saldo" of the tree show the same value.

## 2. Pattern and base

- Pattern: PT-12 (time chart), PT-0 (logic)
- Base in the code:
  - `plugin/mcp/beancount_mcp/reportbook.py` (`book_accounts`) — adapt: a new field with the
    balance at each month end.
  - `plugin/ui/src/konten/accountTree.ts` (`balanceAtMonthEnd`) — adapt: read the new field.
  - `plugin/ui/src/konten/kontenplanChart.ts` — adapt: the text for a row without a line.
- Data source: the tool `report_book` (export of the book, ADR 0011).

## 3. Layout

No change. The page keeps the chart above the tree and the entries (ADR 0019).

## 4. UI text

Proposals. The grilling decides.

| Element | Text (German) | Rule |
| --- | --- | --- |
| Chart title | "Saldo in € am Monatsende, <Konto>, Jänner–Dezember 2026" (no change) | D-7 |
| Text line below the plot, selection with a position | "Wertpapiere zählen mit dem letzten Kurs bis zum Monatsende." | F-6, F-11 |
| Text line below the plot, a row without a line | "Ohne Linie: <Konto>. Für einen Monat fehlt ein Kurs." | D-3, CR-4 |

## 5. Rules that apply

| Rule | How the design applies it |
| --- | --- |
| D-7 | The title tells the measure, the unit, the period and the split. |
| D-26, BU-1 | 5 lines at maximum, as today. |
| D-31, D-33 | The description names the balance of each line at the end of the period. |
| C-3, C-4, C-5 | One line for each row. No stacked lines. |
| F-5 | Whole euros in the chart. 2 decimal places in the line "Saldo". |
| F-6 | The UI does not convert. The conversion comes from Beancount (server). |
| F-11 | The text line tells the date of the price when it is not the date of the point. |
| V-11 | "Saldo" has one meaning on the page. The glossary gets the row. |

## 6. Budget

| Budget | Value in this design | Maximum |
| --- | --- | --- |
| BU-1 | 5 lines | 5 |

## 7. Conflicts and gaps

| Rule or gap | Conflict | Decision of the developer |
| --- | --- | --- |
| gap | The glossary has no row "Saldo". The standards do not tell how a group row values a position. | open (Q2) |
| gap | No rule for a line with an unknown value in some months. | open (Q4) |

## 8. Prototype

- Needed: yes, UI. The developer asked for a prototype for the approval (2026-12-20).
- Branch: `proto/2026-12-20-account-balance-over-time`
- Page: `#konten/kontenplan/Assets:Broker` with the demo data. The demo data has a broker with a
  cash account and a securities account (ETF, a price for each month), and the position FONDS
  without a price before April 2026. The demo data calculates the month ends; in the build, the
  server calculates them.
- Variants:
  - A (`?variant=A`): one line for each row directly below the selection. The securities row has
    a line.
  - B (`?variant=B`): one line with the total of the selection.
- Check: no console error on 4 pages. UI checker: 0 findings. Screenshots in `screenshots/`.
- Defects seen: the text line below the plot has up to 3 sentences. Variant B without a selection
  shows no chart, because the total is not known for Jänner to März (FONDS has no price). The
  switch bar of `prototype.md` is not built: select the variant in the address.

## 9. Decisions

Filled in step 5 (grilling).

| # | Question | Answer | Rules |
| --- | --- | --- | --- |

## 10. EUI pages

None. The design adds no EUI component. `TimeChart` stays as it is.
