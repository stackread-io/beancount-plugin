# See the key figures of your book

The page "Kennzahlen" shows whether you spend less than you earn. A line chart shows your income
and your expenses for each month of a period.

## Before you start

- Read [The page in the browser](../learn.md#the-page-in-the-browser).
- You need a book with bookings. To try the page on example data, use a Testbuch:
  [Try the plugin with a Testbuch](try-the-plugin-with-a-testbuch.md).

## Steps

1. Open the page "Haushaltsbuch". Type [`/beancount:report`](../reference/commands/report.md) in
   the chat.
2. In the menu, select "Berichte › Kennzahlen". The page shows the running year: from January to
   the month of your last booking.
3. To show a different period, select the button with the period, for example
   "Jänner–Dezember 2026". Select a range, for example "Letzter Monat" or "Letztes Jahr". Or select
   the months in the fields "Erster Monat" and "Letzter Monat".
4. Point to a month in the chart. The chart shows the income and the expenses of that month.
5. To see the categories of a month, select the link "Jahresbericht ansehen" in the header of the
   chart.

## Result

The page shows these parts:

| Part | What it shows |
| --- | --- |
| Description of the page | The date of your last booking: "Buchungen bis 7. Dezember 2026." |
| Line chart | One line for the income and one line for the expenses of each complete month of the period. The month of your last booking is not complete, so the chart does not show it. |
| "Noch zu wenige abgeschlossene Monate" | The period has fewer than 2 complete months, for example "Letzter Monat". Select a longer period. |
| "Keine Buchungen im Zeitraum …" | The period has no bookings. Select "Dieses Jahr anzeigen", or select a different period. |

The address of the page keeps the period, for example `#berichte/kennzahlen?von=2026-01&bis=2026-03`.
When you load the page again, it shows the same period.
