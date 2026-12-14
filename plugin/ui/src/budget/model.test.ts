import { describe, expect, it } from 'vitest';
import { demoHousehold } from '../demo/haushalt';
import type { Book, Category } from '../report/types';
import { lastBookedDay, monthsOf, periodGroups, periodRows, runningYearPeriod, sumRows } from './model';

const flat = (value: number): number[] => Array<number>(12).fill(value);

const food: Category = { account: 'Expenses:Lebensmittel', label: 'Lebensmittel', kind: 'expense', group: 'Variabel', budget: flat(400) };
const rent: Category = { account: 'Expenses:Miete', label: 'Miete', kind: 'expense', group: 'Fixkosten', budget: flat(900) };
const salary: Category = { account: 'Income:Gehalt', label: 'Gehalt', kind: 'income', group: 'Einnahmen', budget: flat(2000) };

function book(parts: Partial<Book> = {}): Book {
  return {
    year: 2026,
    today: '2026-03-10',
    openingBalance: 0,
    overdraftLimit: 0,
    categories: [food, rent, salary],
    transactions: [
      { date: '2026-01-05', account: food.account, payee: 'Supermarkt', amount: 250.4 },
      { date: '2026-01-20', account: food.account, payee: 'Supermarkt', amount: 199.7 },
      { date: '2026-02-11', account: food.account, payee: 'Supermarkt', amount: 320 },
      { date: '2026-03-02', account: food.account, payee: 'Supermarkt', amount: 90 },
      { date: '2026-01-03', account: rent.account, payee: 'Hausverwaltung', amount: 900 },
      { date: '2026-02-03', account: rent.account, payee: 'Hausverwaltung', amount: 900 },
      { date: '2026-01-28', account: salary.account, payee: 'Arbeitgeber', amount: 2000 },
      { date: '2026-02-28', account: salary.account, payee: 'Arbeitgeber', amount: 1900 },
    ],
    schedules: [],
    notes: [],
    ...parts,
  };
}

const rowOf = (rows: ReturnType<typeof periodRows>, account: string) => rows.find((row) => row.account === account)!;

describe('monthsOf', () => {
  it('gives the months of a period, also across a change of the year', () => {
    expect(monthsOf({ from: '2026-01', to: '2026-03' })).toEqual(['2026-01', '2026-02', '2026-03']);
    expect(monthsOf({ from: '2025-11', to: '2026-02' })).toEqual(['2025-11', '2025-12', '2026-01', '2026-02']);
    expect(monthsOf({ from: '2026-05', to: '2026-05' })).toEqual(['2026-05']);
    expect(monthsOf({ from: '2026-05', to: '2026-04' })).toEqual([]);
  });
});

describe('periodRows: a period inside one year', () => {
  it('gives the budget, the booked amount, the remaining amount and the status of each category', () => {
    const rows = periodRows([book()], { from: '2026-01', to: '2026-02' });
    expect(rowOf(rows, food.account)).toMatchObject({
      label: 'Lebensmittel',
      group: 'Variabel',
      kind: 'expense',
      budget: 800,
      booked: 770,
      rest: 30,
      status: 'in',
    });
    expect(rowOf(rows, rent.account)).toMatchObject({ budget: 1800, booked: 1800, rest: 0, status: 'in' });
  });

  it('gives the amounts of each month with cents', () => {
    const rows = periodRows([book()], { from: '2026-01', to: '2026-03' });
    expect(rowOf(rows, food.account).months).toEqual([
      { month: '2026-01', budget: 400, booked: 450.1 },
      { month: '2026-02', budget: 400, booked: 320 },
      { month: '2026-03', budget: 400, booked: 90 },
    ]);
  });

  it('counts the running month with its full budget (Q11, V4)', () => {
    const rows = periodRows([book()], { from: '2026-03', to: '2026-03' });
    expect(rowOf(rows, food.account)).toMatchObject({ budget: 400, booked: 90, rest: 310, status: 'in' });
  });

  it('does not count a transaction after the last booked day', () => {
    const late = book();
    late.transactions.push({ date: '2026-03-20', account: food.account, payee: 'Supermarkt', amount: 1000 });
    expect(rowOf(periodRows([late], { from: '2026-03', to: '2026-03' }), food.account).booked).toBe(90);
  });

  it('gives an income category the difference to the budget with its sign, and no status (V3)', () => {
    const rows = periodRows([book()], { from: '2026-01', to: '2026-02' });
    expect(rowOf(rows, salary.account)).toMatchObject({ budget: 4000, booked: 3900, rest: -100, status: null });
  });

  it('marks an expense category above its budget as "over"', () => {
    const rows = periodRows([book()], { from: '2026-01', to: '2026-01' });
    expect(rowOf(rows, food.account)).toMatchObject({ budget: 400, booked: 450, rest: -50, status: 'over' });
  });

  it('leaves out a category without a budget and without a booked amount in the period', () => {
    const quiet: Category = { account: 'Expenses:Urlaub', label: 'Urlaub', kind: 'expense', group: 'Variabel', budget: flat(0) };
    const rows = periodRows([book({ categories: [food, quiet] })], { from: '2026-01', to: '2026-02' });
    expect(rows.map((row) => row.account)).toEqual([food.account]);
  });

  it('sorts by group in the fixed order, then by the budget, the largest first (PG-9)', () => {
    const car: Category = { account: 'Expenses:Auto', label: 'Auto', kind: 'expense', group: 'Variabel', budget: flat(900) };
    const rows = periodRows([book({ categories: [food, car, rent, salary] })], { from: '2026-01', to: '2026-02' });
    expect(rows.map((row) => row.label)).toEqual(['Gehalt', 'Miete', 'Auto', 'Lebensmittel']);
  });
});

describe('periodRows: a period across 2 books', () => {
  const book2025 = book({
    year: 2025,
    today: '2025-12-31',
    categories: [{ ...food, label: 'Essen', budget: flat(350) }, rent],
    transactions: [
      { date: '2025-11-08', account: food.account, payee: 'Supermarkt', amount: 300 },
      { date: '2025-12-08', account: food.account, payee: 'Supermarkt', amount: 420.5 },
      { date: '2025-10-08', account: food.account, payee: 'Supermarkt', amount: 999 },
    ],
  });

  it('adds the months of each book: the budget and the booked amount of each year', () => {
    const rows = periodRows([book2025, book()], { from: '2025-11', to: '2026-02' });
    const row = rowOf(rows, food.account);
    expect(row.months).toEqual([
      { month: '2025-11', budget: 350, booked: 300 },
      { month: '2025-12', budget: 350, booked: 420.5 },
      { month: '2026-01', budget: 400, booked: 450.1 },
      { month: '2026-02', budget: 400, booked: 320 },
    ]);
    expect(row).toMatchObject({ budget: 1500, booked: 1491, rest: 9, status: 'in' });
  });

  it('takes the label and the group of the newest book, in each order of the books', () => {
    const period = { from: '2025-11', to: '2026-02' };
    expect(rowOf(periodRows([book2025, book()], period), food.account).label).toBe('Lebensmittel');
    expect(rowOf(periodRows([book(), book2025], period), food.account).label).toBe('Lebensmittel');
  });

  it('counts 0 for a month whose year has no book', () => {
    const rows = periodRows([book()], { from: '2025-11', to: '2026-01' });
    expect(rowOf(rows, food.account).months[0]).toEqual({ month: '2025-11', budget: 0, booked: 0 });
    expect(rowOf(rows, food.account)).toMatchObject({ budget: 400, booked: 450 });
  });

  it('counts a transaction only in the book of its year', () => {
    const wrong = book();
    wrong.transactions.push({ date: '2025-12-30', account: food.account, payee: 'Supermarkt', amount: 77 });
    const rows = periodRows([book2025, wrong], { from: '2025-12', to: '2025-12' });
    expect(rowOf(rows, food.account).booked).toBe(421);
  });
});

describe('periodRows: a month without a budget', () => {
  const partBudget = [0, 400, 400, 0, 0, 0, 0, 0, 0, 0, 0, 0];

  it('counts 0 as the budget of that month and keeps its booked amount', () => {
    const rows = periodRows([book({ categories: [{ ...food, budget: partBudget }] })], { from: '2026-01', to: '2026-02' });
    expect(rowOf(rows, food.account)).toMatchObject({ budget: 400, booked: 770, rest: -370, status: 'over' });
    expect(rowOf(rows, food.account).months[0]).toEqual({ month: '2026-01', budget: 0, booked: 450.1 });
  });

  it('gives the status "none" to an expense category without a budget in the period (V30)', () => {
    const rows = periodRows([book({ categories: [{ ...food, budget: partBudget }] })], { from: '2026-01', to: '2026-01' });
    expect(rowOf(rows, food.account)).toMatchObject({ budget: 0, booked: 450, rest: -450, status: 'none' });
  });
});

describe('rounding of sums (F-5)', () => {
  const a: Category = { account: 'Expenses:A', label: 'A', kind: 'expense', group: 'Variabel', budget: flat(10.4) };
  const b: Category = { account: 'Expenses:B', label: 'B', kind: 'expense', group: 'Variabel', budget: flat(10.4) };
  const c: Category = { account: 'Expenses:C', label: 'C', kind: 'expense', group: 'Fixkosten', budget: flat(10.4) };
  const cents = book({
    categories: [a, b, c],
    transactions: [
      { date: '2026-01-05', account: a.account, payee: 'X', amount: 10.5 },
      { date: '2026-01-05', account: b.account, payee: 'X', amount: 10.5 },
      { date: '2026-01-05', account: c.account, payee: 'X', amount: 10.5 },
    ],
  });
  const rows = periodRows([cents], { from: '2026-01', to: '2026-01' });

  it('rounds a row to whole euros and uses the rounded values for the rest and the status', () => {
    expect(rowOf(rows, a.account)).toMatchObject({ budget: 10, booked: 11, rest: -1, status: 'over' });
  });

  it('adds the rounded rows: a sum agrees with the rows that the user sees', () => {
    // The exact sums are 31,20 € and 31,50 €: rounded 31 € and 32 €. The rows show 3 × 10 € and 3 × 11 €.
    expect(sumRows(rows)).toEqual({ budget: 30, booked: 33, rest: -3, over: 3 });
    const groups = periodGroups(rows, 'expense');
    expect(groups.map((group) => [group.group, group.budget, group.booked, group.rest, group.over])).toEqual([
      ['Fixkosten', 10, 11, -1, 1],
      ['Variabel', 20, 22, -2, 2],
    ]);
  });

  it('rounds the sum of the months of a row, not each month', () => {
    const thirds = book({
      categories: [{ ...a, budget: flat(0.4) }],
      transactions: [
        { date: '2026-01-05', account: a.account, payee: 'X', amount: 0.4 },
        { date: '2026-02-05', account: a.account, payee: 'X', amount: 0.4 },
      ],
    });
    expect(rowOf(periodRows([thirds], { from: '2026-01', to: '2026-02' }), a.account)).toMatchObject({ budget: 1, booked: 1, rest: 0 });
  });

  it('decides "Ohne Budget" from the budget entries, not from the rounded budget', () => {
    const small = book({
      categories: [{ ...a, budget: flat(0.2) }],
      transactions: [{ date: '2026-01-05', account: a.account, payee: 'X', amount: 5 }],
    });
    expect(rowOf(periodRows([small], { from: '2026-01', to: '2026-01' }), a.account)).toMatchObject({
      budget: 0,
      booked: 5,
      status: 'over',
    });
  });

  it('gives 0 and not −0 for a remaining amount of zero', () => {
    const row = rowOf(periodRows([book()], { from: '2026-01', to: '2026-02' }), rent.account);
    expect(Object.is(row.rest, 0)).toBe(true);
  });
});

describe('periodGroups', () => {
  it('gives the groups of one kind in the fixed order, without an empty group', () => {
    const rows = periodRows([book()], { from: '2026-01', to: '2026-02' });
    expect(periodGroups(rows, 'income').map((group) => group.group)).toEqual(['Einnahmen']);
    expect(periodGroups(rows, 'expense').map((group) => group.group)).toEqual(['Fixkosten', 'Variabel']);
  });

  it('gives the 4 groups of the demo household, and each sum is the sum of its rows', () => {
    const books = [demoHousehold()];
    const rows = periodRows(books, runningYearPeriod(books)!);
    const groups = [...periodGroups(rows, 'income'), ...periodGroups(rows, 'expense')];
    expect(groups.map((group) => [group.group, group.rows.length])).toEqual([
      ['Einnahmen', 4],
      ['Fixkosten', 5],
      ['Variabel', 7],
      ['Sparen und Kredit', 2],
    ]);
    for (const group of groups) {
      expect(group.budget, group.group).toBe(group.rows.reduce((total, row) => total + row.budget, 0));
      expect(group.booked, group.group).toBe(group.rows.reduce((total, row) => total + row.booked, 0));
      expect(group.rest, group.group).toBe(group.rows.reduce((total, row) => total + row.rest, 0));
    }
  });
});

describe('the period of the page', () => {
  it('is the running year up to the running month (Q11)', () => {
    expect(runningYearPeriod([book()])).toEqual({ from: '2026-01', to: '2026-03' });
    expect(lastBookedDay([book()])).toBe('2026-03-10');
  });

  it('uses the newest book, and the last day of a past year', () => {
    const old = book({ year: 2025, today: '2026-03-10' });
    expect(runningYearPeriod([book(), old])).toEqual({ from: '2026-01', to: '2026-03' });
    expect(runningYearPeriod([old])).toEqual({ from: '2025-01', to: '2025-12' });
    expect(lastBookedDay([old])).toBe('2025-12-31');
  });

  it('is null without a book', () => {
    expect(runningYearPeriod([])).toBeNull();
    expect(lastBookedDay([])).toBeNull();
  });
});
