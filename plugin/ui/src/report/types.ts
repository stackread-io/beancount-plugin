// Types of the report data (PT-0): one book of a household for one year.
// No EUI component (IM-1). The export of a local book writes the same shape (spec #73, Q6).
// The amounts are in euro. Only a posting of an entry has its own currency (F-6).
// The texts of a book are data, not UI text of this package.

/** `expense`: money that leaves the household. `income`: money that comes in. */
export type CategoryKind = 'expense' | 'income';

/** The group of a category in the year grid (plan of spec #73, section 3). */
export type CategoryGroup = 'Einnahmen' | 'Fixkosten' | 'Variabel' | 'Sparen und Kredit';

export interface Category {
  /** The Beancount account, for example "Expenses:Wohnen:Miete". It is the key of the category. */
  account: string;
  /** The short name that the report shows (F-12), for example "Miete". */
  label: string;
  kind: CategoryKind;
  group: CategoryGroup;
  /** The budget of each month, Jänner to Dezember: 12 positive amounts. 0 means no budget. */
  budget: number[];
}

export interface Transaction {
  /** ISO date "2026-11-18". */
  date: string;
  /** The account of the category. */
  account: string;
  payee: string;
  /** A positive amount. The kind of the category gives the direction. A refund is negative. */
  amount: number;
}

/** A payment that comes back on a day of some months. */
export interface Schedule {
  account: string;
  payee: string;
  /** A positive amount. */
  amount: number;
  /** The day of the month, 1 to 31. */
  day: number;
  /** The months of the payment, 1 to 12. */
  months: number[];
  /** Only in this year: a single payment. */
  year?: number;
}

/** The note of the user on the difference of one category in one month. */
export interface Note {
  account: string;
  /** 1 to 12. */
  month: number;
  text: string;
}

/** The type of an entry of the book. The data have no entry for `pad`, `custom`, `query`, `price` and `commodity`. */
export type EntryType = 'transaction' | 'balance' | 'note' | 'document' | 'open' | 'close';

/** The flag of a transaction: `*` is complete, `!` is open. */
export type EntryFlag = '*' | '!';

/** One account of an entry, and for a transaction or a balance check its amount. */
export interface Posting {
  /** The full Beancount account, for example "Expenses:Wohnen:Miete". Show its short name (F-12). */
  account: string;
  /**
   * A transaction: the units of the posting, with the sign of the book. An asset or an expense
   * that grows is positive. An income is negative. A balance check: the balance that the book
   * must have. Not set for a note, a document, an opened and a closed account.
   */
  amount?: number;
  /** The currency of the amount, for example "EUR", "USD" or "FONDS" (F-6). Set with `amount`. */
  currency?: string;
}

/** One entry of the book: a transaction, a balance check, a note, a document, an opened or a closed account. */
export interface Entry {
  /** The key of the entry in the book. Not empty. */
  id: string;
  /** ISO date "2026-11-18". */
  date: string;
  type: EntryType;
  /** Only for a transaction. */
  flag?: EntryFlag;
  /** The payee of a transaction, else "". */
  payee: string;
  /** The narration of a transaction, the comment of a note, the file name of a document, else "". */
  text: string;
  /** A transaction: each posting. Each other type: exactly one posting with the account of the entry. */
  postings: Posting[];
}

/** An `event` of the book, for example the type "Wohnort" with the description "Graz". */
export interface BookEvent {
  /** ISO date "2026-03-01". */
  date: string;
  type: string;
  description: string;
}

/**
 * The type of an account, from the first part of its name. The data have no Equity account.
 * The account token of the tree has its own names (`AccountType` in tree/accountToken.tsx).
 */
export type BookAccountType = 'assets' | 'liabilities' | 'income' | 'expenses';

/** A number of units in a currency that is not the euro, for example 12 "FONDS" (F-6). */
export interface Units {
  amount: number;
  currency: string;
}

/** One account of the book with its balance at the end of `today`. */
export interface BookAccount {
  /** The full Beancount account, for example "Assets:Bank:Girokonto". Show its short name (F-12). */
  account: string;
  type: BookAccountType;
  /** ISO date of the `open` directive. */
  open: string;
  /** ISO date of the `close` directive, or `null` for an account that is open. */
  close: string | null;
  /**
   * The balance at the end of `today` in euro, with the sign of the book (as a posting). A
   * position in another currency counts at the last price of the book. `null` when a position
   * has no price.
   */
  balance: number | null;
  /** Each position that is not in euro. Empty for an account in euro only. */
  units: Units[];
}

export interface Book {
  year: number;
  /** ISO date of the last booked day. The transactions are complete up to this day. */
  today: string;
  /** The balance of the current account on 1 Jänner of `year`. */
  openingBalance: number;
  /** The overdraft limit of the current account: 0 or a negative amount. */
  overdraftLimit: number;
  categories: Category[];
  transactions: Transaction[];
  schedules: Schedule[];
  notes: Note[];
  /**
   * Each entry of the book, of all years and all accounts, in the order of the dates. On one
   * day, an opened account and a balance check are before the transactions: a balance check
   * tells the balance at the start of its day.
   * `transactions` has the form of the report. `entries` has the data of the book.
   */
  entries: Entry[];
  /** Each event of the book, in the order of the dates. */
  events: BookEvent[];
  /**
   * Each account of the book with an `open` directive, of all years, except Equity, in the order
   * of the account names. The pages build the parents from the parts of the names.
   */
  accounts: BookAccount[];
}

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
