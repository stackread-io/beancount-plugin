// The data layer of the app "Haushaltsbuch" (ADR 0010, layer L5). No EUI component.
// A page reads the book only through this interface and the hook `useBookData`
// (src/data/BookData.tsx). A page has no fetch and no tool name: src/layers.test.ts checks it.
// A result holds data of the book, not the form of a page: the page makes its rows.
// A new page adds a method here, in httpSource.ts and in demoSource.ts.
import type { BookVersion, RuleList, TransactionList } from '../api/types.gen';

export type {
  BookVersion,
  PostingEntry,
  RuleEntry,
  RuleList,
  SkippedRule,
  TransactionEntry,
  TransactionList,
} from '../api/types.gen';
// A method of a source rejects with a `ToolError`. Its kind tells the page which state to show.
export { ToolError, type ToolErrorKind } from '../api/client';

export interface DataSource {
  /** The version of the book and of the built page. The provider calls it each 5 seconds. */
  bookVersion(): Promise<BookVersion>;
  /** The rules of the book: the rules that the book uses and the rules that it skips. */
  rules(): Promise<RuleList>;
  /** All transactions of the book, with the operating currency of the book. */
  transactions(): Promise<TransactionList>;
}
