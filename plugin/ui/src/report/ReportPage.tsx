// Page "Jahresbericht" (PT-1) of the app "Haushaltsbuch": the warning for a low balance under the page
// header, the chart of the selected tab in panel 1, the tabs in panel 2. Put it into AppFrame
// (PT-11) as a child.
// The page reads the book only through the data layer (ADR 0011, layer L6): no fetch and no tool
// name here. `ReportPage` has the states of the data (ST-4: a skeleton for the first load; E-15:
// the state of a page without data keeps the page header, src/app/PageState.tsx; HS-10 and ST-7:
// after a change of the book the page shows the new data without a skeleton and without a toast).
// `ReportView` shows loaded data.
// EUI pages (read December 2026, CR-15, IM-1): components/templates/page-template/ (a fully empty
// page uses EuiPageTemplate.EmptyPrompt without a page header), components/layout/page-header/
// (pageTitle, description, rightSideItems: the first item is at the right end),
// components/containers/tabs/ (EuiTab with href for primary page content; the selected tab follows
// the URL hash), components/display/badge/ (default color; one line that truncates at the width of
// its parent and puts its text into the title attribute; icons on the left side), components/display/text/
// (size "xs", color "subdued", only text in a <p>), components/layout/flex/ (wrap),
// components/display/callout/ (always a title), components/navigation/link/, components/display/empty-prompt/,
// components/display/skeleton/ (EuiSkeletonRectangle with isLoading and contentAriaLabel),
// components/forms/selection/basic-select/ (EuiSelect in EuiFormRow with a label),
// components/containers/panel/; see src/chart/TimeChart.tsx for the chart and
// src/report/YearGridTab.tsx for the content of the tabs "Ausgaben" and "Einnahmen".
// Rules: AP-1, B-1, B-3 and B-5a (no metric row: the chart that answers the primary goal is first),
// PG-1 (title and a description of one sentence), PG-2 (no breadcrumbs; the event page of a difference has the link "Zurück zu Jahresbericht"), V-11 (the title is the menu label, spec #131, R5), PG-3 (tabs of
// size "m", the tab and the view of its button group in the hash "#bericht/<tab>/<view>"), FL-8 (the year in the page header, a select only
// for more years, the selected year in the hash; the horizon of the forecast in the chart panel,
// exception Q7 of spec #73), E-20a, T-2, CR-2, A-4 and HS-3 (warning badge on each tab when the
// expected balance goes below zero, spec #135, V6: the fact in the badge, the cause and the
// recommendation as small visible text, one link of verb and noun; no warning callout), CR-10 and
// ST-1 to ST-4 (empty states without a
// button: the action is only in the chat; a skeleton with a label while the data loads), HS-7 and
// CR-13 (the badge "Testbuch" has the default color, not a severity color), D-32 (the chart is the
// main content: its title is a heading of level 2), T-1 (info callout), F-8, F-10 and F-13 (each
// value through format.ts), V-11 and the glossary (target group "Private").
// The tab "Unterschiede" (src/report/DifferencesTab.tsx) keeps the open row in the hash:
// "#bericht/unterschiede/<id>". "#bericht/unterschiede/<id>/verlauf" shows the event page of the
// difference (PT-9) in place of the report. Panel 1 of the tab shows the chart of the last selected
// tab "Ausgaben" or "Einnahmen". The count of the tab label is text in brackets (PG-3).
// The tab "Forecast" (src/report/ForecastTab.tsx) keeps its view and its horizon in the hash:
// "#bericht/prognose/<view>/<months>". Panel 1 of the tab shows the balance chart with the control
// of the horizon.
// The search text of the table of a tab is in the hash after "q=", next to "jahr=" (PG-3, spec #247
// Q4): "#bericht/unterschiede?jahr=2025&q=kategorie%3Aauto". A key replaces the hash
// (list/hashQuery.ts). The text stays for a change of the year, of the view of the button group, of
// the horizon and of the open row. It drops for a change of the tab and of the view of "Forecast":
// the two lists of "Forecast" have other fields.
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  EuiBadge,
  EuiCallOut,
  EuiContext,
  EuiEmptyPrompt,
  EuiFlexGroup,
  EuiFlexItem,
  EuiFormRow,
  EuiLink,
  EuiPageTemplate,
  EuiPanel,
  EuiSelect,
  EuiSkeletonRectangle,
  EuiSpacer,
  EuiTab,
  EuiTabs,
  EuiText,
} from '@elastic/eui';
import { hasNoData, PageState } from '../app/PageState';
import { TimeChart } from '../chart/TimeChart';
import { useBookData } from '../data/BookData';
import { replaceHash, withHashQuery } from '../list/hashQuery';
import { formatCount, formatLongDate, formatWholeAmount } from '../format';
import { euiI18nMapping } from '../i18n';
import { balanceChartConfig, balanceWarning } from './balanceChart';
import { DifferenceEventPage } from './DifferenceEventPage';
import { differences, type Difference } from './differences';
import { DifferencesTab } from './DifferencesTab';
import { dailyBalance, DEFAULT_HORIZON, hasForecast, HORIZONS, upcomingPayments, variableBudget, type Horizon } from './forecast';
import { DEFAULT_FORECAST_VIEW, FORECAST_VIEWS, ForecastTab, HorizonControl, type ForecastViewId } from './ForecastTab';
import { LoadErrorBanner } from './LoadErrorBanner';
import { loadReportData, REPORT_KEY } from './loadBook';
import { bookedUntil, categoryRows, hasBooked, hasBudget, hasTransactions, monthTotals } from './model';
import { monthChartConfig } from './monthChart';
import { gridViewPath, parseGridView, type GridView } from './monthGrid';
import type { Book, CategoryKind, ReportData } from './types';
import { YearGridTab } from './YearGridTab';

export const REPORT_HASH = '#bericht';
/** The address of the first tab of the page: the link of the side menu opens it. */
export const REPORT_HOME = `${REPORT_HASH}/ausgaben`;
/** The title of the page. It is also the label of its link in the side menu (V-11). */
export const REPORT_TITLE = 'Jahresbericht';

/**
 * The tabs of the page, in their order. A tab with a `kind` shows the chart of its kind. The tab
 * "Forecast" shows the balance chart.
 */
const TABS = [
  { id: 'ausgaben', label: 'Ausgaben', kind: 'expense' },
  { id: 'einnahmen', label: 'Einnahmen', kind: 'income' },
  { id: 'unterschiede', label: 'Unterschiede', kind: undefined },
  { id: 'prognose', label: 'Forecast', kind: undefined },
] as const satisfies ReadonlyArray<{ id: string; label: string; kind?: CategoryKind }>;

export type ReportTabId = (typeof TABS)[number]['id'];

/** The tab of the balance forecast. */
export const FORECAST_TAB: ReportTabId = 'prognose';

/** The view and the horizon of the tab "Forecast" (PG-3). */
export interface ForecastState {
  view: ForecastViewId;
  months: Horizon;
}

/** The last part of the hash of the event page of a difference. */
export const HISTORY_SEGMENT = 'verlauf';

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

// "Jahresbericht wird geladen": the skeleton label of src/i18n.ts is for a plural ("Buchungen werden
// geladen"), so the page sets the singular form for its skeleton.
export const SKELETON_MAPPING = {
  ...euiI18nMapping,
  'euiSkeletonLoading.loadingAriaText': '{contentAriaLabel} wird geladen',
  'euiSkeletonLoading.loadedAriaText': '{contentAriaLabel} geladen',
};

/**
 * "einnahmen/unterschied?jahr=2025&q=auto" → the tab "einnahmen", the view "unterschied" of its
 * button group, the year 2025 and the search text "auto". An unknown tab gives "ausgaben". `view`
 * is the part after the tab. Without "q=", `q` is undefined.
 */
export function parseReportPath(subPath?: string): { tab: ReportTabId; view?: string; year?: number; q?: string } {
  const [path, query = ''] = (subPath ?? '').split('?');
  const [tabPart, viewPart] = path.split('/');
  const tab = TABS.find((item) => item.id === tabPart)?.id ?? TABS[0].id;
  const params = new URLSearchParams(query);
  const year = Number(params.get('jahr'));
  return {
    tab,
    view: viewPart || undefined,
    year: Number.isInteger(year) && year > 0 ? year : undefined,
    q: params.get('q') || undefined,
  };
}

/**
 * The hash of a tab. The newest year is the default and has no part in the hash (PG-3, FL-8).
 * `view` is the selected view of the button group of the tab; the default view has no part.
 * `q` is the search text of the table of the tab; an empty text has no part.
 */
export function reportHash(tab: ReportTabId, year?: number, view?: string, q = ''): string {
  const path = `${REPORT_HASH}/${tab}${view === undefined ? '' : `/${view}`}`;
  return withHashQuery(year === undefined ? path : `${path}?jahr=${year}`, q);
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

/**
 * The hash of the tab "Unterschiede" with the open row and, with `history`, its event page. `q` is
 * the search text of the list.
 */
export function differenceHash(year: number | undefined, id?: string, history = false, q = ''): string {
  const parts = id === undefined ? [] : history ? [id, HISTORY_SEGMENT] : [id];
  return reportHash('unterschiede', year, parts.length > 0 ? parts.join('/') : undefined, q);
}

/**
 * "prognose/variabel/3" → the view "variabel" and the horizon of 3 months. An unknown view gives
 * "zahlungen", an unknown horizon gives 6 months. Each other tab gives the defaults.
 */
export function parseForecastState(subPath?: string): ForecastState {
  const isForecast = parseReportPath(subPath).tab === FORECAST_TAB;
  const [viewPart, monthsPart] = isForecast ? reportSegments(subPath) : [];
  return {
    view: FORECAST_VIEWS.find((item) => item.id === viewPart)?.id ?? DEFAULT_FORECAST_VIEW,
    months: HORIZONS.find((value) => String(value) === monthsPart) ?? DEFAULT_HORIZON,
  };
}

/**
 * The hash of the tab "Forecast" with its view, its horizon and the search text of its list:
 * "#bericht/prognose/zahlungen/6" (PG-3).
 */
export function forecastHash({ view, months }: ForecastState, year?: number, q = ''): string {
  return reportHash(FORECAST_TAB, year, `${view}/${months}`, q);
}

export interface ReportPageProps {
  /** The part of the hash after "#bericht/": the tab and the year. */
  subPath?: string;
  /**
   * Called with the new hash when the user selects a year, a view or a horizon of the forecast.
   * Default: it sets `location.hash`.
   */
  onNavigate?: (hash: string) => void;
  /**
   * Called with the new hash for each change of the search text. Default: `replaceHash`, so the
   * browser history gets no entry for each key.
   */
  onReplace?: (hash: string) => void;
}

function setLocationHash(hash: string): void {
  window.location.hash = hash;
}

/**
 * The page "Bericht" with the book of the data layer. It needs a `BookDataProvider`. The first
 * load shows a skeleton (ST-4). A page without data shows its state under the page header (E-15).
 * After a change of the book, the page shows the new data without a skeleton and keeps its tab,
 * its view and its open row: they are in the hash (HS-10).
 */
export function ReportPage({ subPath, onNavigate, onReplace }: ReportPageProps) {
  const report = useBookData(REPORT_KEY, loadReportData);

  if (report.status === 'loading') {
    return (
      <>
        <EuiPageTemplate.Header pageTitle={REPORT_TITLE} />
        <EuiPageTemplate.Section>
          <EuiContext i18n={{ mapping: SKELETON_MAPPING }}>
            <EuiSkeletonRectangle isLoading contentAriaLabel={REPORT_TITLE} width="100%" height={320} borderRadius="m" />
          </EuiContext>
        </EuiPageTemplate.Section>
      </>
    );
  }
  if (hasNoData(report)) {
    return (
      <>
        <EuiPageTemplate.Header pageTitle={REPORT_TITLE} />
        <PageState state={report} />
      </>
    );
  }
  return <ReportView data={report.data} subPath={subPath} onNavigate={onNavigate} onReplace={onReplace} />;
}

export interface ReportViewProps extends ReportPageProps {
  /** The books of the report and the source of the data. */
  data: ReportData;
}

/** The page "Bericht" for loaded data. `ReportPage` shows it. */
export function ReportView({ data, subPath, onNavigate = setLocationHash, onReplace = replaceHash }: ReportViewProps) {
  // Panel 1 of the tab "Unterschiede" shows the chart of the last selected tab with a kind.
  const parsed = parseReportPath(subPath);
  const tabKind: CategoryKind | undefined = TABS.find((item) => item.id === parsed.tab)?.kind;
  const [lastKind, setLastKind] = useState<CategoryKind>('expense');
  useEffect(() => {
    if (tabKind) setLastKind(tabKind);
  }, [tabKind]);

  // The newest year is first in the select and is the default.
  const books = useMemo(() => [...data.books].sort((a, b) => b.year - a.year), [data]);
  const book: Book | undefined = books.find((item) => item.year === parsed.year) ?? books[0];
  const differenceItems = useMemo(() => (book ? differences(book) : []), [book]);
  const newestYear = books[0]?.year;
  // The newest year has no part in the hash (FL-8).
  const hashYear = book && book.year !== newestYear ? book.year : undefined;
  // The search text of the table of the tab (PG-3, spec #247 Q4). A key replaces the hash and
  // fires no "hashchange", so the page keeps the text in its state. Each navigation gives a new
  // sub path with the text that stays, or without a text: the page then takes the text of the
  // sub path in the same render (no effect, so no render with the old text).
  const [typed, setTyped] = useState<{ subPath?: string; text: string }>({ subPath, text: parsed.q ?? '' });
  const search = typed.subPath === subPath ? typed.text : (parsed.q ?? '');
  const setSearch = useCallback((text: string) => setTyped({ subPath, text }), [subPath]);
  const hashOf = useCallback(
    (tabId: ReportTabId, ofYear: number | undefined = book?.year, ofView?: string) =>
      // The search text stays on the same tab and drops on another tab: each tab has its own fields.
      reportHash(tabId, ofYear === newestYear ? undefined : ofYear, ofView, tabId === parsed.tab ? search : ''),
    [book, newestYear, parsed.tab, search],
  );
  const changeSearch = useCallback(
    (text: string) => {
      setSearch(text);
      onReplace(reportHash(parsed.tab, hashYear, parsed.view === undefined ? undefined : reportSegments(subPath).join('/'), text));
    },
    [onReplace, setSearch, parsed.tab, parsed.view, hashYear, subPath],
  );
  const openDifference = useCallback(
    (id?: string) => onNavigate(differenceHash(hashYear, id, false, search)),
    [onNavigate, hashYear, search],
  );

  // A row that the book does not have leaves the hash, so that the hash agrees with the page
  // (PG-3).
  const wantedId = parsed.tab === 'unterschiede' ? reportSegments(subPath)[0] : undefined;
  const unknownId = wantedId !== undefined && !differenceItems.some((item) => item.id === wantedId);
  useEffect(() => {
    if (unknownId) onNavigate(differenceHash(hashYear, undefined, false, search));
  }, [unknownId, hashYear, onNavigate, search]);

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
        hash={differenceHash(hashYear, eventDifference.id, true, search)}
        backLink={{ label: `Zurück zu ${REPORT_TITLE}`, href: differenceHash(hashYear, eventDifference.id) }}
        query={search}
        onQueryChange={changeSearch}
      />
    );
  }

  // An unknown view of the hash does not stay in the hash after a change of the year. The tab
  // "Forecast" keeps its view and its horizon.
  const forecastState = parseForecastState(subPath);
  const viewPath = tabKind
    ? gridViewPath(tabKind, parseGridView(view))
    : tab === FORECAST_TAB
      ? `${forecastState.view}/${forecastState.months}`
      : undefined;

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
        pageTitle={`${REPORT_TITLE} ${book.year}`}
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
          search={search}
          onSearch={changeSearch}
          differences={differenceItems}
          openDifferenceId={openId}
          onOpenDifference={openDifference}
          differenceHistoryHref={(id) => differenceHash(hashYear, id, true)}
          forecast={forecastState}
          forecastHref={(state, keepSearch = false) => forecastHash(state, hashYear, keepSearch ? search : '')}
          onNavigate={onNavigate}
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
  search,
  onSearch,
  differences: differenceItems,
  openDifferenceId,
  onOpenDifference,
  differenceHistoryHref,
  forecast: selected,
  forecastHref,
  onNavigate,
}: {
  book: Book;
  tab: ReportTabId;
  /** The kind of the chart in panel 1. */
  kind: CategoryKind;
  tabHref: (tab: ReportTabId) => string;
  /** The view of the year grid of the tabs "Ausgaben" and "Einnahmen". */
  gridView: GridView;
  onSelectGridView: (kind: CategoryKind, view: GridView) => void;
  /**
   * The search text of the table of the tab and its change (PG-3). The text is in the hash after
   * "q=". The tabs "Unterschiede" and "Forecast" give it to ListTable, the tabs "Ausgaben" and
   * "Einnahmen" to MonthGrid.
   */
  search: string;
  onSearch: (text: string) => void;
  differences: Difference[];
  openDifferenceId?: string;
  onOpenDifference: (id?: string) => void;
  differenceHistoryHref: (id: string) => string;
  /** The view and the horizon of the hash. They apply only on the tab "Forecast". */
  forecast: ForecastState;
  /** The hash of the tab "Forecast". With `keepSearch`, the hash keeps the search text. */
  forecastHref: (state: ForecastState, keepSearch?: boolean) => string;
  onNavigate: (hash: string) => void;
}) {
  const isForecast = tab === FORECAST_TAB;
  // The other tabs keep the last view and horizon of the tab "Forecast": the warning and the link
  // of the tab use them.
  const [remembered, setRemembered] = useState(selected);
  useEffect(() => {
    if (isForecast) setRemembered({ view: selected.view, months: selected.months });
  }, [isForecast, selected.view, selected.months]);
  const forecast = isForecast ? selected : remembered;

  // The callout is about the book. The chart shows a budget only when the rows of its tab have one.
  const withBudget = useMemo(() => hasBudget(book), [book]);
  const rows = useMemo(() => categoryRows(book, kind), [book, kind]);
  const chart = useMemo(() => {
    if (!hasBooked(rows)) return null;
    const tabHasBudget = rows.some((row) => row.budget > 0);
    return monthChartConfig(kind, book.year, monthTotals(rows), tabHasBudget);
  }, [rows, kind, book.year]);

  // The forecast of the horizon: the warning shows on each tab (B-3, E-20a).
  const days = useMemo(() => dailyBalance(book, forecast.months), [book, forecast.months]);
  const payments = useMemo(() => upcomingPayments(book, forecast.months), [book, forecast.months]);
  const variable = useMemo(() => variableBudget(book, forecast.months), [book, forecast.months]);
  const warning = useMemo(() => balanceWarning(days, payments, variable), [days, payments, variable]);
  const balanceChart = useMemo(
    () => (isForecast ? balanceChartConfig(book, forecast.months, days) : null),
    [isForecast, book, forecast.months, days],
  );

  return (
    <>
      {warning && (
        <>
          {/* E-20a (spec #135, V6): one row that wraps, under the page header. The badge in the
              warning color with the warning icon has the fact. Not the danger color, no callout. */}
          <EuiFlexGroup gutterSize="s" alignItems="center" responsive={false} wrap>
            <EuiFlexItem grow={false}>
              <EuiBadge color="warning" iconType="warning">
                {warning.title}
              </EuiBadge>
            </EuiFlexItem>
            {/* E-13, E-14 and HS-3: the cause and the recommendation are visible text, not a tooltip. */}
            <EuiFlexItem grow={false}>
              <EuiText size="xs" color="subdued">
                <p>{warning.body}</p>
              </EuiText>
            </EuiFlexItem>
            {/* CR-2 and A-4: one link with a verb and a noun. */}
            <EuiFlexItem grow={false}>
              <EuiText size="xs">
                <p>
                  <EuiLink href={forecastHref({ view: DEFAULT_FORECAST_VIEW, months: forecast.months })}>
                    Kommende Zahlungen ansehen
                  </EuiLink>
                </p>
              </EuiText>
            </EuiFlexItem>
          </EuiFlexGroup>
          <EuiSpacer size="l" />
        </>
      )}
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
      {balanceChart ? (
        <TimeChart
          {...balanceChart}
          titleLevel={2}
          control={
            hasForecast(book) ? (
              <HorizonControl
                months={forecast.months}
                onChange={(months) => onNavigate(forecastHref({ view: forecast.view, months }, isForecast))}
              />
            ) : undefined
          }
        />
      ) : chart ? (
        <TimeChart {...chart} titleLevel={2} />
      ) : (
        <EuiPanel hasBorder>
          {/* PG-17: in place of the chart title, so h2 and 16 px as a panel title (D-6a). */}
          <EuiEmptyPrompt
            hasBorder={false}
            titleSize="xs"
            title={<h2>{NO_BOOKED[kind].title}</h2>}
            body={<p>{NO_BOOKED[kind].body}</p>}
          />
        </EuiPanel>
      )}
      <EuiSpacer size="l" />
      <EuiPanel hasBorder>
        <EuiTabs size="m" bottomBorder={false}>
          {TABS.map((item) => (
            <EuiTab
              key={item.id}
              href={item.id === FORECAST_TAB ? forecastHref(forecast, isForecast) : tabHref(item.id)}
              isSelected={item.id === tab}
            >
              {item.id === 'unterschiede' ? `${item.label} (${formatCount(differenceItems.length)})` : item.label}
            </EuiTab>
          ))}
        </EuiTabs>
        <EuiSpacer size="m" />
        {isForecast ? (
          <ForecastTab
            book={book}
            view={forecast.view}
            months={forecast.months}
            payments={payments}
            variable={variable}
            onViewChange={(view) => onNavigate(forecastHref({ view, months: forecast.months }))}
            query={search}
            onQueryChange={onSearch}
          />
        ) : tab === 'unterschiede' ? (
          <DifferencesTab
            book={book}
            items={differenceItems}
            openId={openDifferenceId}
            onOpen={onOpenDifference}
            historyHref={differenceHistoryHref}
            query={search}
            onQueryChange={onSearch}
          />
        ) : (
          <YearGridTab
            book={book}
            kind={kind}
            rows={rows}
            view={gridView}
            onSelectView={(next) => onSelectGridView(kind, next)}
            query={search}
            onQueryChange={onSearch}
          />
        )}
      </EuiPanel>
    </>
  );
}
