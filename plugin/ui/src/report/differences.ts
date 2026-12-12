// Model of the tab "Unterschiede" (PT-0): the differences to the budget of the complete months.
// No EUI component (IM-1). The terms are the terms of report/model.ts and of the glossary.
// A difference is in the list when its month is before the running month and
// - the difference is large: at least 50 € and at least 15 % of the budget of the month, or
// - the month of the category has a note.
// A category without a budget in the whole year has no large difference: only a note lists it.
// The list has the expenses only: its words are "Ausgegeben" and "Ausgaben" (glossary).
// The model does not round to whole euros: format.ts does (F-5).
import { categoryRows } from './model';
import type { Book, Transaction } from './types';

/** A large difference has this amount in euro at minimum. */
export const LARGE_AMOUNT = 50;
/** A large difference has this share of the budget of the month at minimum. */
export const LARGE_SHARE = 0.15;
/** The value of `noteStatus` for a difference without a note. */
export const NOTE_MISSING = 'notiz-fehlt';

export interface Difference {
  /** The key of the difference: the account and the month, for example "Expenses:Lebensmittel-10". */
  id: string;
  account: string;
  /** The short name of the category (F-12). */
  label: string;
  /** 1 to 12. */
  month: number;
  /** The month as an ISO month, for example "2026-10". */
  monthKey: string;
  budget: number;
  spent: number;
  /** Spent minus budget. Positive: over the budget. */
  difference: number;
  /** The size of the difference without its sign. The list sorts by it, the largest first. */
  size: number;
  /** The note of the user, or `null`. */
  note: string | null;
  /** The note, or `NOTE_MISSING`: the value of the status column "Notiz". */
  noteStatus: string;
}

/** `true` for a difference of at least 50 € and at least 15 % of the budget. */
export function isLargeDifference(difference: number, budget: number): boolean {
  const size = Math.abs(difference);
  return size >= LARGE_AMOUNT && size >= LARGE_SHARE * budget;
}

const pad = (value: number): string => String(value).padStart(2, '0');

/** The differences to the budget of the months before the running month, the largest first. */
export function differences(book: Book): Difference[] {
  const result: Difference[] = [];
  for (const row of categoryRows(book, 'expense')) {
    const { account, label } = row.category;
    for (const cell of row.months) {
      if (cell.state !== 'past') continue;
      const notes = book.notes
        .filter((item) => item.account === account && item.month === cell.month && item.text.trim() !== '')
        .map((item) => item.text.trim());
      const note = notes.length > 0 ? notes.join(' ') : null;
      const isLarge = row.budget > 0 && isLargeDifference(cell.difference, cell.budget);
      if (!isLarge && note === null) continue;
      result.push({
        id: `${account}-${pad(cell.month)}`,
        account,
        label,
        month: cell.month,
        monthKey: `${book.year}-${pad(cell.month)}`,
        budget: cell.budget,
        spent: cell.spent,
        difference: cell.difference,
        size: Math.abs(cell.difference),
        note,
        noteStatus: note ?? NOTE_MISSING,
      });
    }
  }
  // A stable sort: differences of the same size keep the order of the book and of the months.
  return result.sort((a, b) => b.size - a.size);
}

/** The booked transactions of one category in one month of the year of the book, by date. */
export function monthTransactions(book: Book, account: string, month: number): Transaction[] {
  const prefix = `${book.year}-${pad(month)}-`;
  return book.transactions
    .filter((item) => item.account === account && item.date.startsWith(prefix) && item.date <= book.today)
    .sort((a, b) => a.date.localeCompare(b.date));
}

/** The last complete month of the year of the book, 1 to 12, or `null` when no month is complete. */
export function lastCompleteMonth(book: Book): number | null {
  const todayYear = Number(book.today.slice(0, 4));
  if (todayYear > book.year) return 12;
  if (todayYear < book.year) return null;
  const month = Number(book.today.slice(5, 7));
  return month > 1 ? month - 1 : null;
}
