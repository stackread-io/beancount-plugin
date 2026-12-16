// Page "Konten › Kontenplan" (#konten/kontenplan): the tree of the accounts with their balances
// (PT-17), and next to it the entries of the selected account (PT-10). A row of the entries opens
// the details of its entry in DetailFlyout (PT-8). The hash keeps the selected row and the search
// text: "#konten/kontenplan/Assets:Bank:Giro?q=art%3Abuchung" (PG-3).
// EUI pages (read December 2026, CR-15, IM-1): the pages of TreeTable.tsx, ListTable.tsx and
// DetailFlyout.tsx; components/layout/flex/ (EuiFlexGroup `direction`, `responsive={false}`;
// EuiFlexItem `grow={false}`), components/containers/panel/ (flat: a border, no shadow,
// `paddingSize="s"`), components/display/skeleton/ (EuiSkeletonText with
// `isLoading` and `contentAriaLabel`), components/display/empty-prompt/ (a title and 1 or 2 sentences; one
// action), components/navigation/link/, components/forms/selection/switch/ (a static label;
// `compressed`), components/display/title/, components/templates/page-template/.
// Rules: PG-1 (title and a description of one sentence), V-11 (the title is the menu label),
// spec #133 Q2, Q3a, Q10, Q12, Q14, Q15 and Q19, PG-6 (below the breakpoint `l` the tree shows
// above the entries), TB-2 (count line), F-11 (the text under the tree tells the date of the
// balances and the period of the sums), F-3 (the amounts of a category are positive), F-6 and F-7
// (units with their code), F-12 (short names), FL-9 (the link "Alle Konten anzeigen"), PG-15 (an
// unknown account shows "Seite nicht gefunden" with one action), ST-1, ST-2 and L-22 (empty
// states: the action only in the chat, a slash command in code format), ST-4 (skeletons while the
// book loads), E-15 and E-16 (states without data, error banner), spec #133 F4 (the UI only reads).
// The page reads the book only through the data layer (ADR 0011, layer L6): `useBookData` with the
// loader of the report.
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  EuiBadge,
  EuiButton,
  EuiCode,
  EuiFlexGroup,
  EuiFlexItem,
  EuiLink,
  EuiPageTemplate,
  EuiPanel,
  EuiSkeletonText,
  EuiSpacer,
  EuiSwitch,
  EuiText,
  EuiTitle,
  useIsWithinBreakpoints,
} from '@elastic/eui';
import { hasNoData, PageState } from '../app/PageState';
import { useBookData } from '../data/BookData';
import { formatAmount, formatCount, formatLongDate, formatUnits } from '../format';
import { findItemLink } from '../list/columns';
import { readHashQuery, writeHashQuery } from '../list/hashQuery';
import { ListTable } from '../list/ListTable';
import { LoadErrorBanner } from '../report/LoadErrorBanner';
import { loadReportData, REPORT_KEY } from '../report/loadBook';
import { AccountToken } from '../tree/accountToken';
import { TreeTable, type TreeTableRow, type TreeTableTexts } from '../tree/TreeTable';
import { EntryDetails } from './EntryDetails';
import { accountTree, amountInNode, countRows, entriesOfNode, findNode, hasClosed, shownTree, type AccountNode } from './accountTree';
import { entryListConfig, entryRows, type EntryRow } from './entryList';

export const KONTENPLAN_HASH = '#konten/kontenplan';
export const KONTENPLAN_TITLE = 'Kontenplan';
export const KONTENPLAN_DESCRIPTION = 'Alle Konten und Kategorien des Haushaltsbuchs mit ihrem Saldo.';
/** The title of the entries without a selected row. */
export const ALL_ACCOUNTS = 'Alle Konten';
export const SHOW_ALL_LINK = 'Alle Konten anzeigen';
export const SHOW_CLOSED = 'Geschlossene Konten anzeigen';
export const CLOSED_BADGE = 'Geschlossen';

/** The empty state of a book without accounts (ST-2, "Action only in the chat"; L-22). */
export const NO_ACCOUNTS = { title: 'Noch keine Konten', before: 'Ein Konto legst du im Chat mit ', command: '/beancount:init', after: ' an.' };

/** The hash of a row: the account stays readable, "#konten/kontenplan/Assets:Bank:Giro". */
export function kontenplanHash(id?: string): string {
  return id === undefined ? KONTENPLAN_HASH : `${KONTENPLAN_HASH}/${encodeURIComponent(id).replace(/%3A/gi, ':')}`;
}

/** "Assets:Bank:Giro?q=miete" → "Assets:Bank:Giro". Without a row: `undefined`. */
export function selectedIdOf(subPath?: string): string | undefined {
  const id = (subPath ?? '').split('?')[0];
  if (id === '') return undefined;
  try {
    return decodeURIComponent(id);
  } catch {
    // A wrong escape, for example "100%": the text is the id.
    return id;
  }
}

/** The text of the count line (TB-2): "15 Konten und Kategorien". */
export function countText(count: number): string {
  return count === 1 ? '1 Konto oder Kategorie' : `${formatCount(count)} Konten und Kategorien`;
}

/** The text under the tree (F-11): the date of the balances and the period of the sums. */
export function explanationText(today: string): string {
  // F-8: a date in running text is long. The range has the year once (F-10).
  const start = formatLongDate(`${today.slice(0, 4)}-01-01`).replace(/ \d{4}$/, '');
  return `Ein Konto zeigt den Saldo am ${formatLongDate(today)}. Eine Kategorie zeigt die Summe vom ${start} bis ${formatLongDate(today)}.`;
}

/** The rows of TreeTable: the token of the type, the badge of a closed account and the units (F-6). */
export function treeRows(nodes: readonly AccountNode[]): TreeTableRow[] {
  return nodes.map((node) => ({
    id: node.id,
    name: node.name,
    amount: node.amount,
    amountNote: node.units.length > 0 ? node.units.map((unit) => formatUnits(unit.amount, unit.currency)).join(', ') : undefined,
    token: node.tokenType ? <AccountToken type={node.tokenType} inUnits={node.units.length > 0} closed={node.closed} /> : undefined,
    badge: node.closed ? CLOSED_BADGE : undefined,
    children: node.children.length > 0 ? treeRows(node.children) : undefined,
  }));
}

/** "Saldo: 1.234,56 €" for an account, "Summe: …" for a category, nothing without an amount. */
export function amountText(node: AccountNode): string | undefined {
  if (node.amount === null) return undefined;
  return `${node.isCategory ? 'Summe' : 'Saldo'}: ${formatAmount(node.amount)}`;
}

const TREE_TEXTS: Omit<TreeTableTexts, 'count' | 'explanation'> = {
  label: KONTENPLAN_TITLE,
  nameColumn: 'Konto',
  amountColumn: 'Saldo',
  collapse: (name) => `${name} zuklappen`,
  expand: (name) => `${name} aufklappen`,
  // ST-1: only closed accounts without a balance. The switch above the tree shows them.
  empty: { title: 'Keine offenen Konten', body: 'Schalte „Geschlossene Konten anzeigen“ ein. Dann siehst du die geschlossenen Konten.' },
};

export interface KontenplanPageProps {
  /** The rest of the hash after "#konten/kontenplan/": the selected account, and "?q=" (PG-3). */
  subPath?: string;
}

/** An account that the book does not have (PG-15): one action opens the page without a selection. */
function UnknownAccount() {
  return (
    <EuiPageTemplate.EmptyPrompt
      title={<h2>Seite nicht gefunden</h2>}
      body={<p>Das Haushaltsbuch hat kein Konto mit dieser Adresse.</p>}
      actions={
        <EuiButton fill href={KONTENPLAN_HASH}>
          {KONTENPLAN_TITLE} öffnen
        </EuiButton>
      }
    />
  );
}

export function KontenplanPage({ subPath }: KontenplanPageProps) {
  const report = useBookData(REPORT_KEY, loadReportData);
  const data = report.status === 'ready' ? report.data : null;
  const isWide = useIsWithinBreakpoints(['l', 'xl']);
  const [showClosed, setShowClosed] = useState(false);
  const [openId, setOpenId] = useState<string | undefined>(undefined);
  // The search text is in the hash after "?q=" (PG-3, spec #81), as on ListPage.
  const [query, setQuery] = useState(readHashQuery);
  useEffect(() => {
    const onHashChange = () => setQuery(readHashQuery());
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);
  const changeQuery = useCallback((text: string) => {
    setQuery(text);
    writeHashQuery(text);
  }, []);

  // The export writes one book with each entry of all years. The newest book is the book.
  const book = useMemo(() => [...(data?.books ?? [])].sort((a, b) => b.year - a.year)[0], [data]);
  const tree = useMemo(
    () => (book ? accountTree({ accounts: book.accounts, entries: book.entries, categories: book.categories, today: book.today }) : []),
    [book],
  );
  const selectedId = selectedIdOf(subPath);
  const selected = selectedId === undefined ? undefined : findNode(tree, selectedId);
  const shown = useMemo(() => shownTree(tree, showClosed, selected?.id), [tree, showClosed, selected?.id]);
  const rows = useMemo(() => treeRows(shown), [shown]);

  const entries = useMemo<EntryRow[]>(() => {
    if (!book) return [];
    const own = selected ? entriesOfNode(book.entries, selected) : book.entries;
    return entryRows(own, book.categories).map((row) => {
      const amount = selected ? amountInNode(row.entry, selected) : undefined;
      return amount === undefined ? row : { ...row, amount };
    });
  }, [book, selected]);
  const title = selected?.name ?? ALL_ACCOUNTS;
  const listConfig = useMemo(() => entryListConfig({ title }), [title]);

  // A new selection closes the details of an entry.
  useEffect(() => setOpenId(undefined), [selected?.id]);
  const openItem = useCallback((row: EntryRow) => setOpenId(row.id), []);
  const close = useCallback(() => setOpenId(undefined), []);
  const open = openId === undefined ? undefined : entries.find((row) => row.id === openId);

  const header = (
    <EuiPageTemplate.Header
      pageTitle={KONTENPLAN_TITLE}
      description={KONTENPLAN_DESCRIPTION}
      rightSideItems={data?.isDemo ? [<EuiBadge key="badge">Testbuch</EuiBadge>] : undefined}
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
  if (book && selectedId !== undefined && !selected) return <UnknownAccount />;
  if (book && tree.length === 0) {
    return (
      <>
        {header}
        <EuiPageTemplate.EmptyPrompt
          title={<h2>{NO_ACCOUNTS.title}</h2>}
          body={
            <p>
              {NO_ACCOUNTS.before}
              <EuiCode>{NO_ACCOUNTS.command}</EuiCode>
              {NO_ACCOUNTS.after}
            </p>
          }
        />
      </>
    );
  }

  const isLoading = data === null;
  const selectedAmount = selected && !(selected.isGroup && selected.isCategory) ? amountText(selected) : undefined;
  return (
    <>
      {header}
      <EuiPageTemplate.Section>
        {data?.loadError && <LoadErrorBanner error={data.loadError} shownBy="der Kontenplan" />}
        {/* Q15, PG-6: from the breakpoint `l` a column with the tree, then the entries. Below it,
            the tree shows above the entries with the full width. */}
        <EuiFlexGroup direction={isWide ? 'row' : 'column'} responsive={false} gutterSize="l" alignItems={isWide ? 'flexStart' : 'stretch'}>
          <EuiFlexItem grow={false} style={isWide ? { inlineSize: '26em' } : undefined} /* ui-standard-ignore: IM-2 c: the tree has a width of 26em next to the entries on a wide screen (PG-6) */>
            <EuiPanel hasBorder paddingSize="s">
              <EuiSkeletonText lines={8} isLoading={isLoading} contentAriaLabel="Konten">
                <>
                  {hasClosed(tree) && (
                    <>
                      <EuiSwitch compressed label={SHOW_CLOSED} checked={showClosed} onChange={(event) => setShowClosed(event.target.checked)} />
                      <EuiSpacer size="m" />
                    </>
                  )}
                  <TreeTable
                    rows={rows}
                    texts={{ ...TREE_TEXTS, count: countText(countRows(shown)), explanation: book ? explanationText(book.today) : undefined }}
                    selectedId={selected?.id}
                    rowHref={(row) => kontenplanHash(row.id)}
                  />
                </>
              </EuiSkeletonText>
            </EuiPanel>
          </EuiFlexItem>
          <EuiFlexItem style={{ minInlineSize: 0 }} /* ui-standard-ignore: IM-2 c: a minimum width of 0 lets the table of the entries scroll inside its area, not the page */>
            <EuiFlexGroup gutterSize="m" responsive={false} wrap alignItems="baseline">
              <EuiFlexItem grow={false}>
                <EuiTitle size="s">
                  <h2>{title}</h2>
                </EuiTitle>
              </EuiFlexItem>
              {selected && (
                <EuiFlexItem grow={false}>
                  <EuiLink href={KONTENPLAN_HASH}>{SHOW_ALL_LINK}</EuiLink>
                </EuiFlexItem>
              )}
              {selectedAmount && (
                <EuiFlexItem grow={false}>
                  <EuiText size="s" className="eui-textNumber eui-textNoWrap" data-test-subj="kontenplanAmount">
                    {selectedAmount}
                  </EuiText>
                </EuiFlexItem>
              )}
            </EuiFlexGroup>
            <EuiSpacer size="m" />
            <ListTable
              // A new selection starts a new list: the sort and the page of the old list do not fit.
              key={selected?.id ?? ALL_ACCOUNTS}
              config={listConfig}
              items={entries}
              isLoading={isLoading}
              onOpenItem={openItem}
              openItemId={open?.id}
              onCloseItem={close}
              query={query}
              onQueryChange={changeQuery}
            />
          </EuiFlexItem>
        </EuiFlexGroup>
      </EuiPageTemplate.Section>
      {open && (
        <EntryDetails row={open} categories={book?.categories} onClose={close} returnFocusTo={() => findItemLink(open.id)} />
      )}
    </>
  );
}

