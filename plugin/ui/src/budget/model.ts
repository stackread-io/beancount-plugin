// Model of the page "Budget > Übersicht" (PT-0, PT-16): the budget and the booked amount of each
// category for a period of whole months, across the books of more than one year. No EUI component
// (IM-1). The decisions are in ADR 0014 (dev/adr/0014-budget-pages-grouped-period-table-and-forecast.md).
// The terms are the terms of the glossary for the target group "Private":
// - budget: the sum of the budget entries of the months of the period. Each month counts with its
//   full budget, also the running month (Q11, V4). A month without a budget entry counts 0.
// - booked: the sum of the transactions of the period up to the last booked day of each book
//   ("Ausgegeben", for income "Eingenommen").
// - rest: for an expense category, budget minus booked ("Übrig"). For an income category, booked
//   minus budget ("Unterschied zum Budget").
// - status: only for an expense category. `none`: no month of the period has a budget entry
//   ("Ohne Budget"). `over`: booked is above the budget ("Über Budget"). `in`: each other case ("Im
//   Budget"). The status compares only the budget months of the period (V20, ticket #206).
// - budget month: a month for which the book has budget entries (V5, V20). `hasBudgetEntries` keeps
//   the rule in one place. The forecast (forecast.ts) adds the months of the active plan.
// Rounding (F-5, rule of PT-16): a row rounds its budget and its booked amount to whole euros, and
// `rest` and the status use the rounded values. A sum adds the rounded rows. So each sum agrees
// with the rows that the user sees. The amounts of a month keep their cents.
import { dayTimestamp } from '../format';
import { bookedUntil } from '../report/model';
import type { Book, CategoryGroup, CategoryKind } from '../report/types';

/** A month as "2026-03". */
export type IsoMonth = string;

/** A period of whole months. `from` and `to` are in the period. */
export interface Period {
  from: IsoMonth;
  to: IsoMonth;
}

export type BudgetStatus = 'in' | 'over' | 'none';

/** The amounts of one category in one month, with cents. */
export interface MonthAmount {
  month: IsoMonth;
  budget: number;
  booked: number;
}

/** One category with its values of the period. */
export interface PeriodRow {
  account: string;
  /** The short name of the category (F-12). */
  label: string;
  group: CategoryGroup;
  kind: CategoryKind;
  /** One item for each month of the period, in the order of the months. */
  months: MonthAmount[];
  /** Whole euros. */
  budget: number;
  /** Whole euros. */
  booked: number;
  /** Whole euros: "Übrig" of an expense category, "Unterschied zum Budget" of an income category. */
  rest: number;
  /** `null` for an income category: its difference has a sign, and it has no status (V3). */
  status: BudgetStatus | null;
}

/** The sums of some rows. Each sum adds the rounded values of the rows. */
export interface PeriodSum {
  budget: number;
  booked: number;
  rest: number;
  /** The number of rows with the status `over`. */
  over: number;
}

/** One category group with its rows and its sums. */
export interface PeriodGroup extends PeriodSum {
  group: CategoryGroup;
  rows: PeriodRow[];
}

/** The groups in their fixed order (PG-9: the order of the book). */
export const GROUP_ORDER: readonly CategoryGroup[] = ['Einnahmen', 'Fixkosten', 'Variabel', 'Sparen und Kredit'];

/** Longest period that the model counts: 50 years. It stops a wrong period of the URL. */
const MAX_MONTHS = 600;

export const cents = (value: number): number => Math.round(value * 100) / 100;
/** Whole euros. `+ 0` makes −0 to 0. */
export const euros = (value: number): number => Math.round(value) + 0;

function isoMonth(year: number, month: number): IsoMonth {
  return `${year}-${String(month).padStart(2, '0')}`;
}

/** The months of a period in their order. Empty when `to` is before `from`. */
export function monthsOf({ from, to }: Period): IsoMonth[] {
  const result: IsoMonth[] = [];
  let year = Number(from.slice(0, 4));
  let month = Number(from.slice(5, 7));
  while (isoMonth(year, month) <= to && result.length < MAX_MONTHS) {
    result.push(isoMonth(year, month));
    month += 1;
    if (month > 12) {
      month = 1;
      year += 1;
    }
  }
  return result;
}

/** The last booked day of the books: the last booked day of the newest year. `null` without a book. */
export function lastBookedDay(books: Book[]): string | null {
  const newest = [...books].sort((a, b) => b.year - a.year)[0];
  return newest ? bookedUntil(newest) : null;
}

/**
 * The running year up to the running month: from Jänner of the year of the last booked day to the
 * month of that day (Q11). `null` without a book.
 */
export function runningYearPeriod(books: Book[]): Period | null {
  const day = lastBookedDay(books);
  return day === null ? null : { from: `${day.slice(0, 4)}-01`, to: day.slice(0, 7) };
}

/**
 * True if the books have budget entries for the month (V20). The data of the app give each
 * category 12 budget amounts, also 0, so a month counts as a month without budget entries when each
 * category of the book of its year has the budget 0 in it. A month without a book has no entries.
 * The forecast adds the months of the active plan (forecast.ts: `isForecastBudgetMonth`).
 */
export function hasBudgetEntries(books: Book[], month: IsoMonth): boolean {
  const year = Number(month.slice(0, 4));
  const index = Number(month.slice(5, 7)) - 1;
  return books.some(
    (book) => book.year === year && book.categories.some((category) => (category.budget[index] ?? 0) !== 0),
  );
}

/** The months of the period with budget entries, in their order (V5, V20). */
export function budgetMonths(books: Book[], period: Period): IsoMonth[] {
  return monthsOf(period).filter((month) => hasBudgetEntries(books, month));
}

/**
 * The months as runs of months that follow each other: ["2027-01", "2027-02", "2027-05"] gives
 * [{from: "2027-01", to: "2027-02"}, {from: "2027-05", to: "2027-05"}].
 */
export function monthRuns(months: IsoMonth[]): Period[] {
  const runs: Period[] = [];
  for (const month of months) {
    const last = runs[runs.length - 1];
    if (last && monthsOf({ from: last.to, to: month }).length === 2) last.to = month;
    else runs.push({ from: month, to: month });
  }
  return runs;
}

/** The date of a day in the time zone of the browser as "2026-12-14". */
export function isoDay(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

/**
 * The number of days from the last booked day to today (Q16). 0 when today is that day or before
 * it, or without a last booked day.
 */
export function daysSinceLastBooking(lastBooked: string | null, today: string): number {
  if (lastBooked === null) return 0;
  return Math.max(0, Math.round((dayTimestamp(today) - dayTimestamp(lastBooked)) / 86_400_000));
}

function restOf(kind: CategoryKind, budget: number, booked: number): number {
  return (kind === 'expense' ? budget - booked : booked - budget) + 0;
}

/** `hasBudget`: one month or more of the period has a budget entry, also one below 0,50 €. */
function statusOf(kind: CategoryKind, hasBudget: boolean, budget: number, booked: number): BudgetStatus | null {
  if (kind !== 'expense') return null;
  if (!hasBudget) return 'none';
  return booked > budget ? 'over' : 'in';
}

/**
 * One row for each category that has a budget or a booked amount in the period (`bookRows`).
 * - The status compares the budget with the booked amount of the budget months only
 *   (`hasBudgetEntries`, V20). "Ausgegeben" and "Übrig" count each month of the period.
 * - Order (PG-9): `sortRows`.
 */
export function periodRows(books: Book[], period: Period): PeriodRow[] {
  const months = monthsOf(period);
  const result = bookRows(books, period).filter((row) =>
    row.months.some((cell) => cell.budget !== 0 || cell.booked !== 0),
  );
  const withBudget = new Set(months.filter((month) => hasBudgetEntries(books, month)));
  for (const row of result) {
    row.months = row.months.map((cell) => ({ month: cell.month, budget: cents(cell.budget), booked: cents(cell.booked) }));
    row.budget = euros(row.months.reduce((total, cell) => total + cell.budget, 0));
    row.booked = euros(row.months.reduce((total, cell) => total + cell.booked, 0));
    row.rest = restOf(row.kind, row.budget, row.booked);
    const bookedInBudgetMonths = euros(
      row.months.filter((cell) => withBudget.has(cell.month)).reduce((total, cell) => total + cell.booked, 0),
    );
    row.status = statusOf(row.kind, row.months.some((cell) => cell.budget !== 0), row.budget, bookedInBudgetMonths);
  }
  return sortRows(result);
}

/**
 * One row for each category of the books, with the budget entries and the booked amount of each
 * month of the period, not rounded. The sums, `rest` and the status are 0 and `null`: the caller
 * sets them. `periodRows` and the forecast (forecast.ts) use it.
 * - A month counts with the book of its year. A month without a book counts 0.
 * - A transaction counts when its date is in the period, in the year of its book and not after
 *   the last booked day of that book.
 * - A category of more than one book is one row. The newest book gives its label and its group.
 */
export function bookRows(books: Book[], period: Period): PeriodRow[] {
  const months = monthsOf(period);
  const indexOf = new Map(months.map((month, index) => [month, index]));
  const rows = new Map<string, PeriodRow>();
  // The newest book first: its label and its group win.
  for (const book of [...books].sort((a, b) => b.year - a.year)) {
    for (const category of book.categories) {
      let row = rows.get(category.account);
      if (!row) {
        row = {
          account: category.account,
          label: category.label,
          group: category.group,
          kind: category.kind,
          months: months.map((month) => ({ month, budget: 0, booked: 0 })),
          budget: 0,
          booked: 0,
          rest: 0,
          status: null,
        };
        rows.set(category.account, row);
      }
      for (let month = 1; month <= 12; month += 1) {
        const index = indexOf.get(isoMonth(book.year, month));
        if (index !== undefined) row.months[index].budget += category.budget[month - 1] ?? 0;
      }
    }
    for (const transaction of book.transactions) {
      if (Number(transaction.date.slice(0, 4)) !== book.year || transaction.date > book.today) continue;
      const index = indexOf.get(transaction.date.slice(0, 7));
      const row = rows.get(transaction.account);
      if (index !== undefined && row) row.months[index].booked += transaction.amount;
    }
  }
  return [...rows.values()];
}

/**
 * The order of the rows (PG-9): the groups in the order of `GROUP_ORDER`. In a group: the largest
 * budget first, then the largest booked amount, then the label.
 */
export function sortRows<R extends PeriodRow>(rows: R[]): R[] {
  return rows.sort(
    (a, b) =>
      GROUP_ORDER.indexOf(a.group) - GROUP_ORDER.indexOf(b.group) ||
      b.budget - a.budget ||
      b.booked - a.booked ||
      a.label.localeCompare(b.label, 'de'),
  );
}

/** The sums of some rows of one kind. `rest` is the sum of the `rest` values of the rows. */
export function sumRows(rows: PeriodRow[]): PeriodSum {
  return {
    budget: rows.reduce((total, row) => total + row.budget, 0),
    booked: rows.reduce((total, row) => total + row.booked, 0),
    rest: rows.reduce((total, row) => total + row.rest, 0),
    over: rows.filter((row) => row.status === 'over').length,
  };
}

/**
 * The groups of the rows of one kind, in the order of `GROUP_ORDER`, each with its sums. A group
 * without a row of the kind is not in the result.
 */
export function periodGroups<R extends PeriodRow>(rows: R[], kind: CategoryKind): Array<PeriodGroup & { rows: R[] }> {
  return GROUP_ORDER.map((group) => {
    const groupRows = rows.filter((row) => row.kind === kind && row.group === group);
    return { group, rows: groupRows, ...sumRows(groupRows) };
  }).filter((group) => group.rows.length > 0);
}
