// A fake DataSource for the unit tests: each answer is a field that a test can change.
import { demoHousehold } from '../demo/haushalt';
import { demoBalances, demoDebts, demoUsualMonth } from '../demo/plan';
import {
  ToolError,
  type AccountBalances,
  type BookVersion,
  type DebtList,
  type DataSource,
  type PlanDraft,
  type PlanDrafts,
  type PostingEntry,
  type ReportBookAnswer,
  type RuleList,
  type ToolErrorKind,
  type TransactionEntry,
  type TransactionList,
  type UsualMonth,
  type WorkingStateVersion,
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

let nextMessage = 0;

/** One draft of a plan with one message of the end user, with the given changes. */
export function planDraft(changes: Partial<PlanDraft> = {}): PlanDraft {
  const text = 'Ich will in 2 Jahren schuldenfrei sein.';
  // Each message is one minute later than the message before it, in the time zone of the test.
  const time = new Date(2026, 11, 13, 9, nextMessage++ % 60).toISOString();
  return {
    id: 'e1',
    name: 'Schuldenfrei in 2 Jahren',
    state: 'wartet',
    messages: [{ author: 'du', time, text, answers: null }],
    proposal: null,
    ...changes,
  };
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
  /** The answer of `workingStateVersion`, or the kind of its error. */
  working: WorkingStateVersion | ToolErrorKind = { has_book: true, version: 'w1' };
  /** The answer of `planDrafts`, or the kind of its error. */
  draftsAnswer: PlanDrafts | ToolErrorKind = { drafts: [] };
  /** The answers of `usualMonth`, `debts` and `accountBalances`, or the kind of their error. The default is the demo household. */
  usualAnswer: UsualMonth | ToolErrorKind = demoUsualMonth();
  debtsAnswer: DebtList | ToolErrorKind = demoDebts();
  balancesAnswer: AccountBalances | ToolErrorKind = demoBalances();
  /** The saving accounts of the last call of `usualMonth`. */
  savingAccounts: string[] = [];
  calls = {
    bookVersion: 0,
    workingStateVersion: 0,
    planDrafts: 0,
    usualMonth: 0,
    debts: 0,
    accountBalances: 0,
    rules: 0,
    transactions: 0,
    reportBook: 0,
  };

  private static answer<T extends object>(value: T | ToolErrorKind): Promise<T> {
    return typeof value === 'string'
      ? Promise.reject(new ToolError(value, `The fake source gives the error ${value}.`))
      : Promise.resolve(value);
  }

  bookVersion(): Promise<BookVersion> {
    this.calls.bookVersion++;
    return FakeSource.answer(this.version);
  }

  workingStateVersion(): Promise<WorkingStateVersion> {
    this.calls.workingStateVersion++;
    return FakeSource.answer(this.working);
  }

  planDrafts(): Promise<PlanDrafts> {
    this.calls.planDrafts++;
    return FakeSource.answer(this.draftsAnswer);
  }

  usualMonth(savingAccounts: string[]): Promise<UsualMonth> {
    this.calls.usualMonth++;
    this.savingAccounts = savingAccounts;
    return FakeSource.answer(this.usualAnswer);
  }

  debts(): Promise<DebtList> {
    this.calls.debts++;
    return FakeSource.answer(this.debtsAnswer);
  }

  accountBalances(): Promise<AccountBalances> {
    this.calls.accountBalances++;
    return FakeSource.answer(this.balancesAnswer);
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

  /** Set the drafts and the version of the working state: a change of a draft. */
  setDrafts(drafts: PlanDraft[], version: string): void {
    this.draftsAnswer = { drafts };
    this.working = { has_book: true, version };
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
