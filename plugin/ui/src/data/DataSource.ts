// The data layer of the app "Haushaltsbuch" (ADR 0011, layer L5). No EUI component.
// A page reads the book only through this interface and the hook `useBookData`
// (src/data/BookData.tsx). A page has no fetch and no tool name: src/layers.test.ts checks it.
// A result holds data of the book, not the form of a page: the page makes its rows.
// A new page adds a method here, in httpSource.ts and in demoSource.ts.
// A method that writes goes through the hook `useBookWrite` (src/data/BookData.tsx).
import type {
  AccountBalances,
  ActivePlanResult,
  BookInfo,
  BookVersion,
  ClaudeTask,
  ClaudeTasks,
  DebtList,
  DeletedDraft,
  PlanApproval,
  PlanDrafts,
  Reverted,
  RuleList,
  ScheduleList,
  TransactionList,
  UsualMonth,
  WorkingStateVersion,
} from '../api/types.gen';
import type { Book, LoadError } from '../report/types';

export type {
  AccountBalance,
  AccountBalances,
  ActivePlan,
  ActivePlanResult,
  BookInfo,
  BookVersion,
  ClaudeTask,
  ClaudeTasks,
  // A category of the usual month. The model of the tool has the name `Category`.
  Category as UsualCategory,
  DebtList,
  DebtPath,
  DebtRow,
  DeletedDraft,
  // A message of the chat of a draft. The model of the tool has the name `Message`.
  Message as PlanMessage,
  PlanApproval,
  PlanDraft,
  PlanDrafts,
  PostingEntry,
  // The proposal of a draft. The model of the tool has the name `Proposal`.
  Proposal as PlanProposal,
  Reverted,
  RuleEntry,
  RuleList,
  ScheduleEntry,
  ScheduleList,
  SkippedRule,
  TransactionEntry,
  TransactionList,
  UsualMonth,
  WorkingStateVersion,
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
  /**
   * The version of the working state of the book: the drafts of a plan and the tasks for Claude
   * (ADR 0013). The provider calls it with `bookVersion`.
   */
  workingStateVersion(): Promise<WorkingStateVersion>;
  /** The drafts of a plan, each with its chat, in the order of their names. */
  planDrafts(): Promise<PlanDrafts>;
  /**
   * The open tasks for Claude, the oldest first (ADR 0013). A task has the `prompt` that the end
   * user sends in the Claude desktop app, and the `draft_id` of its draft.
   */
  claudeTasks(): Promise<ClaudeTasks>;
  /**
   * Store a message of the end user as a task for Claude. Without `draftId`: on a new draft
   * with a name from the message. The draft gets the message and the state `wartet`. This
   * changes the working state of the book, not its entries. A book without the ignore rule for
   * `.plugin/` gets one commit that adds the rule.
   */
  sendMessage(text: string, draftId?: string): Promise<ClaudeTask>;
  /**
   * The active plan of the book, or `plan: null`. `plan.commit` is the commit of the approval:
   * `revert(plan.commit)` is the undo.
   */
  activePlan(): Promise<ActivePlanResult>;
  /**
   * Approve a draft with a proposal: it becomes the budget of the book, in one commit, and the
   * draft is deleted. The page of the draft is the preview (FL-6): the method reads the preview
   * of the tool and writes it at once. The result has the `commit` of the approval.
   */
  approvePlan(draftId: string): Promise<PlanApproval>;
  /** Undo a commit of the book, for example an approval. One new commit. */
  revert(commit: string): Promise<Reverted>;
  /**
   * Delete a draft with its chat. It changes the working state of the book, not its entries.
   * The page asks the end user first (FL-1).
   */
  deleteDraft(draftId: string): Promise<DeletedDraft>;
  /**
   * The usual month of the book: the average of each category in the last complete months. A
   * transfer to an account of `savingAccounts` is a category of the kind "saving".
   */
  usualMonth(savingAccounts: string[]): Promise<UsualMonth>;
  /** Each debt of the book with its balance of today, its interest rate and its minimum payment. */
  debts(): Promise<DebtList>;
  /** The balance of today of each `Assets` and `Liabilities` account. */
  accountBalances(): Promise<AccountBalances>;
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
