// The TimeChart configuration (PT-12) of the tab "Forecast" and the text of the balance warning:
// the balance of the current account on each day, booked up to today and expected after it.
// EUI pages (CR-15, IM-1): none here; see src/chart/TimeChart.tsx.
// Rules: C-3 and C-4 (a line for the balance), D-7, F-10 and F-11 (title with measure, unit, period
// and split; the period follows the horizon), D-24 and D-37 (the expected part in the hue of the
// booked part, dashed, with its own name), D-36 and CR-4 (the band and each line have a text
// label; the explanation line names the band), D-12 and D-12a (TimeChart draws the short month
// names and the year marks on the time axis; the line "Jahreswechsel" marks the new year), D-33
// (description with the main message), E-20, E-20a, T-2 and CR-2 (warning badge: the fact with its
// value and date, the cause, the recommendation), F-2, F-5, F-8 and F-13 (each value through
// format.ts: whole euros for the balance and for the payment of the cause, which is a summary; the
// date of the cause in the running-text form "15. März 2027"), V-11 and the glossary (Gebucht).
// The words "Erwartet", "Girokonto" and "Überziehungsrahmen" come from the plan of spec #73,
// section 4.
import type { TimeChartProps } from '../chart/TimeChart';
import { formatLongDate, formatMonth, formatMonthRange, formatWholeAmount } from '../format';
import {
  addDays,
  firstLowBelowZero,
  hasForecast,
  horizonEnd,
  largestPaymentBefore,
  lowestExpected,
  plannedOutflowsUntil,
  variableExpensesUntil,
  type BalanceDay,
  type Horizon,
  type UpcomingPayment,
  type VariableMonth,
} from './forecast';
import type { Book } from './types';

export const BOOKED_LABEL = 'Gebucht';
export const EXPECTED_LABEL = 'Erwartet';
export const TODAY_LABEL = 'Heute';
export const YEAR_CHANGE_LABEL = 'Jahreswechsel';

export type BalanceChartConfig = Pick<
  TimeChartProps,
  'title' | 'description' | 'series' | 'unit' | 'bands' | 'referenceLines' | 'explanation' | 'valueDomain'
>;

/** "Unter dem Überziehungsrahmen (−1.000 €)": the label of the band (D-36). */
export function overdraftBandLabel(book: Book): string {
  return `Unter dem Überziehungsrahmen (${formatWholeAmount(book.overdraftLimit)})`;
}

/** `true` when the value shows as a negative amount in whole euros: −0,40 € shows as "0 €". */
const isBelowZero = (value: number): boolean => Math.round(value) < 0;

/**
 * The range of the value axis: round values around the balance, with room under the overdraft
 * limit, so that the chart shows the band. 969 to 24.300 with the limit −1.000 gives −5.000 to
 * 25.000.
 */
export function balanceDomainOf(values: number[], overdraftLimit: number): { min: number; max: number } {
  const lowest = Math.min(0, overdraftLimit, ...values);
  const highest = Math.max(0, ...values);
  const range = Math.max(highest - lowest, 100);
  const magnitude = 10 ** Math.floor(Math.log10(range / 6));
  const step = [1, 2, 5, 10].map((factor) => factor * magnitude).find((value) => value >= range / 6)!;
  const min = Math.floor((Math.min(lowest, overdraftLimit - range * 0.08)) / step) * step;
  // A balance that is never above zero still gets one step above zero.
  return { min, max: Math.max(Math.ceil(highest / step) * step, step) };
}

/** The main message of the chart (D-33). */
function describe(book: Book, days: BalanceDay[], end: string): string {
  const low = lowestExpected(days);
  if (!low) {
    if (days.length === 0) return `Das Buch hat noch keinen gebuchten Kontostand im Jahr ${book.year}.`;
    const lowest = days.reduce((min, day) => (day.value < min.value ? day : min));
    return `Gebuchter Kontostand des Girokontos im Jahr ${book.year}. Der tiefste Stand ist ${formatWholeAmount(lowest.value)} im ${formatMonth(lowest.date)}.`;
  }
  const lowText = `${formatWholeAmount(low.value)} im ${formatMonth(low.date)}`;
  if (!isBelowZero(low.value)) {
    return `Der Kontostand sinkt bis ${formatMonth(end)} nicht unter ${formatWholeAmount(0)}. Der tiefste erwartete Stand ist ${lowText}.`;
  }
  const start = `Der Kontostand sinkt bis ${formatMonth(low.date)} auf ${formatWholeAmount(low.value)}`;
  return low.value < book.overdraftLimit
    ? `${start} und liegt dann unter dem Überziehungsrahmen.`
    : `${start} und bleibt über dem Überziehungsrahmen.`;
}

/**
 * The configuration of the balance chart. `days` is the result of `dailyBalance()` for the same
 * book and horizon. A book without a forecast shows only the booked balance of its year.
 */
export function balanceChartConfig(book: Book, months: Horizon, days: BalanceDay[]): BalanceChartConfig {
  const forecast = hasForecast(book);
  const end = forecast ? horizonEnd(book, months) : `${book.year}-12-31`;
  const period = formatMonthRange(`${book.year}-01`, end);
  const data = days.map((day) => ({ date: day.date, value: day.value }));
  const limitText = formatWholeAmount(book.overdraftLimit);
  const bandText = `Die Fläche zeigt den Bereich unter dem Überziehungsrahmen (${limitText}).`;
  const yearChange = `${book.year + 1}-01-01`;

  return {
    // D-7, F-10, F-11: the period of the title follows the horizon.
    title: `Kontostand des Girokontos in € je Tag, ${period}: gebucht${forecast ? ' und erwartet' : ''}`,
    description: describe(book, days, end),
    unit: 'day',
    valueDomain: balanceDomainOf(days.map((day) => day.value), book.overdraftLimit),
    series: [
      {
        id: 'balance',
        label: BOOKED_LABEL,
        type: 'line',
        data,
        // D-37: the expected part has the hue of the booked part, a dashed line and its own name.
        projected: forecast ? { from: addDays(book.today, 1), label: EXPECTED_LABEL } : undefined,
      },
    ],
    bands: [{ side: 'below', threshold: book.overdraftLimit, label: overdraftBandLabel(book) }],
    referenceLines: [
      { axis: 'value', value: 0, label: formatWholeAmount(0) },
      // "Heute" ends at its line and "Jahreswechsel" starts at its line: the labels do not overlap
      // when today is in Dezember.
      ...(forecast ? [{ axis: 'time' as const, date: book.today, label: TODAY_LABEL, labelAlign: 'end' as const }] : []),
      ...(forecast && end >= yearChange
        ? [{ axis: 'time' as const, date: yearChange, label: YEAR_CHANGE_LABEL, labelAlign: 'start' as const }]
        : []),
    ],
    // D-36, CR-4: the text line names the band and the line "Heute".
    explanation: forecast ? `${bandText} „${TODAY_LABEL}“ trennt gebuchte und erwartete Werte.` : bandText,
  };
}

/** The text of the warning badge at page level (E-20a). */
export interface BalanceWarning {
  /** The text of the badge, the fact with its value and its date: "Kontostand sinkt im März 2027 auf −312 €". */
  title: string;
  /** The cause and the recommendation (E-13, E-14, T-2), as small visible text. */
  body: string;
}

/** The cause (E-13) when the variable expenses take more from the account than the planned payments. */
export const VARIABLE_CAUSE = 'Bis dahin senken die variablen Ausgaben laut Budget den Kontostand mehr als die geplanten Zahlungen.';

/**
 * The warning when the expected balance goes below zero within the horizon, or `null`. `days`,
 * `payments` and `variable` are the results of `dailyBalance()`, `upcomingPayments()` and
 * `variableBudget()` for the same horizon. The title names the lowest day of the first time below
 * zero, so the user sees when the problem starts. A later and lower balance is in the chart.
 * The cause is the larger sum up to that day (spec #119, Q2): the planned payments, then the text
 * names the largest one, or the variable expenses by budget.
 */
export function balanceWarning(
  days: BalanceDay[],
  payments: UpcomingPayment[],
  variable: VariableMonth[],
): BalanceWarning | null {
  const low = firstLowBelowZero(days);
  if (!low) return null;
  const from = days.find((day) => day.expected)?.date ?? low.date;
  const planned = plannedOutflowsUntil(payments, low.date);
  const largest = largestPaymentBefore(payments, low.date);
  const cause =
    largest && planned > variableExpensesUntil(variable, from, low.date)
      ? `Die größte Zahlung davor ist „${largest.category}“ am ${formatLongDate(largest.date)} mit ${formatWholeAmount(Math.abs(largest.amount))}.`
      : VARIABLE_CAUSE;
  return {
    title: `Kontostand sinkt im ${formatMonth(low.date)} auf ${formatWholeAmount(low.value)}`,
    body: `${cause} Verschiebe eine Zahlung oder bring Geld auf das Girokonto.`,
  };
}
