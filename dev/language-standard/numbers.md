# Language standard: Numbers, amounts and dates

This file is a module of the language standard. Read the core rules in
[`dev/language-standard.md`](../language-standard.md) first. The rules in this module are mandatory in the
same way. The section numbers and rule identifiers are the same as in the original single file.

Sources: the decision in [ADR 0001](../adr/0001-design-workflow.md), the format functions of the
report UI (`plugin/ui/src/format.ts`) and `docs/research/plan-forecast-variance.md` (branch
`feature/plan-forecast`).

## 17. Numbers, amounts and dates

### Amounts

- **F-1** Write an amount in this format: a period between groups of three digits, a comma before
  the decimal places, a no-break space, then the currency sign after the number. Example:
  "1.234,56 €". Use the same format on all pages, in tables, charts, tooltips and messages.
- **F-2** For a negative value, use the minus sign "−" (U+2212), not the hyphen "-". Put it directly
  before the number: "−1.234,56 €".
- **F-3** In a view of only expenses or only income, show the amounts as positive values. The
  title or the column name tells the direction. In a view that mixes the two directions (account
  balance, cash flow, transactions of an account), show outflows with "−" and inflows without a
  sign. Do not use color as the only signal of the direction (A-10).
- **F-4** For a difference (plan against actual, change from the last period), always show the
  sign: "+120 €", "−80 €", "±0 €".
  - Exception: a remaining amount is not a difference. "Übrig" (budget minus spent, see the
    [glossary](glossary.md#terms-of-the-target-groups)) has no "+": "62 €", "0 €". A value below
    zero keeps the minus sign (F-2): "−80 €".
- **F-5** Use the minimum number of decimal places (D-16):
  - Transactions, balances and tables with exact values: 2 decimal places.
  - Charts, metrics and summaries: whole euros.
  - Large values in metrics and on axes: "Tsd." and "Mio." with one decimal place at maximum:
    "3,4 Mio. €", "12 Tsd. €". This is an exception to L-21.
  - Show one value with one precision on all components of a page (V-11). This is an exception
    to the first item: a table shows a value of a chart with the precision of the chart. Example:
    the chart shows the sum of a category in a month in whole euros, so the grid shows the same
    sum in whole euros.
- **F-6** For a currency that is not the currency of the book, write the ISO code after the
  number: "1.234,56 USD". Do not convert in the UI. The conversion comes from Beancount.
- **F-7** Put a no-break space between a number and its unit or currency sign, so that they stay on
  one line: "12 %", "1.234,56 €".

### Dates and periods

- **F-8** Write a date in a table or a list as "07.12.2026": two digits for the day and the month,
  four digits for the year. In running text and titles, write "7. Dezember 2026".
- **F-9** Use the Austrian month names: "Jänner", "Februar", "März", "April", "Mai", "Juni", "Juli",
  "August", "September", "Oktober", "November", "Dezember". On axes and in narrow columns, use
  these short forms: "Jän.", "Feb.", "März", "Apr.", "Mai", "Juni", "Juli", "Aug.", "Sep.", "Okt.",
  "Nov.", "Dez.".
- **F-10** Write a period in full: "Jänner 2026", "1. Quartal 2026", "2026". For a range, use an en
  dash without spaces: "01.01.–31.03.2026", "Jänner–März 2026".
  - If the two ends of a range are in different years, write the year at each end: "Dezember
    2026–Dezember 2028".
  - In a sentence, write a range with "von" and "bis", not with a dash: "Der Plan gilt von
    Jänner 2027 bis Dezember 2028." Do not mix the two forms: not "von Jänner–März". Use the
    dash in titles, labels, tables and on axes.
  - Write one end of a range with "ab" or "bis": "Gilt ab Jänner 2027", "Ziel bis Dezember
    2028 nicht erreichbar".
- **F-11** If a value uses a different period than the page, tell the period in the subtitle or
  the unit text (C-31).

### Percent

- **F-15** Write a percent value as a number, a no-break space and the percent sign (F-7):
  "12 %". Put a comma before the decimal places: "4,5 %". Do not write "12%" or "0,12".
  - An interest rate has 1 decimal place at minimum and 2 at maximum: "4,0 %", "7,25 %".
  - A share and a change have no decimal places: "18 %". A change always shows its sign
    (F-4): "+105 %", "−12 %", "±0 %".
  - Show one value with one precision on all components of a page (F-5, V-11).

- **F-16** Write a time of day as hours and minutes with a colon, in the 24-hour form: "14:05"
  (D-13). Do not add "Uhr" in a table, a list or the header of a message.

### Accounts

- **F-12** Show the short name of an account, not the full Beancount path. Correct: "Miete".
  Incorrect: "Expenses:Wohnen:Miete". Show the full path in a tooltip (H-4) or in a detail view.
  Prefer the label of the category if the book has one.

### Implementation

- **F-13** Use one shared format function for each type of value: amount, signed difference,
  number, percent (F-15), date (F-8), time of day (F-16). Do not format a value inside a component.
- **F-14** Do not use `Intl.NumberFormat('de-AT', { style: 'currency' })` without a check. It gives
  "€ 1.234,56" (currency sign before the number) and groups plain numbers with a space
  ("1 234,5"). Both are not the format of F-1. Section 21 of
  [`components.md`](../design-standard/components.md) names the helper to use.
