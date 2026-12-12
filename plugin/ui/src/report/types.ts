// Types of the report data (PT-0): one book of a household for one year.
// No EUI component (IM-1). The export of a local book writes the same shape (spec #73, Q6).
// The amounts are in euro. The texts of a book are data, not UI text of this package.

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
