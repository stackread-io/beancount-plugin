// Types of the report data (PT-0): one book of a household for one year.
// No EUI component (IM-1). The tool `report_book` gives the book: its Pydantic model is the one
// source of the contract (ADR 0011, layer L2), and src/api/types.gen.ts has the generated types.
// This file gives them the names of the report and keeps the types that the tool does not give.
// The amounts are in euro. Only a posting of an entry has its own currency (F-6).
// The texts of a book are data, not UI text of this package.
import type {
  ReportAccount,
  ReportBook,
  ReportCategory,
  ReportEntry,
  ReportEvent,
  ReportNote,
  ReportPosting,
  ReportSchedule,
  ReportTransaction,
  ReportUnits,
} from '../api/types.gen';

/** `expense`: money that leaves the household. `income`: money that comes in. */
export type CategoryKind = ReportCategory['kind'];

/** The group of a category in the year grid (plan of spec #73, section 3). */
export type CategoryGroup = ReportCategory['group'];

/** One category: the account is its key, `label` is the short name that the report shows (F-12). */
export type Category = ReportCategory;

/** One posting on a category. The amount is positive; a refund is negative. */
export type Transaction = ReportTransaction;

/**
 * A payment that comes back on a day of some months. `year` is set only for a single payment.
 * The tool gives `year: null` for a payment of each year. In the page such a payment has no
 * `year`: `bookOfResult()` (localBook.ts) removes the null.
 */
export type Schedule = Omit<ReportSchedule, 'year'> & { year?: number };

/** The note of the user on the difference of one category in one month. */
export type Note = ReportNote;

/** The type of an entry of the book. The data have no entry for `pad`, `custom`, `query`, `price` and `commodity`. */
export type EntryType = ReportEntry['type'];

/** The flag of a transaction: `*` is complete, `!` is open. */
export type EntryFlag = NonNullable<ReportEntry['flag']>;

/**
 * One account of an entry, and for a transaction or a balance check its amount. The full account
 * is for example "Expenses:Wohnen:Miete": show its short name (F-12).
 * A transaction: `amount` is the units of the posting, with the sign of the book. An asset or an
 * expense that grows is positive. An income is negative. A balance check: the balance that the
 * book must have. Not set for a note, a document, an opened and a closed account. `currency` is
 * set with `amount`, for example "EUR", "USD" or "FONDS" (F-6). The tool gives null for a value
 * that is not set: `bookOfResult()` (localBook.ts) removes the null.
 */
export type Posting = Omit<ReportPosting, 'amount' | 'currency'> & { amount?: number; currency?: string };

/**
 * One entry of the book: a transaction, a balance check, a note, a document, an opened or a
 * closed account. `flag` is set only for a transaction. `text` is the narration of a
 * transaction, the comment of a note, the file name of a document, else "". A transaction has
 * each posting. Each other type has exactly one posting with the account of the entry.
 */
export type Entry = Omit<ReportEntry, 'flag' | 'postings'> & { flag?: EntryFlag; postings: Posting[] };

/** An `event` of the book, for example the type "Wohnort" with the description "Graz". */
export type BookEvent = ReportEvent;

/**
 * The type of an account, from the first part of its name. The data have no Equity account.
 * The account token of the tree has its own names (`AccountType` in tree/accountToken.tsx).
 */
export type BookAccountType = ReportAccount['type'];

/** A number of units in a currency that is not the euro, for example 12 "FONDS" (F-6). */
export type Units = ReportUnits;

/**
 * One account of the book with its balance at the end of `today`. Show the short name of the
 * full account (F-12). `close` is `null` for an account that is open. `balance` is in euro, with
 * the sign of the book (as a posting); it is `null` when a position has no price. `units` has
 * each position that is not in euro.
 */
export type BookAccount = ReportAccount & {
  /**
   * PROTOTYPE (spec #456): the balance in euro at the end of each month, from the month of `open`
   * to the month of `today`. A position counts at the last price on or before the end of the
   * month. `null`: a position has no price yet. In the build, the server gives this field.
   */
  monthEnds?: Array<{ month: string; balance: number | null }>;
};

/**
 * The book of the page: the result of the tool `report_book` after `bookOfResult()`.
 * `account` is the bank account. The file `local.json` and the demo household do not have it.
 * `transactions` has the form of the report. `entries` has the data of the book: each entry of
 * all years and all accounts, in the order of the dates. On one day, an opened account and a
 * balance check are before the transactions: a balance check tells the balance at the start of
 * its day. `accounts` has each account with an `open` directive, except Equity; the pages build
 * the parents from the parts of the names.
 */
export type Book = Omit<ReportBook, 'account' | 'schedules' | 'entries'> & {
  account?: string;
  schedules: Schedule[];
  entries: Entry[];
};

/** Why the page cannot read `local.json`, the export of a local book. */
export interface LoadError {
  /** The line of a syntax error in the file, from 1. `null` when the line is not known. */
  line: number | null;
  /** The entry that is missing or has a different form, for example "categories[3].budget". */
  entry?: string;
}

/** The data of the page "Bericht": one book for each year, and the source of the data. */
export interface ReportData {
  books: Book[];
  /** `true` for the bundled demo household: the page shows the badge "Testbuch". */
  isDemo: boolean;
  /** Set when `local.json` exists and cannot be read. The page shows the error banner (E-16). */
  loadError?: LoadError;
}
