// Page "Bericht" (PT-1) of the app "Haushaltsbuch": the chart of the selected tab in panel 1, the
// tabs in panel 2. Put it into AppFrame (PT-11) as a child.
// EUI pages (read December 2026, CR-15, IM-1): components/templates/page-template/ (a fully empty
// page uses EuiPageTemplate.EmptyPrompt without a page header), components/layout/page-header/
// (pageTitle, description, rightSideItems: the first item is at the right end),
// components/containers/tabs/ (EuiTab with href for primary page content; the selected tab follows
// the URL hash), components/display/badge/ (default color), components/display/callout/ (always a
// title; title and text; the default icon of the color), components/display/empty-prompt/,
// components/display/skeleton/ (EuiSkeletonRectangle with isLoading and contentAriaLabel),
// components/forms/selection/basic-select/ (EuiSelect in EuiFormRow with a label),
// components/containers/panel/; see src/chart/TimeChart.tsx for the chart and
// src/report/YearGridTab.tsx for the content of the tabs "Ausgaben" and "Einnahmen".
// Rules: AP-1, B-1, B-3 and B-5a (no metric row: the chart that answers the primary goal is first),
// PG-1 (title and a description of one sentence), PG-2 (breadcrumbs in AppFrame), PG-3 (tabs of
// size "m", the tab and the view of its button group in the hash "#bericht/<tab>/<view>"), FL-8 (the year in the page header, a select only
// for more years, the selected year in the hash), CR-10 and ST-1 to ST-4 (empty states without a
// button: the action is only in the chat; a skeleton with a label while the data loads), HS-7 and
// CR-13 (the badge "Testbuch" has the default color, not a severity color), D-32 (the chart is the
// main content: its title is a heading of level 2), T-1 (info callout), F-8, F-10 and F-13 (each
// value through format.ts), V-11 and the glossary (target group "Private").
// The tab "Unterschiede" (src/report/DifferencesTab.tsx) keeps the open row in the hash:
// "#bericht/unterschiede/<id>". "#bericht/unterschiede/<id>/verlauf" shows the event page of the
// difference (PT-9) in place of the report. Panel 1 of the tab shows the chart of the last selected
// tab "Ausgaben" or "Einnahmen". The count of the tab label is text in brackets (PG-3).
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  EuiBadge,
  EuiCallOut,
  EuiContext,
  EuiEmptyPrompt,
  EuiFormRow,
  EuiPageTemplate,
  EuiPanel,
  EuiSelect,
  EuiSkeletonRectangle,
  EuiSpacer,
  EuiTab,
  EuiTabs,
} from '@elastic/eui';
import { TimeChart } from '../chart/TimeChart';
import { formatCount, formatLongDate, formatWholeAmount } from '../format';
import { euiI18nMapping } from '../i18n';
import { DifferenceEventPage } from './DifferenceEventPage';
import { differences, type Difference } from './differences';
import { DifferencesTab } from './DifferencesTab';
import { LoadErrorBanner } from './LoadErrorBanner';
import { loadReportData } from './loadBook';
import { bookedUntil, categoryRows, hasBooked, hasBudget, hasTransactions, monthTotals } from './model';
import { monthChartConfig } from './monthChart';
import { gridViewPath, parseGridView, type GridView } from './monthGrid';
import type { Book, CategoryKind, ReportData } from './types';
import { YearGridTab } from './YearGridTab';

export const REPORT_HASH = '#bericht';

/**
 * The tabs of the page, in their order. A tab with a `kind` shows the chart of its kind. Ticket
 * #79 of spec #73 adds one more tab.
 */
const TABS = [
  { id: 'ausgaben', label: 'Ausgaben', kind: 'expense' },
  { id: 'einnahmen', label: 'Einnahmen', kind: 'income' },
  { id: 'unterschiede', label: 'Unterschiede', kind: undefined },
] as const satisfies ReadonlyArray<{ id: string; label: string; kind?: CategoryKind }>;

export type ReportTabId = (typeof TABS)[number]['id'];

/** The last part of the hash of the event page of a difference. */
export const HISTORY_SEGMENT = 'verlauf';
/** The breadcrumb of the event page of a difference. */
const HISTORY_CRUMB = 'Verlauf';

/** The empty state of a tab without a booked amount (ST-1, ST-2: the action is only in the chat). */
const NO_BOOKED = {
  expense: {
    title: 'Noch keine Ausgaben',
    body: 'Der Bericht zeigt Ausgaben, sobald eine Buchung auf eine Ausgaben-Kategorie geht.',
  },
  income: {
    title: 'Noch keine Einnahmen',
    body: 'Der Bericht zeigt Einnahmen, sobald eine Buchung auf eine Einnahmen-Kategorie geht.',
  },
} as const;

// "Bericht wird geladen": the skeleton label of src/i18n.ts is for a plural ("Buchungen werden
// geladen"), so the page sets the singular form for its skeleton.
const SKELETON_MAPPING = {
  ...euiI18nMapping,
  'euiSkeletonLoading.loadingAriaText': '{contentAriaLabel} wird geladen',
  'euiSkeletonLoading.loadedAriaText': '{contentAriaLabel} geladen',
};

/**
 * "einnahmen/unterschied?jahr=2025" → the tab "einnahmen", the view "unterschied" of its button
 * group and the year 2025. An unknown tab gives "ausgaben". `view` is the part after the tab.
 */
export function parseReportPath(subPath?: string): { tab: ReportTabId; view?: string; year?: number } {
  const [path, query = ''] = (subPath ?? '').split('?');
  const [tabPart, viewPart] = path.split('/');
  const tab = TABS.find((item) => item.id === tabPart)?.id ?? TABS[0].id;
  const year = Number(new URLSearchParams(query).get('jahr'));
  return { tab, view: viewPart || undefined, year: Number.isInteger(year) && year > 0 ? year : undefined };
}

/**
 * The hash of a tab. The newest year is the default and has no part in the hash (PG-3, FL-8).
 * `view` is the selected view of the button group of the tab; the default view has no part.
 */
export function reportHash(tab: ReportTabId, year?: number, view?: string): string {
  return `${REPORT_HASH}/${tab}${view === undefined ? '' : `/${view}`}${year === undefined ? '' : `?jahr=${year}`}`;
}

/** A part of the hash as text: a browser can encode a letter of an account, for example "ü". */
function decodeSegment(segment: string): string {
  try {
    return decodeURIComponent(segment);
  } catch {
    return segment;
  }
}

/**
 * The parts of the hash after the tab: "unterschiede/Expenses:Auto-04/verlauf?jahr=2025" gives
 * "Expenses:Auto-04" and "verlauf". The tab "Unterschiede" keeps its open row there (PG-3).
 */
export function reportSegments(subPath?: string): string[] {
  const [path] = (subPath ?? '').split('?');
  return path
    .split('/')
    .slice(1)
    .filter((segment) => segment !== '')
    .map(decodeSegment);
}

/** The hash of the tab "Unterschiede" with the open row and, with `history`, its event page. */
export function differenceHash(year: number | undefined, id?: string, history = false): string {
  const parts = id === undefined ? [] : history ? [id, HISTORY_SEGMENT] : [id];
  return reportHash('unterschiede', year, parts.length > 0 ? parts.join('/') : undefined);
}

/**
 * The breadcrumbs of the page "Bericht" after the app name (PG-2). On the event page of a
 * difference, "Bericht" is a link back to the open row, and "Verlauf" is the current page.
 */
export function reportCrumbs(pageLabel: string, subPath?: string): Array<{ label: string; hash?: string }> {
  const { tab, year } = parseReportPath(subPath);
  const segments = reportSegments(subPath);
  if (tab !== 'unterschiede' || segments.length !== 2 || segments[1] !== HISTORY_SEGMENT) {
    return [{ label: pageLabel }];
  }
  return [{ label: pageLabel, hash: differenceHash(year, segments[0]) }, { label: HISTORY_CRUMB }];
}

export interface ReportPageProps {
  /** The part of the hash after "#bericht/": the tab and the year. */
  subPath?: string;
  /** Loads the books. Default: the data loader of the app. */
  load?: () => Promise<ReportData>;
  /** Called with the new hash when the user selects a year or a view. Default: it sets `location.hash`. */
  onNavigate?: (hash: string) => void;
}

export function ReportPage({
  subPath,
  load = loadReportData,
  onNavigate = (hash) => {
    window.location.hash = hash;
  },
}: ReportPageProps) {
  const [data, setData] = useState<ReportData | null>(null);
  useEffect(() => {
    let current = true;
    void load().then((loaded) => {
      if (current) setData(loaded);
    });
    return () => {
      current = false;
    };
  }, [load]);

  // Panel 1 of the tab "Unterschiede" shows the chart of the last selected tab with a kind.
  const parsed = parseReportPath(subPath);
  const tabKind: CategoryKind | undefined = TABS.find((item) => item.id === parsed.tab)?.kind;
  const [lastKind, setLastKind] = useState<CategoryKind>('expense');
  useEffect(() => {
    if (tabKind) setLastKind(tabKind);
  }, [tabKind]);

  // The newest year is first in the select and is the default.
  const books = useMemo(() => [...(data?.books ?? [])].sort((a, b) => b.year - a.year), [data]);
  const book: Book | undefined = books.find((item) => item.year === parsed.year) ?? books[0];
  const differenceItems = useMemo(() => (book ? differences(book) : []), [book]);
  const newestYear = books[0]?.year;
  // The newest year has no part in the hash (FL-8).
  const hashYear = book && book.year !== newestYear ? book.year : undefined;
  const hashOf = useCallback(
    (tabId: ReportTabId, ofYear: number | undefined = book?.year, ofView?: string) =>
      reportHash(tabId, ofYear === newestYear ? undefined : ofYear, ofView),
    [book, newestYear],
  );
  const openDifference = useCallback(
    (id?: string) => onNavigate(differenceHash(hashYear, id)),
    [onNavigate, hashYear],
  );

  // A row that the book does not have leaves the hash, so that the hash and the breadcrumbs of
  // the app agree with the page (PG-2, PG-3).
  const wantedId = parsed.tab === 'unterschiede' ? reportSegments(subPath)[0] : undefined;
  const unknownId = data !== null && wantedId !== undefined && !differenceItems.some((item) => item.id === wantedId);
  useEffect(() => {
    if (unknownId) onNavigate(differenceHash(hashYear));
  }, [unknownId, hashYear, onNavigate]);

  if (!data) {
    return (
      <>
        <EuiPageTemplate.Header pageTitle="Bericht" />
        <EuiPageTemplate.Section>
          <EuiContext i18n={{ mapping: SKELETON_MAPPING }}>
            <EuiSkeletonRectangle isLoading contentAriaLabel="Bericht" width="100%" height={320} borderRadius="m" />
          </EuiContext>
        </EuiPageTemplate.Section>
      </>
    );
  }

  const { tab, view } = parsed;
  const segments = reportSegments(subPath);

  // ST-3: the whole page is empty, so the empty state replaces the page header and the content.
  if (!book || !books.some(hasTransactions)) {
    return (
      <EuiPageTemplate.EmptyPrompt
        title={<h2>Noch keine Buchungen</h2>}
        body={<p>Importiere im Chat einen Kontoauszug. Dann zeigt der Bericht deine Ausgaben und Einnahmen.</p>}
      />
    );
  }

  // The event page of one difference replaces the report (PT-9). An unknown id shows the list.
  const openId = tab === 'unterschiede' ? segments[0] : undefined;
  const eventDifference =
    segments[1] === HISTORY_SEGMENT ? differenceItems.find((item) => item.id === openId) : undefined;
  if (eventDifference) {
    return (
      <DifferenceEventPage
        book={book}
        difference={eventDifference}
        differences={differenceItems}
        hash={differenceHash(hashYear, eventDifference.id, true)}
      />
    );
  }

  // An unknown view of the hash does not stay in the hash after a change of the year.
  const viewPath = tabKind ? gridViewPath(tabKind, parseGridView(view)) : undefined;

  // The first item of rightSideItems is at the right end (page-header page).
  const rightSideItems = [
    ...(books.length > 1
      ? [
          <EuiFormRow key="year" label="Jahr" display="columnCompressed">
            <EuiSelect
              compressed
              options={books.map((item) => ({ value: String(item.year), text: String(item.year) }))}
              value={String(book.year)}
              onChange={(event) => onNavigate(hashOf(tab, Number(event.target.value), viewPath))}
            />
          </EuiFormRow>,
        ]
      : []),
    ...(data.isDemo ? [<EuiBadge key="demo">Testbuch</EuiBadge>] : []),
  ];

  return (
    <>
      <EuiPageTemplate.Header
        pageTitle={`Bericht ${book.year}`}
        description={`Buchungen bis ${formatLongDate(bookedUntil(book))}.`}
        rightSideItems={rightSideItems}
      />
      <EuiPageTemplate.Section>
        {data.loadError && <LoadErrorBanner error={data.loadError} />}
        <ReportContent
          book={book}
          tab={tab}
          kind={tabKind ?? lastKind}
          tabHref={hashOf}
          gridView={parseGridView(view)}
          onSelectGridView={(kind, next) => onNavigate(hashOf(tab, book.year, gridViewPath(kind, next)))}
          differences={differenceItems}
          openDifferenceId={openId}
          onOpenDifference={openDifference}
          differenceHistoryHref={(id) => differenceHash(hashYear, id, true)}
        />
      </EuiPageTemplate.Section>
    </>
  );
}

function ReportContent({
  book,
  tab,
  kind,
  tabHref,
  gridView,
  onSelectGridView,
  differences: differenceItems,
  openDifferenceId,
  onOpenDifference,
  differenceHistoryHref,
}: {
  book: Book;
  tab: ReportTabId;
  /** The kind of the chart in panel 1. */
  kind: CategoryKind;
  tabHref: (tab: ReportTabId) => string;
  /** The view of the year grid of the tabs "Ausgaben" and "Einnahmen". */
  gridView: GridView;
  onSelectGridView: (kind: CategoryKind, view: GridView) => void;
  differences: Difference[];
  openDifferenceId?: string;
  onOpenDifference: (id?: string) => void;
  differenceHistoryHref: (id: string) => string;
}) {
  // The callout is about the book. The chart shows a budget only when the rows of its tab have one.
  const withBudget = useMemo(() => hasBudget(book), [book]);
  const rows = useMemo(() => categoryRows(book, kind), [book, kind]);
  const chart = useMemo(() => {
    if (!hasBooked(rows)) return null;
    const tabHasBudget = rows.some((row) => row.budget > 0);
    return monthChartConfig(kind, book.year, monthTotals(rows), tabHasBudget);
  }, [rows, kind, book.year]);

  return (
    <>
      {!withBudget && (
        <>
          <EuiCallOut
            title="Noch kein Budget"
            text={`Lege im Chat ein Budget an, zum Beispiel „Budget für Lebensmittel: ${formatWholeAmount(
              400,
            )} im Monat“. Dann zeigt der Bericht den Unterschied zum Budget.`}
          />
          <EuiSpacer size="l" />
        </>
      )}
      {chart ? (
        <TimeChart {...chart} titleLevel={2} />
      ) : (
        <EuiPanel hasBorder>
          <EuiEmptyPrompt
            hasBorder={false}
            title={<h2>{NO_BOOKED[kind].title}</h2>}
            body={<p>{NO_BOOKED[kind].body}</p>}
          />
        </EuiPanel>
      )}
      <EuiSpacer size="l" />
      <EuiPanel hasBorder>
        <EuiTabs size="m" bottomBorder={false}>
          {TABS.map((item) => (
            <EuiTab key={item.id} href={tabHref(item.id)} isSelected={item.id === tab}>
              {item.id === 'unterschiede' ? `${item.label} (${formatCount(differenceItems.length)})` : item.label}
            </EuiTab>
          ))}
        </EuiTabs>
        <EuiSpacer size="m" />
        {tab === 'unterschiede' ? (
          <DifferencesTab
            book={book}
            items={differenceItems}
            openId={openDifferenceId}
            onOpen={onOpenDifference}
            historyHref={differenceHistoryHref}
          />
        ) : (
          <YearGridTab
            book={book}
            kind={kind}
            rows={rows}
            view={gridView}
            onSelectView={(next) => onSelectGridView(kind, next)}
          />
        )}
      </EuiPanel>
    </>
  );
}
