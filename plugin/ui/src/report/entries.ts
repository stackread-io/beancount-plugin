// Pure functions on the entries of a book (PT-0): the entries of an account, the entries of a
// period, the short name of an account. No EUI component (IM-1). The pages of the section
// "Konten" share them (V-11).
import type { Category, Entry } from './types';

/** `true` for the account itself and for each account below it: "Expenses:Wohnen:Miete" is below "Expenses:Wohnen". */
export function isAccountOrBelow(account: string, parent: string): boolean {
  return account === parent || account.startsWith(`${parent}:`);
}

/**
 * The entries of an account and of the accounts below it, in the order of the list. An entry is
 * in the result once, also when two of its postings are below the account.
 */
export function entriesOfAccount(entries: readonly Entry[], account: string): Entry[] {
  return entries.filter((entry) => entry.postings.some((posting) => isAccountOrBelow(posting.account, account)));
}

/**
 * The entries of a period of whole months, in the order of the list. `from` and `to` are months
 * in the form "2026-01", as the hash of a page has them. Both months are in the period.
 * A period with `from` after `to` has no entry.
 */
export function entriesOfPeriod(entries: readonly Entry[], from: string, to: string): Entry[] {
  return entries.filter((entry) => {
    const month = entry.date.slice(0, 7);
    return month >= from && month <= to;
  });
}

/**
 * The short name of an account (F-12): the label of its category if the book has one, else the
 * last part of the account. "Expenses:Wohnen:Miete" gives "Miete". Show the full account only in
 * a tooltip or a detail view.
 */
export function shortName(account: string, categories: readonly Category[] = []): string {
  const label = categories.find((category) => category.account === account)?.label;
  return label || account.slice(account.lastIndexOf(':') + 1);
}
