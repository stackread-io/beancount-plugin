// PROTOTYPE of spec #459 (branch proto/2026-12-20-split-kontenplan-ist). Throwaway code: do not
// copy it into main. The page "Kontenplan" after the split: the tree of the accounts and the
// categories (PT-17) with more columns. A row opens a flyout with the facts of the account and
// its last bookings (PT-8). The address keeps the open account:
// "#konten/kontenplan-prototyp/Assets:Bank:Giro" (PG-3).
// Known limits of the prototype: a plain search field, not the toolbar of TB-13; no test.
// EUI pages (CR-15): the pages of KontenplanPage.tsx, TreeTable.tsx and DetailFlyout.tsx;
// components/forms/search-and-filter/search/ (EuiFieldSearch with isClearable),
// components/tables/basic/ (the sub-table of the flyout).
import { useMemo, useState } from 'react';
import {
  EuiBadge,
  EuiBasicTable,
  EuiFieldSearch,
  EuiFlexGroup,
  EuiFlexItem,
  EuiPageTemplate,
  EuiSwitch,
  EuiSpacer,
  type EuiBasicTableColumn,
} from '@elastic/eui';
import { hasNoData, PageState } from '../app/PageState';
import { useBookData } from '../data/BookData';
import { DetailFlyout, type DetailFact } from '../detail/DetailFlyout';
import { formatAmount, formatCount, formatDate, formatUnits } from '../format';
import { accountTree, amountInNode, countRows, entriesOfNode, findNode, hasClosed, shownTree, type AccountNode } from '../konten/accountTree';
import { rowDescription } from '../konten/entryList';
import { explanationText, selectedIdOf } from '../konten/KontenplanPage';
import { loadReportData, REPORT_KEY } from '../report/loadBook';
import type { Book, Entry } from '../report/types';
import { ACCOUNT_TOKEN, AccountToken } from '../tree/accountToken';
import { TreeTable, type TreeTableRow } from '../tree/TreeTable';
import { istHash } from './IstProtoPage';

export const KONTENPLAN_PROTO_HASH = '#konten/kontenplan-prototyp';
const TITLE = 'Kontenplan';
const DESCRIPTION = 'Alle Konten und Kategorien des Haushaltsbuchs mit ihrem Stand.';
/** The number of bookings in the flyout of an account. */
const LAST_BOOKINGS = 10;

const accountHash = (id?: string) =>
  id === undefined ? KONTENPLAN_PROTO_HASH : `${KONTENPLAN_PROTO_HASH}/${encodeURIComponent(id).replace(/%3A/gi, ':')}`;

/** The transactions of a row, the newest first. */
function bookingsOf(entries: readonly Entry[], node: AccountNode): Entry[] {
  return entriesOfNode(entries, node)
    .filter((entry) => entry.type === 'transaction')
    .reverse();
}

interface Stats {
  count: number;
  last?: string;
}

function statsOf(tree: readonly AccountNode[], entries: readonly Entry[], stats = new Map<string, Stats>()): Map<string, Stats> {
  for (const node of tree) {
    const bookings = bookingsOf(entries, node);
    stats.set(node.id, { count: bookings.length, last: bookings[0]?.date });
    statsOf(node.children, entries, stats);
  }
  return stats;
}

function treeRows(nodes: readonly AccountNode[], book: Book, stats: ReadonlyMap<string, Stats>): TreeTableRow[] {
  return nodes.map((node) => {
    const stat = stats.get(node.id);
    const account = book.accounts.find((item) => item.account === node.id);
    return {
      id: node.id,
      name: node.name,
      amount: node.amount,
      amountNote: node.units.length > 0 ? node.units.map((unit) => formatUnits(unit.amount, unit.currency)).join(', ') : undefined,
      token: node.tokenType ? <AccountToken type={node.tokenType} inUnits={node.units.length > 0} closed={node.closed} /> : undefined,
      badge: node.closed ? 'Geschlossen' : undefined,
      cells: {
        count: stat ? formatCount(stat.count) : '',
        last: stat?.last ? formatDate(stat.last) : '',
        open: account ? formatDate(account.open) : '',
      },
      children: node.children.length > 0 ? treeRows(node.children, book, stats) : undefined,
    };
  });
}

/** The rows whose name has the text, with the rows above them. */
function searchTree(nodes: readonly AccountNode[], text: string): AccountNode[] {
  if (text === '') return [...nodes];
  return nodes.flatMap((node) => {
    const children = searchTree(node.children, text);
    const matches = node.name.toLowerCase().includes(text) || node.id.toLowerCase().includes(text);
    return matches || children.length > 0 ? [{ ...node, children: matches ? node.children : children }] : [];
  });
}

interface BookingRow {
  id: string;
  date: string;
  description: string;
  amount: string;
}

function AccountDetails({ node, book, onClose }: { node: AccountNode; book: Book; onClose: () => void }) {
  const account = book.accounts.find((item) => item.account === node.id);
  const bookings = bookingsOf(book.entries, node);
  const amount = node.amount === null ? null : <span className="eui-textNumber eui-textNoWrap">{formatAmount(node.amount)}</span>;
  const rows: BookingRow[] = bookings.slice(0, LAST_BOOKINGS).map((entry) => {
    const value = amountInNode(entry, node);
    return {
      id: entry.id,
      date: formatDate(entry.date),
      description: rowDescription(entry),
      amount: value === null || value === undefined ? '' : formatAmount(value),
    };
  });
  const columns: Array<EuiBasicTableColumn<BookingRow>> = [
    { field: 'date', name: 'Datum', width: '7em', render: (value: string) => <span className="eui-textNumber eui-textNoWrap">{value}</span> },
    { field: 'description', name: 'Beschreibung', truncateText: { lines: 2 } },
    { field: 'amount', name: 'Betrag', align: 'right', width: '8em', render: (value: string) => <span className="eui-textNumber eui-textNoWrap">{value}</span> },
  ];
  const fields: DetailFact[] = [
    { title: 'Konto im Haushaltsbuch', description: node.id },
    ...(node.tokenType ? [{ title: 'Art', description: ACCOUNT_TOKEN[node.tokenType].label }] : []),
    ...(account ? [{ title: 'Eröffnet', description: formatDate(account.open) }] : []),
    ...(account?.close ? [{ title: 'Geschlossen', description: formatDate(account.close) }] : []),
  ];
  const shown = Math.min(bookings.length, LAST_BOOKINGS);
  return (
    <DetailFlyout
      itemId={node.id}
      title={node.name}
      subtitle={node.isCategory ? 'Kategorie' : 'Konto'}
      headerActions={[{ label: 'Alle Buchungen anzeigen', href: istHash(node.id) }]}
      overview={{
        status: node.closed ? { label: 'Geschlossen', severity: 'unknown' } : undefined,
        keyFacts: [
          ...(amount ? [{ title: node.isCategory ? 'Summe dieses Jahr' : 'Saldo', description: amount }] : []),
          { title: 'Buchungen', description: formatCount(bookings.length) },
          { title: 'Letzte Buchung', description: bookings[0] ? formatDate(bookings[0].date) : 'Keine' },
        ],
        fields: { title: 'Felder', items: fields },
        related: {
          title: 'Buchungen',
          sections: [
            {
              id: `${node.id}-buchungen`,
              title: bookings.length > LAST_BOOKINGS ? `Die letzten ${formatCount(shown)} von ${formatCount(bookings.length)} Buchungen` : `${formatCount(shown)} ${shown === 1 ? 'Buchung' : 'Buchungen'}`,
              initialIsOpen: true,
              content: (
                <EuiBasicTable /* ui-standard-ignore: TB-13 sub-table: the last bookings of one account in the detail flyout */
                  tableCaption={`Letzte Buchungen von ${node.name}`}
                  items={rows}
                  itemId="id"
                  columns={columns}
                  compressed
                  responsiveBreakpoint={false}
                />
              ),
            },
          ],
        },
      }}
      onClose={onClose}
    />
  );
}

export function KontenplanProtoPage({ subPath }: { subPath?: string }) {
  const report = useBookData(REPORT_KEY, loadReportData);
  const data = report.status === 'ready' ? report.data : null;
  const [showClosed, setShowClosed] = useState(false);
  const [search, setSearch] = useState('');
  const book = useMemo(() => [...(data?.books ?? [])].sort((a, b) => b.year - a.year)[0], [data]);
  const tree = useMemo(
    () => (book ? accountTree({ accounts: book.accounts, entries: book.entries, categories: book.categories, today: book.today }) : []),
    [book],
  );
  const openId = selectedIdOf(subPath);
  const open = openId === undefined ? undefined : findNode(tree, openId);
  const shown = useMemo(() => searchTree(shownTree(tree, showClosed, open?.id), search.trim().toLowerCase()), [tree, showClosed, open?.id, search]);
  const stats = useMemo(() => (book ? statsOf(tree, book.entries) : new Map<string, Stats>()), [tree, book]);
  const rows = useMemo(() => (book ? treeRows(shown, book, stats) : []), [shown, book, stats]);

  const header = (
    <EuiPageTemplate.Header
      pageTitle={TITLE}
      description={DESCRIPTION}
      rightSideItems={[<EuiBadge key="proto" color="warning">Prototyp</EuiBadge>, ...(data?.isDemo ? [<EuiBadge key="badge">Testbuch</EuiBadge>] : [])]}
    />
  );
  if (hasNoData(report)) {
    return (
      <>
        {header}
        <PageState state={report} />
      </>
    );
  }
  const count = countRows(shown);
  return (
    <>
      {header}
      <EuiPageTemplate.Section>
        <EuiFlexGroup gutterSize="m" alignItems="center" wrap>
          <EuiFlexItem>
            <EuiFieldSearch
              fullWidth
              isClearable
              placeholder="Konten durchsuchen"
              aria-label="Konten durchsuchen"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </EuiFlexItem>
          {hasClosed(tree) && (
            <EuiFlexItem grow={false}>
              <EuiSwitch compressed label="Geschlossene Konten anzeigen" checked={showClosed} onChange={(event) => setShowClosed(event.target.checked)} />
            </EuiFlexItem>
          )}
        </EuiFlexGroup>
        <EuiSpacer size="m" />
        <TreeTable
          rows={rows}
          texts={{
            label: TITLE,
            nameColumn: 'Konto',
            amountColumn: 'Saldo',
            count: count === 1 ? '1 Konto oder Kategorie' : `${formatCount(count)} Konten und Kategorien`,
            collapse: (name) => `${name} zuklappen`,
            expand: (name) => `${name} aufklappen`,
            explanation: book ? `${explanationText(book.today)} Buchungen und letzte Buchung: alle Jahre.` : undefined,
            empty: { title: 'Keine Konten gefunden', body: 'Kein Konto passt zur Suche. Leere das Suchfeld, dann siehst du alle Konten.' },
          }}
          extraColumns={[
            { key: 'count', title: 'Buchungen', align: 'right' },
            { key: 'last', title: 'Letzte Buchung', align: 'right' },
            { key: 'open', title: 'Eröffnet', align: 'right' },
          ]}
          selectedId={open?.id}
          rowHref={(row) => (findNode(tree, row.id)?.isGroup ? undefined : accountHash(row.id))}
        />
      </EuiPageTemplate.Section>
      {open && book && !open.isGroup && (
        <AccountDetails
          node={open}
          book={book}
          onClose={() => {
            window.location.hash = KONTENPLAN_PROTO_HASH;
          }}
        />
      )}
    </>
  );
}
