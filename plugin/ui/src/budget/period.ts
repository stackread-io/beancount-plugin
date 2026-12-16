// The period of a budget page (PT-16, ADR 0014: Q3, Q11, V2): the ranges of the period control,
// the period in the URL hash and the months that the month fields offer. No EUI component (IM-1).
// Rules: FL-8 (the 5 ranges of a page; a period of whole months), F-7 (a no-break space between a
// number and its unit: "Letzte 12 Monate"), PG-3 (the period is in the hash:
// "#budget/uebersicht?von=2026-01&bis=2026-12"; a reload keeps it).
import { NBSP } from '../format';
import { monthsOf, type IsoMonth, type Period } from './model';

/** One range of the period control: a period with a name. */
export interface PeriodRange {
  id: string;
  label: string;
  period: Period;
}

/** The limits of the month fields of a page. */
export interface PeriodLimits {
  /** The first month that the books have. */
  first: IsoMonth;
  /** The last month that the user can select. "Übersicht": the running month (Q11). */
  last: IsoMonth;
}

/** The parameters of the period in the hash (PG-3). */
export const PERIOD_FROM_PARAM = 'von';
export const PERIOD_TO_PARAM = 'bis';

/** Longest period of the hash, in months: the limit of `monthsOf` (model.ts). */
const MAX_MONTHS = 600;

const MONTH_PATTERN = /^\d{4}-(0[1-9]|1[0-2])$/;

/** True for "2026-03". False for "2026-13", "2026-3" and each other text. */
export function isIsoMonth(value: string): value is IsoMonth {
  return MONTH_PATTERN.test(value);
}

/** The number of a month on a line of all months: year × 12 + month − 1. */
function monthIndex(month: IsoMonth): number {
  return Number(month.slice(0, 4)) * 12 + Number(month.slice(5, 7)) - 1;
}

/** "2026-01" and −1 give "2025-12". */
export function addMonths(month: IsoMonth, count: number): IsoMonth {
  const index = monthIndex(month) + count;
  return `${String(Math.floor(index / 12)).padStart(4, '0')}-${String((index % 12) + 1).padStart(2, '0')}`;
}

export function samePeriod(a: Period, b: Period): boolean {
  return a.from === b.from && a.to === b.to;
}

/**
 * The 5 ranges of FL-8 for a page that shows the actual state. Each range ends in the running
 * month at the latest (Q11): "Dieses Jahr" is Jänner to the running month.
 */
export function actualRanges(running: IsoMonth): PeriodRange[] {
  const year = Number(running.slice(0, 4));
  const lastMonth = addMonths(running, -1);
  return [
    { id: 'dieser-monat', label: 'Dieser Monat', period: { from: running, to: running } },
    { id: 'letzter-monat', label: 'Letzter Monat', period: { from: lastMonth, to: lastMonth } },
    { id: 'dieses-jahr', label: 'Dieses Jahr', period: { from: `${year}-01`, to: running } },
    { id: 'letztes-jahr', label: 'Letztes Jahr', period: { from: `${year - 1}-01`, to: `${year - 1}-12` } },
    { id: 'letzte-12-monate', label: `Letzte 12${NBSP}Monate`, period: { from: addMonths(running, -11), to: running } },
  ];
}

/**
 * The period of the query of a hash: "?von=2026-01&bis=2026-03" gives Jänner to März 2026.
 * A wrong value gives `fallback`: a missing parameter, a text that is not a month, a first month
 * after the last month, a last month after `last`, or a period of more than 50 years.
 * A period before the first month of the books is correct: the page shows its empty state.
 */
export function parsePeriod(query: string | undefined, fallback: Period, last: IsoMonth): Period {
  const params = new URLSearchParams((query ?? '').replace(/^\?/, ''));
  const from = params.get(PERIOD_FROM_PARAM);
  const to = params.get(PERIOD_TO_PARAM);
  if (from === null || to === null || !isIsoMonth(from) || !isIsoMonth(to)) return fallback;
  if (from > to || to > last || monthIndex(to) - monthIndex(from) >= MAX_MONTHS) return fallback;
  return { from, to };
}

/**
 * The query of a hash with the period: "?von=2026-01&bis=2026-03". Each other parameter of
 * `query` stays, for example the search text "q".
 */
export function periodQuery(period: Period, query?: string): string {
  const params = new URLSearchParams((query ?? '').replace(/^\?/, ''));
  params.set(PERIOD_FROM_PARAM, period.from);
  params.set(PERIOD_TO_PARAM, period.to);
  return `?${params.toString()}`;
}

/**
 * The period after a change of the field "Erster Monat". A first month after the last month
 * gives a period of that one month.
 */
export function withFirstMonth(period: Period, month: IsoMonth): Period {
  return { from: month, to: month > period.to ? month : period.to };
}

/**
 * The period after a change of the field "Letzter Monat". A last month before the first month
 * gives a period of that one month.
 */
export function withLastMonth(period: Period, month: IsoMonth): Period {
  return { from: month < period.from ? month : period.from, to: month };
}

/**
 * The months that the month fields offer: from the first month of the books to the last month of
 * the page. A period that starts before the first month of the books stays in the fields, for
 * example "Letztes Jahr" of a book of one year.
 */
export function fieldMonths(period: Period, { first, last }: PeriodLimits): IsoMonth[] {
  return monthsOf({ from: period.from < first ? period.from : first, to: last });
}

/** `month` inside the months of a field: the nearest month that the field offers. */
export function clampMonth(month: IsoMonth, months: readonly IsoMonth[]): IsoMonth {
  if (months.length === 0 || months.includes(month)) return month;
  return month < months[0] ? months[0] : months[months.length - 1];
}
