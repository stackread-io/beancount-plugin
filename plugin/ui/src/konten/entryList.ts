// List configuration "Einträge" (PT-10) for the entries of a book: the rows of the page "Journal"
// and of the entries of one account. No EUI component (IM-1): a typed configuration for ListPage
// and ListTable, and pure functions from an entry of the book to a row.
// Rules: glossary and V-11 (the terms of the 6 types; the `note` directive is "Kontonotiz"),
// PG-4 to PG-7 (column types), PG-9 (the newest first), PG-11 and HS-3 (status with a text; the
// warning status tells where the user repairs it), PG-23 (an entry without an amount has an empty
// amount cell), F-3 (a list that mixes the directions: outflows with "−"), F-6 (no conversion:
// only an amount in euro is in the column), F-12 (short name of an account), FL-9 (filters "Art"
// and "Status"), ST-2 (first use with the action only in the chat: no button), spec #133 Q5 (the
// types "Konto eröffnet" and "Konto geschlossen" show when the user selects them).
import { BOOK_CURRENCY, formatUnits } from '../format';
import type { ListConfig } from '../list/types';
import { shortName } from '../report/entries';
import type { Category, Entry, EntryType, Posting } from '../report/types';

/** The term of each type of entry for the target group "Private" (glossary). */
export const ENTRY_TYPE_LABEL: Record<EntryType, string> = {
  transaction: 'Buchung',
  balance: 'Saldoprüfung',
  note: 'Kontonotiz',
  document: 'Dokument',
  open: 'Konto eröffnet',
  close: 'Konto geschlossen',
};

/** The types that a list of entries does not show at first (spec #133, Q5). */
export const HIDDEN_ENTRY_TYPES: EntryType[] = ['open', 'close'];

/** The text in the column "Konto" of a transaction with more than 2 postings. */
export const SEVERAL_ACCOUNTS = 'Mehrere Konten';

/** The status of a transaction: `!` is "offen", `*` is "gebucht". Each other entry has none. */
export type EntryStatus = 'offen' | 'gebucht' | '';

/** One row of a list of entries. */
export interface EntryRow {
  id: string;
  /** ISO date. */
  date: string;
  /** The term of the type, for example "Saldoprüfung". */
  type: string;
  /** The payee, or the text of the entry. Never empty: it is the link of the row (PT-8). */
  description: string;
  /** The text of the entry, for the search: the search also finds the note of a transaction with a payee. */
  text: string;
  /** The short name of the account (F-12), or "Mehrere Konten". */
  account: string;
  status: EntryStatus;
  /** The amount of a transaction in euro. `null`: the entry has no amount (PG-23). */
  amount: number | null;
  entry: Entry;
}

/** `true` for an account of a category: an account under `Income` or `Expenses`. */
export function isCategoryAccount(account: string): boolean {
  return /^(Income|Expenses)(:|$)/.test(account);
}

/** The currency of a posting. The data give each amount a currency; without one it is the currency of the book. */
export const currencyOf = (posting: Posting): string => posting.currency ?? BOOK_CURRENCY;

const toCents = (value: number): number => Math.round(value * 100) / 100;
const sum = (postings: Posting[]): number => postings.reduce((total, posting) => total + (posting.amount ?? 0), 0);

/**
 * The amount of a transaction in a list that mixes the directions (F-3): money that leaves the
 * household is negative, money that comes in is positive.
 * - A transaction with a category: the amount of the categories in euro with the other sign. If
 *   the categories have no amount in euro, the change of the other accounts in euro.
 * - A transaction without a category, for example a transfer between two accounts: the amount
 *   that moves, without a sign.
 * - A transaction without a posting in euro: `null`. The UI does not convert (F-6); the details
 *   of the entry show each posting with its currency.
 */
export function transactionAmount(postings: Posting[]): number | null {
  const euro = postings.filter((posting) => currencyOf(posting) === BOOK_CURRENCY && posting.amount !== undefined);
  if (euro.length === 0) return null;
  if (postings.some((posting) => isCategoryAccount(posting.account))) {
    const categories = euro.filter((posting) => isCategoryAccount(posting.account));
    const others = euro.filter((posting) => !isCategoryAccount(posting.account));
    return toCents(categories.length > 0 ? -sum(categories) : sum(others));
  }
  const inflow = sum(euro.filter((posting) => (posting.amount ?? 0) > 0));
  const outflow = -sum(euro.filter((posting) => (posting.amount ?? 0) < 0));
  return toCents(Math.max(inflow, outflow));
}

/**
 * The account in the column "Konto". One posting: its account. 2 postings: the category, or
 * without a category the account that gets the amount. More postings: "Mehrere Konten".
 */
export function rowAccount(postings: Posting[], categories: readonly Category[] = []): string {
  if (postings.length === 0) return '';
  if (postings.length > 2) return SEVERAL_ACCOUNTS;
  const shown =
    postings.find((posting) => isCategoryAccount(posting.account)) ??
    postings.find((posting) => (posting.amount ?? 0) > 0) ??
    postings[0];
  return shortName(shown.account, categories);
}

/**
 * The description of a row: the payee, else the text of the entry. An entry without both gets a
 * text, so that each row has a link: a balance check tells its balance, each other entry its type.
 */
export function rowDescription(entry: Entry): string {
  if (entry.payee !== '') return entry.payee;
  if (entry.text !== '') return entry.text;
  const [posting] = entry.postings;
  if (entry.type === 'balance' && posting?.amount !== undefined) {
    return `Saldo ${formatUnits(posting.amount, currencyOf(posting))}`;
  }
  return ENTRY_TYPE_LABEL[entry.type];
}

/** The row of one entry. Only a transaction has a status and an amount. */
export function entryRow(entry: Entry, categories: readonly Category[] = []): EntryRow {
  const isTransaction = entry.type === 'transaction';
  return {
    id: entry.id,
    date: entry.date,
    type: ENTRY_TYPE_LABEL[entry.type],
    description: rowDescription(entry),
    text: entry.text,
    account: rowAccount(entry.postings, categories),
    status: isTransaction ? (entry.flag === '!' ? 'offen' : 'gebucht') : '',
    amount: isTransaction ? transactionAmount(entry.postings) : null,
    entry,
  };
}

/**
 * The rows of the entries, the newest first (PG-9). The entries of a book are in the order of
 * the dates, with a balance check before the transactions of its day. The rows have the other
 * order, so that the sort by date keeps the newest entry of a day first.
 */
export function entryRows(entries: readonly Entry[], categories: readonly Category[] = []): EntryRow[] {
  return entries.map((entry) => entryRow(entry, categories)).reverse();
}

/** The status values of a transaction (PG-11, HS-1, HS-3). */
export const ENTRY_STATUS = {
  offen: {
    label: 'Offen',
    severity: 'warning',
    tooltip: 'Die Buchung ist noch nicht vollständig. Prüf sie im Chat.',
  },
  gebucht: { label: 'Gebucht', severity: 'good' },
} as const;

/**
 * The configuration of a list of entries. The primary goal of the list: find one entry of the
 * book. No metric answers it, so the list has no metric row (B-1). The UI only reads: the list
 * has no row action, no bulk action and no header action (spec #133, F4).
 */
export function entryListConfig({ title, description }: { title: string; description?: string }): ListConfig<EntryRow> {
  return {
    title,
    description,
    itemId: 'id',
    texts: {
      singular: 'Eintrag',
      plural: 'Einträge',
      pluralDative: 'Einträgen',
      searchPlaceholder: 'Einträge durchsuchen',
      // ST-2, "Action only in the chat": no button. The description tells what the user does.
      firstUse: {
        title: 'Noch keine Einträge',
        body: 'Importiere im Chat einen Kontoauszug. Dann stehen die Buchungen hier.',
      },
      noResults: { title: 'Keine Einträge gefunden', body: 'Kein Eintrag passt zur Suche oder zum Filter.' },
    },
    columns: [
      { field: 'date', name: 'Datum', type: 'date' },
      { field: 'type', name: 'Art', type: 'text', widthEm: 10 },
      { field: 'description', name: 'Beschreibung', type: 'text', widthEm: 16 },
      { field: 'account', name: 'Konto', type: 'text', widthEm: 10 },
      { field: 'status', name: 'Status', type: 'status' },
      { field: 'amount', name: 'Betrag', type: 'amount' },
    ],
    // The description is the link that opens the details of the row (PT-8).
    linkField: 'description',
    searchFields: ['description', 'text', 'account'],
    filters: [
      { field: 'type', label: 'Art', hiddenValues: HIDDEN_ENTRY_TYPES.map((type) => ENTRY_TYPE_LABEL[type]) },
      { field: 'status', label: 'Status' },
    ],
    status: { field: 'status', display: 'health', values: ENTRY_STATUS },
    defaultSort: { field: 'date', direction: 'desc' },
  };
}
