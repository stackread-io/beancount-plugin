// A fake DataSource for the unit tests: each answer is a field that a test can change.
import { demoHousehold } from '../demo/haushalt';
import {
  ToolError,
  type BookVersion,
  type DataSource,
  type PostingEntry,
  type ReportBookAnswer,
  type RuleList,
  type ToolErrorKind,
  type TransactionEntry,
  type TransactionList,
} from '../data/DataSource';
import type { ReportData } from '../report/types';

export function ruleList(patterns: string[], skipped: RuleList['skipped'] = []): RuleList {
  return {
    rules_file: { exists: true, included: true },
    rules: patterns.map((pattern, index) => ({
      kind: 'payee',
      pattern,
      account: 'Expenses:Lebensmittel',
      date: '2026-01-01',
      where: `rules.beancount:${index + 1}`,
    })),
    problems: skipped.map((rule) => `Rule at ${rule.where} skipped.`),
    skipped,
  };
}

/** One posting in EUR, or in `currency`. The amount goes to the decimal string of the tool: -64.37 → "-64.37". */
export function posting(account: string, amount: number, currency = 'EUR'): PostingEntry {
  return { account, amount: amount.toFixed(2), currency };
}

let nextTransaction = 1;

/** One transaction: a payment of 10,00 € for food from the bank account, with the given changes. */
export function transaction(changes: Partial<TransactionEntry> = {}): TransactionEntry {
  const n = nextTransaction++;
  return {
    id: `t${n}`,
    date: '2026-12-01',
    flag: '*',
    payee: 'Supermarkt Nord',
    narration: '',
    tags: [],
    where: `main.beancount:${n * 4}`,
    postings: [posting('Expenses:Lebensmittel', 10), posting('Assets:Bank:Giro', -10)],
    ...changes,
  };
}

export function transactionList(transactions: TransactionEntry[], operating_currency = 'EUR'): TransactionList {
  return { operating_currency, transactions };
}

export class FakeSource implements DataSource {
  /** The answer of `bookVersion`, or the kind of its error. */
  version: BookVersion | ToolErrorKind = { has_book: true, version: 'v1', build: 'b1' };
  /** The answer of `rules`, or the kind of its error. */
  rulesAnswer: RuleList | ToolErrorKind = ruleList(['BILLA', 'HOFER']);
  /** The answer of `transactions`, or the kind of its error. */
  transactionsAnswer: TransactionList | ToolErrorKind = transactionList([]);
  /** The answer of `reportBook`, or the kind of its error. The default is the demo household. */
  reportAnswer: ReportBookAnswer | ToolErrorKind = { book: demoHousehold(), isDemo: true };
  calls = { bookVersion: 0, rules: 0, transactions: 0, reportBook: 0 };

  private static answer<T extends object>(value: T | ToolErrorKind): Promise<T> {
    return typeof value === 'string'
      ? Promise.reject(new ToolError(value, `The fake source gives the error ${value}.`))
      : Promise.resolve(value);
  }

  bookVersion(): Promise<BookVersion> {
    this.calls.bookVersion++;
    return FakeSource.answer(this.version);
  }

  rules(): Promise<RuleList> {
    this.calls.rules++;
    return FakeSource.answer(this.rulesAnswer);
  }

  transactions(): Promise<TransactionList> {
    this.calls.transactions++;
    return FakeSource.answer(this.transactionsAnswer);
  }

  reportBook(): Promise<ReportBookAnswer> {
    this.calls.reportBook++;
    return FakeSource.answer(this.reportAnswer);
  }

  /** Set the version of the book: a change of the book. */
  setVersion(version: string, build = 'b1'): void {
    this.version = { has_book: true, version, build };
  }
}

/** Make the tab visible or hidden, and tell the page. */
export function setTabVisible(visible: boolean): void {
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => (visible ? 'visible' : 'hidden') });
  document.dispatchEvent(new Event('visibilitychange'));
}

/**
 * A fake source whose `reportBook` gives the newest book of `data`, or never answers for
 * "pending". The pages that read the report data (src/konten/) use it in their tests.
 */
export function reportSource(data: ReportData | 'pending'): FakeSource {
  const source = new FakeSource();
  if (data === 'pending') {
    source.reportBook = () => new Promise<ReportBookAnswer>(() => undefined);
    return source;
  }
  const book = [...data.books].sort((a, b) => b.year - a.year)[0];
  source.reportAnswer = data.loadError ? { book, isDemo: data.isDemo, loadError: data.loadError } : { book, isDemo: data.isDemo };
  return source;
}
