// The HTTP implementation of the data layer (ADR 0011, layer L5). No EUI component.
// It reads the book of the MCP server on this computer. Each method is one tool of the allowlist
// `HTTP_TOOLS`. The built page uses it (src/main.tsx).
import { callTool } from '../api/client';
import { bookOfResult } from '../report/localBook';
import type { DataSource } from './DataSource';

export const httpSource: DataSource = {
  bookVersion: () => callTool('book_version'),
  workingStateVersion: () => callTool('working_state_version'),
  planDrafts: () => callTool('list_plan_drafts'),
  usualMonth: (savingAccounts) => callTool('usual_month', { saving_accounts: savingAccounts }),
  debts: () => callTool('list_debts'),
  accountBalances: () => callTool('account_balances'),
  rules: () => callTool('list_rules'),
  transactions: () => callTool('list_transactions'),
  reportBook: async () => ({ book: bookOfResult(await callTool('report_book')), isDemo: false }),
};
