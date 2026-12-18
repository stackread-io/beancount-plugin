import { describe, expect, it } from 'vitest';
import { entriesOfAccount, entriesOfPeriod, isAccountOrBelow, shortName } from './entries';
import type { Category, Entry } from './types';

const GIRO = 'Assets:Bank:Giro';

const payment = (id: string, date: string, account: string, amount: number): Entry => ({
  id,
  date,
  type: 'transaction',
  flag: '*',
  payee: 'Hausverwaltung',
  text: '',
  postings: [
    { account, amount, currency: 'EUR' },
    { account: GIRO, amount: -amount, currency: 'EUR' },
  ],
});

/** A small book in the order of the dates. No real book data. */
const ENTRIES: Entry[] = [
  { id: 'o1', date: '2025-01-01', type: 'open', payee: '', text: '', postings: [{ account: 'Expenses:Wohnen' }] },
  payment('t1', '2025-12-31', 'Expenses:Wohnen:Miete', 900),
  payment('t2', '2026-01-01', 'Expenses:Wohnen:Energie', 80),
  {
    id: 't3',
    date: '2026-01-15',
    type: 'transaction',
    flag: '!',
    payee: 'Supermarkt Nord',
    text: 'Einkauf und Strom',
    postings: [
      { account: 'Expenses:Lebensmittel', amount: 40, currency: 'EUR' },
      { account: 'Expenses:Wohnen:Energie', amount: 20, currency: 'EUR' },
      { account: 'Expenses:Wohnen:Miete', amount: 5, currency: 'EUR' },
      { account: GIRO, amount: -65, currency: 'EUR' },
    ],
  },
  { id: 'b1', date: '2026-02-01', type: 'balance', payee: '', text: '', postings: [{ account: GIRO, amount: 1200, currency: 'EUR' }] },
  { id: 'n1', date: '2026-02-28', type: 'note', payee: '', text: 'Zähler abgelesen', postings: [{ account: 'Expenses:Wohnen:Energie' }] },
  payment('t4', '2026-03-01', 'Expenses:WohnenExtra', 10),
];

const ids = (entries: Entry[]): string[] => entries.map((entry) => entry.id);

describe('isAccountOrBelow', () => {
  it('is true for the account and for each account below it', () => {
    expect(isAccountOrBelow('Expenses:Wohnen', 'Expenses:Wohnen')).toBe(true);
    expect(isAccountOrBelow('Expenses:Wohnen:Miete', 'Expenses:Wohnen')).toBe(true);
    expect(isAccountOrBelow('Expenses:Wohnen:Energie:Strom', 'Expenses')).toBe(true);
  });

  it('is false for the parent and for an account that only starts with the same letters', () => {
    expect(isAccountOrBelow('Expenses', 'Expenses:Wohnen')).toBe(false);
    expect(isAccountOrBelow('Expenses:WohnenExtra', 'Expenses:Wohnen')).toBe(false);
  });
});

describe('entriesOfAccount', () => {
  it('gives the entries of the account and of the accounts below it, each entry once', () => {
    // t3 has two postings below "Expenses:Wohnen". t4 is on "Expenses:WohnenExtra".
    expect(ids(entriesOfAccount(ENTRIES, 'Expenses:Wohnen'))).toEqual(['o1', 't1', 't2', 't3', 'n1']);
  });

  it('gives the entries of one account without its parent', () => {
    expect(ids(entriesOfAccount(ENTRIES, 'Expenses:Wohnen:Energie'))).toEqual(['t2', 't3', 'n1']);
  });

  it('gives each type of entry of an account', () => {
    expect(ids(entriesOfAccount(ENTRIES, GIRO))).toEqual(['t1', 't2', 't3', 'b1', 't4']);
  });

  it('gives no entry for an account that the book does not have, and does not change the list', () => {
    const before = [...ENTRIES];
    expect(entriesOfAccount(ENTRIES, 'Expenses:Auto')).toEqual([]);
    expect(entriesOfAccount([], GIRO)).toEqual([]);
    expect(ENTRIES).toEqual(before);
  });
});

describe('entriesOfPeriod', () => {
  it('gives the entries from the first day of the first month to the last day of the last month', () => {
    expect(ids(entriesOfPeriod(ENTRIES, '2026-01', '2026-02'))).toEqual(['t2', 't3', 'b1', 'n1']);
  });

  it('gives the entries of one month', () => {
    expect(ids(entriesOfPeriod(ENTRIES, '2025-12', '2025-12'))).toEqual(['t1']);
  });

  it('gives the entries of a period over two years', () => {
    expect(ids(entriesOfPeriod(ENTRIES, '2025-01', '2026-12'))).toEqual(ids(ENTRIES));
  });

  it('gives no entry for a period without entries and for a period that ends before it starts', () => {
    expect(entriesOfPeriod(ENTRIES, '2027-01', '2027-12')).toEqual([]);
    expect(entriesOfPeriod(ENTRIES, '2026-02', '2026-01')).toEqual([]);
  });

  it('works together with the entries of an account', () => {
    expect(ids(entriesOfPeriod(entriesOfAccount(ENTRIES, 'Expenses:Wohnen'), '2026-01', '2026-12'))).toEqual(['t2', 't3', 'n1']);
  });
});

describe('shortName (F-12)', () => {
  const categories: Category[] = [
    { account: 'Expenses:Wohnen:Telefon', label: 'Internet und Telefon', kind: 'expense', group: 'Fixkosten', budget: Array<number>(12).fill(0) },
  ];

  it('gives the last part of the account', () => {
    expect(shortName('Expenses:Wohnen:Miete')).toBe('Miete');
    expect(shortName('Assets:Bank:Giro', categories)).toBe('Giro');
    expect(shortName('Expenses')).toBe('Expenses');
  });

  it('prefers the label of the category', () => {
    expect(shortName('Expenses:Wohnen:Telefon', categories)).toBe('Internet und Telefon');
  });
});
