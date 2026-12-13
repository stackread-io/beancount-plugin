// The list "Buchungen" of the app "Haushaltsbuch": the rows from the transactions of the book and
// the list configuration (PT-10). No EUI component: a typed configuration for ListPage.
// Rules: spec #71 Q8 (the list shows only what the book has: "!" gives "Offen", "*" gives
// "Gebucht", no "Neu"; "Mehrere Kategorien" for more than one other account), Q7 (the page only
// reads: no header action, no row action, no bulk action), F-3 (the list mixes the two
// directions: an outflow is negative), F-12 (the short name of the account, the full account in a
// tooltip), PG-9 (the newest first), PG-11 and HS-9 (the status is a dot with a text), glossary
// ("Empfänger", "Kategorie", "Notiz" for the target group "Private"), ST-1 to ST-3 (the empty
// state has no button: the action is in the chat), HS-3 (the warning status "Offen" has a tooltip
// that tells where to repair), L-15.
//
// Definitions of the row function:
// - Own account: an account under "Assets" or "Liabilities". Other account: each other account.
// - "Betrag": the sum of the postings on own accounts in the operating currency of the book. A
//   payment from the bank account is negative, an income is positive (F-3).
// - Transfer: a transaction with postings only on own accounts. Its amount is the amount of its
//   first posting in the operating currency as an absolute value. Its category is "Umbuchung".
// - A transaction without such a posting in the operating currency has no amount (`null`): the
//   page does not convert a currency (F-6).
// - "Kategorie": the label of the one other account; "Mehrere Kategorien" for 2 or more.
import { accountLabels } from '../account';
import type { PostingEntry, TransactionEntry, TransactionList } from '../data/DataSource';
import type { ListConfig } from '../list/types';

export type BuchungStatus = 'offen' | 'gebucht';

export const TRANSFER = 'Umbuchung';
export const MANY_CATEGORIES = 'Mehrere Kategorien';
/** The text of a row without a payee and without a narration: the link of the row needs a text. */
export const NO_PAYEE = 'Ohne Empfänger';
/** HS-3: the warning status tells where the user repairs the object. */
export const OPEN_TOOLTIP = 'Das Haushaltsbuch markiert die Buchung als offen. Prüfe die Buchung im Chat.';

/** One posting of a row, for the details. */
export interface PostingRow {
  /** The full account. */
  account: string;
  /** The amount of the posting, or `null` when the book gives no number. */
  amount: number | null;
  currency: string;
}

/** One row of the list: one transaction of the book. */
export interface BuchungRow {
  id: string;
  /** ISO date. */
  date: string;
  /** The payee. Without a payee: the narration. Without both: "Ohne Empfänger". */
  payee: string;
  /** The payee of the book, for the details. Empty when the transaction has none. */
  payeeName: string;
  /** The label of the category (F-12), "Umbuchung" or "Mehrere Kategorien". */
  category: string;
  /** The full account of the category, for its tooltip. Empty without one category account. */
  account: string;
  /** Outflows are negative (F-3). `null`: the transaction has no amount in the operating currency. */
  amount: number | null;
  status: BuchungStatus;
  /** The narration (glossary: "Notiz"). */
  memo: string;
  tags: string[];
  /** The operating currency of the book: the currency of `amount`. */
  currency: string;
  postings: PostingRow[];
}

const OWN_ROOTS = ['Assets', 'Liabilities'];

function isOwn(account: string): boolean {
  return OWN_ROOTS.includes(account.split(':')[0]);
}

/** "-64.37" → −64,37. An empty text gives `null`. */
function toNumber(amount: string): number | null {
  if (amount.trim() === '') return null;
  const value = Number(amount);
  return Number.isFinite(value) ? value : null;
}

/** The sum in whole cents, so that 0.1 + 0.2 gives 0.3. */
function sum(values: number[]): number {
  return Math.round(values.reduce((total, value) => total + value, 0) * 100) / 100;
}

function amountOf(own: PostingEntry[], isTransfer: boolean, currency: string): number | null {
  const values = own
    .filter((posting) => currency !== '' && posting.currency === currency)
    .map((posting) => toNumber(posting.amount))
    .filter((value): value is number => value !== null);
  if (values.length === 0) return null;
  return isTransfer ? Math.abs(values[0]) : sum(values);
}

/** The rows of the list, in the order of the book. The list sorts them (PG-9). */
export function transactionRows(list: TransactionList): BuchungRow[] {
  const others = (transaction: TransactionEntry) => [
    ...new Set(transaction.postings.map((posting) => posting.account).filter((account) => !isOwn(account))),
  ];
  const labels = accountLabels(list.transactions.flatMap(others));
  return list.transactions.map((transaction): BuchungRow => {
    const categories = others(transaction);
    const isTransfer = categories.length === 0;
    const own = transaction.postings.filter((posting) => isOwn(posting.account));
    return {
      id: transaction.id,
      date: transaction.date,
      payee: transaction.payee || transaction.narration || NO_PAYEE,
      payeeName: transaction.payee,
      category: isTransfer ? TRANSFER : categories.length > 1 ? MANY_CATEGORIES : (labels.get(categories[0]) ?? categories[0]),
      account: categories.length === 1 ? categories[0] : '',
      amount: amountOf(own, isTransfer, list.operating_currency),
      status: transaction.flag === '!' ? 'offen' : 'gebucht',
      memo: transaction.narration,
      tags: transaction.tags,
      currency: list.operating_currency,
      postings: transaction.postings.map((posting) => ({
        account: posting.account,
        amount: toNumber(posting.amount),
        currency: posting.currency,
      })),
    };
  });
}

export const buchungenConfig: ListConfig<BuchungRow> = {
  // The title of the page is its label in the side menu (V-11, spec #131).
  title: 'Journal',
  description: 'Alle Buchungen des Haushaltsbuchs, die neuesten zuerst.',
  itemId: 'id',
  texts: {
    singular: 'Buchung',
    plural: 'Buchungen',
    searchPlaceholder: 'Buchungen durchsuchen',
    firstUse: {
      title: 'Noch keine Buchungen',
      body: 'Importiere einen Kontoauszug im Chat mit /beancount:ingest.',
    },
    noResults: { title: 'Keine Buchungen gefunden', body: 'Keine Buchung passt zur Suche oder zum Filter.' },
  },
  columns: [
    { field: 'date', name: 'Datum', type: 'date' },
    { field: 'payee', name: 'Empfänger', type: 'text', widthEm: 13 },
    {
      field: 'category',
      name: 'Kategorie',
      type: 'text',
      widthEm: 13,
      tooltip: (row) => row.account || undefined,
    },
    { field: 'memo', name: 'Notiz', type: 'text', widthEm: 10, sortable: false, visible: false },
    { field: 'tags', name: 'Schlagwörter', type: 'tags', widthEm: 10 },
    { field: 'status', name: 'Status', type: 'status' },
    // F-6: a book with a different operating currency shows its ISO code after the number.
    { field: 'amount', name: 'Betrag', type: 'amount', currency: (row) => row.currency || 'EUR' },
  ],
  // The payee is the link that opens the details of the row (PT-8).
  linkField: 'payee',
  searchFields: ['payee', 'category', 'memo'],
  filters: [
    { field: 'status', label: 'Status' },
    { field: 'category', label: 'Kategorie' },
  ],
  status: {
    field: 'status',
    display: 'health',
    values: {
      offen: { label: 'Offen', severity: 'warning', tooltip: OPEN_TOOLTIP },
      gebucht: { label: 'Gebucht', severity: 'good' },
    },
  },
  defaultSort: { field: 'date', direction: 'desc' },
};
