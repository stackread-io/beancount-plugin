// Entries and events of the demo household (PT-0): the data of the pages of the section "Konten".
// No EUI component (IM-1) and no real book data (AGENTS.md): each name is invented.
// The entries agree with the transactions of the report: each transaction of the report is one
// entry with a posting on its category and a posting on the current account.
import type { BookEvent, Category, Entry, Posting, Transaction } from '../report/types';

/** The current account of the demo household. Each transaction of the report is a payment of it. */
export const DEMO_GIRO = 'Assets:Bank:Giro';
/** An account that the household closed in the demo year. */
export const DEMO_CLOSED_ACCOUNT = 'Assets:Bank:Sparbuch';

/** The account that gives the current account its first balance. */
export const DEMO_OPENING_ACCOUNT = 'Equity:Opening-Balances';

/** The day on which the book starts: each account is opened on it. */
const BOOK_START = '2025-01-01';
/** The day of the entry that gives the current account the opening balance of the demo year. */
const OPENING_DAY = '2025-12-31';
const CLOSED_ON = '2026-02-27';
/** The number of the newest transactions that are not complete: they have the flag "!". */
const OPEN_TRANSACTIONS = 3;

const EVENTS: BookEvent[] = [
  { date: '2025-01-01', type: 'Wohnort', description: 'Wien' },
  { date: '2025-01-01', type: 'Arbeitgeber', description: 'Arbeitgeber GmbH, Vollzeit' },
  { date: '2026-03-01', type: 'Wohnort', description: 'Graz' },
  { date: '2026-03-15', type: 'Versicherung', description: 'Haushaltsversicherung bei Versicherung Ost' },
  { date: '2026-09-01', type: 'Arbeitgeber', description: 'Praxis am Park, 20 Stunden in der Woche' },
];

const euro = (account: string, amount: number): Posting => ({ account, amount, currency: 'EUR' });
const toCents = (value: number): number => Math.round(value * 100) / 100;
const single = (id: string, date: string, type: Entry['type'], account: string, text = ''): Entry => ({
  id,
  date,
  type,
  payee: '',
  text,
  postings: [{ account }],
});

/**
 * The change of the current account by a transaction of the report: an income adds its amount,
 * each other category takes its amount.
 */
function giroChange(transaction: Transaction, income: ReadonlySet<string>): number {
  return income.has(transaction.account) ? transaction.amount : -transaction.amount;
}

/**
 * The entries of the demo household in the order of the dates: the opened accounts, the entry of
 * the opening balance, one transaction for each transaction of the report, a balance check on the
 * first day of each month from February, a closed account, a document and a note. The postings
 * on the current account add up to each balance check. The narration of a transaction is the
 * label of its category.
 */
export function demoEntries(categories: Category[], transactions: Transaction[], openingBalance: number): Entry[] {
  const income = new Set(categories.filter((category) => category.kind === 'income').map((category) => category.account));
  const labels = new Map(categories.map((category) => [category.account, category.label]));
  const accounts = [DEMO_GIRO, DEMO_CLOSED_ACCOUNT, DEMO_OPENING_ACCOUNT, ...categories.map((category) => category.account)];

  const entries: Entry[] = accounts.map((account, index) => single(`o-${index + 1}`, BOOK_START, 'open', account));
  entries.push({
    id: 't-000',
    date: OPENING_DAY,
    type: 'transaction',
    flag: '*',
    payee: '',
    text: 'Saldo zum Jahresbeginn',
    postings: [euro(DEMO_GIRO, openingBalance), euro(DEMO_OPENING_ACCOUNT, -openingBalance)],
  });

  // A balance check tells the balance at the start of its day: it is before the transactions of
  // its day, as in a book that Beancount loads.
  const year = transactions[0]?.date.slice(0, 4);
  const lastMonth = Number(transactions[transactions.length - 1]?.date.slice(5, 7) ?? 0);
  for (let month = 2; month <= lastMonth; month += 1) {
    const date = `${year}-${String(month).padStart(2, '0')}-01`;
    const before = transactions.filter((transaction) => transaction.date < date);
    const balance = before.reduce((sum, transaction) => sum + giroChange(transaction, income), openingBalance);
    entries.push({ id: `s-${month}`, date, type: 'balance', payee: '', text: '', postings: [euro(DEMO_GIRO, toCents(balance))] });
  }

  transactions.forEach((transaction, index) => {
    const change = giroChange(transaction, income);
    entries.push({
      id: `t-${String(index + 1).padStart(3, '0')}`,
      date: transaction.date,
      type: 'transaction',
      flag: index >= transactions.length - OPEN_TRANSACTIONS ? '!' : '*',
      payee: transaction.payee,
      text: labels.get(transaction.account) ?? '',
      // The category gets the other sign: an expense grows, an income is negative.
      postings: [euro(transaction.account, toCents(-change)), euro(DEMO_GIRO, toCents(change))],
    });
  });

  entries.push(
    single('c-1', CLOSED_ON, 'close', DEMO_CLOSED_ACCOUNT),
    single('d-1', '2026-10-05', 'document', 'Expenses:Wohnen:Miete', 'Mietvertrag.pdf'),
    single('n-1', '2026-11-18', 'note', 'Expenses:Wohnen:Energie', 'Jahresabrechnung Strom kommt im Jänner'),
  );
  // The sort keeps the order of entries of one day.
  return entries.sort((a, b) => a.date.localeCompare(b.date));
}

/** The events of the demo household in the order of the dates: 5 events of 3 types. */
export function demoEvents(): BookEvent[] {
  return EVENTS.map((event) => ({ ...event }));
}
