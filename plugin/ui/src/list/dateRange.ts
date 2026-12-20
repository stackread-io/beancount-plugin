// PROTOTYPE of spec #451 (branch proto/2026-12-20-table-date-range). Do not copy into main.
// The logic part (PT-0): the range of days of one date field as clauses of the search text
// (H-34, FL-9). `readDateRange` finds the range that the text holds; `writeDateRange` changes only
// the clauses of the date field. The other text stays as the end user typed it.
import { formatDate } from '../format';
import { dateValue, scanQuery, type QueryField } from './querySyntax';

/** A range of days. Each end is an ISO day "2026-07-01", or null for an open end. */
export interface DayRange {
  from: string | null;
  to: string | null;
}

export const NO_RANGE: DayRange = { from: null, to: null };

const pad = (n: number) => String(n).padStart(2, '0');

/** The last day of the month of "2026-02": "2026-02-28". */
function lastDayOfMonth(year: number, month: number): string {
  const day = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return `${year}-${pad(month)}-${pad(day)}`;
}

/** The first and the last day of a typed period: a day, a month ("2026-11") or a year ("2026"). */
function periodDays(iso: string): { first: string; last: string } {
  if (iso.length === 10) return { first: iso, last: iso };
  if (iso.length === 7) return { first: `${iso}-01`, last: lastDayOfMonth(Number(iso.slice(0, 4)), Number(iso.slice(5, 7))) };
  return { first: `${iso}-01-01`, last: `${iso}-12-31` };
}

/** "2026-07-01" and −1 give "2026-06-30". */
function addDays(iso: string, count: number): string {
  const date = new Date(Date.UTC(Number(iso.slice(0, 4)), Number(iso.slice(5, 7)) - 1, Number(iso.slice(8, 10)) + count));
  return date.toISOString().slice(0, 10);
}

/** The clauses of the date field that the control owns: outside of parentheses, without a minus, one value. */
function rangeClauses<T>(text: string, fields: Array<QueryField<T>>, field: QueryField<T>) {
  return scanQuery(text, fields).tokens.flatMap((token) =>
    token.type === 'clause' && token.field === field && token.depth === 0 && !token.negated && !token.isGroup && token.values.length === 1
      ? [token]
      : [],
  );
}

const later = (a: string | null, b: string | null) => (a === null ? b : b === null || a >= b ? a : b);
const earlier = (a: string | null, b: string | null) => (a === null ? b : b === null || a <= b ? a : b);

/** The range of days that the search text holds for `field`. A typed condition counts (H-34). */
export function readDateRange<T>(text: string, fields: Array<QueryField<T>>, field: QueryField<T>): DayRange {
  let from: string | null = null;
  let to: string | null = null;
  for (const clause of rangeClauses(text, fields, field)) {
    const iso = dateValue(clause.values[0]);
    if (iso === null) continue;
    const { first, last } = periodDays(iso);
    // The syntax compares `>=` and `<` with the first day, `>` and `<=` with the last day.
    const lower = clause.operator === '>=' ? first : clause.operator === '>' ? addDays(last, 1) : null;
    const upper = clause.operator === '<=' ? last : clause.operator === '<' ? addDays(first, -1) : null;
    const exact = clause.operator === ':' || clause.operator === '=';
    from = later(from, exact ? first : lower);
    to = earlier(to, exact ? last : upper);
  }
  return { from, to };
}

/**
 * The search text with the range of `field`: `datum>=01.07.2026 datum<=31.12.2026`. It removes
 * each clause that the control owns and adds the new clauses at the end. An empty range removes
 * the clauses only.
 */
export function writeDateRange<T>(text: string, fields: Array<QueryField<T>>, field: QueryField<T>, range: DayRange): string {
  let rest = text;
  for (const clause of rangeClauses(text, fields, field).reverse()) {
    rest = rest.slice(0, clause.start) + rest.slice(clause.end);
  }
  const parts = [rest.replace(/\s{2,}/g, ' ').trim()];
  if (range.from !== null) parts.push(`${field.name}>=${formatDate(range.from)}`);
  if (range.to !== null) parts.push(`${field.name}<=${formatDate(range.to)}`);
  return parts.filter((part) => part !== '').join(' ');
}

/** The range as text (F-8, F-10): "01.07.–31.12.2026", "15.12.2025–14.01.2026", "ab 01.07.2026", "bis 31.12.2026". */
export function formatDayRange(range: DayRange): string | null {
  const { from, to } = range;
  if (from !== null && to !== null) {
    if (from === to) return formatDate(from);
    const first = from.slice(0, 4) === to.slice(0, 4) ? formatDate(from).slice(0, 6) : formatDate(from);
    return `${first}–${formatDate(to)}`;
  }
  if (from !== null) return `ab ${formatDate(from)}`;
  if (to !== null) return `bis ${formatDate(to)}`;
  return null;
}

/** One range of the date control: a range of days with a name. */
export interface NamedDayRange {
  id: string;
  label: string;
  range: DayRange;
}

/** "2026-12" and −1 give [2026, 11]. */
function shiftMonth(year: number, month: number, count: number): [number, number] {
  const index = year * 12 + month - 1 + count;
  return [Math.floor(index / 12), (index % 12) + 1];
}

/**
 * The 5 ranges of FL-8 in days, for the running day `today`. The words are the words of the
 * period control (V-11). Each range ends at the end of the running month at the latest.
 */
export function dayRanges(today: string): NamedDayRange[] {
  const year = Number(today.slice(0, 4));
  const month = Number(today.slice(5, 7));
  const monthRange = (y: number, m: number): DayRange => ({ from: `${y}-${pad(m)}-01`, to: lastDayOfMonth(y, m) });
  const [lastY, lastM] = shiftMonth(year, month, -1);
  const [startY, startM] = shiftMonth(year, month, -11);
  return [
    { id: 'dieser-monat', label: 'Dieser Monat', range: monthRange(year, month) },
    { id: 'letzter-monat', label: 'Letzter Monat', range: monthRange(lastY, lastM) },
    { id: 'dieses-jahr', label: 'Dieses Jahr', range: { from: `${year}-01-01`, to: lastDayOfMonth(year, month) } },
    { id: 'letztes-jahr', label: 'Letztes Jahr', range: { from: `${year - 1}-01-01`, to: `${year - 1}-12-31` } },
    { id: 'letzte-12-monate', label: 'Letzte 12\u00a0Monate', range: { from: `${startY}-${pad(startM)}-01`, to: lastDayOfMonth(year, month) } },
  ];
}

export const sameRange = (a: DayRange, b: DayRange) => a.from === b.from && a.to === b.to;
