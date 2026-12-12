// Data loader of the page "Bericht" (PT-0). No EUI component (IM-1).
// It gives the bundled demo household. Ticket #80 of spec #73 adds the local book (local.json).
import { demoHousehold } from '../demo/haushalt';
import type { ReportData } from './types';

/** Load the books of the report. The page shows a skeleton until the promise settles (ST-4). */
export async function loadReportData(): Promise<ReportData> {
  return { books: [demoHousehold()], isDemo: true };
}
