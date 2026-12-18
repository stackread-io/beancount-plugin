// Event page of one difference to the budget (PT-9): EventDetailPage with the sum of the expenses
// of the month in TimeChart (PT-12). The hash is "#bericht/unterschiede/<id>/verlauf".
// EUI pages (CR-15, IM-1): see src/event/EventDetailPage.tsx and src/chart/TimeChart.tsx.
// Rules: PG-2 (the link back to the report with the row open, above the title), PG-1 and BU-4 (no primary action: the budget changes only in the chat), BU-5 (3 facts and
// the status), PG-11 and HS-9 (status as a badge with a text), D-27 and D-32 (the chart at full
// width in the panel of the page, its title a heading of level 2), D-7, D-31 and D-33 (through
// differenceChart.ts and TimeChart), ST-1 and ST-2 (empty state of the other months), F-4, F-5,
// F-10 and F-13 (each value through format.ts), V-11 and the glossary (Budget, Ausgegeben, Notiz).
// History table: TB-2 and TB-13 (the toolbar of EventDetailPage), PG-3 (the search text in the
// hash: "#bericht/unterschiede/<id>/verlauf?q=…", through `query` and `onQueryChange`), PG-9 (the
// newest month first), H-28 (the fields `monat`, `notiz`, `unterschied`).
import { TimeChart } from '../chart/TimeChart';
import { EventDetailPage } from '../event/EventDetailPage';
import { formatSignedAmount, formatWholeAmount } from '../format';
import { differenceChartConfig } from './differenceChart';
import type { Difference } from './differences';
import { eventTitle, NOTE_MISSING_STATUS, statusOf } from './differenceText';
import type { Book } from './types';

export interface DifferenceEventPageProps {
  book: Book;
  difference: Difference;
  /** All differences of the book: the page lists the other months of the category. */
  differences: Difference[];
  /** The hash of this page. Its one tab links to it (PG-3). */
  hash: string;
  /** The link back to the report with the row of the difference open (PG-2). */
  backLink: { label: string; href: string };
  /**
   * The search text of the history table, from the hash (PG-3). Give it together with
   * `onQueryChange`. Without it, the table keeps the search text itself.
   */
  query?: string;
  /** Called with the new search text after each change of the search field. */
  onQueryChange?: (query: string) => void;
}

export function DifferenceEventPage({
  book,
  difference,
  differences,
  hash,
  backLink,
  query,
  onQueryChange,
}: DifferenceEventPageProps) {
  const others = differences
    .filter((item) => item.account === difference.account && item.id !== difference.id)
    .sort((a, b) => b.month - a.month);
  const { label, severity } = statusOf(difference);

  return (
    <EventDetailPage
      title={eventTitle(difference)}
      backLink={backLink}
      status={{ label, severity }}
      facts={[
        { title: 'Budget', description: formatWholeAmount(difference.budget) },
        { title: 'Ausgegeben', description: formatWholeAmount(difference.spent) },
        { title: 'Unterschied', description: formatSignedAmount(difference.difference) },
      ]}
      chart={<TimeChart {...differenceChartConfig(book, difference)} titleLevel={2} valueFormat={formatWholeAmount} panel={false} />}
      history={{
        title: `Weitere Unterschiede bei ${difference.label}`,
        columns: { period: 'Monat', event: 'Notiz', value: 'Unterschied' },
        valueType: 'signedAmount',
        texts: {
          singular: 'Unterschied',
          plural: 'Unterschiede',
          // The count line needs the dative: "2 von 5 Unterschieden" (TB-2).
          pluralDative: 'Unterschieden',
          searchPlaceholder: 'Unterschiede durchsuchen',
        },
        items: others.map((item) => ({
          id: item.id,
          period: item.monthKey,
          event: item.note ?? NOTE_MISSING_STATUS.label,
          value: item.difference,
        })),
        empty: {
          title: 'Keine weiteren Unterschiede',
          body: `Die Liste „Unterschiede zum Budget“ hat für ${difference.label} keinen anderen Monat.`,
        },
        noResults: { title: 'Keine Unterschiede gefunden', body: 'Kein Unterschied passt zur Suche.' },
        query,
        onQueryChange,
      }}
      tabHref={() => hash}
    />
  );
}
