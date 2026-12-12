// Data loader of the page "Bericht" (PT-0). No EUI component (IM-1).
// It gives the local book of src/data/local.json when the file exists, else the demo household.
// tools/export_report_ui.py writes the file. Git ignores it: it holds real book data (AGENTS.md).
import { demoHousehold } from '../demo/haushalt';
import { parseLocalBook } from './localBook';
import type { ReportData } from './types';

/** Gives the text of `local.json`, or `null` when the file does not exist. */
export type LocalBookSource = () => Promise<string | null>;

// Vite finds the file at build time. The glob is empty without the file, so the build does not
// need it. The unit tests do not read the file: a local book must not change their result.
const localFiles: Record<string, () => Promise<string>> =
  import.meta.env.MODE === 'test'
    ? {}
    : import.meta.glob<string>('../data/local.json', { query: '?raw', import: 'default' });

const readLocalFile: LocalBookSource = async () => {
  const read = Object.values(localFiles)[0];
  return read ? read() : null;
};

/**
 * Load the books of the report. The page shows a skeleton until the promise settles (ST-4).
 * A file that cannot be read gives the demo household and `loadError` (E-2: the page can show).
 */
export async function loadReportData(source: LocalBookSource = readLocalFile): Promise<ReportData> {
  const demo: ReportData = { books: [demoHousehold()], isDemo: true };
  let text: string | null;
  try {
    text = await source();
  } catch {
    return { ...demo, loadError: { line: null } };
  }
  if (text === null) return demo;
  const result = parseLocalBook(text);
  return 'book' in result ? { books: [result.book], isDemo: false } : { ...demo, loadError: result.error };
}
