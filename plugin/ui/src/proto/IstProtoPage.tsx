// PROTOTYPE of spec #459 (branch proto/2026-12-20-split-kontenplan-ist). Throwaway code: do not
// copy it into main. The page "IST" (working name): the chart at the top (PT-12), then the
// entries (PT-10) with the search toolbar. The account filter is a button of the filter group
// (AccountFilter.tsx). The variant is the search parameter before the hash:
// "/?variant=B#konten/ist-prototyp". The hash keeps the accounts, the period and the search text:
// "#konten/ist-prototyp?konto=Assets:Bank:Giro&von=2026-01&bis=2026-12&q=miete" (PG-3).
// EUI pages (CR-15): the pages of KontenplanPage.tsx and of AccountFilter.tsx;
// components/layout/bottom-bar/ is not read: the switch bar shows only in `npm run dev`.
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  EuiBadge,
  EuiBottomBar,
  EuiButton,
  EuiButtonEmpty,
  EuiEmptyPrompt,
  EuiFlexGroup,
  EuiFlexItem,
  EuiLink,
  EuiPageTemplate,
  EuiSpacer,
  EuiText,
  EuiTitle,
} from '@elastic/eui';
import { hasNoData, PageState } from '../app/PageState';
import type { Period } from '../budget/model';
import { periodText } from '../budget/overview';
import { actualRanges, periodQuery } from '../budget/period';
import { PeriodControl } from '../budget/PeriodControl';
import { TimeChart } from '../chart/TimeChart';
import { useBookData } from '../data/BookData';
import { formatCount } from '../format';
import { findItemLink } from '../list/columns';
import { readHashQuery, writeHashQuery } from '../list/hashQuery';
import { ListTable } from '../list/ListTable';
import { entriesOfPeriod } from '../report/entries';
import { loadReportData, REPORT_KEY } from '../report/loadBook';
import { EntryDetails } from '../konten/EntryDetails';
import { accountTree, amountInNode, entriesOfNode, findNode, runningYear, type AccountNode } from '../konten/accountTree';
import { entryListConfig, entryRows, type EntryRow } from '../konten/entryList';
import { amountText, periodOfHash, queryOf } from '../konten/KontenplanPage';
import { kontenplanChartConfig } from '../konten/kontenplanChart';
import { AccountFilter, AccountFlyout, RESET_ACCOUNTS, type FilterVariant } from './AccountFilter';

export const IST_PROTO_HASH = '#konten/ist-prototyp';
export const IST_PROTO_TITLE = 'IST';
const DESCRIPTION = 'Die Bewegungen deiner Konten und Kategorien im Zeitraum, mit allen Einträgen.';
const ACCOUNT_PARAM = 'konto';
const ALL_ACCOUNTS = 'Alle Konten';

/** The variant of the address: "/?variant=B#…". The default is A. */
export function readVariant(): FilterVariant {
  const value = new URLSearchParams(window.location.search).get('variant')?.toUpperCase();
  return value === 'B' || value === 'C' ? value : 'A';
}

/** The hash of the page "IST" with one account as the filter. */
export function istHash(account?: string): string {
  return account === undefined ? IST_PROTO_HASH : `${IST_PROTO_HASH}?${ACCOUNT_PARAM}=${encodeURIComponent(account).replace(/%3A/gi, ':')}`;
}

/** "?konto=Assets:Bank:Giro,Expenses:Wohnen&q=miete" → the ids of the accounts. */
function accountsOf(subPath?: string): string[] {
  const value = new URLSearchParams(queryOf(subPath).replace(/^\?/, '')).get(ACCOUNT_PARAM) ?? '';
  return value === '' ? [] : value.split(',');
}

/** Writes the accounts into the hash and keeps each other parameter. */
function writeAccounts(ids: readonly string[]): void {
  const hash = window.location.hash || IST_PROTO_HASH;
  const index = hash.indexOf('?');
  const params = new URLSearchParams(index < 0 ? '' : hash.slice(index + 1));
  if (ids.length === 0) params.delete(ACCOUNT_PARAM);
  else params.set(ACCOUNT_PARAM, ids.join(','));
  const query = params.toString().replace(/%3A/gi, ':').replace(/%2C/gi, ',');
  window.location.hash = `${IST_PROTO_HASH}${query === '' ? '' : `?${query}`}`;
}

/** The row that stands for the selection: one row, or a group of the selected rows. */
function selectionNode(nodes: AccountNode[]): AccountNode | undefined {
  if (nodes.length === 0) return undefined;
  if (nodes.length === 1) return nodes[0];
  return {
    id: 'auswahl',
    name: `${formatCount(nodes.length)} Konten und Kategorien`,
    isGroup: true,
    isCategory: nodes.every((node) => node.isCategory),
    amount: null,
    units: [],
    closed: false,
    hasAccount: false,
    scope: nodes.flatMap((node) => node.scope),
    children: nodes,
  };
}

/** The switch bar of the variants. Only `npm run dev` shows it. */
function VariantBar({ variant }: { variant: FilterVariant }) {
  if (!import.meta.env.DEV) return null;
  const texts: Record<FilterVariant, string> = {
    A: 'A: Liste im Popover',
    B: 'B: Baum im Popover',
    C: 'C: Baum im Flyout',
  };
  return (
    <EuiBottomBar paddingSize="s">
      <EuiFlexGroup gutterSize="s" alignItems="center" responsive={false}>
        <EuiFlexItem grow={false}>
          <EuiText size="s">Prototyp #459, Variante:</EuiText>
        </EuiFlexItem>
        {(['A', 'B', 'C'] as const).map((key) => (
          <EuiFlexItem grow={false} key={key}>
            <EuiButtonEmpty size="s" color="text" iconType={key === variant ? 'check' : undefined} href={`?variant=${key}${window.location.hash}`}>
              {texts[key]}
            </EuiButtonEmpty>
          </EuiFlexItem>
        ))}
      </EuiFlexGroup>
    </EuiBottomBar>
  );
}

export function IstProtoPage({ subPath }: { subPath?: string }) {
  const variant = readVariant();
  const report = useBookData(REPORT_KEY, loadReportData);
  const data = report.status === 'ready' ? report.data : null;
  const [openId, setOpenId] = useState<string | undefined>(undefined);
  const [isAccountFlyoutOpen, setIsAccountFlyoutOpen] = useState(false);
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

  const book = useMemo(() => [...(data?.books ?? [])].sort((a, b) => b.year - a.year)[0], [data]);
  const today = book?.today;
  const running = today?.slice(0, 7);
  const hashPeriod = running ? periodOfHash(subPath, running) : undefined;
  const period = useMemo<Period | undefined>(
    () => (today ? (hashPeriod ?? runningYear(today)) : undefined),
    [today, hashPeriod?.from, hashPeriod?.to],
  );
  const ranges = useMemo(() => (running ? actualRanges(running) : []), [running]);
  const first = useMemo(() => {
    if (!book) return undefined;
    const years = [...book.entries.map((entry) => entry.date), ...book.accounts.map((account) => account.open), book.today].map((date) => date.slice(0, 4));
    return `${years.reduce((min, year) => (year < min ? year : min))}-01`;
  }, [book]);
  const tree = useMemo(
    () => (book && period ? accountTree({ accounts: book.accounts, entries: book.entries, categories: book.categories, today: book.today, period }) : []),
    [book, period],
  );

  const accountKey = accountsOf(subPath).join(',');
  const selectedNodes = useMemo(
    () => (accountKey === '' ? [] : accountKey.split(',')).map((id) => findNode(tree, id)).filter((node): node is AccountNode => node !== undefined),
    [tree, accountKey],
  );
  const selectedIds = useMemo(() => selectedNodes.map((node) => node.id), [selectedNodes]);
  const selected = useMemo(() => selectionNode(selectedNodes), [selectedNodes]);
  const isMixed = selectedNodes.some((node) => node.isCategory) && selectedNodes.some((node) => !node.isCategory);

  const own = useMemo(() => (book ? (selected ? entriesOfNode(book.entries, selected) : book.entries) : []), [book, selected]);
  const entries = useMemo<EntryRow[]>(() => {
    if (!book || !period) return [];
    return entryRows(entriesOfPeriod(own, period.from, period.to), book.categories).map((row) => {
      const amount = selected ? amountInNode(row.entry, selected) : undefined;
      return amount === undefined ? row : { ...row, amount };
    });
  }, [book, own, period, selected]);
  const chart = useMemo(
    () => (book && period && !isMixed ? kontenplanChartConfig({ tree, selected, entries: book.entries, period, today: book.today }) : null),
    [book, tree, selected, period, isMixed],
  );

  const selectPeriod = useCallback((next: Period) => {
    window.location.hash = `${IST_PROTO_HASH}${periodQuery(next, queryOf(window.location.hash))}`;
  }, []);
  const title = selected?.name ?? ALL_ACCOUNTS;
  const listConfig = useMemo(() => entryListConfig({ title }), [title]);

  useEffect(() => setOpenId(undefined), [accountKey]);
  // One flyout shows next to the list: the details of an entry close the flyout of the accounts.
  const openItem = useCallback((row: EntryRow) => {
    setIsAccountFlyoutOpen(false);
    setOpenId(row.id);
  }, []);
  const close = useCallback(() => setOpenId(undefined), []);
  const open = openId === undefined ? undefined : entries.find((row) => row.id === openId);
  const changeAccountFlyout = useCallback((isOpen: boolean) => {
    if (isOpen) setOpenId(undefined);
    setIsAccountFlyoutOpen(isOpen);
  }, []);

  const header = (
    <EuiPageTemplate.Header
      pageTitle={IST_PROTO_TITLE}
      description={DESCRIPTION}
      rightSideItems={[
        ...(period && first && running ? [<PeriodControl key="period" period={period} ranges={ranges} first={first} last={running} onChange={selectPeriod} />] : []),
        <EuiBadge key="proto" color="warning">Prototyp, Variante {variant}</EuiBadge>,
        ...(data?.isDemo ? [<EuiBadge key="badge">Testbuch</EuiBadge>] : []),
      ]}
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

  const selectedAmount = selected && !selected.isGroup ? amountText(selected) : undefined;
  return (
    <>
      {header}
      <EuiPageTemplate.Section>
        {chart && (
          <>
            <TimeChart {...chart} height={260} />
            <EuiSpacer size="l" />
          </>
        )}
        {isMixed && (
          <>
            <EuiText size="s" color="subdued">
              <p>Das Diagramm zeigt Konten oder Kategorien. Wähl nur Konten oder nur Kategorien aus, dann siehst du das Diagramm.</p>
            </EuiText>
            <EuiSpacer size="l" />
          </>
        )}
        {/* FL-9: the active filter shows near the content, with the action that removes it. */}
        <EuiFlexGroup gutterSize="m" responsive={false} wrap alignItems="baseline">
          <EuiFlexItem grow={false}>
            <EuiTitle size="m">
              <h2>{title}</h2>
            </EuiTitle>
          </EuiFlexItem>
          {selectedNodes.length > 1 && (
            <EuiFlexItem grow={false}>
              <EuiText size="s" color="subdued">
                {selectedNodes.map((node) => node.name).join(', ')}
              </EuiText>
            </EuiFlexItem>
          )}
          {selected && (
            <EuiFlexItem grow={false}>
              <EuiLink onClick={() => writeAccounts([])}>{RESET_ACCOUNTS}</EuiLink>
            </EuiFlexItem>
          )}
          {selectedAmount && (
            <EuiFlexItem grow={false}>
              <EuiText size="s" className="eui-textNumber eui-textNoWrap">
                {selectedAmount}
              </EuiText>
            </EuiFlexItem>
          )}
        </EuiFlexGroup>
        <EuiSpacer size="m" />
        {period && today && entries.length === 0 && own.length > 0 ? (
          <EuiEmptyPrompt
            hasBorder={false}
            titleSize="xs"
            title={<h3>Keine Einträge in diesem Zeitraum</h3>}
            body={<p>{`${title} hat für ${periodText(period)} keinen Eintrag.`}</p>}
            actions={
              <EuiButton fill onClick={() => writeAccounts([])}>
                {RESET_ACCOUNTS}
              </EuiButton>
            }
          />
        ) : (
          <ListTable
            config={listConfig}
            items={entries}
            isLoading={data === null}
            onOpenItem={openItem}
            openItemId={open?.id}
            onCloseItem={close}
            query={query}
            onQueryChange={changeQuery}
            filterControls={
              <AccountFilter
                variant={variant}
                tree={tree}
                selected={selectedIds}
                onChange={writeAccounts}
                isFlyoutOpen={isAccountFlyoutOpen}
                onFlyoutChange={changeAccountFlyout}
              />
            }
          />
        )}
      </EuiPageTemplate.Section>
      {open && <EntryDetails row={open} categories={book?.categories} onClose={close} returnFocusTo={() => findItemLink(open.id)} />}
      {variant === 'C' && isAccountFlyoutOpen && !open && (
        <AccountFlyout tree={tree} selected={selectedIds} onChange={writeAccounts} onClose={() => setIsAccountFlyoutOpen(false)} />
      )}
      <VariantBar variant={variant} />
    </>
  );
}
