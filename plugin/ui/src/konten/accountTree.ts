// The chart of accounts of the page "Kontenplan" (PT-17): pure functions from the list `accounts`
// and the entries of the book to a tree of 2 groups, with the amount of each row and the amounts
// of the entries of a selected row. No EUI component (IM-1).
// Rules: spec #133 Q2 and Q19 (the group "Konten" with a sum, the group "Kategorien" without a
// sum, "Einnahmen" and "Ausgaben" with sums, Equity hidden), Q10 (closed accounts hidden at first,
// an account with a balance always shows; "Saldo" is the value in euro of the data, the units in a
// second line), F-3 (the amounts of a category are positive; the amounts of an account have the
// sign of the money that moves), F-6 (no conversion: only an amount in euro counts), F-12 (short
// name), PG-8 (a sum only where it has a meaning), PG-23 (`null`: an empty amount cell).
// Ticket #173: the sums of the categories are the sums of the period of the page (FL-8); the
// balance of an account stays the balance of the last booked day. `balanceAtMonthEnd()` and
// `categoryMonthAmount()` give the values of the line chart (PT-12).
import type { IsoMonth, Period } from '../budget/model';
import { BOOK_CURRENCY } from '../format';
import { isAccountOrBelow, shortName } from '../report/entries';
import type { BookAccount, BookAccountType, Category, Entry, Units } from '../report/types';
import type { AccountType } from '../tree/accountToken';

/** The id of the group of the accounts of assets and liabilities. It is also its name. */
export const ACCOUNTS_GROUP = 'Konten';
/** The id of the group of the categories of income and expenses. It is also its name. */
export const CATEGORIES_GROUP = 'Kategorien';

/** The name of the first level of a category type (Q19): "Income" is "Einnahmen". */
const CATEGORY_ROOT_NAME: Partial<Record<BookAccountType, string>> = { income: 'Einnahmen', expenses: 'Ausgaben' };

/** The type of the token of each account type. */
const TOKEN_TYPE: Record<BookAccountType, AccountType> = {
  assets: 'asset',
  liabilities: 'liability',
  income: 'income',
  expenses: 'expense',
};

/** One row of the chart of accounts. */
export interface AccountNode {
  /** The full account ("Assets:Bank:Giro"), or the id of a group ("Konten"). */
  id: string;
  /** The short name (F-12). */
  name: string;
  /** `true` for the 2 groups "Konten" and "Kategorien". */
  isGroup: boolean;
  /** `true` for a category (income, expenses) and for the group "Kategorien". */
  isCategory: boolean;
  /** The type of the token. Not set for a group. */
  tokenType?: AccountType;
  /**
   * An account: its balance in euro and the balances of the accounts below it, with the sign of
   * the book. A category: the sum of the period, positive for the usual direction (F-3).
   * `null`: no amount (the group "Kategorien", or a position without a price).
   */
  amount: number | null;
  /** The positions that are not in euro, of the row and of the rows below it. */
  units: Units[];
  /**
   * PROTOTYPE (spec #456): the balance in euro at the end of each month, of the row and of the rows
   * below it. `null`: not known (a position without a price). Not set: the data have no such field.
   */
  monthEnds?: Map<string, number | null>;
  /** `true`: the book has a `close` directive for this account. */
  closed: boolean;
  /** `true`: the book has an `open` directive for this account. `false` for a part of a name and for a group. */
  hasAccount: boolean;
  /** The accounts whose entries belong to the row: the row itself, or the first levels of a group. */
  scope: string[];
  children: AccountNode[];
}

const toCents = (value: number): number => Math.round(value * 100) / 100 + 0;

/**
 * The sum of the postings in euro of the transactions below one of the accounts of `scope`, for
 * the transactions that `inRange` accepts by their date.
 */
function postingSum(entries: readonly Entry[], scope: readonly string[], inRange: (date: string) => boolean): number {
  let total = 0;
  for (const entry of entries) {
    if (entry.type !== 'transaction' || !inRange(entry.date)) continue;
    for (const posting of entry.postings) {
      if ((posting.currency ?? BOOK_CURRENCY) !== BOOK_CURRENCY || posting.amount === undefined) continue;
      if (scope.some((account) => isAccountOrBelow(posting.account, account))) total += posting.amount;
    }
  }
  return total;
}

/** The last day of a month: "2026-02" gives "2026-02-28". */
export function lastDayOfMonth(month: IsoMonth): string {
  const day = new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 0)).getUTCDate();
  return `${month}-${String(day).padStart(2, '0')}`;
}

/** The period "Dieses Jahr" of a book: Jänner up to the month of the last booked day (FL-8). */
export function runningYear(today: string): Period {
  return { from: `${today.slice(0, 4)}-01`, to: today.slice(0, 7) };
}

/** True for a date in a month of the period, up to `today`. */
const inPeriod = (period: Period, today: string) => (date: string) =>
  date.slice(0, 7) >= period.from && date.slice(0, 7) <= period.to && date <= today;

/** The positions of several rows, one for each currency, without a position of 0. */
function addUnits(lists: Units[][]): Units[] {
  const sums = new Map<string, number>();
  for (const units of lists) for (const unit of units) sums.set(unit.currency, (sums.get(unit.currency) ?? 0) + unit.amount);
  return [...sums]
    .filter(([, amount]) => Math.round(amount * 1e6) !== 0)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([currency, amount]) => ({ amount: Math.round(amount * 1e6) / 1e6, currency }));
}

/**
 * PROTOTYPE (spec #456): the sum of the month-end balances of several rows. A row without a month
 * (before its `open`) counts 0. `null` in one row makes the month `null`. `undefined`: one row has
 * no data.
 */
function addMonthEnds(lists: Array<Map<string, number | null> | undefined>): Map<string, number | null> | undefined {
  if (lists.some((list) => list === undefined)) return undefined;
  const sums = new Map<string, number | null>();
  for (const list of lists) {
    for (const month of list!.keys()) if (!sums.has(month)) sums.set(month, 0);
  }
  for (const [month] of sums) {
    let total: number | null = 0;
    for (const list of lists) {
      const value = list!.has(month) ? list!.get(month)! : 0;
      total = total === null || value === null ? null : total + value;
    }
    sums.set(month, total === null ? null : toCents(total));
  }
  return sums;
}

interface PathNode {
  path: string;
  type: BookAccountType;
  account?: BookAccount;
  children: Map<string, PathNode>;
}

/** The accounts as a tree of their names. A part of a name without an account is a parent row. */
function pathTree(accounts: readonly BookAccount[]): Map<string, PathNode> {
  const roots = new Map<string, PathNode>();
  // The order of the account names, also when the data have another order.
  for (const account of [...accounts].sort((a, b) => (a.account < b.account ? -1 : a.account > b.account ? 1 : 0))) {
    const parts = account.account.split(':');
    let level = roots;
    let node: PathNode | undefined;
    parts.forEach((_part, index) => {
      const path = parts.slice(0, index + 1).join(':');
      node = level.get(path);
      if (!node) {
        node = { path, type: account.type, children: new Map() };
        level.set(path, node);
      }
      level = node.children;
    });
    node!.account = account;
  }
  return roots;
}

export interface AccountTreeInput {
  accounts: readonly BookAccount[];
  entries: readonly Entry[];
  categories?: readonly Category[];
  /** The ISO date of the last booked day: the date of the balances. */
  today: string;
  /** The period of the sums of the categories. Default: "Dieses Jahr" (`runningYear(today)`). */
  period?: Period;
}

/**
 * The 2 groups of the chart of accounts (Q2, Q19). "Konten": the accounts of assets, then of
 * liabilities, below their first level, with the sum of the balances. "Kategorien": "Einnahmen"
 * and "Ausgaben", each with the sum of the period; the group has no sum. A group without a
 * row is not in the result. The rows of one level are in the order of the account names.
 */
export function accountTree({ accounts, entries, categories = [], today, period = runningYear(today) }: AccountTreeInput): AccountNode[] {
  const inRange = inPeriod(period, today);
  const toNode = (path: PathNode): AccountNode => {
    const children = [...path.children.values()].map(toNode);
    const isCategory = path.type === 'income' || path.type === 'expenses';
    const ownUnits = path.account?.units ?? [];
    let amount: number | null;
    if (isCategory) {
      const sum = postingSum(entries, [path.path], inRange);
      amount = toCents(path.type === 'income' ? -sum : sum);
    } else {
      // An unknown balance makes the sum unknown: a sum without it would be wrong.
      const own = path.account ? path.account.balance : 0;
      const parts = [own, ...children.map((child) => child.amount)];
      amount = parts.some((part) => part === null) ? null : toCents(parts.reduce<number>((total, part) => total + (part ?? 0), 0));
    }
    const isRoot = !path.path.includes(':');
    const name = isRoot && CATEGORY_ROOT_NAME[path.type]
      ? CATEGORY_ROOT_NAME[path.type]!
      : isCategory
        ? shortName(path.path, categories)
        : shortName(path.path);
    return {
      id: path.path,
      name,
      isGroup: false,
      isCategory,
      tokenType: TOKEN_TYPE[path.type],
      amount,
      units: addUnits([ownUnits, ...children.map((child) => child.units)]),
      monthEnds: isCategory
        ? undefined
        : addMonthEnds([
            ...(path.account ? [path.account.monthEnds && new Map(path.account.monthEnds.map((item) => [item.month, item.balance]))] : []),
            ...children.map((child) => child.monthEnds),
          ]),
      closed: path.account?.close != null,
      hasAccount: path.account !== undefined,
      scope: [path.path],
      children,
    };
  };

  const roots = [...pathTree(accounts).values()];
  const ofType = (...types: BookAccountType[]) =>
    types.flatMap((type) => roots.filter((root) => root.type === type)).map(toNode);
  // The first level of assets and liabilities has no row: its children are the rows of "Konten".
  const accountRoots = ofType('assets', 'liabilities');
  const accountRows = accountRoots.flatMap((root) => root.children);
  const categoryRows = ofType('income', 'expenses');

  const groups: AccountNode[] = [];
  if (accountRows.length > 0) {
    const amounts = accountRoots.map((root) => root.amount);
    groups.push({
      id: ACCOUNTS_GROUP,
      name: ACCOUNTS_GROUP,
      isGroup: true,
      isCategory: false,
      amount: amounts.some((amount) => amount === null) ? null : toCents(amounts.reduce<number>((total, amount) => total + (amount ?? 0), 0)),
      units: addUnits(accountRoots.map((root) => root.units)),
      monthEnds: addMonthEnds(accountRoots.map((root) => root.monthEnds)),
      closed: false,
      hasAccount: false,
      scope: accountRoots.map((root) => root.id),
      children: accountRows,
    });
  }
  if (categoryRows.length > 0) {
    groups.push({
      id: CATEGORIES_GROUP,
      name: CATEGORIES_GROUP,
      isGroup: true,
      isCategory: true,
      // Q19: a sum of income and expenses has no meaning (PG-8).
      amount: null,
      units: [],
      closed: false,
      hasAccount: false,
      scope: categoryRows.map((row) => row.id),
      children: categoryRows,
    });
  }
  return groups;
}

/** The row with the id `id`, or `undefined`. */
export function findNode(nodes: readonly AccountNode[], id: string): AccountNode | undefined {
  for (const node of nodes) {
    if (node.id === id) return node;
    const found = findNode(node.children, id);
    if (found) return found;
  }
  return undefined;
}

/** `true`: a closed account shows also without the filter (Q10). */
function hasBalance(node: AccountNode): boolean {
  return (node.amount !== null && node.amount !== 0) || node.units.length > 0;
}

/**
 * The rows that show. A closed account without a balance shows only with `showClosed`, or when it
 * is the row `keepId` or above it (Q10). A row without an account of its own (a group, or a part
 * of the names) shows only while a row below it shows.
 */
export function shownTree(nodes: readonly AccountNode[], showClosed: boolean, keepId?: string): AccountNode[] {
  return nodes.flatMap((node) => {
    const children = shownTree(node.children, showClosed, keepId);
    const kept = keepId !== undefined && isAccountOrBelow(keepId, node.id);
    if (node.closed && !showClosed && !hasBalance(node) && !kept && children.length === 0) return [];
    if (!node.hasAccount && node.children.length > 0 && children.length === 0) return [];
    return [{ ...node, children }];
  });
}

/** The number of rows below the groups: the count line (TB-2). */
export function countRows(nodes: readonly AccountNode[], isGroupLevel = true): number {
  return nodes.reduce((count, node) => count + (isGroupLevel ? 0 : 1) + countRows(node.children, false), 0);
}

/** `true` when the tree has a closed account. */
export function hasClosed(nodes: readonly AccountNode[]): boolean {
  return nodes.some((node) => node.closed || hasClosed(node.children));
}

/** The entries of a row: each entry with a posting of an account of its scope, or below it. */
export function entriesOfNode(entries: readonly Entry[], node: AccountNode): Entry[] {
  return entries.filter((entry) =>
    entry.postings.some((posting) => node.scope.some((account) => isAccountOrBelow(posting.account, account))),
  );
}

/**
 * The amount of a transaction in the entries of a row, or `undefined` for the amount of the
 * journal (`transactionAmount`).
 * - A row of an account: the change of the row in euro. Money that leaves is negative (F-3).
 * - A row of a category: the amount of the row in euro, positive for the usual direction (F-3).
 * - A group: `undefined`. The group mixes the accounts, so the amount of the journal fits.
 * `null`: the transaction has no posting in euro in the row (F-6, PG-23).
 */
export function amountInNode(entry: Entry, node: AccountNode): number | null | undefined {
  if (node.isGroup) return undefined;
  if (entry.type !== 'transaction') return null;
  const postings = entry.postings.filter(
    (posting) =>
      (posting.currency ?? BOOK_CURRENCY) === BOOK_CURRENCY &&
      posting.amount !== undefined &&
      node.scope.some((account) => isAccountOrBelow(posting.account, account)),
  );
  if (postings.length === 0) return null;
  const sum = postings.reduce((total, posting) => total + (posting.amount ?? 0), 0);
  return toCents(node.tokenType === 'income' ? -sum : sum);
}

/**
 * The balance of a row of an account at the end of a month: the balance of the last booked day
 * (`node.amount`) minus the postings in euro after the end of the month (F-3, F-6). A month that
 * ends after `today` gives the balance of `today`. `null`: the balance is not known, also for a
 * row with units or with a later posting in another currency: the price of an earlier month is
 * not in the data.
 */
export function balanceAtMonthEnd(node: AccountNode, entries: readonly Entry[], today: string, month: IsoMonth): number | null {
  if (node.amount === null) return null;
  const end = lastDayOfMonth(month);
  if (end >= today) return node.amount;
  // PROTOTYPE (spec #456): the data give the balance of each month end, with the positions at
  // the price of that month end and with each `pad`.
  if (node.monthEnds) return node.monthEnds.has(month) ? node.monthEnds.get(month)! : 0;
  if (node.units.length > 0) return null;
  const later = (date: string) => date > end && date <= today;
  const otherCurrency = entries.some(
    (entry) =>
      later(entry.date) &&
      entry.postings.some(
        (posting) =>
          (posting.currency ?? BOOK_CURRENCY) !== BOOK_CURRENCY && node.scope.some((account) => isAccountOrBelow(posting.account, account)),
      ),
  );
  if (otherCurrency) return null;
  return toCents(node.amount - postingSum(entries, node.scope, later));
}

/**
 * The amount of a row of a category in a month: the sum of its postings in euro, positive for the
 * usual direction (F-3), up to `today`.
 */
export function categoryMonthAmount(node: AccountNode, entries: readonly Entry[], today: string, month: IsoMonth): number {
  const sum = postingSum(entries, node.scope, inPeriod({ from: month, to: month }, today));
  return toCents(node.tokenType === 'income' ? -sum : sum);
}
