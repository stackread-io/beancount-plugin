// A fake DataSource for the unit tests: each answer is a field that a test can change.
import { demoHousehold } from '../demo/haushalt';
import { DEMO_ENDED_SCHEDULE, demoBookInfo, demoSchedules } from '../data/demoSource';
import { demoBalances, demoDebts, demoUsualMonth } from '../demo/plan';
import {
  ToolError,
  type AccountBalances,
  type ActivePlan,
  type ActivePlanResult,
  type BookInfo,
  type BookVersion,
  type ClaudeTask,
  type ClaudeTasks,
  type DebtList,
  type DataSource,
  type DeletedDraft,
  type PlanApproval,
  type PlanDraft,
  type PlanDrafts,
  type PostingEntry,
  type ReportBookAnswer,
  type Reverted,
  type RuleList,
  type ScheduleList,
  type ToolErrorKind,
  type TransactionEntry,
  type TransactionList,
  type UsualMonth,
  type WorkingStateVersion,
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

/** The schedules of the demo household, without the single payment that is over. */
export function householdSchedules(): ScheduleList {
  const list = demoSchedules();
  return { ...list, schedules: list.schedules.filter((schedule) => schedule !== DEMO_ENDED_SCHEDULE) };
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
  /** The answer of `workingStateVersion`, or the kind of its error. */
  working: WorkingStateVersion | ToolErrorKind = { has_book: true, version: 'w1' };
  /** The answer of `planDrafts`, or the kind of its error. */
  draftsAnswer: PlanDrafts | ToolErrorKind = { drafts: [] };
  /** The answer of `claudeTasks`, or the kind of its error. `sendMessage` adds its task. */
  tasksAnswer: ClaudeTasks | ToolErrorKind = { tasks: [] };
  /** Set: `sendMessage` fails with this kind of error and stores nothing. */
  sendError: ToolErrorKind | null = null;
  /** Each call of `sendMessage` in its order, also a call that failed. */
  sent: Array<{ text: string; draftId?: string }> = [];
  /** The answers of `usualMonth`, `debts` and `accountBalances`, or the kind of their error. The default is the demo household. */
  usualAnswer: UsualMonth | ToolErrorKind = demoUsualMonth();
  debtsAnswer: DebtList | ToolErrorKind = demoDebts();
  balancesAnswer: AccountBalances | ToolErrorKind = demoBalances();
  /** The answer of `activePlan`, or the kind of its error. `approvePlan` and `revert` change it. */
  activeAnswer: ActivePlanResult | ToolErrorKind = { plan: null, message: 'Kein Plan aktiv.' };
  /** Set: `approvePlan`, `revert` and `deleteDraft` fail with this kind of error and change nothing. */
  writeError: ToolErrorKind | null = null;
  /** Each call of a write of a plan in its order, also a call that failed: "approve e1", "revert c1", "delete e1". */
  writes: string[] = [];
  /** The saving accounts of the last call of `usualMonth`. */
  savingAccounts: string[] = [];
  calls = {
    bookInfo: 0,
    bookVersion: 0,
    workingStateVersion: 0,
    planDrafts: 0,
    claudeTasks: 0,
    usualMonth: 0,
    debts: 0,
    accountBalances: 0,
    rules: 0,
    schedules: 0,
    transactions: 0,
    reportBook: 0,
  };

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

  claudeTasks(): Promise<ClaudeTasks> {
    this.calls.claudeTasks++;
    return FakeSource.answer(this.tasksAnswer);
  }

  /**
   * As the tool: the draft gets the message and the state "wartet", a message without a draft
   * makes the draft "neu-<n>", and the version of the working state changes.
   */
  sendMessage(text: string, draftId?: string): Promise<ClaudeTask> {
    this.sent.push({ text, draftId });
    if (this.sendError) return FakeSource.answer<ClaudeTask>(this.sendError);
    const drafts = typeof this.draftsAnswer === 'string' ? [] : this.draftsAnswer.drafts;
    const old = drafts.find((item) => item.id === draftId);
    const time = new Date(2026, 11, 13, 12, this.sent.length % 60).toISOString();
    const draft: PlanDraft = {
      ...(old ?? { id: `neu-${this.sent.length}`, name: text.slice(0, 28), proposal: null }),
      state: 'wartet',
      messages: [...(old?.messages ?? []), { author: 'du', time, text, answers: null }],
    };
    const task: ClaudeTask = {
      id: `t-${this.sent.length}`,
      kind: 'plan',
      draft_id: draft.id,
      text,
      message_index: draft.messages.length - 1,
      state: 'wartet',
      time,
      prompt: `Bearbeite die Nachricht zum Entwurf „${draft.name}“ & mehr?`,
    };
    const tasks = typeof this.tasksAnswer === 'string' ? [] : this.tasksAnswer.tasks;
    this.tasksAnswer = { tasks: [...tasks, task] };
    this.setDrafts([...drafts.filter((item) => item !== old), draft], `after-${task.id}`);
    return Promise.resolve(task);
  }

  activePlan(): Promise<ActivePlanResult> {
    return FakeSource.answer(this.activeAnswer);
  }

  private drafts(): PlanDraft[] {
    return typeof this.draftsAnswer === 'string' ? [] : this.draftsAnswer.drafts;
  }

  /** As the tool: the proposal of the draft becomes the active plan, and the draft is gone. */
  approvePlan(draftId: string): Promise<PlanApproval> {
    this.writes.push(`approve ${draftId}`);
    if (this.writeError) return FakeSource.answer<PlanApproval>(this.writeError);
    const draft = this.drafts().find((item) => item.id === draftId);
    if (!draft?.proposal) return FakeSource.answer<PlanApproval>('tool');
    const commit = `c${this.writes.length}`;
    const plan: ActivePlan = { ...draft.proposal, name: draft.name, approved: '2026-12-13', currency: 'EUR', commit };
    this.activeAnswer = { plan, message: `Aktiver Plan: „${draft.name}“.` };
    this.setDrafts(this.drafts().filter((item) => item !== draft), `after-${commit}`);
    this.setVersion(`book-${commit}`);
    return Promise.resolve({
      written: true,
      message: 'Plan freigegeben.',
      preview_id: null,
      draft_id: draft.id,
      name: draft.name,
      first_month: plan.first_month,
      last_month: plan.goal_month,
      goal_month: plan.goal_month,
      categories: 1,
      accounts: 0,
      months: 1,
      replaces: null,
      commit,
    });
  }

  /** As the tool: a revert of the commit of the active plan leaves the book without a plan. */
  revert(commit: string): Promise<Reverted> {
    this.writes.push(`revert ${commit}`);
    if (this.writeError) return FakeSource.answer<Reverted>(this.writeError);
    if (typeof this.activeAnswer !== 'string' && this.activeAnswer.plan?.commit === commit) {
      this.activeAnswer = { plan: null, message: 'Kein Plan aktiv.' };
    }
    this.setVersion(`book-undo-${commit}`);
    return Promise.resolve({ reverted: commit, commit: `undo-${commit}`, message: `Reverted ${commit}` });
  }

  /** As the tool: the draft is gone, and the book does not change. */
  deleteDraft(draftId: string): Promise<DeletedDraft> {
    this.writes.push(`delete ${draftId}`);
    if (this.writeError) return FakeSource.answer<DeletedDraft>(this.writeError);
    const draft = this.drafts().find((item) => item.id === draftId);
    if (!draft) return FakeSource.answer<DeletedDraft>('tool');
    this.setDrafts(this.drafts().filter((item) => item !== draft), `after-delete-${draftId}`);
    return Promise.resolve({ id: draft.id, name: draft.name, result: `Entwurf „${draft.name}“ gelöscht.` });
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

/**
 * A fake source whose `reportBook` gives the newest book of `data`, or never answers for
 * "pending". The pages that read the report data (src/konten/) use it in their tests.
 */
export function reportSource(data: ReportData | 'pending'): FakeSource {
  const source = new FakeSource();
  if (data === 'pending') {
    source.reportBook = () => {
      source.calls.reportBook++;
      return new Promise<ReportBookAnswer>(() => undefined);
    };
    return source;
  }
  const book = [...data.books].sort((a, b) => b.year - a.year)[0];
  source.reportAnswer = data.loadError ? { book, isDemo: data.isDemo, loadError: data.loadError } : { book, isDemo: data.isDemo };
  return source;
}
