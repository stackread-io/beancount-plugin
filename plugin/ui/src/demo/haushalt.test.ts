import { describe, expect, it } from 'vitest';
import { categoryRows, hasBudget, hasTransactions } from '../report/model';
import { entriesOfAccount, entriesOfPeriod } from '../report/entries';
import { parseLocalBook } from '../report/localBook';
import { DEMO_HOUSEHOLD_TODAY, demoHousehold } from './haushalt';
import { DEMO_CLOSED_ACCOUNT, DEMO_DEPOT, DEMO_GIRO, DEMO_OPENING_ACCOUNT, DEMO_PRICES } from './journal';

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

  it('has entries of each of the 6 types and 5 events of 3 types', () => {
    const book = demoHousehold();
    const types = new Set(book.entries.map((entry) => entry.type));
    expect([...types].sort()).toEqual(['balance', 'close', 'document', 'note', 'open', 'transaction']);
    expect(book.events).toHaveLength(5);
    expect(new Set(book.events.map((event) => event.type)).size).toBe(3);
    // The validator of a local book accepts the demo data.
    expect(parseLocalBook(JSON.stringify(book))).toEqual({ book });
  });

  it('has entries with a unique id in the order of the dates, in each of the 12 months', () => {
    const { entries, events } = demoHousehold();
    expect(new Set(entries.map((entry) => entry.id)).size).toBe(entries.length);
    expect(entries.map((entry) => entry.date)).toEqual(entries.map((entry) => entry.date).sort());
    expect(events.map((event) => event.date)).toEqual(events.map((event) => event.date).sort());
    for (let month = 1; month <= 12; month += 1) {
      const key = `2026-${String(month).padStart(2, '0')}`;
      const ofMonth = entriesOfPeriod(entries, key, key);
      expect(ofMonth.some((entry) => entry.type === 'transaction')).toBe(true);
    }
  });

  it('has one transaction entry for each transaction of the report, with 2 postings that add up to 0', () => {
    const book = demoHousehold();
    const kinds = new Map(book.categories.map((category) => [category.account, category.kind]));
    const labels = new Map(book.categories.map((category) => [category.account, category.label]));
    const all = book.entries.filter((entry) => entry.type === 'transaction');
    const [opening] = all;
    const transactions = all.filter((entry) => entry.date >= '2026-01-01');
    // The other transactions before the year give the other accounts their opening balances.
    expect(all.filter((entry) => entry.date < '2026-01-01')).toHaveLength(4);
    // The first transaction gives the current account the opening balance of the report.
    expect([opening.date < '2026-01-01', opening.postings]).toEqual([
      true,
      [
        { account: DEMO_GIRO, amount: book.openingBalance, currency: 'EUR' },
        { account: DEMO_OPENING_ACCOUNT, amount: -book.openingBalance, currency: 'EUR' },
      ],
    ]);
    expect(transactions).toHaveLength(book.transactions.length);
    transactions.forEach((entry, index) => {
      const source = book.transactions[index];
      expect(entry.text).toBe(labels.get(source.account));
      const [category, giro] = entry.postings;
      expect(entry.postings).toHaveLength(2);
      expect([entry.date, entry.payee, category.account, giro.account]).toEqual([source.date, source.payee, source.account, DEMO_GIRO]);
      // An income is negative on its category and adds to the current account.
      expect(giro.amount).toBe(kinds.get(source.account) === 'income' ? source.amount : -source.amount);
      expect(category.amount).toBe(-giro.amount!);
      expect([category.currency, giro.currency]).toEqual(['EUR', 'EUR']);
    });
    // Some transactions are complete and some are open.
    expect(new Set(transactions.map((entry) => entry.flag))).toEqual(new Set(['*', '!']));
  });

  it('has balance checks that agree with the transactions of the current account', () => {
    const book = demoHousehold();
    const checks = book.entries.filter((entry) => entry.type === 'balance');
    expect(checks.map((entry) => entry.date.slice(5))).toEqual(
      ['02', '03', '04', '05', '06', '07', '08', '09', '10', '11', '12'].map((month) => `${month}-01`),
    );
    for (const check of checks) {
      // The balance at the start of the day: the postings of each transaction before the check in the list.
      const before = book.entries.slice(0, book.entries.indexOf(check));
      expect(before.every((entry) => entry.date < check.date)).toBe(true);
      const sum = entriesOfAccount(before, DEMO_GIRO)
        .filter((entry) => entry.type === 'transaction')
        .reduce((total, entry) => total + entry.postings.find((posting) => posting.account === DEMO_GIRO)!.amount!, 0);
      expect(check.postings).toEqual([{ account: DEMO_GIRO, amount: Math.round(sum * 100) / 100, currency: 'EUR' }]);
    }
  });

  it('opens each account of an entry before its first other entry, and closes one account', () => {
    const { entries } = demoHousehold();
    const opened = new Map(entries.filter((entry) => entry.type === 'open').map((entry) => [entry.postings[0].account, entry.date]));
    for (const entry of entries) {
      for (const posting of entry.postings) expect(opened.get(posting.account)! <= entry.date).toBe(true);
    }
    const closed = entries.filter((entry) => entry.type === 'close');
    expect(closed.map((entry) => entry.postings[0].account)).toEqual([DEMO_CLOSED_ACCOUNT]);
    // No entry after the close is on the closed account.
    expect(entriesOfAccount(entries, DEMO_CLOSED_ACCOUNT).at(-1)).toBe(closed[0]);
  });

  it('has accounts of each of the 4 types, a closed account, an account in units, and no Equity account', () => {
    const { accounts, entries } = demoHousehold();
    expect(parseLocalBook(JSON.stringify(demoHousehold()))).toEqual({ book: demoHousehold() });
    expect(new Set(accounts.map((account) => account.type))).toEqual(new Set(['assets', 'liabilities', 'income', 'expenses']));
    expect(accounts.some((account) => account.account.startsWith('Equity'))).toBe(false);
    const opened = entries.filter((entry) => entry.type === 'open' && !entry.postings[0].account.startsWith('Equity'));
    expect(accounts).toHaveLength(opened.length);
    expect(accounts.map((account) => account.account)).toEqual(accounts.map((account) => account.account).sort());
    const closed = accounts.filter((account) => account.close !== null);
    expect(closed.map((account) => [account.account, account.balance])).toEqual([[DEMO_CLOSED_ACCOUNT, 0]]);
    const depot = accounts.find((account) => account.account === DEMO_DEPOT)!;
    expect(depot.units).toEqual([{ amount: 12, currency: 'FONDS' }]);
    expect(depot.balance).toBe(12 * DEMO_PRICES.FONDS);
    expect(accounts.filter((account) => account.units.length > 0)).toEqual([depot]);
  });

  it('gives the current account the sum of its postings up to today', () => {
    const { accounts, entries, today } = demoHousehold();
    const sum = entries
      .filter((entry) => entry.type === 'transaction' && entry.date <= today)
      .flatMap((entry) => entry.postings)
      .filter((posting) => posting.account === DEMO_GIRO)
      .reduce((total, posting) => total + posting.amount!, 0);
    expect(accounts.find((account) => account.account === DEMO_GIRO)!.balance).toBe(Math.round(sum * 100) / 100);
    // An income has the sign of the book: it is negative.
    expect(accounts.find((account) => account.account === 'Income:Gehalt:Vollzeit')!.balance).toBeLessThan(0);
  });
});
