import { describe, expect, it } from 'vitest';
import {
  bookedUntil,
  categoryRows,
  hasBooked,
  hasBudget,
  hasTransactions,
  monthState,
  monthTotals,
  runningMonth,
} from './model';
import type { Book, Category } from './types';

const flat = (value: number): number[] => Array<number>(12).fill(value);

const food: Category = {
  account: 'Expenses:Lebensmittel',
  label: 'Lebensmittel',
  kind: 'expense',
  group: 'Variabel',
  budget: flat(400),
};
const salary: Category = {
  account: 'Income:Gehalt',
  label: 'Gehalt',
  kind: 'income',
  group: 'Einnahmen',
  budget: flat(2000),
};

function book(parts: Partial<Book> = {}): Book {
  return {
    year: 2026,
    today: '2026-03-10',
    openingBalance: 0,
    overdraftLimit: 0,
    categories: [food, salary],
    transactions: [
      { date: '2026-01-05', account: food.account, payee: 'Supermarkt', amount: 250.4 },
      { date: '2026-01-20', account: food.account, payee: 'Supermarkt', amount: 199.7 },
      { date: '2026-02-11', account: food.account, payee: 'Supermarkt', amount: 320 },
      { date: '2026-03-02', account: food.account, payee: 'Supermarkt', amount: 90 },
      { date: '2026-01-28', account: salary.account, payee: 'Arbeitgeber', amount: 2000 },
      { date: '2026-02-28', account: salary.account, payee: 'Arbeitgeber', amount: 1900 },
    ],
    schedules: [],
    notes: [],
    entries: [],
    events: [],
    accounts: [],
    ...parts,
  };
}

describe('monthState and runningMonth', () => {
  it('gives past, running and future months in the year of today', () => {
    expect([2, 3, 4].map((month) => monthState(book(), month))).toEqual(['past', 'running', 'future']);
    expect(runningMonth(book())).toBe(3);
  });

  it('gives only past months for a past year and only future months for a later year', () => {
    expect(monthState(book({ today: '2027-01-15' }), 12)).toBe('past');
    expect(runningMonth(book({ today: '2027-01-15' }))).toBeNull();
    // 31. Dezember 2025 is the last day of 2025: Jänner 2026 is the running month (Q5 of spec #119).
    expect(monthState(book({ today: '2025-12-30' }), 1)).toBe('future');
    expect(runningMonth(book({ today: '2025-12-30' }))).toBeNull();
  });

  it('counts a month that is booked to its last day as complete (Q5 of spec #119)', () => {
    const november = book({ today: '2026-11-30' });
    expect([11, 12].map((month) => monthState(november, month))).toEqual(['past', 'running']);
    expect(runningMonth(november)).toBe(12);
    // Februar 2026 has 28 days. 27. Februar leaves Februar running.
    expect(runningMonth(book({ today: '2026-02-28' }))).toBe(3);
    expect(runningMonth(book({ today: '2026-02-27' }))).toBe(2);
    expect(runningMonth(book({ today: '2026-11-29' }))).toBe(11);
  });

  it('has no running month when Dezember is booked to its last day', () => {
    const lastDay = book({ today: '2026-12-31' });
    expect(monthState(lastDay, 12)).toBe('past');
    expect(runningMonth(lastDay)).toBeNull();
    // The book of the next year starts with Jänner as the running month.
    expect(runningMonth(book({ year: 2027, today: '2026-12-31' }))).toBe(1);
  });

  it('gives no expected amount in a month that is booked to its last day', () => {
    const [row] = categoryRows(book({ today: '2026-03-31' }), 'expense');
    expect(row.months[2]).toMatchObject({ state: 'past', spent: 90, expected: null, difference: -310 });
    expect(row.months[3]).toMatchObject({ state: 'running', spent: 0, expected: 400, difference: 0 });
  });

  it('gives the last booked day of the year', () => {
    expect(bookedUntil(book())).toBe('2026-03-10');
    expect(bookedUntil(book({ today: '2027-01-15' }))).toBe('2026-12-31');
  });
});

describe('categoryRows', () => {
  const [row] = categoryRows(book(), 'expense');

  it('gives budget, spent and difference of a past month', () => {
    expect(row.months[0]).toEqual({ month: 1, state: 'past', budget: 400, spent: 450.1, expected: null, difference: 50.1 });
    expect(row.months[1]).toMatchObject({ budget: 400, spent: 320, expected: null, difference: -80 });
  });

  it('expects the budget by the end of the running month when less is spent', () => {
    expect(row.months[2]).toEqual({ month: 3, state: 'running', budget: 400, spent: 90, expected: 400, difference: 0 });
  });

  it('expects the spent amount by the end of the running month when it is over the budget', () => {
    const over = book({
      transactions: [{ date: '2026-03-02', account: food.account, payee: 'Supermarkt', amount: 520 }],
    });
    expect(categoryRows(over, 'expense')[0].months[2]).toMatchObject({ spent: 520, expected: 520, difference: 120 });
  });

  it('counts the budget for a future month', () => {
    expect(row.months[3]).toEqual({ month: 4, state: 'future', budget: 400, spent: 0, expected: null, difference: 0 });
  });

  it('gives the year: budget, spent, expected by the end of the year and difference', () => {
    // Expected: 450,10 + 320 (past) + 400 (running) + 9 × 400 (future).
    expect(row).toMatchObject({ budget: 4800, spent: 860.1, expectedYearEnd: 4770.1, difference: -29.9 });
  });

  it('uses the budget 0 for a month without a budget', () => {
    const noBudgetInFebruary = { ...food, budget: flat(400).map((value, index) => (index === 1 ? 0 : value)) };
    const [changed] = categoryRows(book({ categories: [noBudgetInFebruary] }), 'expense');
    expect(changed.months[1]).toMatchObject({ budget: 0, spent: 320, difference: 320 });
    expect(changed.budget).toBe(4400);
    // In the running month without a budget, the expected amount is the spent amount.
    const noBudget = { ...food, budget: flat(0) };
    const [plain] = categoryRows(book({ categories: [noBudget] }), 'expense');
    expect(plain.months[2]).toMatchObject({ budget: 0, spent: 90, expected: 90, difference: 90 });
  });

  it('applies the same rules to income', () => {
    const [income] = categoryRows(book(), 'income');
    expect(income.months[1]).toMatchObject({ budget: 2000, spent: 1900, difference: -100 });
    expect(income.months[2]).toMatchObject({ spent: 0, expected: 2000, difference: 0 });
    expect(income).toMatchObject({ budget: 24000, spent: 3900, expectedYearEnd: 23900, difference: -100 });
  });

  it('gives all kinds without a kind, and no row for a category without budget and transactions', () => {
    const unused: Category = { ...food, account: 'Expenses:Urlaub', label: 'Urlaub', budget: flat(0) };
    const rows = categoryRows(book({ categories: [food, salary, unused] }));
    expect(rows.map((item) => item.category.label)).toEqual(['Lebensmittel', 'Gehalt']);
  });

  it('ignores transactions of other years and after today', () => {
    const more = book();
    more.transactions.push(
      { date: '2025-12-30', account: food.account, payee: 'Supermarkt', amount: 70 },
      { date: '2026-03-11', account: food.account, payee: 'Supermarkt', amount: 70 },
    );
    expect(categoryRows(more, 'expense')[0].spent).toBe(860.1);
  });
});

describe('monthTotals', () => {
  it('adds the rows of each month and the expected amounts of the categories', () => {
    const car: Category = { ...food, account: 'Expenses:Auto', label: 'Auto', budget: flat(100) };
    const both = book({ categories: [food, car] });
    both.transactions.push({ date: '2026-03-03', account: car.account, payee: 'Tankstelle', amount: 130 });
    const totals = monthTotals(categoryRows(both, 'expense'));
    expect(totals).toHaveLength(12);
    expect(totals[0]).toMatchObject({ budget: 500, spent: 450.1, expected: null, difference: -49.9 });
    // Running month: 400 (food, the budget) + 130 (car, over its budget), not max(220, 500).
    expect(totals[2]).toMatchObject({ state: 'running', budget: 500, spent: 220, expected: 530, difference: 30 });
    expect(monthTotals([])).toEqual([]);
  });
});

describe('states of a book', () => {
  it('finds a book without transactions, without a budget and rows without a booked amount', () => {
    expect(hasTransactions(book())).toBe(true);
    expect(hasTransactions(book({ transactions: [] }))).toBe(false);
    expect(hasTransactions(book({ transactions: [{ date: '2025-05-05', account: food.account, payee: 'X', amount: 5 }] }))).toBe(false);
    expect(hasBudget(book())).toBe(true);
    expect(hasBudget(book({ categories: [{ ...food, budget: flat(0) }] }))).toBe(false);
    expect(hasBooked(categoryRows(book(), 'income'))).toBe(true);
    expect(hasBooked(categoryRows(book({ transactions: [] }), 'income'))).toBe(false);
  });
});
