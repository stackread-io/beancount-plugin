import { describe, expect, it } from 'vitest';
import type { BookAccount, Entry } from '../report/types';
import {
  ACCOUNTS_GROUP,
  CATEGORIES_GROUP,
  accountTree,
  amountInNode,
  balanceAtMonthEnd,
  categoryMonthAmount,
  countRows,
  entriesOfNode,
  findNode,
  hasClosed,
  lastDayOfMonth,
  runningYear,
  shownTree,
  type AccountNode,
} from './accountTree';

const account = (name: string, type: BookAccount['type'], balance: number | null, change: Partial<BookAccount> = {}): BookAccount => ({
  account: name,
  type,
  open: '2025-01-01',
  close: null,
  balance,
  units: [],
  ...change,
});

const accounts: BookAccount[] = [
  account('Assets:Bank:Giro', 'assets', 4100),
  account('Assets:Bank:Sparbuch', 'assets', 0, { close: '2026-02-27' }),
  account('Assets:Depot', 'assets', 1482.6, { units: [{ amount: 12, currency: 'FONDS' }] }),
  account('Expenses:Wohnen:Miete', 'expenses', 99999),
  account('Expenses:Wohnen:Kueche', 'expenses', 0),
  account('Income:Gehalt', 'income', -99999),
  account('Liabilities:Kreditkarte', 'liabilities', -312.4),
];

let id = 0;
const transaction = (date: string, postings: Array<[string, number, string?]>): Entry => ({
  id: `t-${++id}`,
  date,
  type: 'transaction',
  flag: '*',
  payee: 'Test',
  text: '',
  postings: postings.map(([name, amount, currency = 'EUR']) => ({ account: name, amount, currency })),
});

const entries: Entry[] = [
  transaction('2025-12-01', [['Expenses:Wohnen:Miete', 1000], ['Assets:Bank:Giro', -1000]]),
  transaction('2026-01-01', [['Expenses:Wohnen:Miete', 1150], ['Assets:Bank:Giro', -1150]]),
  transaction('2026-02-01', [['Expenses:Wohnen:Miete', 1150], ['Assets:Bank:Giro', -1150]]),
  transaction('2026-03-01', [['Income:Gehalt', -3200], ['Assets:Bank:Giro', 3200]]),
  transaction('2026-03-02', [['Assets:Depot', 12, 'FONDS'], ['Assets:Bank:Giro', -1400]]),
  transaction('2026-03-03', [['Liabilities:Kreditkarte', 50], ['Assets:Bank:Giro', -50]]),
  // After the last booked day: not in the sum.
  transaction('2026-12-20', [['Expenses:Wohnen:Miete', 1150], ['Assets:Bank:Giro', -1150]]),
];

const tree = accountTree({ accounts, entries, today: '2026-12-07', categories: [{ account: 'Expenses:Wohnen:Kueche', label: 'Küche' } as never] });
const node = (nodeId: string) => findNode(tree, nodeId)!;
const names = (nodes: readonly AccountNode[]): unknown[] => nodes.map((item) => (item.children.length > 0 ? [item.name, names(item.children)] : item.name));

describe('accountTree', () => {
  it('builds the groups "Konten" and "Kategorien" from the account names, without the first level of the accounts (Q2)', () => {
    expect(names(tree)).toEqual([
      ['Konten', [['Bank', ['Giro', 'Sparbuch']], 'Depot', 'Kreditkarte']],
      ['Kategorien', [['Einnahmen', ['Gehalt']], ['Ausgaben', [['Wohnen', ['Küche', 'Miete']]]]]],
    ]);
  });

  it('gives "Konten" the sum of the balances and "Kategorien" no sum (Q19, PG-8)', () => {
    expect(node(ACCOUNTS_GROUP).amount).toBe(5270.2);
    expect(node(ACCOUNTS_GROUP).units).toEqual([{ amount: 12, currency: 'FONDS' }]);
    expect(node(CATEGORIES_GROUP).amount).toBeNull();
    expect(node('Assets:Bank').amount).toBe(4100);
    expect(node('Liabilities:Kreditkarte').amount).toBe(-312.4);
  });

  it('gives a category the sum of the running year up to the last booked day, positive (F-3)', () => {
    expect(node('Expenses:Wohnen:Miete').amount).toBe(2300);
    expect(node('Expenses').amount).toBe(2300);
    expect(node('Income').amount).toBe(3200);
    expect(node('Income').name).toBe('Einnahmen');
  });

  it('gives a parent no sum when an account below it has no price', () => {
    const noPrice = accountTree({ accounts: [account('Assets:Depot:Fonds', 'assets', null), account('Assets:Depot:Cash', 'assets', 10)], entries: [], today: '2026-12-07' });
    expect(findNode(noPrice, 'Assets:Depot')!.amount).toBeNull();
    expect(findNode(noPrice, ACCOUNTS_GROUP)!.amount).toBeNull();
    expect(findNode(noPrice, CATEGORIES_GROUP)).toBeUndefined();
  });

  it('has the token type and the state of each account', () => {
    expect(node('Assets:Bank:Giro').tokenType).toBe('asset');
    expect(node('Liabilities:Kreditkarte').tokenType).toBe('liability');
    expect(node('Income:Gehalt').tokenType).toBe('income');
    expect(node('Expenses:Wohnen').tokenType).toBe('expense');
    expect(node('Assets:Bank:Sparbuch').closed).toBe(true);
    expect(node('Assets:Bank').hasAccount).toBe(false);
    expect(hasClosed(tree)).toBe(true);
  });

  it('gives an empty book no group', () => {
    expect(accountTree({ accounts: [], entries: [], today: '2026-12-07' })).toEqual([]);
  });
});

describe('shownTree', () => {
  it('hides a closed account without a balance, and shows it with the filter (Q10)', () => {
    expect(findNode(shownTree(tree, false), 'Assets:Bank:Sparbuch')).toBeUndefined();
    expect(findNode(shownTree(tree, true), 'Assets:Bank:Sparbuch')).toBeDefined();
    expect(countRows(shownTree(tree, false))).toBe(countRows(tree) - 1);
  });

  it('shows a closed account with a balance, and the selected closed account', () => {
    const closedWithBalance = accountTree({ accounts: [account('Assets:Alt', 'assets', 5, { close: '2026-01-01' })], entries: [], today: '2026-12-07' });
    expect(findNode(shownTree(closedWithBalance, false), 'Assets:Alt')).toBeDefined();
    expect(findNode(shownTree(tree, false, 'Assets:Bank:Sparbuch'), 'Assets:Bank:Sparbuch')).toBeDefined();
  });

  it('hides a parent without an account when no row below it shows', () => {
    const onlyClosed = accountTree({ accounts: [account('Assets:Alt:Sparbuch', 'assets', 0, { close: '2026-01-01' })], entries: [], today: '2026-12-07' });
    expect(shownTree(onlyClosed, false)).toEqual([]);
  });

  it('counts each row below the groups (TB-2)', () => {
    expect(countRows(tree)).toBe(11);
  });
});

describe('entries of a row', () => {
  it('has the entries of the row and of the rows below it', () => {
    expect(entriesOfNode(entries, node('Expenses:Wohnen'))).toHaveLength(4);
    expect(entriesOfNode(entries, node(CATEGORIES_GROUP))).toHaveLength(5);
    expect(entriesOfNode(entries, node('Liabilities:Kreditkarte'))).toHaveLength(1);
  });

  it('gives an account the change with the sign of the money, and a category a positive amount (F-3)', () => {
    const [, rent, , salary] = entries;
    expect(amountInNode(rent, node('Assets:Bank:Giro'))).toBe(-1150);
    expect(amountInNode(rent, node('Expenses:Wohnen'))).toBe(1150);
    expect(amountInNode(salary, node('Income'))).toBe(3200);
    expect(amountInNode(salary, node('Assets:Bank'))).toBe(3200);
    expect(amountInNode(rent, node(ACCOUNTS_GROUP))).toBeUndefined();
    // Only units that are not euro: no amount (F-6).
    expect(amountInNode(entries[4], node('Assets:Depot'))).toBeNull();
  });
});

describe('period (ticket #173)', () => {
  it('gives "Dieses Jahr" and the last day of a month', () => {
    expect(runningYear('2026-12-07')).toEqual({ from: '2026-01', to: '2026-12' });
    expect(lastDayOfMonth('2026-02')).toBe('2026-02-28');
    expect(lastDayOfMonth('2028-02')).toBe('2028-02-29');
    expect(lastDayOfMonth('2026-12')).toBe('2026-12-31');
  });

  it('gives a category the sum of the period, and an account the balance of the last booked day (F-11)', () => {
    const spring = accountTree({ accounts, entries, today: '2026-12-07', period: { from: '2026-02', to: '2026-03' } });
    expect(findNode(spring, 'Expenses:Wohnen:Miete')!.amount).toBe(1150);
    expect(findNode(spring, 'Income')!.amount).toBe(3200);
    expect(findNode(spring, 'Assets:Bank:Giro')!.amount).toBe(4100);
    const last = accountTree({ accounts, entries, today: '2026-12-07', period: { from: '2025-12', to: '2025-12' } });
    expect(findNode(last, 'Expenses:Wohnen:Miete')!.amount).toBe(1000);
    expect(findNode(last, 'Income')!.amount).toBe(0);
  });

  it('gives the balance at the end of a month from the balance of the last booked day', () => {
    const giro = node('Assets:Bank:Giro');
    expect(balanceAtMonthEnd(giro, entries, '2026-12-07', '2026-01')).toBe(3500);
    expect(balanceAtMonthEnd(giro, entries, '2026-12-07', '2026-02')).toBe(2350);
    expect(balanceAtMonthEnd(giro, entries, '2026-12-07', '2026-03')).toBe(4100);
    // The running month ends after the last booked day: the balance of that day.
    expect(balanceAtMonthEnd(giro, entries, '2026-12-07', '2026-12')).toBe(4100);
    const noPrice = accountTree({ accounts: [account('Assets:Fonds', 'assets', null)], entries: [], today: '2026-12-07' });
    expect(balanceAtMonthEnd(findNode(noPrice, 'Assets:Fonds')!, [], '2026-12-07', '2026-01')).toBeNull();
    // Units: the price of an earlier month is not known.
    expect(balanceAtMonthEnd(node('Assets:Depot'), entries, '2026-12-07', '2026-01')).toBeNull();
    expect(balanceAtMonthEnd(node('Assets:Depot'), entries, '2026-12-07', '2026-12')).toBe(1482.6);
    // A later posting in another currency: the balance of an earlier month is not known.
    const sale = [transaction('2026-05-02', [['Assets:Depot', -1, 'FONDS']])];
    const sold = accountTree({ accounts: [account('Assets:Depot', 'assets', 100)], entries: sale, today: '2026-12-07' });
    expect(balanceAtMonthEnd(findNode(sold, 'Assets:Depot')!, sale, '2026-12-07', '2026-04')).toBeNull();
    expect(balanceAtMonthEnd(findNode(sold, 'Assets:Depot')!, sale, '2026-12-07', '2026-05')).toBe(100);
  });

  it('gives a category the amount of each month, positive, up to the last booked day (F-3)', () => {
    expect(categoryMonthAmount(node('Expenses:Wohnen'), entries, '2026-12-07', '2026-01')).toBe(1150);
    expect(categoryMonthAmount(node('Income'), entries, '2026-12-07', '2026-03')).toBe(3200);
    expect(categoryMonthAmount(node('Expenses:Wohnen'), entries, '2026-12-07', '2026-12')).toBe(0);
  });
});
