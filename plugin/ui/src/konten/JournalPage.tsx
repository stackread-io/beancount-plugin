// Page "Konten › Journal" (#konten/journal): each entry of the book in a list (PT-10), the newest
// first. A row opens the details of its entry in DetailFlyout (PT-8). The hash keeps the open
// row and the search text: "#konten/journal/t-014?q=art%3Abuchung" (PG-3).
// EUI pages (read December 2026, CR-15, IM-1): the pages of ListPage.tsx, ListTable.tsx and
// DetailFlyout.tsx; components/display/empty-prompt/ (a title and a description; the vertical
// layout for 1 or 2 sentences), components/display/badge/.
// Rules: PG-1 (title and a description of one sentence), V-11 (the title is the menu label),
// spec #133 R8 (the description tells what the journal holds), PG-9, ST-1, ST-2 and CR-10 (empty
// states), ST-4 (skeleton while the book loads), E-16 (error banner for a book that cannot be
// read), PG-3 (the hash), spec #133 Q5 (types that show at first) and F4 (the UI only reads),
// E-15 (the state of a page without data keeps the page header).
// The page reads the book only through the data layer (ADR 0011, layer L6): `useBookData` with the
// loader of the report. The book of the tool `report_book` has the entries of all years.
import { useCallback, useEffect, useMemo } from 'react';
import { EuiPageTemplate } from '@elastic/eui';
import { hasNoData, PageState } from '../app/PageState';
import { useBookData } from '../data/BookData';
import { findItemLink } from '../list/columns';
import { keepHashQuery } from '../list/hashQuery';
import { ListPage } from '../list/ListPage';
import { LoadErrorBanner } from '../report/LoadErrorBanner';
import { loadReportData, REPORT_KEY } from '../report/loadBook';
import { EntryDetails } from './EntryDetails';
import { entryListConfig, entryRows, type EntryRow } from './entryList';

export const JOURNAL_HASH = '#konten/journal';
export const JOURNAL_TITLE = 'Journal';
export const JOURNAL_DESCRIPTION = 'Alle Einträge des Haushaltsbuchs, die neuesten zuerst.';

const journalConfig = entryListConfig({ title: JOURNAL_TITLE, description: JOURNAL_DESCRIPTION });

export interface JournalPageProps {
  /** The rest of the hash after "#konten/journal/": the id of the open row, and "?q=" (PG-3). */
  subPath?: string;
}

/** "t-014?q=art%3Abuchung" → "t-014". The part after "?" is the search text of ListPage. */
function openRowId(subPath?: string): string | undefined {
  const id = (subPath ?? '').split('?')[0].split('/')[0];
  if (id === '') return undefined;
  try {
    return decodeURIComponent(id);
  } catch {
    // A wrong escape, for example "100%": the text is the id.
    return id;
  }
}

export function JournalPage({ subPath }: JournalPageProps) {
  const report = useBookData(REPORT_KEY, loadReportData);
  const data = report.status === 'ready' ? report.data : null;

  // The export writes one book with each entry of all years. The newest book is the book.
  const book = useMemo(() => [...(data?.books ?? [])].sort((a, b) => b.year - a.year)[0], [data]);
  const rows = useMemo(() => (book ? entryRows(book.entries, book.categories) : []), [book]);

  const setRow = (id?: string) => {
    const path = id === undefined ? JOURNAL_HASH : `${JOURNAL_HASH}/${encodeURIComponent(id)}`;
    window.location.hash = keepHashQuery(path);
  };
  const openItem = useCallback((row: EntryRow) => setRow(row.id), []);
  const close = useCallback(() => setRow(), []);
  const openId = openRowId(subPath);
  const open = openId === undefined ? undefined : rows.find((row) => row.id === openId);
  // A row that the book does not have leaves the hash, so that the hash agrees with the page
  // (PG-3). The search text stays.
  const unknownId = data !== null && openId !== undefined && open === undefined;
  useEffect(() => {
    if (unknownId) window.history.replaceState(window.history.state, '', keepHashQuery(JOURNAL_HASH));
  }, [unknownId]);

  if (hasNoData(report)) {
    return (
      <>
        <EuiPageTemplate.Header pageTitle={JOURNAL_TITLE} description={JOURNAL_DESCRIPTION} />
        <PageState state={report} />
      </>
    );
  }

  return (
    <ListPage
      config={journalConfig}
      items={rows}
      isLoading={data === null}
      headerBadge={data?.isDemo ? 'Testbuch' : undefined}
      banner={data?.loadError ? <LoadErrorBanner error={data.loadError} shownBy="das Journal" /> : undefined}
      onOpenItem={openItem}
      openItemId={open?.id}
      onCloseItem={close}
      renderDetails={() =>
        open && (
          <EntryDetails
            row={open}
            categories={book?.categories}
            onClose={close}
            returnFocusTo={() => findItemLink(open.id)}
          />
        )
      }
    />
  );
}
