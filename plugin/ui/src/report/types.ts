// Types of the report data (PT-0): one book of a household for one year.
// No EUI component (IM-1). The tool `report_book` gives the book: its Pydantic model is the one
// source of the contract (ADR 0010, layer L2), and src/api/types.gen.ts has the generated types.
// This file gives them the names of the report and keeps the types that the tool does not give.
// The amounts are in euro. The texts of a book are data, not UI text of this package.
import type { ReportBook, ReportCategory, ReportNote, ReportSchedule, ReportTransaction } from '../api/types.gen';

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

/**
 * The book of the page: the result of the tool `report_book` after `bookOfResult()`.
 * `account` is the bank account. The file `local.json` and the demo household do not have it.
 */
export type Book = Omit<ReportBook, 'account' | 'schedules'> & { account?: string; schedules: Schedule[] };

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
