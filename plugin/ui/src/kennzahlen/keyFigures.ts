// Model of the page "Berichte › Kennzahlen" (spec #135, ADR 0018): the income and the expenses of
// each month of a period, the TimeChart configuration (PT-12) of the line chart of the page, and the
// key figures and the metric cards (PT-17) of the row of the period (ticket #279).
// No EUI component (IM-1): pure functions; KennzahlenPage.tsx shows the page, src/chart/
// TimeChart.tsx draws the chart, MetricGrid.tsx draws the cards. EUI pages (CR-15): none here.
// Definitions (spec #135, Q7, Q11, V5): "Einnahmen" is the sum of the income categories, "Ausgaben"
// the sum of all expense groups. A complete month is a month of the period before the running
// month (the month of the last booked day, Q11 of ADR 0014). The chart shows only the complete
// months (F-11): a running month falls at its end and looks like a drop.
// Key figures (Q7, Q11, Q15, Q22, glossary): "Überschuss" is income minus expenses; "Sparquote" is
// the surplus divided by the income, a share without "+"; "Fixkosten" is the share of the expense
// group "Fixkosten" in the expenses; "Ausgaben pro Monat" is the average of the complete months.
// A value that cannot be calculated is NaN: the card shows "k. A." (C-30).
// Rules of the cards: BU-5 (4 cards in a row), C-22 and C-31a (a period with the running month
// names the last booked day; an average names its complete months; no subtitle that repeats the
// heading of the row, review R10), C-26 (a negative surplus has an arrow, review R5), C-27a and
// D-33 (a trend shows only complete months; its text names them, review R2), F-4, F-7, F-13 and
// F-15 (the values through format.ts, reviews R3 and R4), PG-12 (the targets of Q17).
// Rules: C-3 and C-4 (a time series as lines), BU-1 (2 lines), D-7 and CR-7 (the title tells the
// measure, the unit, the period), D-6a (the subtitle), D-33 (the description tells the main
// message; it compares with `>`: an equal month is not "höher", review R12), F-10 (the period
// through format.ts), V-11 and the glossary (the words of the target group "Private").
import type { TimeChartProps } from '../chart/TimeChart';
import {
  formatCount,
  formatLongDate,
  formatMetricAmount,
  formatShare,
  formatSignedMetricAmount,
} from '../format';
import { cents, monthsOf, periodRows, type IsoMonth, type Period } from '../budget/model';
import { periodText } from '../budget/overview';
import { REPORT_HASH, REPORT_HOME } from '../report/ReportPage';
import { valueDomainOf } from '../report/monthChart';
import type { Book } from '../report/types';
import type { MetricCard } from './MetricGrid';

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
  /** The booked expenses of the group "Fixkosten" of each month of `months`, with cents. */
  fixedCosts: number[];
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
  const fixedCosts = months.map(() => 0);
  for (const row of rows) {
    const target = row.kind === 'income' ? income : expenses;
    const isFixed = row.kind === 'expense' && row.group === 'Fixkosten';
    row.months.forEach((cell, index) => {
      target[index] = cents(target[index] + cell.booked);
      if (isFixed) fixedCosts[index] = cents(fixedCosts[index] + cell.booked);
    });
  }
  return {
    months,
    income,
    expenses,
    fixedCosts,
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

/** The key figures of a period (Q9, Q11, Q15, Q22). A value that cannot be calculated is NaN. */
export interface PeriodKeyFigures {
  /** The income of the period: all months, with the running month. */
  income: number;
  /** The expenses of the period: all groups, all months. */
  expenses: number;
  /** Income minus expenses. */
  surplus: number;
  /** The surplus in percent of the income. NaN without income. */
  savingsRate: number;
  /** The expenses of the group "Fixkosten" in percent of the expenses. NaN without expenses. */
  fixedShare: number;
  /** The average expenses of the complete months. NaN without a complete month (C-31a, C-30). */
  averageMonth: number;
}

const sum = (values: number[]): number => cents(values.reduce((total, value) => total + value, 0));

/** The key figures of the period of `figures`. */
export function periodKeyFigures(figures: MonthFigures): PeriodKeyFigures {
  const income = sum(figures.income);
  const expenses = sum(figures.expenses);
  const surplus = cents(income - expenses);
  const complete = figures.completeMonths.length;
  return {
    income,
    expenses,
    surplus,
    savingsRate: income > 0 ? (surplus / income) * 100 : Number.NaN,
    fixedShare: expenses > 0 ? (sum(figures.fixedCosts) / expenses) * 100 : Number.NaN,
    averageMonth: complete > 0 ? cents(sum(figures.expenses.slice(0, complete)) / complete) : Number.NaN,
  };
}

/** The targets of the cards (Q12, Q17): the tabs of the page "Jahresbericht". */
export const INCOME_TARGET = `${REPORT_HASH}/einnahmen`;
export const EXPENSES_TARGET = `${REPORT_HASH}/ausgaben`;

/** "Kennzahlen Jänner–Dezember 2026": the heading of the row names the period (V4, PT-17). */
export function periodHeading(period: Period): string {
  return `Kennzahlen ${periodText(period)}`;
}

/** True when `period` holds the running month: then it is not complete (C-31a). */
export function holdsRunningMonth(period: Period, running: IsoMonth): boolean {
  return period.from <= running && running <= period.to;
}

/** "Durchschnitt September–November 2026", or the text for no complete month (C-31a). */
export function averageSubtitle(completeMonths: IsoMonth[]): string {
  if (completeMonths.length === 0) return NO_COMPLETE_MONTH;
  return `Durchschnitt ${periodText({ from: completeMonths[0], to: completeMonths[completeMonths.length - 1] })}`;
}

export const NO_COMPLETE_MONTH = 'Noch kein Monat abgeschlossen';

/**
 * The 4 cards of the row of the period (Q9, Q14, Q15, Q17, Q22).
 *
 * @param bookedUntil The last booked day. A period with the running month names it (C-31a).
 */
export function periodCards(
  figures: MonthFigures,
  period: Period,
  running: IsoMonth,
  bookedUntil: string | null,
): MetricCard[] {
  const key = periodKeyFigures(figures);
  const booked = holdsRunningMonth(period, running) && bookedUntil ? `Gebucht bis ${formatLongDate(bookedUntil)}` : undefined;
  // C-27a, D-33, review R2: a trend shows only the complete months, from 2 on; a running month
  // falls at its end and looks like a drop. Its text names the complete months.
  const complete = figures.completeMonths.length;
  const range = complete > 0 ? periodText({ from: figures.completeMonths[0], to: figures.completeMonths[complete - 1] }) : '';
  const trend = (label: string, values: number[]) =>
    complete >= MIN_CHART_MONTHS
      ? { trend: values.slice(0, complete), trendDescription: `${label} je abgeschlossenem Monat, ${range}.` }
      : {};
  const surplusByMonth = figures.income.map((value, index) => cents(value - figures.expenses[index]));
  return [
    {
      title: 'Einnahmen',
      subtitle: booked,
      value: key.income,
      format: formatMetricAmount,
      href: INCOME_TARGET,
      ...trend('Einnahmen', figures.income),
    },
    {
      title: 'Ausgaben',
      subtitle: booked,
      value: key.expenses,
      format: formatMetricAmount,
      extra: { label: 'Fixkosten', value: formatShare(key.fixedShare) },
      href: EXPENSES_TARGET,
      ...trend('Ausgaben', figures.expenses),
    },
    {
      title: 'Überschuss',
      subtitle: booked ?? 'Einnahmen minus Ausgaben',
      value: key.surplus,
      format: formatSignedMetricAmount,
      // C-26, review R5: a negative surplus has an arrow that points down as second signal.
      extra: { label: 'Sparquote', value: formatShare(key.savingsRate), ...(Math.round(key.surplus) < 0 ? { icon: '↓' } : {}) },
      ...trend('Überschuss', surplusByMonth),
    },
    {
      title: 'Ausgaben pro Monat',
      subtitle: averageSubtitle(figures.completeMonths),
      value: key.averageMonth,
      format: formatMetricAmount,
      href: EXPENSES_TARGET,
      ...trend('Ausgaben', figures.expenses),
    },
  ];
}

/** The main message of the row of the period for screen readers (D-33). */
export function periodDescription(figures: MonthFigures): string {
  const key = periodKeyFigures(figures);
  return `Einnahmen ${formatMetricAmount(key.income)}, Ausgaben ${formatMetricAmount(key.expenses)}, Überschuss ${formatSignedMetricAmount(key.surplus)}.`;
}
