// Reads the text of a local book (src/data/local.json, PT-0). No EUI component (IM-1).
// tools/export_report_ui.py writes the file. It has the shape of the type `Book` (types.ts).
// The result of the tool `report_book` passes the same reader: one contract for the file and the
// tool (ADR 0011). The page shows the error of a file that cannot be read in its error banner
// (E-16).
import type { ReportBook } from '../api/types.gen';
import type { Book, BookAccountType, CategoryGroup, CategoryKind, EntryFlag, EntryType, LoadError } from './types';

export type LocalBookResult = { book: Book } | { error: LoadError };

const KINDS: readonly CategoryKind[] = ['expense', 'income'];
const GROUPS: readonly CategoryGroup[] = ['Einnahmen', 'Fixkosten', 'Variabel', 'Sparen und Kredit'];
const ENTRY_TYPES: readonly EntryType[] = ['transaction', 'balance', 'note', 'document', 'open', 'close'];
const ENTRY_FLAGS: readonly EntryFlag[] = ['*', '!'];
const ACCOUNT_TYPES: readonly BookAccountType[] = ['assets', 'liabilities', 'income', 'expenses'];

type Check = (value: unknown) => boolean;
type Shape = Record<string, Check>;

const isNumber: Check = (value) => typeof value === 'number' && Number.isFinite(value);
const isText: Check = (value) => typeof value === 'string';
const isFilledText: Check = (value) => typeof value === 'string' && value.length > 0;
const isWhole = (from: number, to: number): Check => (value) =>
  Number.isInteger(value) && (value as number) >= from && (value as number) <= to;
const isDate: Check = (value) =>
  typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value));
const isOneOf = (values: readonly string[]): Check => (value) => values.includes(value as string);
const isListOf = (check: Check, length?: number): Check => (value) =>
  Array.isArray(value) && (length === undefined || value.length === length) && value.every(check);
// The file has no key for an empty value. The tool gives null.
const isOptional = (check: Check): Check => (value) => value === undefined || value === null || check(value);
const isNullable = (check: Check): Check => (value) => value === null || check(value);
const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const YEAR = isWhole(1900, 9999);
const MONTH = isWhole(1, 12);

const CATEGORY: Shape = {
  account: isText,
  label: isText,
  kind: isOneOf(KINDS),
  group: isOneOf(GROUPS),
  budget: isListOf(isNumber, 12),
};
const TRANSACTION: Shape = { date: isDate, account: isText, payee: isText, amount: isNumber };
const SCHEDULE: Shape = {
  account: isText,
  payee: isText,
  amount: isNumber,
  day: isWhole(1, 31),
  months: isListOf(MONTH),
  year: isOptional(YEAR),
};
const NOTE: Shape = { account: isText, month: MONTH, text: isText };

// An amount has a currency, and a currency has an amount: the check of `currency` reads both.
const POSTING: Shape = { account: isText, amount: isOptional(isNumber), currency: isOptional(isText) };
const hasAmountAndCurrency = (posting: Record<string, unknown>): boolean =>
  (posting.amount == null) === (posting.currency == null);
const ENTRY: Shape = {
  id: isFilledText,
  date: isDate,
  type: isOneOf(ENTRY_TYPES),
  flag: isOptional(isOneOf(ENTRY_FLAGS)),
  payee: isText,
  text: isText,
};
const EVENT: Shape = { date: isDate, type: isText, description: isText };
const UNITS: Shape = { amount: isNumber, currency: isFilledText };
const ACCOUNT: Shape = {
  account: isFilledText,
  type: isOneOf(ACCOUNT_TYPES),
  open: isDate,
  close: isNullable(isDate),
  balance: isNullable(isNumber),
  // The check of each item of `units` follows in `firstWrongUnits`.
  units: Array.isArray,
};

const BOOK: Shape = { year: YEAR, today: isDate, openingBalance: isNumber, overdraftLimit: isNumber };
const LISTS: Record<string, Shape> = {
  categories: CATEGORY,
  transactions: TRANSACTION,
  schedules: SCHEDULE,
  notes: NOTE,
};
// A file of an older export does not have these lists. The book then has them empty.
const NEW_LISTS: Record<string, Shape> = { entries: ENTRY, events: EVENT, accounts: ACCOUNT };

/** The first key of the object that does not pass its check, or `null`. */
function firstWrongKey(value: Record<string, unknown>, shape: Shape): string | null {
  return Object.keys(shape).find((key) => !shape[key](value[key])) ?? null;
}

/** The first item of the list that does not match the shape, as "list[3].key", or `null`. */
function firstWrongItem(items: unknown, list: string, shape: Shape): string | null {
  if (!Array.isArray(items)) return list;
  for (const [index, item] of items.entries()) {
    if (!isObject(item)) return `${list}[${index}]`;
    const wrong = firstWrongKey(item, shape);
    if (wrong) return `${list}[${index}].${wrong}`;
  }
  return null;
}

/**
 * The first part of the entries that does not match the types `Entry` and `Posting`, or `null`.
 * A transaction has a flag, each other entry has none. An entry that is not a transaction has
 * exactly one posting: its account.
 */
function firstWrongPosting(entries: Array<Record<string, unknown>>): string | null {
  for (const [index, entry] of entries.entries()) {
    const isTransaction = entry.type === 'transaction';
    if (isTransaction !== (entry.flag != null)) return `entries[${index}].flag`;
    const list = `entries[${index}].postings`;
    const wrong = firstWrongItem(entry.postings, list, POSTING);
    if (wrong) return wrong;
    const postings = entry.postings as Array<Record<string, unknown>>;
    if (!isTransaction && postings.length !== 1) return list;
    const half = postings.findIndex((posting) => !hasAmountAndCurrency(posting));
    if (half >= 0) return `${list}[${half}].currency`;
  }
  return null;
}

/** The first units of the accounts that do not match the type `Units`, as "accounts[2].units[0].amount", or `null`. */
function firstWrongUnits(accounts: Array<Record<string, unknown>>): string | null {
  for (const [index, account] of accounts.entries()) {
    const wrong = firstWrongItem(account.units, `accounts[${index}].units`, UNITS);
    if (wrong) return wrong;
  }
  return null;
}

/** The first entry that does not match the type `Book`, or `null`. */
function firstWrongEntry(value: Record<string, unknown>): string | null {
  const key = firstWrongKey(value, BOOK);
  if (key) return key;
  for (const [list, shape] of Object.entries(LISTS)) {
    const wrong = firstWrongItem(value[list], list, shape);
    if (wrong) return wrong;
  }
  for (const [list, shape] of Object.entries(NEW_LISTS)) {
    if (value[list] === undefined) continue;
    const wrong = firstWrongItem(value[list], list, shape);
    if (wrong) return wrong;
  }
  const posting = value.entries === undefined ? null : firstWrongPosting(value.entries as Array<Record<string, unknown>>);
  if (posting) return posting;
  return value.accounts === undefined ? null : firstWrongUnits(value.accounts as Array<Record<string, unknown>>);
}

/**
 * The line of a syntax error of `JSON.parse`, from 1. The browsers tell the place in different
 * ways: "(line 5 column 3)", "at line 5 column 3", "at position 123" or a part of the text around
 * the error ("Unexpected token ',', ...\"1,2,,3],\"... is not valid JSON"). A text that ends too
 * early has its error in the last line. `null` when the message has no place.
 */
export function errorLine(text: string, message: string): number | null {
  const line = /line (\d+)/.exec(message);
  if (line) return Number(line[1]);
  const position = /position (\d+)/.exec(message);
  if (position) return text.slice(0, Number(position[1])).split('\n').length;
  if (/end of/i.test(message)) return text.trimEnd().split('\n').length;
  // The quoted part has the error near its middle. Use it only when the text has it once.
  const part = /, (?:\.\.\.)?"([\s\S]+)"(?:\.\.\.)? is not valid JSON$/.exec(message)?.[1];
  if (part && text.indexOf(part) >= 0 && text.indexOf(part) === text.lastIndexOf(part)) {
    return text.slice(0, text.indexOf(part) + Math.floor(part.length / 2)).split('\n').length;
  }
  return null;
}

/** Each key of the object without the keys whose value is null. */
function withoutNull<T extends object>(value: T): T {
  return Object.fromEntries(Object.entries(value).filter(([, item]) => item !== null)) as T;
}

/**
 * The book of the page from the result of the tool `report_book`, or from the content of
 * `local.json`. The tool gives null for a value that is not set; the book has no key for it: a
 * schedule of each year has no `year`, an entry that is not a transaction has no `flag`, a
 * posting without an amount has no `amount` and no `currency`. A file of an older export without
 * the entries, the events or the accounts gives empty lists.
 */
export function bookOfResult(result: ReportBook | Book): Book {
  const { entries = [], events = [], accounts = [] } = result as Partial<ReportBook | Book>;
  return {
    ...result,
    schedules: result.schedules.map(({ year, ...schedule }) => (year == null ? schedule : { ...schedule, year })),
    entries: entries.map((entry) => ({ ...withoutNull(entry), postings: entry.postings.map(withoutNull) }) as Book['entries'][number]),
    events,
    accounts,
  };
}

/** Read the text of `local.json`: the book, or the error for the error banner. */
export function parseLocalBook(text: string): LocalBookResult {
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch (error) {
    return { error: { line: errorLine(text, error instanceof Error ? error.message : '') } };
  }
  // A file with a list or a single value in place of the book has no entry to name.
  if (!isObject(value)) return { error: { line: null } };
  const entry = firstWrongEntry(value);
  return entry ? { error: { line: null, entry } } : { book: bookOfResult(value as unknown as Book) };
}
