// Model of the page "Budget > Forecast" (PT-0, PT-16, ADR 0014: V10, V11, V21, V22, V32): the
// booked amount of each category up to the last booked day, plus the amounts of the active plan for
// the months after it, up to the end of the plan. No EUI component (IM-1).
// The active plan is the result of the tool `active_plan` (spec #134), as the page "Aktiver Plan"
// reads it (src/plan/PlanPages.tsx: `loadActivePlan`). This file reads only its months and amounts.
// The terms are the terms of the glossary for the target group "Private":
// - budget of a month: the amount of the active plan for a month of the plan; for each other month
//   the budget entries of the book (V5, V20).
// - budget month: a month of the active plan, or a month with budget entries in the book.
// - booked ("Gebucht"): the sum of the transactions of the period up to the last booked day.
// - forecast of a month (V22): a month before the running month has the booked amount. The running
//   month has its budget, or the booked amount if that is higher, when the active plan covers it;
//   else the booked amount. A later month has the amount of the plan; a later month outside of the
//   plan has 0.
// - forecast of a row ("Forecast", V32): the sum of the forecast of the months of the period.
// - status: only for an expense category. It compares the forecast of the budget months with their
//   budget (V22). "Ohne Budget": no month of the period has a budget for the category.
// Rounding (F-5, rule of PT-16): as model.ts. A row rounds its budget, its booked amount and its
// forecast to whole euros. A sum adds the rounded rows.
import type { ActivePlan } from '../data/DataSource';
import {
  bookRows,
  cents,
  euros,
  hasBudgetEntries,
  monthsOf,
  sortRows,
  type BudgetStatus,
  type IsoMonth,
  type MonthAmount,
  type Period,
  type PeriodGroup,
  type PeriodRow,
} from './model';
import { addMonths, type PeriodRange } from './period';
import { NBSP, formatMonth } from '../format';
import type { Book, CategoryKind } from '../report/types';

/** The parts of the active plan that the forecast reads. */
export type ForecastPlan = Pick<ActivePlan, 'first_month' | 'goal_month' | 'amounts'>;

/** The amounts of one category in one month, with cents. */
export interface ForecastMonth extends MonthAmount {
  /** The booked amount, or the expected amount of the month (V22). */
  forecast: number;
}

/** One category with its values of the period. `rest` is "Übrig" of model.ts; the page does not show it. */
export interface ForecastRow extends PeriodRow {
  months: ForecastMonth[];
  /** Whole euros: "Forecast" (V32). */
  forecast: number;
}

export interface ForecastGroup extends PeriodGroup {
  rows: ForecastRow[];
  /** The sum of the forecast of the rows. */
  forecast: number;
}

/**
 * The last month of the plan: the last month with an amount. Without an amount: the month of the
 * goal. Never before the first month.
 */
export function planEnd(plan: ForecastPlan): IsoMonth {
  let last = plan.goal_month;
  for (const byMonth of Object.values(plan.amounts)) {
    for (const month of Object.keys(byMonth)) if (month > last) last = month;
  }
  return last < plan.first_month ? plan.first_month : last;
}

/** The months of the plan, from its first month to its last month. */
export function planPeriod(plan: ForecastPlan): Period {
  return { from: plan.first_month, to: planEnd(plan) };
}

function inPlan(plan: ForecastPlan, month: IsoMonth): boolean {
  return month >= plan.first_month && month <= planEnd(plan);
}

/**
 * The first month of the expected part (V22): the running month when the plan covers it, else the
 * first month of the plan. `null` when the plan ends before the running month.
 */
export function forecastStart(plan: ForecastPlan, running: IsoMonth): IsoMonth | null {
  const end = planEnd(plan);
  if (end < running) return null;
  return plan.first_month <= running ? running : plan.first_month;
}

/** True for a month with a budget: a month of the plan, or a month with budget entries in the book. */
export function isForecastBudgetMonth(books: Book[], plan: ForecastPlan, month: IsoMonth): boolean {
  return inPlan(plan, month) || hasBudgetEntries(books, month);
}

/** The budget months of the period, in their order. */
export function forecastBudgetMonths(books: Book[], plan: ForecastPlan, period: Period): IsoMonth[] {
  return monthsOf(period).filter((month) => isForecastBudgetMonth(books, plan, month));
}

function planAmount(plan: ForecastPlan, account: string, month: IsoMonth): number {
  const value = plan.amounts[account]?.[month];
  const amount = value === undefined ? 0 : Number(value);
  return Number.isFinite(amount) ? amount : 0;
}

function statusOf(kind: CategoryKind, hasBudget: boolean, budget: number, forecast: number): BudgetStatus | null {
  if (kind !== 'expense') return null;
  if (!hasBudget) return 'none';
  return forecast > budget ? 'over' : 'in';
}

/**
 * One row for each category of the books that has a budget, a booked amount or a forecast in the
 * period. An account of the plan that is not a category of a book has no row: the page has no
 * label and no group for it.
 *
 * @param running The running month: the month of the last booked day.
 */
export function forecastRows(books: Book[], plan: ForecastPlan, period: Period, running: IsoMonth): ForecastRow[] {
  const coversRunning = inPlan(plan, running);
  const budgetMonthSet = new Set(forecastBudgetMonths(books, plan, period));
  const rows: ForecastRow[] = bookRows(books, period).map((row) => {
    const months: ForecastMonth[] = row.months.map((cell) => {
      const budget = cents(inPlan(plan, cell.month) ? planAmount(plan, row.account, cell.month) : cell.budget);
      const booked = cents(cell.booked);
      let forecast: number;
      if (cell.month < running) forecast = booked;
      else if (cell.month === running) forecast = coversRunning ? Math.max(budget, booked) : booked;
      else forecast = inPlan(plan, cell.month) ? budget : 0;
      return { month: cell.month, budget, booked, forecast };
    });
    const sum = (part: keyof Omit<ForecastMonth, 'month'>, only?: Set<IsoMonth>) =>
      euros(months.filter((cell) => !only || only.has(cell.month)).reduce((total, cell) => total + cell[part], 0));
    const budget = sum('budget');
    const booked = sum('booked');
    const forecast = sum('forecast');
    return {
      ...row,
      months,
      budget,
      booked,
      forecast,
      rest: (row.kind === 'expense' ? budget - booked : booked - budget) + 0,
      status: statusOf(row.kind, months.some((cell) => cell.budget !== 0), budget, sum('forecast', budgetMonthSet)),
    };
  });
  return sortRows(
    rows.filter((row) => row.months.some((cell) => cell.budget !== 0 || cell.booked !== 0 || cell.forecast !== 0)),
  );
}

/** The groups of the rows of one kind, with the sum of the forecast (see `periodGroups`). */
export function withForecastSums(groups: Array<PeriodGroup & { rows: ForecastRow[] }>): ForecastGroup[] {
  return groups.map((group) => ({ ...group, forecast: forecastSum(group.rows) }));
}

/** The sum of the forecast of some rows. */
export function forecastSum(rows: ForecastRow[]): number {
  return rows.reduce((total, row) => total + row.forecast, 0);
}

/**
 * The last month that the period of the page can have: the last month of the plan, or the running
 * month when the plan ended before it (V21).
 */
export function forecastLast(plan: ForecastPlan, running: IsoMonth): IsoMonth {
  const end = planEnd(plan);
  return end < running ? running : end;
}

/**
 * The 3 ranges of the page (V21). Each starts in Jänner of the running year and ends at the last
 * month of the plan at the latest: "Bis Jahresende", "Nächste 12 Monate", "Bis Planende (Juni 2028)".
 */
export function forecastRanges(plan: ForecastPlan, running: IsoMonth): PeriodRange[] {
  const last = forecastLast(plan, running);
  const from = `${running.slice(0, 4)}-01`;
  const capped = (month: IsoMonth) => (month > last ? last : month);
  return [
    { id: 'bis-jahresende', label: 'Bis Jahresende', period: { from, to: capped(`${running.slice(0, 4)}-12`) } },
    { id: 'naechste-12-monate', label: `Nächste 12${NBSP}Monate`, period: { from, to: capped(addMonths(running, 12)) } },
    { id: 'bis-planende', label: `Bis Planende (${formatMonth(last)})`, period: { from, to: last } },
  ];
}

/** The default period of the page: the range "Nächste 12 Monate". */
export function defaultForecastPeriod(plan: ForecastPlan, running: IsoMonth): Period {
  return forecastRanges(plan, running)[1].period;
}
