// The HTTP implementation of the data layer (ADR 0011, layer L5). No EUI component.
// It reads the book of the MCP server on this computer. Each method is one tool of the allowlist
// `HTTP_TOOLS`. The built page uses it (src/main.tsx).
import { callTool } from '../api/client';
import { bookOfResult } from '../report/localBook';
import type { DataSource } from './DataSource';

export const httpSource: DataSource = {
  bookInfo: () => callTool('book_info'),
  bookVersion: () => callTool('book_version'),
  rules: () => callTool('list_rules'),
  schedules: () => callTool('list_schedules'),
  transactions: () => callTool('list_transactions'),
  reportBook: async () => ({ book: bookOfResult(await callTool('report_book')), isDemo: false }),
};
