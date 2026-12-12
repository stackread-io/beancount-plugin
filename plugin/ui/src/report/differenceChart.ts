// The TimeChart configuration (PT-12, PT-9) of the event page of one difference: the sum of the
// expenses of one category up to each day of the month as a line, the budget of the month as a
// dark dashed line, a band above the budget and a marker on the day that goes over the budget.
// EUI pages (CR-15, IM-1): none here; see src/chart/TimeChart.tsx.
// Rules: C-4 (a line for a sum over days), D-7 (title with measure, unit, period and split; without
// a budget the title has no split), D-23 (budget dark, neutral and dashed), D-33 (description with
// the main message), D-36 and CR-4 (the band and the marker have a text label), F-5 (whole euros),
// F-8 (list date on the marker, long date in the sentence), F-10 (the period in full), F-13 (each
// value through format.ts), V-11 and the glossary (Ausgegeben, Budget).
import type { TimeChartProps, TimePoint } from '../chart/TimeChart';
import { formatDate, formatLongDate, formatMonth, formatWholeAmount } from '../format';
import { monthTransactions, type Difference } from './differences';
import type { Book } from './types';

export const OVER_BUDGET_LABEL = 'Über Budget';

export type DifferenceChartConfig = Pick<
  TimeChartProps,
  'title' | 'description' | 'series' | 'unit' | 'bands' | 'markers' | 'explanation' | 'valueDomain'
>;

const cents = (value: number): number => Math.round(value * 100) / 100;

/** The sum of the expenses up to each day of the month: one point for each day. */
export function cumulativeSpent(book: Book, difference: Difference): TimePoint[] {
  const days = new Date(Date.UTC(book.year, difference.month, 0)).getUTCDate();
  const perDay = new Map<string, number>();
  for (const item of monthTransactions(book, difference.account, difference.month)) {
    perDay.set(item.date, (perDay.get(item.date) ?? 0) + item.amount);
  }
  let total = 0;
  return Array.from({ length: days }, (_, index) => {
    const date = `${difference.monthKey}-${String(index + 1).padStart(2, '0')}`;
    total = cents(total + (perDay.get(date) ?? 0));
    return { date, value: total };
  });
}

/** The configuration of the chart of one difference. */
export function differenceChartConfig(book: Book, difference: Difference): DifferenceChartConfig {
  const { label, budget } = difference;
  const month = formatMonth(difference.monthKey);
  const data = cumulativeSpent(book, difference);
  const total = data[data.length - 1].value;
  const title = `Ausgaben für ${label} im ${month} in €, Summe bis zum Tag`;
  const start = `Die Summe der Ausgaben für ${label} steigt im ${month} auf ${formatWholeAmount(total)}.`;
  // Room above the largest value, so the line does not touch the upper edge of the plot.
  const largest = Math.max(budget, ...data.map((point) => point.value));
  const valueDomain = {
    min: Math.min(0, ...data.map((point) => point.value)),
    max: Math.max(100, Math.ceil((largest * 1.1) / 100) * 100),
  };
  const spent = { id: 'spent', label: 'Ausgegeben', type: 'line', data } as const;

  if (budget <= 0) {
    return {
      title,
      description: `${start} Der Monat hat kein Budget.`,
      unit: 'day',
      valueDomain,
      series: [spent],
    };
  }
  // The first day whose sum is over the budget. The whole euros decide, as in the texts (F-5).
  const over = Math.round(total) > Math.round(budget) ? data.find((point) => point.value > budget) : undefined;
  const budgetText = formatWholeAmount(budget);
  const gap = formatWholeAmount(Math.abs(total - budget));
  const end = over
    ? `Sie liegt ab dem ${formatLongDate(over.date)} über dem Budget von ${budgetText}.`
    : Math.round(total) === Math.round(budget)
      ? `Sie erreicht das Budget von ${budgetText}.`
      : `Sie bleibt ${gap} unter dem Budget von ${budgetText}.`;
  return {
    // D-7: the split of the title names the series of the chart.
    title: `${title}: ausgegeben und Budget`,
    description: `${start} ${end}`,
    unit: 'day',
    valueDomain,
    series: [
      spent,
      {
        id: 'budget',
        label: 'Budget',
        type: 'dashedLine',
        tone: 'neutral',
        data: data.map((point) => ({ date: point.date, value: budget })),
      },
    ],
    bands: over ? [{ side: 'above', threshold: budget, label: OVER_BUDGET_LABEL }] : [],
    markers: over ? [{ date: over.date, label: `Budget überschritten am ${formatDate(over.date)}` }] : [],
    // CR-4: the text line under the chart explains the band without its color.
    explanation: over
      ? `${OVER_BUDGET_LABEL}: schattierter Bereich über der Linie „Budget“ (${budgetText})`
      : undefined,
  };
}
