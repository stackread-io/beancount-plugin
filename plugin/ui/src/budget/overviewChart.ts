// The TimeChart configuration (PT-12) of the page "Budget > Übersicht" (ADR 0014: V4, V7 to V9):
// the booked amount of each month of the period as lines. Without a search, one line for each
// group. With a search or a filter, one line for each category of the result, the 5 with the
// largest booked amounts. No EUI component (IM-1): a pure function; OverviewPage.tsx shows the
// chart. EUI pages (CR-15): none here; see src/chart/TimeChart.tsx.
// Rules: C-3 and C-4 (a time series as lines: the months of a period, small changes), BU-1 and
// D-26 (5 lines at maximum), V8 (no budget lines), V9 (no chart for a period of 1 month), D-7 and
// CR-7 (the title tells the measure, the unit, the split and the period, and "die 5 größten
// Kategorien" when the chart does not show each line of the result), V-11 and the glossary (the
// measure "Ausgegeben" or "Eingenommen" when each line has one direction, else "Gebucht"), D-17
// (TimeChart shows the legend from 2 lines), D-33 (the description tells the sums of the lines),
// V4 (the text line under the chart about the running month), F-5 (whole euros in the
// description), F-8 and F-10 (dates and periods through format.ts).
import type { TimeChartProps, TimeSeries } from '../chart/TimeChart';
import { formatCount, formatDate, formatMonth, formatWholeAmount } from '../format';
import type { CategoryKind } from '../report/types';
import { GROUP_ORDER, monthsOf, type IsoMonth, type Period, type PeriodRow } from './model';
import { periodText } from './overview';

/** The most lines in the chart (BU-1, D-26). */
export const MAX_LINES = 5;

export type OverviewChartConfig = Pick<TimeChartProps, 'title' | 'description' | 'series' | 'unit' | 'explanation'>;

interface Line {
  id: string;
  label: string;
  kinds: Set<CategoryKind>;
  /** Whole euros: the sum of the rounded rows, as in the table. */
  booked: number;
  /** The booked amount of each month of the period, with cents. */
  months: Map<IsoMonth, number>;
}

const cents = (value: number): number => Math.round(value * 100) / 100;

function lineOf(id: string, label: string, rows: PeriodRow[]): Line {
  const months = new Map<IsoMonth, number>();
  for (const row of rows) {
    for (const cell of row.months) months.set(cell.month, cents((months.get(cell.month) ?? 0) + cell.booked));
  }
  return {
    id,
    label,
    kinds: new Set(rows.map((row) => row.kind)),
    booked: rows.reduce((total, row) => total + row.booked, 0),
    months,
  };
}

/** V-11: the name of the column when each line has one direction, else "Gebucht". */
function measureOf(lines: Line[]): string {
  const kinds = new Set(lines.flatMap((line) => [...line.kinds]));
  if (kinds.size === 1 && kinds.has('expense')) return 'Ausgegeben';
  if (kinds.size === 1 && kinds.has('income')) return 'Eingenommen';
  return 'Gebucht';
}

/** The last day of a month "2026-12": "2026-12-31". */
function lastDayOf(month: IsoMonth): string {
  const year = Number(month.slice(0, 4));
  const index = Number(month.slice(5, 7));
  const day = new Date(Date.UTC(year, index, 0)).getUTCDate();
  return `${month}-${String(day).padStart(2, '0')}`;
}

/**
 * The configuration of the chart of the page, or `null` when the page shows no chart: a period of
 * 1 month (V9), or no row.
 *
 * @param rows The rows of the result of the search, in the order of the table.
 * @param period The period of the page.
 * @param bySearch `true` when a search or a filter selects the rows: one line for each category.
 * @param bookedUntil The last booked day. When the period ends in its month before its last day,
 *   the text under the chart tells it (V4).
 */
export function overviewChartConfig(
  rows: PeriodRow[],
  period: Period,
  bySearch: boolean,
  bookedUntil: string | null,
): OverviewChartConfig | null {
  const months = monthsOf(period);
  if (months.length < 2 || rows.length === 0) return null;

  // Without a search, the hue of a group is the same in each period: its place in GROUP_ORDER.
  // The palette has similar neighbours, so each line takes each second hue.
  let lines: Line[];
  let hues: number[];
  if (bySearch) {
    lines = [...rows]
      .sort((a, b) => b.booked - a.booked || a.label.localeCompare(b.label, 'de'))
      .slice(0, MAX_LINES)
      .map((row) => lineOf(row.account, row.label, [row]));
    hues = lines.map((_, index) => index * 2);
  } else {
    const groups = GROUP_ORDER.filter((group) => rows.some((row) => row.group === group));
    lines = groups.map((group) => lineOf(group, group, rows.filter((row) => row.group === group)));
    hues = groups.map((group) => GROUP_ORDER.indexOf(group) * 2);
  }
  const isTop = bySearch && rows.length > MAX_LINES;
  const measure = measureOf(lines);
  const range = periodText(period);

  const sums = lines.map((line) => `${line.label} ${formatWholeAmount(line.booked)}`).join(', ');
  const top = isTop
    ? ` Die Suche findet ${formatCount(rows.length)} Kategorien, das Diagramm zeigt die ${formatCount(MAX_LINES)} größten.`
    : '';

  const series: TimeSeries[] = lines.map((line, index) => ({
    id: line.id,
    label: line.label,
    type: 'line',
    hue: hues[index],
    data: months.map((month) => ({ date: month, value: line.months.get(month) ?? 0 })),
  }));

  const running = bookedUntil?.slice(0, 7);
  const explanation =
    bookedUntil && running === period.to && bookedUntil < lastDayOf(running)
      ? `${formatMonth(running)} ist erst bis ${formatDate(bookedUntil)} gebucht.`
      : undefined;

  return {
    title: `${measure} in € je Monat nach ${bySearch ? 'Kategorie' : 'Gruppe'}, ${range}${
      isTop ? `: die ${formatCount(MAX_LINES)} größten Kategorien` : ''
    }`,
    description: `${measure} je Monat, ${range}. Summen im Zeitraum: ${sums}.${top}`,
    unit: 'month',
    series,
    explanation,
  };
}
