// A fake DataSource for the unit tests: each answer is a field that a test can change.
import { demoHousehold } from '../demo/haushalt';
import { DEMO_ENDED_SCHEDULE, demoBookInfo, demoSchedules } from '../data/demoSource';
import {
  ToolError,
  type BookInfo,
  type BookVersion,
  type DataSource,
  type PostingEntry,
  type ReportBookAnswer,
  type RuleList,
  type ScheduleList,
  type ToolErrorKind,
  type TransactionEntry,
  type TransactionList,
} from '../data/DataSource';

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

/** The schedules of the demo household, without the single payment that is over. */
export function householdSchedules(): ScheduleList {
  const list = demoSchedules();
  return { ...list, schedules: list.schedules.filter((schedule) => schedule !== DEMO_ENDED_SCHEDULE) };
}

export class FakeSource implements DataSource {
  /** The answer of `bookInfo`, or the kind of its error. The default is the demo book. */
  bookInfoAnswer: BookInfo | ToolErrorKind = demoBookInfo();
  /** The answer of `bookVersion`, or the kind of its error. */
  version: BookVersion | ToolErrorKind = { has_book: true, version: 'v1', build: 'b1' };
  /** The answer of `rules`, or the kind of its error. */
  rulesAnswer: RuleList | ToolErrorKind = ruleList(['BILLA', 'HOFER']);
  /** The answer of `schedules`, or the kind of its error. The default is the 12 schedules of the demo household. */
  schedulesAnswer: ScheduleList | ToolErrorKind = householdSchedules();
  /** The answer of `transactions`, or the kind of its error. */
  transactionsAnswer: TransactionList | ToolErrorKind = transactionList([]);
  /** The answer of `reportBook`, or the kind of its error. The default is the demo household. */
  reportAnswer: ReportBookAnswer | ToolErrorKind = { book: demoHousehold(), isDemo: true };
  calls = { bookInfo: 0, bookVersion: 0, rules: 0, schedules: 0, transactions: 0, reportBook: 0 };

  private static answer<T extends object>(value: T | ToolErrorKind): Promise<T> {
    return typeof value === 'string'
      ? Promise.reject(new ToolError(value, `The fake source gives the error ${value}.`))
      : Promise.resolve(value);
  }

  bookInfo(): Promise<BookInfo> {
    this.calls.bookInfo++;
    return FakeSource.answer(this.bookInfoAnswer);
  }

  bookVersion(): Promise<BookVersion> {
    this.calls.bookVersion++;
    return FakeSource.answer(this.version);
  }

  rules(): Promise<RuleList> {
    this.calls.rules++;
    return FakeSource.answer(this.rulesAnswer);
  }

  schedules(): Promise<ScheduleList> {
    this.calls.schedules++;
    return FakeSource.answer(this.schedulesAnswer);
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
