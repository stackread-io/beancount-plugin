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
import { useEffect, useMemo, useState } from 'react';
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
import { formatLongDate, formatWholeAmount } from '../format';
import { euiI18nMapping } from '../i18n';
import { LoadErrorBanner } from './LoadErrorBanner';
import { loadReportData } from './loadBook';
import { bookedUntil, categoryRows, hasBooked, hasBudget, hasTransactions, monthTotals } from './model';
import { monthChartConfig } from './monthChart';
import { gridViewPath, parseGridView, type GridView } from './monthGrid';
import type { Book, CategoryKind, ReportData } from './types';
import { YearGridTab } from './YearGridTab';

export const REPORT_HASH = '#bericht';

/** The tabs of the page, in their order. Tickets #78 and #79 of spec #73 add two more tabs. */
const TABS = [
  { id: 'ausgaben', label: 'Ausgaben', kind: 'expense' },
  { id: 'einnahmen', label: 'Einnahmen', kind: 'income' },
] as const satisfies ReadonlyArray<{ id: string; label: string; kind: CategoryKind }>;

export type ReportTabId = (typeof TABS)[number]['id'];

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

  // The newest year is first in the select and is the default.
  const books = [...data.books].sort((a, b) => b.year - a.year);
  const { tab, view, year } = parseReportPath(subPath);
  const book = books.find((item) => item.year === year) ?? books[0];

  // ST-3: the whole page is empty, so the empty state replaces the page header and the content.
  if (!book || !books.some(hasTransactions)) {
    return (
      <EuiPageTemplate.EmptyPrompt
        title={<h2>Noch keine Buchungen</h2>}
        body={<p>Importiere im Chat einen Kontoauszug. Dann zeigt der Bericht deine Ausgaben und Einnahmen.</p>}
      />
    );
  }

  const newestYear = books[0].year;
  // An unknown view of the hash does not stay in the hash after a change of the year.
  const { kind } = TABS.find((item) => item.id === tab)!;
  const viewPath = gridViewPath(kind, parseGridView(view));
  const hashOf = (tabId: ReportTabId, ofYear: number = book.year, ofView?: string) =>
    reportHash(tabId, ofYear === newestYear ? undefined : ofYear, ofView);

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
          tabHref={hashOf}
          gridView={parseGridView(view)}
          onSelectGridView={(kind, next) => onNavigate(hashOf(tab, book.year, gridViewPath(kind, next)))}
        />
      </EuiPageTemplate.Section>
    </>
  );
}

function ReportContent({
  book,
  tab,
  tabHref,
  gridView,
  onSelectGridView,
}: {
  book: Book;
  tab: ReportTabId;
  tabHref: (tab: ReportTabId) => string;
  /** The view of the year grid of the tabs "Ausgaben" and "Einnahmen". */
  gridView: GridView;
  onSelectGridView: (kind: CategoryKind, view: GridView) => void;
}) {
  const { kind } = TABS.find((item) => item.id === tab)!;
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
              {item.label}
            </EuiTab>
          ))}
        </EuiTabs>
        <EuiSpacer size="m" />
        <YearGridTab
          book={book}
          kind={kind}
          rows={rows}
          view={gridView}
          onSelectView={(next) => onSelectGridView(kind, next)}
        />
      </EuiPanel>
    </>
  );
}
