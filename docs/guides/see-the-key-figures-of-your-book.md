# See the key figures of your book

The page "Kennzahlen" shows whether you spend less than you earn. A line chart shows your income
and your expenses for each month of a period. Cards below the chart show the key figures of the
period.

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
6. To see the categories behind a key figure, select the title of its card, for example
   "Einnahmen". A card that opens a page has an arrow in its upper-right corner.

## Result

The page shows these parts:

| Part | What it shows |
| --- | --- |
| Description of the page | The date of your last booking: "Buchungen bis 7. Dezember 2026." |
| Line chart | One line for the income and one line for the expenses of each complete month of the period. The month of your last booking is not complete, so the chart does not show it. |
| "Noch zu wenige abgeschlossene Monate" | The period has fewer than 2 complete months, for example "Letzter Monat". Select a longer period. |
| "Keine Buchungen im Zeitraum …" | The period has no bookings. Select "Dieses Jahr anzeigen", or select a different period. |
| "Kennzahlen …" | The cards of the period, for example "Kennzahlen Jänner–Dezember 2026". See [The cards of the period](#the-cards-of-the-period). |

### The cards of the period

| Card | What it shows | Opens |
| --- | --- | --- |
| "Einnahmen" | The sum of your income in the period. | "Jahresbericht", tab "Einnahmen" |
| "Ausgaben" | The sum of your expenses in the period, all groups. "Fixkosten 62 %" is the share of the group "Fixkosten" in the expenses. | "Jahresbericht", tab "Ausgaben" |
| "Überschuss" | Income minus expenses, with a sign: "+1.240 €" or "−320 €". A negative value also has an arrow that points down. "Sparquote 23 %" is the surplus in percent of the income. | — |
| "Ausgaben pro Monat" | The average expenses of the complete months of the period. The subtitle names these months, for example "Durchschnitt Jänner–November 2026". | "Jahresbericht", tab "Ausgaben" |

The month of your last booking is not complete. If the period holds it, a card names your last
booking: "Gebucht bis 7. Dezember 2026". From 2 complete months on, the gray area behind a value
shows the complete months. "k. A." means that the value cannot be calculated, for example an
average without a complete month.

The address of the page keeps the period, for example `#berichte/kennzahlen?von=2026-01&bis=2026-03`.
When you load the page again, it shows the same period.
