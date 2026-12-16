import { describe, expect, it } from 'vitest';
import { NBSP } from '../format';
import type { Book, Category } from '../report/types';
import {
  defaultForecastPeriod,
  forecastBudgetMonths,
  forecastLast,
  forecastRanges,
  forecastRows,
  forecastStart,
  forecastSum,
  planEnd,
  withForecastSums,
  type ForecastPlan,
} from './forecast';
import { monthsOf, periodGroups, type IsoMonth } from './model';

const flat = (value: number): number[] => Array<number>(12).fill(value);

const food: Category = { account: 'Expenses:Lebensmittel', label: 'Lebensmittel', kind: 'expense', group: 'Variabel', budget: flat(400) };
const rent: Category = { account: 'Expenses:Miete', label: 'Miete', kind: 'expense', group: 'Fixkosten', budget: flat(900) };
const salary: Category = { account: 'Income:Gehalt', label: 'Gehalt', kind: 'income', group: 'Einnahmen', budget: flat(2000) };

/** A book of 2026, booked up to 7. Dezember 2026. */
function book(parts: Partial<Book> = {}): Book {
  return {
    year: 2026,
    today: '2026-12-07',
    openingBalance: 0,
    overdraftLimit: 0,
    categories: [food, rent, salary],
    transactions: [
      { date: '2026-11-05', account: food.account, payee: 'Supermarkt', amount: 450.4 },
      { date: '2026-12-02', account: food.account, payee: 'Supermarkt', amount: 120 },
      { date: '2026-11-03', account: rent.account, payee: 'Hausverwaltung', amount: 900 },
      { date: '2026-12-03', account: rent.account, payee: 'Hausverwaltung', amount: 900 },
      { date: '2026-11-28', account: salary.account, payee: 'Arbeitgeber', amount: 2000 },
    ],
    schedules: [],
    notes: [],
    entries: [],
    events: [],
    accounts: [],
    ...parts,
  };
}

/** The same amount in each month from `from` to `to`. */
function each(from: IsoMonth, to: IsoMonth, amount: number | string): Record<string, number | string> {
  return Object.fromEntries(monthsOf({ from, to }).map((month) => [month, amount]));
}

/** A plan from Jänner 2027 to Juni 2028: the plan starts after the running month. */
const later: ForecastPlan = {
  first_month: '2027-01',
  goal_month: '2028-06',
  amounts: {
    [food.account]: each('2027-01', '2028-06', '500.00'),
    [rent.account]: each('2027-01', '2028-06', 950),
    [salary.account]: each('2027-01', '2028-06', '2100.00'),
    // Not a category: no row.
    'Liabilities:Kredit': each('2027-01', '2028-06', 320),
  },
};

/** A plan from November 2026 to März 2027: the plan covers the running month. */
const covering: ForecastPlan = {
  first_month: '2026-11',
  goal_month: '2027-03',
  amounts: {
    [food.account]: each('2026-11', '2027-03', 300),
    [rent.account]: each('2026-11', '2027-03', 900),
    [salary.account]: each('2026-11', '2027-03', 2000),
  },
};

const rowOf = (rows: ReturnType<typeof forecastRows>, account: string) => rows.find((row) => row.account === account)!;

describe('planEnd and forecastStart (V21, V22)', () => {
  it('ends the plan at its last month with an amount, else at the month of the goal', () => {
    expect(planEnd(later)).toBe('2028-06');
    expect(planEnd({ ...later, amounts: { [food.account]: each('2027-01', '2028-09', 1) } })).toBe('2028-09');
    expect(planEnd({ ...later, amounts: {} })).toBe('2028-06');
  });

  it('starts the expected part in the first month of a plan that starts later', () => {
    expect(forecastStart(later, '2026-12')).toBe('2027-01');
  });

  it('starts the expected part in the running month of a plan that covers it', () => {
    expect(forecastStart(covering, '2026-12')).toBe('2026-12');
  });

  it('has no expected part after the end of the plan', () => {
    expect(forecastStart(covering, '2027-04')).toBeNull();
  });
});

describe('forecastRows: a plan that starts later', () => {
  const rows = forecastRows([book()], later, { from: '2026-01', to: '2028-06' }, '2026-12');

  it('counts the booked amount up to the running month and the plan after it', () => {
    const row = rowOf(rows, food.account);
    expect(row.months.find((cell) => cell.month === '2026-11')).toEqual({ month: '2026-11', budget: 400, booked: 450.4, forecast: 450.4 });
    // The running month without the plan: the booked amount, not the budget of the book.
    expect(row.months.find((cell) => cell.month === '2026-12')).toEqual({ month: '2026-12', budget: 400, booked: 120, forecast: 120 });
    expect(row.months.find((cell) => cell.month === '2027-01')).toEqual({ month: '2027-01', budget: 500, booked: 0, forecast: 500 });
    expect(row.months.at(-1)).toEqual({ month: '2028-06', budget: 500, booked: 0, forecast: 500 });
    // "Gebucht": up to the last booked day. "Forecast": booked plus 18 months of the plan.
    expect(row.booked).toBe(570);
    expect(row.forecast).toBe(570 + 18 * 500);
    // The budget: 12 months of the book and 18 months of the plan.
    expect(row.budget).toBe(12 * 400 + 18 * 500);
  });

  it('has no row for an account of the plan that is not a category', () => {
    expect(rows.map((row) => row.account)).toEqual([salary.account, rent.account, food.account]);
  });

  it('gives an income row no status', () => {
    expect(rowOf(rows, salary.account).status).toBeNull();
    expect(rowOf(rows, salary.account).forecast).toBe(2000 + 18 * 2100);
  });
});

describe('forecastRows: a plan that covers the running month (V22)', () => {
  it('counts the running month with its budget when the booked amount is lower', () => {
    const rows = forecastRows([book()], covering, { from: '2026-11', to: '2027-03' }, '2026-12');
    const row = rowOf(rows, food.account);
    // November: booked. Dezember: the budget 300 is higher than the booked 120.
    expect(row.months.map((cell) => cell.forecast)).toEqual([450.4, 300, 300, 300, 300]);
    expect(row.forecast).toBe(1650);
  });

  it('counts the running month with the booked amount when it is higher than the budget', () => {
    const more = book({
      transactions: [...book().transactions, { date: '2026-12-05', account: food.account, payee: 'Markt', amount: 260 }],
    });
    const rows = forecastRows([more], covering, { from: '2026-12', to: '2027-03' }, '2026-12');
    expect(rowOf(rows, food.account).months[0]).toEqual({ month: '2026-12', budget: 300, booked: 380, forecast: 380 });
    // Status: the forecast 1.280 € of the budget months is above their budget 1.200 €.
    expect(rowOf(rows, food.account).status).toBe('over');
    expect(rowOf(rows, rent.account).status).toBe('in');
  });

  it('marks a row "over" only when its forecast of the budget months is above their budget', () => {
    const rows = forecastRows([book()], covering, { from: '2026-11', to: '2027-03' }, '2026-12');
    // Lebensmittel: 1.650 € forecast against 1.500 € budget.
    expect(rowOf(rows, food.account)).toMatchObject({ budget: 1500, forecast: 1650, status: 'over' });
    expect(rowOf(rows, rent.account)).toMatchObject({ budget: 4500, forecast: 4500, status: 'in' });
  });
});

describe('forecastRows: the limits of the period', () => {
  it('has no expected amount in a period that ends before the plan starts', () => {
    const noBudget = book({ categories: [{ ...food, budget: flat(0) }, { ...rent, budget: flat(0) }, { ...salary, budget: flat(0) }] });
    const rows = forecastRows([noBudget], later, { from: '2026-01', to: '2026-12' }, '2026-12');
    expect(rows.every((row) => row.forecast === row.booked)).toBe(true);
    expect(forecastBudgetMonths([noBudget], later, { from: '2026-01', to: '2026-12' })).toEqual([]);
    expect(rowOf(rows, food.account).status).toBe('none');
  });

  it('counts 0 for a month after the end of the plan', () => {
    const rows = forecastRows([book()], covering, { from: '2026-12', to: '2027-06' }, '2026-12');
    expect(rowOf(rows, food.account).months.map((cell) => cell.forecast)).toEqual([300, 300, 300, 300, 0, 0, 0]);
    // The months after the plan have no budget entries.
    expect(forecastBudgetMonths([book({ year: 2025 })], covering, { from: '2026-12', to: '2027-06' })).toEqual([
      '2026-12',
      '2027-01',
      '2027-02',
      '2027-03',
    ]);
  });
});

describe('the sums (PT-16)', () => {
  it('gives each group the sum of its rows', () => {
    const rows = forecastRows([book()], later, { from: '2026-01', to: '2028-06' }, '2026-12');
    const groups = withForecastSums(periodGroups(rows, 'expense'));
    for (const group of groups) {
      expect(group.forecast).toBe(group.rows.reduce((total, row) => total + row.forecast, 0));
      expect(group.budget).toBe(group.rows.reduce((total, row) => total + row.budget, 0));
      expect(group.booked).toBe(group.rows.reduce((total, row) => total + row.booked, 0));
    }
    expect(forecastSum(rows.filter((row) => row.kind === 'expense'))).toBe(
      groups.reduce((total, group) => total + group.forecast, 0),
    );
  });
});

describe('forecastRanges (V21)', () => {
  it('starts each range in Jänner of the running year and ends it at the end of the plan at the latest', () => {
    expect(forecastRanges(later, '2026-12')).toEqual([
      { id: 'bis-jahresende', label: 'Bis Jahresende', period: { from: '2026-01', to: '2026-12' } },
      { id: 'naechste-12-monate', label: `Nächste 12${NBSP}Monate`, period: { from: '2026-01', to: '2027-12' } },
      { id: 'bis-planende', label: 'Bis Planende (Juni 2028)', period: { from: '2026-01', to: '2028-06' } },
    ]);
    expect(forecastRanges(covering, '2026-12').map((range) => range.period.to)).toEqual(['2026-12', '2027-03', '2027-03']);
    expect(defaultForecastPeriod(later, '2026-12')).toEqual({ from: '2026-01', to: '2027-12' });
  });

  it('ends the fields at the running month when the plan ended before it', () => {
    expect(forecastLast(covering, '2027-05')).toBe('2027-05');
    expect(forecastLast(later, '2026-12')).toBe('2028-06');
  });
});
