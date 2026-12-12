import { describe, expect, it } from 'vitest';
import { categoryRows, hasBudget, hasTransactions } from '../report/model';
import { DEMO_HOUSEHOLD_TODAY, demoHousehold } from './haushalt';

describe('demoHousehold', () => {
  it('gives the same book on each load', () => {
    expect(demoHousehold()).toEqual(demoHousehold());
  });

  it('has the year 2026, booked up to 7. Dezember 2026, in whole cents', () => {
    const book = demoHousehold();
    expect(book.year).toBe(2026);
    expect(book.today).toBe('2026-12-07');
    expect(book.transactions.length).toBeGreaterThan(200);
    for (const transaction of book.transactions) {
      expect(transaction.date >= '2026-01-01' && transaction.date <= DEMO_HOUSEHOLD_TODAY).toBe(true);
      expect(transaction.amount).toBeGreaterThan(0);
      expect(Math.round(transaction.amount * 100)).toBeCloseTo(transaction.amount * 100, 6);
    }
  });

  it('has a budget of 12 values for each category, expenses in 3 groups and income', () => {
    const book = demoHousehold();
    expect(hasTransactions(book)).toBe(true);
    expect(hasBudget(book)).toBe(true);
    for (const category of book.categories) expect(category.budget).toHaveLength(12);
    const groups = new Set(categoryRows(book, 'expense').map((row) => row.category.group));
    expect([...groups].sort()).toEqual(['Fixkosten', 'Sparen und Kredit', 'Variabel']);
    expect(categoryRows(book, 'income').length).toBeGreaterThan(0);
  });

  it('has a note and a schedule only for a category of the book', () => {
    const book = demoHousehold();
    const accounts = new Set(book.categories.map((category) => category.account));
    for (const note of book.notes) expect(accounts.has(note.account)).toBe(true);
    for (const schedule of book.schedules) expect(accounts.has(schedule.account)).toBe(true);
  });
});
