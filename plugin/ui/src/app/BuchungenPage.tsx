// The page "Buchungen" of the app "Haushaltsbuch": the transactions of the book in a list (PT-10).
// A row opens its details in DetailFlyout (PT-8). The hash keeps the open row: "#buchungen/<id>",
// and the search text after "?q=" (PG-3).
// The page reads the book only through the data layer (ADR 0010, layer L6): no fetch and no tool
// name here. It makes its rows from the data of the book (src/app/buchungen.ts).
// EUI pages (read December 2026, CR-15, IM-1): components/templates/page-template/ and its
// guidelines tab (the loading state, the error state and the content keep the same page header),
// components/display/skeleton/ (ListTable shows one skeleton for the list),
// components/display/empty-prompt/ (ListTable and PageState show the empty states: a title as an
// h2 and a body; no action when only the chat can do it), components/containers/flyout/ (a push
// flyout does not trap the focus: DetailFlyout moves the focus, and the page gives it back to
// the link of the row).
// Rules: ST-4 (a skeleton for the first load), HS-10 and ST-7 (after a change of the book the
// list shows the new transactions without a skeleton and without a toast, and keeps its search,
// its sort and the open row), E-15 (the error state keeps the page header), spec #71 Q7 (no write
// action), Q9 (the details have the tab "Übersicht" only).
import { useCallback, useMemo } from 'react';
import { EuiPageTemplate } from '@elastic/eui';
import { useBookData } from '../data/BookData';
import type { DataSource } from '../data/DataSource';
import { findItemLink } from '../list/columns';
import { keepHashQuery } from '../list/hashQuery';
import { ListPage } from '../list/ListPage';
import { BuchungDetails } from './BuchungDetails';
import { buchungenConfig, transactionRows, type BuchungRow } from './buchungen';
import { hasNoData, PageState } from './PageState';

export const BUCHUNGEN_HASH = '#buchungen';

const loadTransactions = (source: DataSource) => source.transactions();

/**
 * "3f2a9c01b7de?q=status%3Aoffen" → the open row "3f2a9c01b7de". The part after "?" is the search
 * text, not a part of the path (spec #81, Q7). A part after the id is ignored: the details have
 * one tab.
 */
export function openRowId(subPath?: string): string | undefined {
  return (subPath ?? '').split('?')[0].split('/')[0] || undefined;
}

function setOpenRow(id?: string): void {
  window.location.hash = keepHashQuery(id ? `${BUCHUNGEN_HASH}/${id}` : BUCHUNGEN_HASH);
}

export function BuchungenPage({ subPath }: { subPath?: string }) {
  const transactions = useBookData('transactions', loadTransactions);
  const rows = useMemo(
    () => (transactions.status === 'ready' ? transactionRows(transactions.data) : []),
    [transactions],
  );
  const openItem = useCallback((row: BuchungRow) => setOpenRow(row.id), []);
  const close = useCallback(() => setOpenRow(), []);

  if (hasNoData(transactions)) {
    return (
      <>
        <EuiPageTemplate.Header pageTitle={buchungenConfig.title} description={buchungenConfig.description} />
        <PageState state={transactions} />
      </>
    );
  }
  // The hash holds the open row, so that a reload shows the same details (PG-3). While the data
  // loads, and for an id that the book does not have, the page shows no details.
  const openId = openRowId(subPath);
  const open = openId ? rows.find((row) => row.id === openId) : undefined;
  return (
    <ListPage
      config={buchungenConfig}
      items={rows}
      isLoading={transactions.status === 'loading'}
      onOpenItem={openItem}
      openItemId={open?.id}
      onCloseItem={close}
      renderDetails={() =>
        open && (
          <BuchungDetails
            buchung={open}
            status={buchungenConfig.status!.values[open.status]}
            onClose={close}
            returnFocusTo={() => findItemLink(open.id)}
          />
        )
      }
    />
  );
}
