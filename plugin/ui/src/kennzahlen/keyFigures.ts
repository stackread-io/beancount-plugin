// Model of the page "Berichte › Kennzahlen" (spec #135, ADR 0018): the income and the expenses of
// each month of a period, and the TimeChart configuration (PT-12) of the line chart of the page.
// No EUI component (IM-1): pure functions; KennzahlenPage.tsx shows the page, src/chart/
// TimeChart.tsx draws the chart. EUI pages (CR-15): none here.
// Definitions (spec #135, Q7, Q11, V5): "Einnahmen" is the sum of the income categories, "Ausgaben"
// the sum of all expense groups. A complete month is a month of the period before the running
// month (the month of the last booked day, Q11 of ADR 0014). The chart shows only the complete
// months (F-11): a running month falls at its end and looks like a drop.
// Rules: C-3 and C-4 (a time series as lines), BU-1 (2 lines), D-7 and CR-7 (the title tells the
// measure, the unit, the period), D-6a (the subtitle), D-33 (the description tells the main
// message; it compares with `>`: an equal month is not "höher", review R12), F-10 (the period
// through format.ts), V-11 and the glossary (the words of the target group "Private").
import type { TimeChartProps } from '../chart/TimeChart';
import { formatCount } from '../format';
import { cents, monthsOf, periodRows, type IsoMonth, type Period } from '../budget/model';
import { periodText } from '../budget/overview';
import { REPORT_HOME } from '../report/ReportPage';
import { valueDomainOf } from '../report/monthChart';
import type { Book } from '../report/types';

export const KENNZAHLEN_TITLE = 'Kennzahlen';
export const KENNZAHLEN_HASH = '#berichte/kennzahlen';

/** The chart shows from this number of complete months of the period on (V5). */
export const MIN_CHART_MONTHS = 2;

export const LOADING_LABEL = KENNZAHLEN_TITLE;
export const FEW_MONTHS_TITLE = 'Noch zu wenige abgeschlossene Monate';
export const FEW_MONTHS_TEXT = `Das Diagramm zeigt Einnahmen und Ausgaben ab ${formatCount(MIN_CHART_MONTHS)} abgeschlossenen Monaten im Zeitraum. Wähle im Feld Zeitraum einen längeren Zeitraum aus.`;
export const NO_BOOKINGS_TEXT = 'Wähle im Feld Zeitraum einen anderen Zeitraum aus.';
/** ST-2: the running year has no bookings, so only an import in the chat adds them. */
export const NO_BOOKINGS_HOME_TEXT = 'Importiere im Chat einen Kontoauszug.';
export const SHOW_THIS_YEAR = 'Dieses Jahr anzeigen';
export const VIEW_REPORT = 'Jahresbericht ansehen';

/** "Keine Buchungen im Zeitraum Jänner–März 2026" (ST-1). */
export function noBookingsTitle(period: Period): string {
  return `Keine Buchungen im Zeitraum ${periodText(period)}`;
}

/** The income and the expenses of each month of a period. */
export interface MonthFigures {
  /** The months of the period, in their order. */
  months: IsoMonth[];
  /** The booked income of each month of `months`, with cents. */
  income: number[];
  /** The booked expenses of each month of `months`, with cents. */
  expenses: number[];
  /** The months of `months` before the running month. */
  completeMonths: IsoMonth[];
  /** False when no category has a booked amount in the period. */
  hasBookings: boolean;
}

/**
 * The income and the expenses of each month of `period`.
 *
 * @param running The running month: the month of the last booked day. A month before it is complete.
 */
export function monthFigures(books: Book[], period: Period, running: IsoMonth): MonthFigures {
  const months = monthsOf(period);
  const rows = periodRows(books, period);
  const income = months.map(() => 0);
  const expenses = months.map(() => 0);
  for (const row of rows) {
    const target = row.kind === 'income' ? income : expenses;
    row.months.forEach((cell, index) => {
      target[index] = cents(target[index] + cell.booked);
    });
  }
  return {
    months,
    income,
    expenses,
    completeMonths: months.filter((month) => month < running),
    hasBookings: rows.some((row) => row.months.some((cell) => cell.booked !== 0)),
  };
}

/** True when the period has enough complete months for the chart (V5). */
export function showsChart(figures: MonthFigures): boolean {
  return figures.completeMonths.length >= MIN_CHART_MONTHS;
}

export type IncomeExpensesChart = Omit<TimeChartProps, 'height' | 'titleLevel'>;

/**
 * The line chart of the income and the expenses of the complete months (V1, V2, V5), or `null`
 * with fewer than 2 complete months: then the page shows the empty state of the chart.
 */
export function incomeExpensesChart(figures: MonthFigures): IncomeExpensesChart | null {
  if (!showsChart(figures)) return null;
  const months = figures.completeMonths;
  const count = months.length;
  // The complete months are the first months of the period.
  const income = figures.income.slice(0, count);
  const expenses = figures.expenses.slice(0, count);
  const range = periodText({ from: months[0], to: months[count - 1] });
  const higher = income.filter((value, index) => value > expenses[index]).length;
  return {
    title: `Einnahmen und Ausgaben je Monat in €, ${range}`,
    subtitle: 'Nur abgeschlossene Monate',
    description: `Einnahmen und Ausgaben je Monat, ${range}. In ${formatCount(higher)} von ${formatCount(count)} Monaten sind die Einnahmen höher als die Ausgaben.`,
    unit: 'month',
    link: { label: VIEW_REPORT, href: REPORT_HOME },
    valueDomain: valueDomainOf([...income, ...expenses]),
    // Each second hue of the palette: its neighbours are similar (overviewChart.ts).
    series: [
      { id: 'income', label: 'Einnahmen', type: 'line', hue: 0, data: months.map((date, i) => ({ date, value: income[i] })) },
      { id: 'expenses', label: 'Ausgaben', type: 'line', hue: 2, data: months.map((date, i) => ({ date, value: expenses[i] })) },
    ],
  };
}
