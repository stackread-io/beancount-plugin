// Entries, events and accounts of the demo household (PT-0): the data of the pages of the section "Konten".
// No EUI component (IM-1) and no real book data (AGENTS.md): each name is invented.
// The entries agree with the transactions of the report: each transaction of the report is one
// entry with a posting on its category and a posting on the current account.
import type { BookAccount, BookAccountType, BookEvent, Category, Entry, Posting, Transaction, Units } from '../report/types';

/** The current account of the demo household. Each transaction of the report is a payment of it. */
export const DEMO_GIRO = 'Assets:Bank:Giro';
/** An account that the household closed in the demo year. */
export const DEMO_CLOSED_ACCOUNT = 'Assets:Bank:Sparbuch';

/** The account that gives the current account its first balance. */
export const DEMO_OPENING_ACCOUNT = 'Equity:Opening-Balances';
/** An account in units of a fund (F-6). */
export const DEMO_DEPOT = 'Assets:Depot';
/** The credit card of the demo household. */
export const DEMO_CREDIT_CARD = 'Liabilities:Kreditkarte';
/** The loan of the demo household. The monthly rate of the report pays it back. */
export const DEMO_LOAN = 'Liabilities:Kredit';

/** The price in euro of each unit that the demo household has: the price on the last booked day. */
// PROTOTYPE #452: 5 more invented positions, so that a group row has 6 positions.
export const DEMO_PRICES: Readonly<Record<string, number>> = { FONDS: 123.55, AKTIEA: 41.2, AKTIEB: 12.75, GOLD: 2105.4, USD: 0.92, CHF: 1.04 };

/**
 * The opening balances of the other accounts on the day of the opening entry, each against the
 * opening account. The depot has 12 units of a fund that cost 1,400 EUR in total. The type
 * `Posting` has no cost, so the depot entry does not balance in each currency as in Beancount.
 */
const OPENING_BALANCES: Array<{ id: string; text: string; posting: Posting; equity: number }> = [
  { id: 'e-1', text: 'Depot zum Jahresbeginn', posting: { account: DEMO_DEPOT, amount: 12, currency: 'FONDS' }, equity: -1400 },
  { id: 'e-4', text: 'Depot zum Jahresbeginn', posting: { account: DEMO_DEPOT, amount: 3.5, currency: 'AKTIEA' }, equity: -140 },
  { id: 'e-5', text: 'Depot zum Jahresbeginn', posting: { account: DEMO_DEPOT, amount: 40, currency: 'AKTIEB' }, equity: -500 },
  { id: 'e-6', text: 'Depot zum Jahresbeginn', posting: { account: DEMO_DEPOT, amount: 0.25, currency: 'GOLD' }, equity: -520 },
  { id: 'e-7', text: 'Fremdwährung zum Jahresbeginn', posting: { account: 'Assets:Bank:Fremdwährungskonto', amount: 1200, currency: 'USD' }, equity: -1100 },
  { id: 'e-8', text: 'Fremdwährung zum Jahresbeginn', posting: { account: 'Assets:Bank:Fremdwährungskonto', amount: 300, currency: 'CHF' }, equity: -310 },
  { id: 'e-2', text: 'Kreditkarte zum Jahresbeginn', posting: { account: DEMO_CREDIT_CARD, amount: -312.4, currency: 'EUR' }, equity: 312.4 },
  { id: 'e-3', text: 'Kredit zum Jahresbeginn', posting: { account: DEMO_LOAN, amount: -18000, currency: 'EUR' }, equity: 18000 },
];

/** The type of an account from the first part of its name. Equity has none: the data have no Equity account. */
const ACCOUNT_TYPES: Readonly<Record<string, BookAccountType>> = {
  Assets: 'assets',
  Liabilities: 'liabilities',
  Income: 'income',
  Expenses: 'expenses',
};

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
 * The entries of the demo household in the order of the dates: the opened accounts, the entries of
 * the opening balances, one transaction for each transaction of the report, a balance check on the
 * first day of each month from February, a closed account, a document and a note. The postings
 * on the current account add up to each balance check. The narration of a transaction is the
 * label of its category.
 */
export function demoEntries(categories: Category[], transactions: Transaction[], openingBalance: number): Entry[] {
  const income = new Set(categories.filter((category) => category.kind === 'income').map((category) => category.account));
  const labels = new Map(categories.map((category) => [category.account, category.label]));
  const others = OPENING_BALANCES.map((opening) => opening.posting.account);
  const accounts = [...new Set([DEMO_GIRO, DEMO_CLOSED_ACCOUNT, DEMO_OPENING_ACCOUNT, ...others, ...categories.map((category) => category.account)])];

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
  for (const opening of OPENING_BALANCES) {
    entries.push({
      id: opening.id,
      date: OPENING_DAY,
      type: 'transaction',
      flag: '*',
      payee: '',
      text: opening.text,
      postings: [opening.posting, euro(DEMO_OPENING_ACCOUNT, opening.equity)],
    });
  }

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

/**
 * The accounts of the demo household with their balances at the end of `today`, in the order of
 * the account names, as tools/export_report_ui.py writes them: each opened account except Equity.
 * The balance is the sum of the postings of the transactions up to `today`. Units count at
 * `DEMO_PRICES`.
 */
export function demoAccounts(entries: Entry[], today: string): BookAccount[] {
  const closed = new Map(entries.filter((entry) => entry.type === 'close').map((entry) => [entry.postings[0].account, entry.date]));
  const held = new Map<string, Map<string, number>>();
  for (const entry of entries) {
    if (entry.type !== 'transaction' || entry.date > today) continue;
    for (const { account, amount, currency } of entry.postings) {
      const ofAccount = held.get(account) ?? new Map<string, number>();
      ofAccount.set(currency!, (ofAccount.get(currency!) ?? 0) + amount!);
      held.set(account, ofAccount);
    }
  }
  const accounts: BookAccount[] = [];
  for (const entry of entries.filter((item) => item.type === 'open')) {
    const account = entry.postings[0].account;
    const type = ACCOUNT_TYPES[account.split(':')[0]];
    if (!type) continue;
    let balance: number | null = 0;
    const units: Units[] = [];
    const positions = [...(held.get(account) ?? [])].sort(([a], [b]) => a.localeCompare(b));
    for (const [currency, amount] of positions) {
      if (amount === 0) continue;
      if (currency === 'EUR') {
        if (balance !== null) balance += amount;
      } else {
        units.push({ amount, currency });
        // A position without a price has no value in euro, as in tools/export_report_ui.py.
        const price = DEMO_PRICES[currency];
        balance = balance === null || price === undefined ? null : balance + amount * price;
      }
    }
    accounts.push({ account, type, open: entry.date, close: closed.get(account) ?? null, balance: balance === null ? null : toCents(balance) + 0, units });
  }
  return accounts.sort((a, b) => a.account.localeCompare(b.account));
}

/** The events of the demo household in the order of the dates: 5 events of 3 types. */
export function demoEvents(): BookEvent[] {
  return EVENTS.map((event) => ({ ...event }));
}
