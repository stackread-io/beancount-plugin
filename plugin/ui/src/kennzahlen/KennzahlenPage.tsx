// Page "Berichte › Kennzahlen" of the app "Haushaltsbuch" (spec #135, ADR 0135, ticket #278): the
// page header with the period, then the line chart of the income and the expenses of the complete
// months of the period, then the row of metric cards of the period (PT-19, ticket #279). Later
// tickets add the rows of the running month and "Ausblick". Put it into AppFrame (PT-11) as a child.
// The page reads the book only through the data layer (ADR 0011, layer L6): the same data as the
// pages "Jahresbericht" and "Übersicht" (`REPORT_KEY`). `KennzahlenPage` has the states of the data
// (ST-4: a skeleton for the first load; E-15: the state of a page without data keeps the page
// header, src/app/PageState.tsx). `KennzahlenView` shows loaded data.
// EUI pages (read December 2026, CR-15, IM-1): components/layout/page/ and
// components/templates/page-template/ (EuiPageTemplate.Header with `pageTitle`, a `description`
// of one sentence and `rightSideItems`; EuiPageTemplate.EmptyPrompt for a page whose content is
// empty), components/display/empty-prompt/ (a title in an `h2`, a body, one filled action;
// `color="plain"` with `hasBorder` for the empty state in the place of the chart panel),
// components/display/skeleton/ (EuiSkeletonRectangle with `isLoading` and `contentAriaLabel`; the
// i18n tokens build the loading text), components/display/badge/ (EuiBadge with the default color).
// Rules: PG-1 (page header with the title and a description of one sentence; no primary action:
// the page does not write), V4, FL-8 and PG-3 (the PeriodControl of src/budget/ with the ranges of
// the actual months on the right side of the page header; the period is in the hash
// "#berichte/kennzahlen?von=2026-01&bis=2026-12"; the default period, the running year, has no
// query), AP-1, B-3 and PT-1 (the chart that answers the primary goal is first, not a row of
// tiles), PT-12 and D-7 (TimeChart in its own panel; keyFigures.ts gives its configuration), V5
// (the chart from 2 complete months on; else an empty state in its place), ST-1 and ST-2 (the
// empty state of a period without bookings with the action "Dieses Jahr anzeigen"), A-6 and W-8
// (the text names the field "Zeitraum", not a direction, review R6), ST-4 ("Kennzahlen werden
// geladen", review R8), CR-13 (the badge "Testbuch" has the default color), E-16 (the error
// banner of local.json), F-8 (the date in running text through format.ts), PT-19 (MetricGrid below
// the chart; keyFigures.ts gives the cards, V10 the heading of the row with the period), V8 (the
// row of the running month below the row of the period, only when the period holds the running
// month and is longer than it; ticket #280). The row of the running month reads the active plan
// (`ACTIVE_PLAN_KEY`, as "Budget › Übersicht") and the balances of the accounts (`BALANCES_KEY`, as
// the proposal of a plan). ST-4: while they load, a skeleton of the height of a card stands in the
// place of the row, so the cards do not change after the first view; the chart and the row of the
// period do not wait. C-30: a value whose data cannot load is "k. A.". The row "Ausblick" (Q20,
// Q21, ticket #281) is below the row of the running month, with the same MetricGrid. It reads the
// debts (`DEBTS_KEY`) and the usual month without saving accounts (`USUAL_MONTH_KEY`), as the
// proposal of a plan, and has its own skeleton while they or the plan load (ST-4).
import { useMemo } from 'react';
import { EuiBadge, EuiButton, EuiContext, EuiEmptyPrompt, EuiPageTemplate, EuiSkeletonRectangle, EuiSpacer } from '@elastic/eui';
import { hasNoData, PageState } from '../app/PageState';
import { lastBookedDay, runningYearPeriod, type Period } from '../budget/model';
import { actualRanges, parsePeriod, periodQuery, samePeriod } from '../budget/period';
import { PeriodControl } from '../budget/PeriodControl';
import { TimeChart } from '../chart/TimeChart';
import { useBookData, useWorkingData } from '../data/BookData';
import type { AccountBalances, ActivePlan, DataSource, DebtList, UsualMonth } from '../data/DataSource';
import { formatLongDate } from '../format';
import { ACTIVE_PLAN_KEY, loadActivePlan } from '../plan/PlanPages';
import { BALANCES_KEY, DEBTS_KEY, loadBalances, loadDebts, USUAL_MONTH_KEY } from '../plan/ProposalView';
import { LoadErrorBanner } from '../report/LoadErrorBanner';
import { loadReportData, REPORT_KEY } from '../report/loadBook';
import type { ReportData } from '../report/types';
import {
  FEW_MONTHS_TEXT,
  FEW_MONTHS_TITLE,
  incomeExpensesChart,
  KENNZAHLEN_HASH,
  KENNZAHLEN_TITLE,
  LOADING_LABEL,
  monthCards,
  monthDescription,
  monthFigures,
  monthHeading,
  NO_BOOKINGS_HOME_TEXT,
  NO_BOOKINGS_TEXT,
  noBookingsTitle,
  OUTLOOK_HEADING,
  outlookCards,
  periodCards,
  periodDescription,
  periodHeading,
  SHOW_THIS_YEAR,
  showsMonthRow,
} from './keyFigures';
import { METRIC_CARD_HEIGHT, MetricGrid } from './MetricGrid';

/** "Kennzahlen werden geladen": the plural form of the skeleton label (ST-4, review R8). */
export const KENNZAHLEN_SKELETON_MAPPING = {
  'euiSkeletonLoading.loadingAriaText': '{contentAriaLabel} werden geladen',
  'euiSkeletonLoading.loadedAriaText': '{contentAriaLabel} geladen',
};

/** The height of the plot of the chart in pixels (D-27). */
const CHART_HEIGHT = 260;

const loadUsualMonth = (source: DataSource) => source.usualMonth([]);

/** ST-4: the skeleton of a row of cards, in the place and the height of the row. */
function RowSkeleton() {
  return (
    <>
      <EuiSpacer size="xxl" />
      <EuiContext i18n={{ mapping: KENNZAHLEN_SKELETON_MAPPING }}>
        <EuiSkeletonRectangle isLoading contentAriaLabel={LOADING_LABEL} width="100%" height={METRIC_CARD_HEIGHT} borderRadius="m" />
      </EuiContext>
    </>
  );
}

function setLocationHash(hash: string): void {
  window.location.hash = hash;
}

export interface KennzahlenPageProps {
  /** The query of the hash: "?von=2026-01&bis=2026-12" (PG-3). Without it: the running year. */
  subPath?: string;
  /** Called with the new hash when the user selects a period. Default: it sets `location.hash`. */
  onNavigate?: (hash: string) => void;
}

/** The page with the books of the data layer. It needs a `BookDataProvider`. */
export function KennzahlenPage({ subPath, onNavigate }: KennzahlenPageProps) {
  const report = useBookData(REPORT_KEY, loadReportData);
  const plan = useWorkingData(ACTIVE_PLAN_KEY, loadActivePlan);
  const balances = useBookData(BALANCES_KEY, loadBalances);
  const debts = useBookData(DEBTS_KEY, loadDebts);
  const usual = useBookData(USUAL_MONTH_KEY, loadUsualMonth);
  if (report.status === 'loading') {
    return (
      <>
        <EuiPageTemplate.Header pageTitle={KENNZAHLEN_TITLE} />
        <EuiPageTemplate.Section>
          <EuiContext i18n={{ mapping: KENNZAHLEN_SKELETON_MAPPING }}>
            <EuiSkeletonRectangle isLoading contentAriaLabel={LOADING_LABEL} width="100%" height={320} borderRadius="m" />
          </EuiContext>
        </EuiPageTemplate.Section>
      </>
    );
  }
  if (hasNoData(report)) {
    return (
      <>
        <EuiPageTemplate.Header pageTitle={KENNZAHLEN_TITLE} />
        <PageState state={report} />
      </>
    );
  }
  return (
    <KennzahlenView
      data={report.data}
      plan={plan.status === 'ready' ? plan.data : undefined}
      balances={balances.status === 'ready' ? balances.data : undefined}
      monthLoading={plan.status === 'loading' || balances.status === 'loading'}
      debts={debts.status === 'ready' ? debts.data : undefined}
      usual={usual.status === 'ready' ? usual.data : undefined}
      outlookLoading={plan.status === 'loading' || debts.status === 'loading' || usual.status === 'loading'}
      subPath={subPath}
      onNavigate={onNavigate}
    />
  );
}

export interface KennzahlenViewProps extends KennzahlenPageProps {
  /** The books of the report and the source of the data. */
  data: ReportData;
  /**
   * The active plan, `null` without a plan (Q16). `undefined`: the page cannot load it, so the card
   * "Unterschied zum Budget" shows "k. A." (C-30).
   */
  plan?: ActivePlan | null;
  /** The balances of the accounts (Q5). `undefined`: "Nettovermögen" shows "k. A." (C-30). */
  balances?: AccountBalances;
  /** True while the plan or the balances load: the row of the running month shows a skeleton (ST-4). */
  monthLoading?: boolean;
  /** The debts of today (Q20). `undefined`: "Schuldenfrei in" shows "k. A." (C-30). */
  debts?: DebtList;
  /** The usual month of the book (Q7, Q20). `undefined`: "Schuldenfrei in" shows "k. A." (C-30). */
  usual?: UsualMonth;
  /** True while the plan, the debts or the usual month load: the row "Ausblick" shows a skeleton (ST-4). */
  outlookLoading?: boolean;
}

/** The page for loaded data. `KennzahlenPage` shows it. */
export function KennzahlenView({
  data,
  plan,
  balances,
  monthLoading = false,
  debts,
  usual,
  outlookLoading = false,
  subPath,
  onNavigate = setLocationHash,
}: KennzahlenViewProps) {
  // Q11 of ADR 0014: the running month is the month of the last booked day. The default period is
  // the running year up to the running month. The month fields start in Jänner of the oldest book.
  const thisYear = useMemo(() => runningYearPeriod(data.books), [data]);
  const bookedUntil = useMemo(() => lastBookedDay(data.books), [data]);
  const running = thisYear?.to ?? null;
  const first = data.books.length === 0 ? null : `${Math.min(...data.books.map((book) => book.year))}-01`;
  const period = useMemo(
    () => (thisYear && running ? parsePeriod(subPath, thisYear, running) : null),
    [subPath, thisYear, running],
  );
  const ranges = useMemo(() => (running ? actualRanges(running) : []), [running]);
  const figures = useMemo(
    () => (period && running ? monthFigures(data.books, period, running) : null),
    [data, period, running],
  );
  const chart = useMemo(() => (figures ? incomeExpensesChart(figures) : null), [figures]);
  const cards = useMemo(
    () => (figures && period && running ? periodCards(figures, period, running, bookedUntil) : null),
    [figures, period, running, bookedUntil],
  );
  const month = useMemo(
    () =>
      period && running && bookedUntil && showsMonthRow(period, running)
        ? monthCards({ books: data.books, bookedUntil, plan, balances })
        : null,
    [data, period, running, bookedUntil, plan, balances],
  );
  const outlook = useMemo(
    () => (bookedUntil ? outlookCards({ books: data.books, bookedUntil, plan, debts, usual }) : null),
    [data, bookedUntil, plan, debts, usual],
  );

  // PG-3: the default period has no query, so the address of the menu link stays the same.
  const selectPeriod = (next: Period) =>
    onNavigate(thisYear && samePeriod(next, thisYear) ? KENNZAHLEN_HASH : `${KENNZAHLEN_HASH}${periodQuery(next)}`);
  const isHome = !period || !thisYear || samePeriod(period, thisYear);

  const rightSideItems = [
    ...(period && running && first
      ? [<PeriodControl key="period" period={period} ranges={ranges} first={first} last={running} onChange={selectPeriod} />]
      : []),
    ...(data.isDemo ? [<EuiBadge key="demo">Testbuch</EuiBadge>] : []),
  ];

  return (
    <>
      <EuiPageTemplate.Header
        pageTitle={KENNZAHLEN_TITLE}
        description={bookedUntil ? `Buchungen bis ${formatLongDate(bookedUntil)}.` : undefined}
        rightSideItems={rightSideItems}
      />
      {!period ? null : !figures?.hasBookings ? (
        // ST-1, ST-2: a different period can have bookings. The action selects the running year.
        // In the running year itself, only an import in the chat adds bookings: no button.
        <EuiPageTemplate.EmptyPrompt
          title={<h2>{noBookingsTitle(period)}</h2>}
          body={<p>{isHome ? NO_BOOKINGS_HOME_TEXT : NO_BOOKINGS_TEXT}</p>}
          actions={
            !isHome && thisYear ? (
              <EuiButton fill onClick={() => selectPeriod(thisYear)}>
                {SHOW_THIS_YEAR}
              </EuiButton>
            ) : undefined
          }
          data-test-subj="kennzahlenNoBookings"
        />
      ) : (
        <EuiPageTemplate.Section>
          {data.loadError && <LoadErrorBanner error={data.loadError} />}
          {chart ? (
            <TimeChart {...chart} height={CHART_HEIGHT} />
          ) : (
            // V5, AP-1: the place of the chart stays and tells why it is empty. No action: the
            // months complete with time.
            <EuiEmptyPrompt
              color="plain"
              hasBorder
              titleSize="xs"
              title={<h2>{FEW_MONTHS_TITLE}</h2>}
              body={<p>{FEW_MONTHS_TEXT}</p>}
              data-test-subj="kennzahlenFewMonths"
            />
          )}
          {figures && cards && (
            <MetricGrid
              heading={periodHeading(period)}
              description={periodDescription(figures)}
              cards={cards}
              onNavigate={onNavigate}
            />
          )}
          {month && running && monthLoading && <RowSkeleton />}
          {month && running && !monthLoading && (
            <MetricGrid heading={monthHeading(running)} description={monthDescription(month)} cards={month} onNavigate={onNavigate} />
          )}
          {outlook && outlookLoading && <RowSkeleton />}
          {outlook && !outlookLoading && (
            <MetricGrid heading={OUTLOOK_HEADING} description={monthDescription(outlook)} cards={outlook} onNavigate={onNavigate} />
          )}
        </EuiPageTemplate.Section>
      )}
    </>
  );
}
