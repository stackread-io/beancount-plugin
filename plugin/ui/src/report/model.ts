// Model of the report (PT-0): the rows of each category and month. No EUI component (IM-1).
// The terms are the terms of the glossary (spec #73, Q11):
// - budget: the budget of the month, or of the year in a row.
// - spent: the booked amount up to `book.today` ("Ausgegeben", for income "Eingenommen").
// - expected by the end of the month: only in the running month, the larger amount of spent and
//   budget ("Erwartet bis Monatsende").
// - expected by the end of the year: spent in the past months, expected in the running month,
//   the budget in the months after it ("Erwartet bis Jahresende").
// - difference: the amount that counts for the end of the year minus the budget ("Unterschied zum
//   Budget"). A month without a budget has the budget 0.
// The same rules apply to income. The model does not round to whole euros: format.ts does (F-5).
import type { Book, Category, CategoryKind } from './types';

/**
 * `past`: the month is complete: `book.today` is after it or on its last day. `running`: the first
 * month that is not complete. `future`: after it.
 */
export type MonthState = 'past' | 'running' | 'future';

export interface MonthCell {
  /** 1 to 12. */
  month: number;
  state: MonthState;
  budget: number;
  /** The booked amount of the month. 0 in a future month. */
  spent: number;
  /** Expected by the end of the month. `null` in each month but the running month. */
  expected: number | null;
  /** Past: spent minus budget. Running: expected minus budget. Future: 0. */
  difference: number;
}

export interface CategoryRow {
  category: Category;
  /** 12 cells, Jänner to Dezember. */
  months: MonthCell[];
  /** The budget of the year. */
  budget: number;
  /** The booked amount of the year up to `book.today`. */
  spent: number;
  expectedYearEnd: number;
  /** Expected by the end of the year minus the budget of the year. */
  difference: number;
}

/** The sums of one month over some rows. */
export type MonthTotal = MonthCell;

const MONTHS = Array.from({ length: 12 }, (_, index) => index + 1);

/** Whole cents: sums of amounts with cents have no binary rest. */
const cents = (value: number): number => Math.round(value * 100) / 100;
const sum = (values: number[]): number => cents(values.reduce((total, value) => total + value, 0));

/** The year and the month of an ISO date. */
function yearMonth(date: string): { year: number; month: number } {
  return { year: Number(date.slice(0, 4)), month: Number(date.slice(5, 7)) };
}

/**
 * The first month that is not complete, seen from `book.today` (Q5 of spec #119). A month is
 * complete when `book.today` is after it or on its last day. 30. November gives Dezember,
 * 31. Dezember 2026 gives Jänner 2027.
 */
function openMonth(book: Book): { year: number; month: number } {
  const { year, month } = yearMonth(book.today);
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  if (Number(book.today.slice(8, 10)) < lastDay) return { year, month };
  return month === 12 ? { year: year + 1, month: 1 } : { year, month: month + 1 };
}

/** The state of a month of the year of the book, seen from `book.today`. */
export function monthState(book: Book, month: number): MonthState {
  const open = openMonth(book);
  if (open.year !== book.year) return open.year > book.year ? 'past' : 'future';
  if (month === open.month) return 'running';
  return month < open.month ? 'past' : 'future';
}

/**
 * The running month of the book, 1 to 12: the first month that is not complete. `null` when that
 * month is not in the year of the book, for example when its Dezember is complete.
 */
export function runningMonth(book: Book): number | null {
  const open = openMonth(book);
  return open.year === book.year ? open.month : null;
}

/** The last booked day of the year of the book: `book.today`, or the last day of a past year. */
export function bookedUntil(book: Book): string {
  const end = `${book.year}-12-31`;
  return book.today > end ? end : book.today;
}

/** The transactions that the report counts: in the year of the book and not after `book.today`. */
function bookedTransactions(book: Book) {
  return book.transactions.filter(
    (transaction) => yearMonth(transaction.date).year === book.year && transaction.date <= book.today,
  );
}

function cell(book: Book, month: number, budget: number, spent: number): MonthCell {
  const state = monthState(book, month);
  const expected = state === 'running' ? Math.max(spent, budget) : null;
  const counted = state === 'past' ? spent : state === 'running' ? expected! : budget;
  return { month, state, budget, spent, expected, difference: cents(counted - budget) };
}

/**
 * One row for each category with a budget or a booked amount, in the order of the book.
 * Give `kind` for the expenses or the income only.
 */
export function categoryRows(book: Book, kind?: CategoryKind): CategoryRow[] {
  const spentOf = new Map<string, number[]>();
  for (const transaction of bookedTransactions(book)) {
    const months = spentOf.get(transaction.account) ?? Array<number>(12).fill(0);
    months[yearMonth(transaction.date).month - 1] += transaction.amount;
    spentOf.set(transaction.account, months);
  }
  return book.categories
    .filter((category) => kind === undefined || category.kind === kind)
    .filter((category) => spentOf.has(category.account) || category.budget.some((value) => value > 0))
    .map((category) => {
      const spent = spentOf.get(category.account) ?? [];
      const months = MONTHS.map((month) =>
        cell(book, month, category.budget[month - 1] ?? 0, cents(spent[month - 1] ?? 0)),
      );
      const budget = sum(months.map((item) => item.budget));
      const difference = sum(months.map((item) => item.difference));
      return {
        category,
        months,
        budget,
        spent: sum(months.map((item) => item.spent)),
        expectedYearEnd: cents(budget + difference),
        difference,
      };
    });
}

/** The sums of each month over the rows: 12 items, Jänner to Dezember. Empty without rows. */
export function monthTotals(rows: CategoryRow[]): MonthTotal[] {
  if (rows.length === 0) return [];
  return MONTHS.map((month) => {
    const cells = rows.map((row) => row.months[month - 1]);
    const { state } = cells[0];
    return {
      month,
      state,
      budget: sum(cells.map((item) => item.budget)),
      spent: sum(cells.map((item) => item.spent)),
      // The sum of the expected amounts of the categories, not the larger amount of the two sums.
      expected: state === 'running' ? sum(cells.map((item) => item.expected ?? 0)) : null,
      difference: sum(cells.map((item) => item.difference)),
    };
  });
}

/** `true` when the year of the book has one booked transaction or more. */
export function hasTransactions(book: Book): boolean {
  return bookedTransactions(book).length > 0;
}

/** `true` when one row or more has a booked amount. */
export function hasBooked(rows: CategoryRow[]): boolean {
  return rows.some((row) => row.months.some((item) => item.spent !== 0));
}

/** `true` when one category or more of the book has a budget. */
export function hasBudget(book: Book): boolean {
  return book.categories.some((category) => category.budget.some((value) => value > 0));
}
