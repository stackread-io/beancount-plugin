// The data layer of the app "Haushaltsbuch" (ADR 0011, layer L5). No EUI component.
// A page reads the book only through this interface and the hook `useBookData`
// (src/data/BookData.tsx). A page has no fetch and no tool name: src/layers.test.ts checks it.
// A result holds data of the book, not the form of a page: the page makes its rows.
// A new page adds a method here, in httpSource.ts and in demoSource.ts.
import type { BookInfo, BookVersion, RuleList, ScheduleList, TransactionList } from '../api/types.gen';
import type { Book, LoadError } from '../report/types';

export type {
  BookInfo,
  BookVersion,
  PostingEntry,
  RuleEntry,
  RuleList,
  ScheduleEntry,
  ScheduleList,
  SkippedRule,
  TransactionEntry,
  TransactionList,
} from '../api/types.gen';
// A method of a source rejects with a `ToolError`. Its kind tells the page which state to show.
export { ToolError, type ToolErrorKind } from '../api/client';

/** The answer of `reportBook`: the book of the report and where it comes from. */
export interface ReportBookAnswer {
  /** One year of one bank account of the book. */
  book: Book;
  /** `true` for the bundled demo household, not a book of the user. */
  isDemo: boolean;
  /** Only the demo source: `local.json` exists and cannot be read. `book` is the demo household. */
  loadError?: LoadError;
}

export interface DataSource {
  /** The facts of the book and the name of the user (page "Allgemein" and the header). */
  bookInfo(): Promise<BookInfo>;
  /** The version of the book and of the built page. The provider calls it each 5 seconds. */
  bookVersion(): Promise<BookVersion>;
  /** The rules of the book: the rules that the book uses and the rules that it skips. */
  rules(): Promise<RuleList>;
  /**
   * The schedules of the book, with the last booked day and the transactions of their accounts
   * (page "Daueraufträge").
   */
  schedules(): Promise<ScheduleList>;
  /** All transactions of the book, with the operating currency of the book. */
  transactions(): Promise<TransactionList>;
  /** The book of the report: the newest year of the bank account with the most transactions. */
  reportBook(): Promise<ReportBookAnswer>;
}
