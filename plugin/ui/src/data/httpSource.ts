// The HTTP implementation of the data layer (ADR 0011, layer L5). No EUI component.
// It reads the book of the MCP server on this computer. Each method is one tool of the allowlist
// `HTTP_TOOLS`, except `approvePlan`, which calls `approve_plan` 2 times. The methods that write
// (`sendMessage`, `approvePlan`, `revert`, `deleteDraft`) call the tools of `HTTP_WRITE_TOOLS`.
// The built page uses it (src/main.tsx).
import { callTool } from '../api/client';
import { bookOfResult } from '../report/localBook';
import type { DataSource } from './DataSource';

export const httpSource: DataSource = {
  bookInfo: () => callTool('book_info'),
  bookVersion: () => callTool('book_version'),
  workingStateVersion: () => callTool('working_state_version'),
  planDrafts: () => callTool('list_plan_drafts'),
  claudeTasks: () => callTool('list_claude_tasks'),
  sendMessage: (text, draftId = '') => callTool('request_claude_task', { kind: 'plan', text, draft_id: draftId }),
  activePlan: () => callTool('active_plan'),
  approvePlan: async (draftId) => {
    // The first call writes nothing and gives the id of the preview. The second call writes only
    // when the draft and the plan of the book did not change in between.
    const preview = await callTool('approve_plan', { draft_id: draftId });
    return callTool('approve_plan', { draft_id: draftId, preview_id: preview.preview_id ?? '' });
  },
  revert: (commit) => callTool('revert', { commit }),
  deleteDraft: (draftId) => callTool('delete_plan_draft', { draft_id: draftId }),
  usualMonth: (savingAccounts) => callTool('usual_month', { saving_accounts: savingAccounts }),
  debts: () => callTool('list_debts'),
  accountBalances: () => callTool('account_balances'),
  rules: () => callTool('list_rules'),
  schedules: () => callTool('list_schedules'),
  transactions: () => callTool('list_transactions'),
  reportBook: async () => ({ book: bookOfResult(await callTool('report_book')), isDemo: false }),
};
