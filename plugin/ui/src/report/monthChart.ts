// The TimeChart configuration (PT-12) of the tabs "Ausgaben" and "Einnahmen": the booked amount of
// each month as a line, the running month as the expected amount in a dashed projected segment,
// the budget as a dark neutral dashed step line. EUI pages (CR-15, IM-1): dataviz/types/time-series/
// (read December 2026); TimeChart draws the series and the rollover, see src/chart/TimeChart.tsx.
// Rules: C-3 and C-4 (a series over time is a line, so no series sets `type: 'bar'`), D-7 and CR-7
// (title with measure, unit, period and split; without a budget the title has no split), D-17
// (TimeChart shows the legend from 2 entries), D-23 (budget dark, neutral, a dashed step line on
// top), D-37 (the expected amount in the hue of its series, dashed, with its own name),
// D-33 (description with the main message), D-38 (TimeChart shows each series at the pointer),
// F-4 and F-5 (signed whole euros), F-10 (periods in full), F-13 (each value through format.ts),
// V-11 and the glossary (Ausgegeben, Eingenommen, Erwartet bis Monatsende, Budget).
import type { TimeChartProps, TimePoint } from '../chart/TimeChart';
import { formatCount, formatMonthName, formatSignedAmount, formatWholeAmount } from '../format';
import type { MonthTotal } from './model';
import type { CategoryKind } from './types';

/** The UI words of the two kinds (glossary, target group "Private"). */
const WORDS = {
  expense: { measure: 'Ausgaben', booked: 'Ausgegeben', split: 'ausgegeben', side: 'über' },
  income: { measure: 'Einnahmen', booked: 'Eingenommen', split: 'eingenommen', side: 'unter' },
} as const;

export const EXPECTED_LABEL = 'Erwartet bis Monatsende';
export const BUDGET_LABEL = 'Budget';

export type MonthChartConfig = Pick<TimeChartProps, 'title' | 'description' | 'series' | 'unit' | 'valueDomain'>;

const monthKey = (year: number, month: number): string => `${year}-${String(month).padStart(2, '0')}`;

/**
 * The range of the value axis: from 0, or from a round value under a negative amount, to a round
 * value above the largest amount, so that the line does not touch the upper edge of the plot.
 * 5.600 gives 6.000, 7.110 gives 7.500. A negative month sum (money comes back, for example on a
 * credit card) starts the axis at a round value under the smallest amount, with the same step:
 * 5.600 and −420 give −500 to 6.000. So the
 * point of that month is under the zero line and the line is not cut (C-4, Q4 of spec #119).
 * Without a negative amount the axis starts at 0. 0 is a multiple of the step, so it is a tick.
 */
export function valueDomainOf(values: number[]): { min: number; max: number } {
  const largest = Math.max(0, ...values);
  const smallest = Math.min(0, ...values);
  const size = Math.max(largest, -smallest);
  if (size === 0) return { min: 0, max: 100 };
  const step = 10 ** Math.floor(Math.log10(size)) / 2;
  // `|| 0` gives 0, not −0, for a value axis without a negative amount.
  const min = Math.floor((smallest * 1.02) / step) * step || 0;
  // Only negative amounts: one step above the zero line, so that 0 is not the upper edge.
  const max = largest > 0 ? Math.ceil((largest * 1.02) / step) * step : step;
  return { min, max };
}

/**
 * The main message of the chart (D-33). Expenses: the months over the budget. Income: the months
 * under the budget. Only complete months count.
 */
function describe(kind: CategoryKind, year: number, totals: MonthTotal[], withBudget: boolean): string {
  const words = WORDS[kind];
  // The first sentence tells the year, so the month has no year.
  const nameOf = (total: MonthTotal): string => formatMonthName(monthKey(year, total.month));
  if (!withBudget) {
    const booked = totals.filter((total) => total.state !== 'future');
    const largest = booked.reduce((max, total) => (total.spent > max.spent ? total : max));
    return `${words.measure} je Monat ${year}. Der größte Betrag ist ${formatWholeAmount(largest.spent)} im ${nameOf(largest)}.`;
  }
  const start = `${words.measure} je Monat ${year} gegen das Budget.`;
  const past = totals.filter((total) => total.state === 'past');
  if (past.length === 0) return `${start} Noch kein Monat ist abgeschlossen.`;
  // Expenses over the budget and income under the budget need attention.
  const sign = kind === 'expense' ? 1 : -1;
  const outside = past.filter((total) => Math.round(total.difference) * sign > 0);
  if (past.length === 1) {
    return outside.length === 1
      ? `${start} Der ${nameOf(past[0])} liegt ${words.side} dem Budget: ${formatSignedAmount(past[0].difference)}.`
      : `${start} Der ${nameOf(past[0])} liegt nicht ${words.side} dem Budget.`;
  }
  if (outside.length === 0) {
    return `${start} Kein Monat von ${formatCount(past.length)} liegt ${words.side} dem Budget.`;
  }
  const count = `${formatCount(outside.length)} von ${formatCount(past.length)}`;
  const worst = outside.reduce((max, total) => (total.difference * sign > max.difference * sign ? total : max));
  const worstText = `der ${nameOf(worst)} mit ${formatSignedAmount(worst.difference)}`;
  if (outside.length === 1) return `${start} ${count} Monaten liegt ${words.side} dem Budget: ${worstText}.`;
  return `${start} ${count} Monaten liegen ${words.side} dem Budget, am meisten ${worstText}.`;
}

/**
 * The configuration of the chart of one tab. `totals` are the 12 month sums of the rows of the
 * kind (`monthTotals()`). Without a budget, the chart shows only the booked amounts. Without a
 * running month (a past year), the chart and its title have no expected amount (D-7).
 */
export function monthChartConfig(
  kind: CategoryKind,
  year: number,
  totals: MonthTotal[],
  withBudget: boolean,
): MonthChartConfig {
  const words = WORDS[kind];
  const running = totals.find((total) => total.state === 'running');
  // With a budget, the point of the running month is the expected amount (D-37). The line ends at
  // the running month: the future months have no booked amount.
  const booked: TimePoint[] = totals
    .filter((total) => total.state !== 'future')
    .map((total) => ({
      date: monthKey(year, total.month),
      value: withBudget && total.expected !== null ? total.expected : total.spent,
    }));
  const title = `${words.measure} ${year} je Monat in €`;

  if (!withBudget) {
    return {
      title,
      description: describe(kind, year, totals, false),
      unit: 'month',
      valueDomain: valueDomainOf(booked.map((point) => point.value)),
      // D-17: one line, so TimeChart shows no legend.
      series: [{ id: 'booked', label: words.booked, data: booked }],
    };
  }
  return {
    // D-7: the split of the title names the series of the chart.
    title: `${title}: ${words.split}${running ? ', erwartet' : ''} und Budget`,
    description: describe(kind, year, totals, true),
    unit: 'month',
    valueDomain: valueDomainOf([...booked.map((point) => point.value), ...totals.map((total) => total.budget)]),
    series: [
      {
        id: 'booked',
        label: words.booked,
        data: booked,
        // D-37: a dashed segment from the last complete month to the expected amount. A past year
        // has no running month, so no projected part (D-7).
        projected: running ? { from: monthKey(year, running.month), label: EXPECTED_LABEL } : undefined,
      },
      {
        id: 'budget',
        label: BUDGET_LABEL,
        type: 'dashedLine',
        tone: 'neutral',
        data: totals.map((total) => ({ date: monthKey(year, total.month), value: total.budget })),
      },
    ],
  };
}
