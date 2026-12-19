import { describe, expect, it } from 'vitest';
import { demoHousehold } from '../demo/haushalt';
import {
  differences,
  isLargeDifference,
  lastCompleteMonth,
  monthTransactions,
  NOTE_MISSING,
} from './differences';
import type { Book, Category } from './types';

const flat = (value: number): number[] => Array<number>(12).fill(value);

const category = (label: string, budget: number[], kind: Category['kind'] = 'expense'): Category => ({
  account: `${kind === 'expense' ? 'Expenses' : 'Income'}:${label}`,
  label,
  kind,
  group: kind === 'expense' ? 'Variabel' : 'Einnahmen',
  budget,
});

/** A book booked up to 10 April 2026: Jänner to März are complete. */
function book(change: Partial<Book> = {}): Book {
  return {
    year: 2026,
    today: '2026-04-10',
    openingBalance: 0,
    overdraftLimit: 0,
    categories: [category('Lebensmittel', flat(400))],
    transactions: [],
    schedules: [],
    notes: [],
    entries: [],
    events: [],
    accounts: [],
    ...change,
  };
}

const spend = (label: string, month: number, amount: number) => ({
  date: `2026-${String(month).padStart(2, '0')}-15`,
  account: `Expenses:${label}`,
  payee: 'Supermarkt Nord',
  amount,
});

describe('isLargeDifference', () => {
  it('needs 50 € and 15 % of the budget', () => {
    expect(isLargeDifference(50, 300)).toBe(true);
    expect(isLargeDifference(49.99, 300)).toBe(false);
    // 15 % of 400 € is 60 €.
    expect(isLargeDifference(59.99, 400)).toBe(false);
    expect(isLargeDifference(60, 400)).toBe(true);
    expect(isLargeDifference(-60, 400)).toBe(true);
    expect(isLargeDifference(-59.99, 400)).toBe(false);
    // A month without a budget: 50 € is enough.
    expect(isLargeDifference(50, 0)).toBe(true);
  });
});

describe('differences', () => {
  it('lists a month that is booked to its last day (Q5 of spec #119)', () => {
    const transactions = [1, 2, 3].map((month) => spend('Lebensmittel', month, 400)).concat(spend('Lebensmittel', 4, 500));
    expect(differences(book({ today: '2026-04-29', transactions }))).toEqual([]);
    expect(differences(book({ today: '2026-04-30', transactions }))).toMatchObject([{ month: 4, spent: 500, difference: 100 }]);
  });

  it('lists a complete month with a large difference, over or under the budget', () => {
    const items = differences(
      book({
        transactions: [
          spend('Lebensmittel', 1, 460),
          spend('Lebensmittel', 2, 459.99),
          spend('Lebensmittel', 3, 340),
        ],
      }),
    );
    expect(items.map((item) => [item.id, item.difference])).toEqual([
      ['Expenses:Lebensmittel-01', 60],
      ['Expenses:Lebensmittel-03', -60],
    ]);
    expect(items[0]).toMatchObject({
      account: 'Expenses:Lebensmittel',
      label: 'Lebensmittel',
      month: 1,
      monthKey: '2026-01',
      budget: 400,
      spent: 460,
      size: 60,
      note: null,
      noteStatus: NOTE_MISSING,
    });
  });

  it('lists a month with a note without a large difference', () => {
    const items = differences(
      book({
        transactions: [spend('Lebensmittel', 2, 410)],
        notes: [{ account: 'Expenses:Lebensmittel', month: 2, text: 'Besuch' }],
      }),
    );
    // Jänner and März have a difference of −400 €: large. Februar has +10 € and a note.
    expect(items.map((item) => item.month)).toEqual([1, 3, 2]);
    expect(items[2]).toMatchObject({ difference: 10, note: 'Besuch', noteStatus: 'Besuch' });
  });

  it('does not list the running month and the months after it', () => {
    const items = differences(
      book({
        transactions: [spend('Lebensmittel', 1, 400), spend('Lebensmittel', 2, 400), spend('Lebensmittel', 3, 400), spend('Lebensmittel', 4, 900)],
        notes: [
          { account: 'Expenses:Lebensmittel', month: 4, text: 'Fest' },
          { account: 'Expenses:Lebensmittel', month: 6, text: 'Urlaub' },
        ],
      }),
    );
    expect(items).toEqual([]);
  });

  it('sorts by the size of the difference, the largest first, with or without a sign', () => {
    const items = differences(
      book({
        categories: [category('Lebensmittel', flat(400)), category('Auto', flat(200))],
        transactions: [
          spend('Lebensmittel', 1, 500),
          spend('Lebensmittel', 2, 400),
          spend('Lebensmittel', 3, 700),
          spend('Auto', 1, 50),
          spend('Auto', 2, 200),
          spend('Auto', 3, 400),
        ],
      }),
    );
    expect(items.map((item) => [item.label, item.month, item.difference])).toEqual([
      ['Lebensmittel', 3, 300],
      ['Auto', 3, 200],
      ['Auto', 1, -150],
      ['Lebensmittel', 1, 100],
    ]);
  });

  it('lists a category without a budget in the year only with a note', () => {
    const items = differences(
      book({
        categories: [category('Lebensmittel', flat(400)), category('Geschenke', flat(0))],
        transactions: [
          spend('Lebensmittel', 1, 400),
          spend('Lebensmittel', 2, 400),
          spend('Lebensmittel', 3, 400),
          spend('Geschenke', 1, 300),
          spend('Geschenke', 2, 80),
        ],
        notes: [{ account: 'Expenses:Geschenke', month: 2, text: 'Hochzeit' }],
      }),
    );
    expect(items.map((item) => item.id)).toEqual(['Expenses:Geschenke-02']);
  });

  it('lists a month without a budget of a category with a budget in another month', () => {
    const budget = flat(0);
    budget[6] = 1800;
    const items = differences(book({ categories: [category('Urlaub', budget)], transactions: [spend('Urlaub', 2, 120)] }));
    expect(items.map((item) => [item.id, item.budget, item.difference])).toEqual([['Expenses:Urlaub-02', 0, 120]]);
  });

  it('lists the expenses only', () => {
    const items = differences(
      book({
        categories: [category('Gehalt', flat(2000), 'income')],
        notes: [{ account: 'Income:Gehalt', month: 1, text: 'Kein Gehalt' }],
      }),
    );
    expect(items).toEqual([]);
  });

  it('lists each month of a past year', () => {
    const items = differences(book({ today: '2027-02-01', transactions: [spend('Lebensmittel', 12, 900)] }));
    expect(items).toHaveLength(12);
    expect(items[0].id).toBe('Expenses:Lebensmittel-12');
  });

  it('gives the demo household differences with and without a note', () => {
    const items = differences(demoHousehold());
    expect(items[0]).toMatchObject({ id: 'Expenses:Lebensmittel-10', note: 'Familienfeier mit 20 Gästen' });
    expect(items.some((item) => item.note === null)).toBe(true);
    expect(items.map((item) => item.size)).toEqual([...items.map((item) => item.size)].sort((a, b) => b - a));
  });
});

describe('monthTransactions and lastCompleteMonth', () => {
  it('gives the booked transactions of the category in the month, by date', () => {
    const items = monthTransactions(
      book({
        transactions: [
          { ...spend('Lebensmittel', 2, 20), date: '2026-02-20' },
          { ...spend('Lebensmittel', 2, 10), date: '2026-02-03' },
          spend('Lebensmittel', 3, 30),
          spend('Auto', 2, 40),
          { ...spend('Lebensmittel', 2, 50), date: '2025-02-03' },
        ],
      }),
      'Expenses:Lebensmittel',
      2,
    );
    expect(items.map((item) => item.amount)).toEqual([10, 20]);
  });

  it('gives the last complete month', () => {
    expect(lastCompleteMonth(book())).toBe(3);
    expect(lastCompleteMonth(book({ today: '2026-01-20' }))).toBeNull();
    expect(lastCompleteMonth(book({ today: '2027-03-01' }))).toBe(12);
    expect(lastCompleteMonth(book({ today: '2025-12-31' }))).toBeNull();
  });

  it('counts a month that is booked to its last day as complete (Q5 of spec #119)', () => {
    expect(lastCompleteMonth(book({ today: '2026-11-30' }))).toBe(11);
    expect(lastCompleteMonth(book({ today: '2026-12-31' }))).toBe(12);
    expect(lastCompleteMonth(book({ today: '2026-01-31' }))).toBe(1);
  });
});
