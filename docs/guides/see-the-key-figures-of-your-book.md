# See the key figures of your book

The page "Kennzahlen" shows whether you spend less than you earn. A line chart shows your income
and your expenses for each month of a period. Cards below the chart show the key figures of the
period and of the running month, and an outlook.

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
| "Kennzahlen im …" | The cards of the month of your last booking, for example "Kennzahlen im Dezember 2026". The row shows only when the period holds this month and is longer than it. See [The cards of the running month](#the-cards-of-the-running-month). |
| "Ausblick" | The cards of the outlook: your debts, your plan, the year and your balance. See [The cards of the outlook](#the-cards-of-the-outlook). |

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

### The cards of the running month

The running month is the month of your last booking. Its cards do not follow the period.

| Card | What it shows | Opens |
| --- | --- | --- |
| "Ausgaben im Dezember" | Your expenses of the running month up to your last booking. "↓ −2 % zum 1.–7. November" compares them with the same days of the last month. The arrow and the sign show the direction; the change is not good or bad by itself. | "Budget › Übersicht" of the running month |
| "Unterschied zum Budget" | The expected expenses at the end of the month minus the budget of your active plan, with a sign: "+100 €" means 100 € more than the budget. Each category expects its budget, or its booked amount when that is higher, as on the page "Forecast". The badge "Im Budget" or "Über Budget" tells the status. | "Budget › Übersicht" of the running month |
| "Unterschied zum Budget" with "Kein Budget" | You have no active plan, or your plan does not hold the running month. The subtitle tells why, for example "Kein Plan aktiv". | "Plan › Neuer Plan" |
| "Ausgaben pro Monat" | The average expenses of the last 3 complete months. The subtitle names them, for example "Durchschnitt September–November 2026". | — |
| "Nettovermögen" | Vermögen minus Schulden: the balances of today of all your asset accounts minus your debts. A negative value has an arrow that points down and the text "Mehr Schulden als Vermögen". | "Konten › Kontenplan" |

### The cards of the outlook

The outlook starts at your last booking. Its cards do not follow the period.

| Card | What it shows | Opens |
| --- | --- | --- |
| "Schuldenfrei in" | The months until you have paid all your debts, for example "15 Monate". The basis is the balance, the interest rate and the minimum payment of each debt, and your usual month: the average of the last 3 complete months. Each month, you pay what you usually pay to your debts plus your usual surplus, at least the minimum payments. The subtitle names this amount and the months, for example "1.240 € pro Monat, Durchschnitt September–November 2026". Each month adds the interest, pays each minimum payment and pays the rest to the debt with the highest interest rate. Without debts, the card shows "Keine Schulden". | "Plan › Aktiver Plan", when you have an active plan |
| "Ziel des aktiven Plans" | The progress to the goal of your active plan, in percent and as a bar. For a debt plan: the share of the debts at the start of the plan that you paid since then. For each other plan: the share of the months of the plan before the running month. | "Plan › Aktiver Plan" |
| "Ziel des aktiven Plans" with "Kein Plan" | You have no active plan. | "Plan › Neuer Plan" |
| "Erwarteter Überschuss bis Jahresende" | Income minus expenses of the running year, with a sign: the booked amounts up to your last booking, then the amounts of your active plan, as on the page "Forecast". A negative value has an arrow that points down and the text "Mehr Ausgaben als Einnahmen". Without an active plan, the card shows "k. A.". | "Budget › Forecast" of the running year |
| "Tiefster Kontostand" | The lowest expected balance of your current account in the next 6 months, with its month, for example "Erwartet im März 2027, nächste 6 Monate". A negative value has an arrow that points down and the text "Unter 0 €". | "Jahresbericht", tab "Forecast" |

"k. A." means that the page cannot load or calculate the value. The subtitle tells why when the
page knows it, for example "Zinssatz oder Mindestrate fehlt".

The address of the page keeps the period, for example `#berichte/kennzahlen?von=2026-01&bis=2026-03`.
When you load the page again, it shows the same period.
