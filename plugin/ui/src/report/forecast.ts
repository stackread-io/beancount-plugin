// Model of the balance forecast (PT-0): the upcoming payments, the variable budget and the daily
// balance of the current account. No EUI component (IM-1). The model does not round to whole
// euros: format.ts does (F-5).
// The terms (spec #73, Q11, glossary):
// - booked ("Gebucht"): the balance from the opening balance and the transactions up to
//   `book.today`. Income adds to the balance. Each other category takes from it.
// - expected ("Erwartet"): the balance after `book.today`, from the schedules and from the variable
//   budget.
// - upcoming payment: one date of a schedule, from the first day of the running month to the end
//   of the horizon.
// - variable budget: the budget of the expense categories without a schedule. The forecast takes
//   the budget minus the booked expenses of the month and spreads it over the remaining days.
// - the two sums for the cause of the warning (spec #119, Q2): the upcoming payments that are not
//   paid and take money from the account (`plannedOutflowsUntil()`), and the variable budget of
//   the days after `book.today` (`variableExpensesUntil()`), each up to a date.
// The budget and the schedules of the year of the book apply to the next year too.
// A book whose `today` is not in its year has no forecast: only the booked balance.
import type { Book, Schedule, Transaction } from './types';

/** The horizon of the forecast in months after the running month (spec #73, Q7). */
export type Horizon = 3 | 6 | 12;
export const HORIZONS: readonly Horizon[] = [3, 6, 12];
export const DEFAULT_HORIZON: Horizon = 6;

/**
 * - `paid` ("Bezahlt"): a transaction of the same category is at most 2 days and 7,5 % away.
 * - `overdue` ("Überfällig"): the date is before `book.today` and no transaction matches.
 * - `due` ("Fällig"): the date is `book.today` or one of the 7 days after it.
 * - `planned` ("Geplant"): each later date.
 */
export type PaymentStatus = 'paid' | 'overdue' | 'due' | 'planned';

export interface UpcomingPayment {
  /** A unique id in the list. */
  id: string;
  /** ISO date of the schedule, for example "2026-12-10". */
  date: string;
  payee: string;
  account: string;
  /** The short name of the category (F-12). */
  category: string;
  /** Income is positive, each other payment is negative (F-3). A paid payment has the booked amount. */
  amount: number;
  status: PaymentStatus;
  /**
   * The expected balance after the payment: the value of the daily balance, with the payments of
   * the same day up to this one. `null` for a paid payment: the booked balance already has it.
   */
  balanceAfter: number | null;
}

/** The variable budget of one month. */
export interface VariableMonth {
  /** "2026-12". */
  month: string;
  budget: number;
  /** The booked expenses of the month ("Schon ausgegeben"). 0 after the running month. */
  spent: number;
  /**
   * The budget minus the booked expenses, 0 at minimum ("Im Forecast"). 0 on the last day of
   * the running month: no day remains.
   */
  inForecast: number;
}

/** The balance at the end of one day. */
export interface BalanceDay {
  date: string;
  value: number;
  /** `false`: booked. `true`: expected. */
  expected: boolean;
}

const DAY_MS = 86_400_000;
const MATCH_DAYS = 2;
const MATCH_SHARE = 0.075;
const DUE_DAYS = 7;

const cents = (value: number): number => Math.round(value * 100) / 100;
const pad = (n: number): string => String(n).padStart(2, '0');
const isoDay = (year: number, month: number, day: number): string => `${year}-${pad(month)}-${pad(day)}`;
const timeOf = (date: string): number => Date.UTC(Number(date.slice(0, 4)), Number(date.slice(5, 7)) - 1, Number(date.slice(8, 10)));
const yearOf = (date: string): number => Number(date.slice(0, 4));
const monthOf = (date: string): number => Number(date.slice(5, 7));
/** The number of days of a month (1 to 12) of a year. */
export const daysIn = (year: number, month: number): number => new Date(Date.UTC(year, month, 0)).getUTCDate();

/** The date `days` days after an ISO date. */
export function addDays(date: string, days: number): string {
  return new Date(timeOf(date) + days * DAY_MS).toISOString().slice(0, 10);
}

/** Each day from `from` to `to`, both included. */
function daysBetween(from: string, to: string): string[] {
  const days: string[] = [];
  for (let day = from; day <= to; day = addDays(day, 1)) days.push(day);
  return days;
}

/** `true` when `book.today` is in the year of the book: the book has a forecast. */
export function hasForecast(book: Book): boolean {
  return yearOf(book.today) === book.year;
}

/**
 * The last day of the forecast: the last day of the month `months` months after the running
 * month. 7. Dezember 2026 and 6 months give 30. Juni 2027. Without a forecast: `book.today`.
 */
export function horizonEnd(book: Book, months: Horizon): string {
  if (!hasForecast(book)) return book.today;
  const index = monthOf(book.today) - 1 + months;
  const year = book.year + Math.floor(index / 12);
  const month = (index % 12) + 1;
  return isoDay(year, month, daysIn(year, month));
}

/** +1 for income, −1 for each other category, `null` for an account without a category. */
function directions(book: Book): (account: string) => 1 | -1 | null {
  const kinds = new Map(book.categories.map((category) => [category.account, category.kind]));
  return (account) => {
    const kind = kinds.get(account);
    return kind === undefined ? null : kind === 'income' ? 1 : -1;
  };
}

/** The transactions of the booked balance: in the year of the book and not after `book.today`. */
function bookedTransactions(book: Book): Transaction[] {
  return book.transactions.filter(
    (transaction) => yearOf(transaction.date) === book.year && transaction.date <= book.today,
  );
}

/** The change of the booked balance on each day. A transaction without a category does not count. */
function bookedByDay(book: Book): Map<string, number> {
  const direction = directions(book);
  const byDay = new Map<string, number>();
  for (const transaction of bookedTransactions(book)) {
    const sign = direction(transaction.account);
    if (sign !== null) byDay.set(transaction.date, (byDay.get(transaction.date) ?? 0) + sign * transaction.amount);
  }
  return byDay;
}

/** The booked balance at the end of `book.today`. */
export function balanceToday(book: Book): number {
  let balance = book.openingBalance;
  for (const change of bookedByDay(book).values()) balance += change;
  return cents(balance);
}

/** The dates of a schedule from `from` to `to`. Day 31 gives the last day of a shorter month. */
function occurrences(schedule: Schedule, from: string, to: string): string[] {
  const dates: string[] = [];
  for (let year = yearOf(from); year <= yearOf(to); year += 1) {
    if (schedule.year !== undefined && schedule.year !== year) continue;
    for (const month of schedule.months) {
      const date = isoDay(year, month, Math.min(schedule.day, daysIn(year, month)));
      if (date >= from && date <= to) dates.push(date);
    }
  }
  return dates;
}

/** The variable budget of each month, from the running month to the end of the horizon. */
export function variableBudget(book: Book, months: Horizon): VariableMonth[] {
  if (!hasForecast(book)) return [];
  const scheduled = new Set(book.schedules.map((schedule) => schedule.account));
  const variable = book.categories.filter(
    (category) => category.kind === 'expense' && !scheduled.has(category.account),
  );
  const accounts = new Set(variable.map((category) => category.account));
  const running = monthOf(book.today);
  const spentRunning = bookedTransactions(book)
    .filter((transaction) => accounts.has(transaction.account) && monthOf(transaction.date) === running)
    .reduce((total, transaction) => total + transaction.amount, 0);

  const end = horizonEnd(book, months);
  const result: VariableMonth[] = [];
  for (let year = book.year, month = running; isoDay(year, month, 1) <= end; month === 12 ? ((year += 1), (month = 1)) : (month += 1)) {
    const budget = cents(variable.reduce((total, category) => total + (category.budget[month - 1] ?? 0), 0));
    const isRunning = year === book.year && month === running;
    const spent = isRunning ? cents(spentRunning) : 0;
    // On the last day of the running month, no day remains for the rest of its budget.
    const noDayLeft = isRunning && book.today === isoDay(year, month, daysIn(year, month));
    result.push({
      month: `${year}-${pad(month)}`,
      budget,
      spent,
      inForecast: noDayLeft ? 0 : Math.max(cents(budget - spent), 0),
    });
  }
  return result;
}

/** The expected variable expenses of each day after `book.today`: the same amount on each remaining day of a month. */
function variableByDay(book: Book, months: Horizon): Map<string, number> {
  const tomorrow = addDays(book.today, 1);
  const byDay = new Map<string, number>();
  for (const item of variableBudget(book, months)) {
    const year = yearOf(item.month);
    const month = monthOf(item.month);
    const first = isoDay(year, month, 1);
    const days = daysBetween(first > tomorrow ? first : tomorrow, isoDay(year, month, daysIn(year, month)));
    for (const day of days) byDay.set(day, item.inForecast / days.length);
  }
  return byDay;
}

/**
 * The payments of the schedules from the first day of the running month to the end of the horizon,
 * the soonest first (PG-9). Each transaction matches one payment at maximum.
 */
export function upcomingPayments(book: Book, months: Horizon): UpcomingPayment[] {
  if (!hasForecast(book)) return [];
  const direction = directions(book);
  const labels = new Map(book.categories.map((category) => [category.account, category.label]));
  const from = isoDay(book.year, monthOf(book.today), 1);
  const end = horizonEnd(book, months);
  const dueUntil = addDays(book.today, DUE_DAYS);

  const dated = book.schedules
    .flatMap((schedule, index) => occurrences(schedule, from, end).map((date) => ({ schedule, index, date })))
    // A stable sort: payments of one day keep the order of the schedules.
    .sort((a, b) => a.date.localeCompare(b.date));

  const used = new Set<Transaction>();
  const candidates = bookedTransactions(book);
  const match = (schedule: Schedule, date: string): Transaction | undefined => {
    const time = timeOf(date);
    const distance = (transaction: Transaction) => Math.abs(timeOf(transaction.date) - time);
    const found = candidates
      .filter(
        (transaction) =>
          !used.has(transaction) &&
          transaction.account === schedule.account &&
          distance(transaction) <= MATCH_DAYS * DAY_MS &&
          Math.abs(transaction.amount - schedule.amount) <= MATCH_SHARE * schedule.amount + 1e-9,
      )
      .sort((a, b) => distance(a) - distance(b))[0];
    if (found) used.add(found);
    return found;
  };

  const variable = variableByDay(book, months);
  let balance = balanceToday(book);
  // The variable expenses up to `variableUntil` are in `balance`.
  let variableUntil = book.today;

  return dated.map(({ schedule, index, date }) => {
    const sign = direction(schedule.account) ?? -1;
    const base = {
      id: `${index}-${date}`,
      date,
      payee: schedule.payee,
      account: schedule.account,
      category: labels.get(schedule.account) ?? schedule.account,
    };
    const booked = match(schedule, date);
    if (booked) return { ...base, amount: cents(sign * booked.amount), status: 'paid' as const, balanceAfter: null };

    const amount = cents(sign * schedule.amount);
    while (variableUntil < date) {
      variableUntil = addDays(variableUntil, 1);
      balance -= variable.get(variableUntil) ?? 0;
    }
    balance += amount;
    const status: PaymentStatus = date < book.today ? 'overdue' : date <= dueUntil ? 'due' : 'planned';
    return { ...base, amount, status, balanceAfter: cents(balance) };
  });
}

/**
 * The balance at the end of each day: booked from 1. Jänner of the year to `book.today`, expected
 * from the next day to the end of the horizon. A payment that is overdue or due on `book.today`
 * counts on the next day. Without a forecast: the booked balance of the whole year.
 */
export function dailyBalance(book: Book, months: Horizon): BalanceDay[] {
  const start = isoDay(book.year, 1, 1);
  const yearEnd = isoDay(book.year, 12, 31);
  const lastBooked = book.today > yearEnd ? yearEnd : book.today;
  const booked = bookedByDay(book);
  const result: BalanceDay[] = [];
  let balance = book.openingBalance;
  for (const date of daysBetween(start, lastBooked)) {
    balance += booked.get(date) ?? 0;
    result.push({ date, value: cents(balance), expected: false });
  }
  if (!hasForecast(book)) return result;

  const tomorrow = addDays(book.today, 1);
  const changes = variableByDay(book, months);
  for (const [date, amount] of changes) changes.set(date, -amount);
  for (const payment of upcomingPayments(book, months)) {
    if (payment.status === 'paid') continue;
    const date = payment.date < tomorrow ? tomorrow : payment.date;
    changes.set(date, (changes.get(date) ?? 0) + payment.amount);
  }
  for (const date of daysBetween(tomorrow, horizonEnd(book, months))) {
    balance += changes.get(date) ?? 0;
    result.push({ date, value: cents(balance), expected: true });
  }
  return result;
}

/**
 * The lowest day of the first time that the expected balance is below zero: from the first
 * expected day below zero to the last day before the balance is at zero or above again. `null`
 * when the expected balance stays at zero or above. Below zero means below in whole euros.
 */
export function firstLowBelowZero(days: BalanceDay[]): BalanceDay | null {
  const expected = days.filter((day) => day.expected);
  const start = expected.findIndex((day) => Math.round(day.value) < 0);
  if (start < 0) return null;
  let lowest = expected[start];
  for (let index = start; index < expected.length && Math.round(expected[index].value) < 0; index += 1) {
    if (expected[index].value < lowest.value) lowest = expected[index];
  }
  return lowest;
}

/** The first day with the lowest expected balance, or `null` without an expected day. */
export function lowestExpected(days: BalanceDay[]): BalanceDay | null {
  const expected = days.filter((day) => day.expected);
  if (expected.length === 0) return null;
  return expected.reduce((lowest, day) => (day.value < lowest.value ? day : lowest));
}

/**
 * The largest payment that takes money from the account up to `date`, of the payments that are
 * not paid. `null` when no such payment is before the date.
 */
export function largestPaymentBefore(payments: UpcomingPayment[], date: string): UpcomingPayment | null {
  const outflows = payments.filter(
    (payment) => payment.status !== 'paid' && payment.amount < 0 && payment.date <= date,
  );
  if (outflows.length === 0) return null;
  return outflows.reduce((largest, payment) => (payment.amount < largest.amount ? payment : largest));
}

/**
 * The sum of the payments that take money from the account up to `date`, of the payments that are
 * not paid, as a positive amount. The same payments as `largestPaymentBefore()`.
 */
export function plannedOutflowsUntil(payments: UpcomingPayment[], date: string): number {
  return cents(
    payments
      .filter((payment) => payment.status !== 'paid' && payment.amount < 0 && payment.date <= date)
      .reduce((total, payment) => total - payment.amount, 0),
  );
}

/**
 * The expected variable expenses from `from` to `to`, both included, as a positive amount.
 * `variable` is the result of `variableBudget()`, and `from` is the first expected day (the day
 * after `book.today`). The forecast spreads "Im Forecast" of a month over its days from `from`
 * on, as the daily balance does.
 */
export function variableExpensesUntil(variable: VariableMonth[], from: string, to: string): number {
  let total = 0;
  for (const item of variable) {
    const year = yearOf(item.month);
    const month = monthOf(item.month);
    const first = isoDay(year, month, 1);
    const start = first > from ? first : from;
    const last = isoDay(year, month, daysIn(year, month));
    if (start > last || start > to) continue;
    const spread = daysBetween(start, last).length;
    const counted = daysBetween(start, to < last ? to : last).length;
    total += (item.inForecast * counted) / spread;
  }
  return cents(total);
}
