// The TimeChart configuration (PT-12) of the page "Kontenplan" (ticket #173): one line for each
// row directly below the selection, the 5 with the largest values. A selected row without rows
// below it has one line. Without a selection, the lines are the rows of the group "Konten". An
// account shows its balance at the end of each month, a category its amount of each month.
// No EUI component (IM-1): a pure function; KontenplanPage.tsx shows the chart. EUI pages (CR-15):
// none here; see src/chart/TimeChart.tsx.
// Rules: C-3 and C-4 (a time series as lines: the months of a period, small changes), C-5 (no
// stacked lines), BU-1 and D-26 (5 lines at maximum), D-7 (the title tells the measure, the unit,
// the period and the split, and "die 5 größten …" when the chart does not show each row), D-17
// (TimeChart shows the legend from 2 lines), D-31 and D-33 (TimeChart gives the title as the
// accessible name; the description tells the main message), F-5 (whole euros in the description),
// F-8 and F-10 (dates and periods through format.ts), V-11 and the glossary ("Saldo", "Betrag").
import type { TimeChartProps, TimeSeries } from '../chart/TimeChart';
import type { Period } from '../budget/model';
import { monthsOf } from '../budget/model';
import { periodText } from '../budget/overview';
import { formatCount, formatDate, formatMonth, formatWholeAmount } from '../format';
import type { Entry } from '../report/types';
import { ACCOUNTS_GROUP, balanceAtMonthEnd, categoryMonthAmount, lastDayOfMonth, type AccountNode } from './accountTree';

/** The most lines in the chart (BU-1, D-26). */
export const MAX_LINES = 5;

export type KontenplanChartConfig = Pick<TimeChartProps, 'title' | 'description' | 'series' | 'unit' | 'explanation'>;

export interface KontenplanChartInput {
  /** The whole tree of `accountTree()`. */
  tree: readonly AccountNode[];
  /** The selected row, or `undefined` without a selection. */
  selected?: AccountNode;
  /** Each entry of the book. */
  entries: readonly Entry[];
  period: Period;
  /** The ISO date of the last booked day. */
  today: string;
  /** PROTOTYPE (spec #456), variant B: one line with the total of the selection. */
  total?: boolean;
}

interface Line {
  node: AccountNode;
  values: number[];
  /** The value that orders the lines: the last balance, or the sum of the amounts. */
  size: number;
}

/**
 * The configuration of the chart, or `null` when the page shows no chart: a period of 1 month, or
 * a selection without data in the period (no line, or each value is 0).
 */
export function kontenplanChartConfig({ tree, selected, entries, period, today, total = false }: KontenplanChartInput): KontenplanChartConfig | null {
  const months = monthsOf(period);
  if (months.length < 2) return null;
  const base = selected ?? tree.find((node) => node.id === ACCOUNTS_GROUP);
  if (!base) return null;
  const isCategory = base.isCategory;
  const isSplit = base.children.length > 0 && !(total && !isCategory);
  const candidates = isSplit ? base.children : [base];

  const lines: Line[] = [];
  // PROTOTYPE (spec #456): the rows without a line, for the text line below the plot.
  const withoutLine: string[] = [];
  for (const node of candidates) {
    if (isCategory) {
      const values = months.map((month) => categoryMonthAmount(node, entries, today, month));
      lines.push({ node, values, size: values.reduce((total, value) => total + value, 0) });
    } else {
      const balances = months.map((month) => balanceAtMonthEnd(node, entries, today, month));
      // A balance that is not known has no line: a line with a gap would be wrong.
      if (balances.some((value) => value === null)) {
        withoutLine.push(node.name);
        continue;
      }
      const values = balances as number[];
      lines.push({ node, values, size: Math.abs(values[values.length - 1]) });
    }
  }
  const withData = lines.filter((line) => line.values.some((value) => value !== 0));
  if (withData.length === 0) return null;
  const shown = [...withData]
    .sort((a, b) => b.size - a.size || a.node.name.localeCompare(b.node.name, 'de'))
    .slice(0, MAX_LINES);
  const isTop = withData.length > MAX_LINES;
  const range = periodText(period);
  const plural = isCategory ? 'Kategorien' : 'Konten';

  const series: TimeSeries[] = shown.map((line) => ({
    id: line.node.id,
    label: line.node.name,
    type: 'line',
    data: months.map((month, monthIndex) => ({ date: month, value: line.values[monthIndex] })),
  }));

  const measure = isCategory ? 'Betrag in € je Monat' : 'Saldo in € am Monatsende';
  const split = isSplit ? ` nach ${isCategory ? 'Kategorie' : 'Konto'}` : `, ${base.name}`;
  const cut = isTop ? `: die ${formatCount(MAX_LINES)} größten ${plural}` : '';

  const values = shown
    .map((line) =>
      `${line.node.name} ${formatWholeAmount(isCategory ? line.size : line.values[line.values.length - 1])}`,
    )
    .join(', ');
  const top = isTop
    ? ` ${formatCount(withData.length)} ${plural} haben Daten, das Diagramm zeigt die ${formatCount(MAX_LINES)} größten.`
    : '';
  const description = isCategory
    ? `Betrag je Monat, ${range}. Summen im Zeitraum: ${values}.${top}`
    : `Saldo am Monatsende, ${range}. Saldo am Ende des Zeitraums: ${values}.${top}`;

  // The running month ends after the last booked day: its point is the balance of that day.
  const notes: string[] = [];
  if (!isCategory && period.to === today.slice(0, 7) && today < lastDayOfMonth(period.to)) {
    notes.push(`${formatMonth(period.to)} zeigt den Saldo am ${formatDate(today)}.`);
  }
  // PROTOTYPE (spec #456): the text tells how a position counts, and which row has no line.
  if (!isCategory && shown.some((line) => line.node.units.length > 0)) {
    notes.push('Wertpapiere zählen mit dem letzten Kurs bis zum Monatsende.');
  }
  if (withoutLine.length > 0) {
    notes.push(`Ohne Linie: ${withoutLine.join(', ')}. Für einen Monat des Zeitraums fehlt ein Kurs.`);
  }
  const explanation = notes.length > 0 ? notes.join(' ') : undefined;

  return { title: `${measure}${split}, ${range}${cut}`, description, unit: 'month', series, explanation };
}
