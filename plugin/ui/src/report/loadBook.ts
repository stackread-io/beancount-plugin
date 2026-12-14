// Data loader of the page "Bericht" (PT-0). No EUI component (IM-1).
// It reads the book of the report through the data layer (ADR 0011, layer L5): the HTTP source
// gives the book of the MCP server, the demo source gives the local book of src/data/local.json
// or the demo household. The page calls it with the hook `useBookData`.
import type { DataSource } from '../data/DataSource';
import type { ReportData } from './types';

/** The key of the data of the report in the provider of `useBookData`. */
export const REPORT_KEY = 'report';

/** Load the books of the report: one book, the newest year of the bank account. */
export async function loadReportData(source: DataSource): Promise<ReportData> {
  const { book, isDemo, loadError } = await source.reportBook();
  return loadError ? { books: [book], isDemo, loadError } : { books: [book], isDemo };
}
