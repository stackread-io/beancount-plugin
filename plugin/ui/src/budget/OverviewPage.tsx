// Page "Budget > Übersicht" of the app "Haushaltsbuch" (PT-16, ADR 0014): the categories of the
// running year by group, with the budget, the booked amount and the remaining amount. Put it into
// AppFrame (PT-11) as a child.
// The page reads the book only through the data layer (ADR 0011, layer L6): the same data as the
// page "Jahresbericht". `OverviewPage` has the states of the data (ST-4: a skeleton for the first
// load, in the way of ReportPage; E-15: the state of a page without data keeps the page header,
// src/app/PageState.tsx; HS-10: after a change of the book the page shows the new data without a
// skeleton). `OverviewView` shows loaded data.
// EUI pages (read December 2026, CR-15, IM-1): components/templates/page-template/ and its
// guidelines tab (the empty prompt of the page template next to the page header for content that
// still needs the page header), components/layout/page-header/ (`pageTitle` as a string,
// `description` of one sentence), components/display/skeleton/ (EuiSkeletonRectangle with
// `isLoading` and `contentAriaLabel`), components/display/empty-prompt/ (a title in a heading, a
// body), components/containers/panel/, components/containers/popover/ and
// components/display/description-list/ (the terms, src/grid/MonthGrid.tsx: `TermsPopover`); see
// src/budget/GroupedPeriodTable.tsx for the tables.
// Rules: PG-1 (page header with the title and a description of one sentence; no primary action:
// the page does not write, ST-2), Q11 of ADR 0014 ("Gebucht bis (date)"; the period is the running
// year up to the running month; the period control comes with ticket #203), AP-1 (no metric row),
// V3 (two tables in one panel: income, then the expense groups), TB-2 and PG-13 (the count line
// above the tables on the left, all rows on one page), H-25 to H-27 (one link at the upper right
// opens the terms of the columns), ST-1 and ST-2 (the empty state of a period without a booking
// and without a budget: the action is only in the chat), E-16 (the error banner of local.json),
// PG-12 (each control works with the keyboard), F-8 and F-13 (each value through format.ts).
// The period (ticket #203): FL-8 and V2 (the period control of PeriodControl.tsx on the right side
// of the page header), PG-3 (the period is in the hash: "#budget/uebersicht?von=2026-01&bis=2026-12";
// a wrong value gives the default period), Q11 (the default period is the running year up to the
// running month; each period ends in the running month at the latest), ST-2 (the empty state of a
// period without data has the action "Dieses Jahr anzeigen": a filled button, the one action of an
// empty state on the EUI page of the empty prompt).
import { useMemo, useState } from 'react';
import {
  EuiButton,
  EuiContext,
  EuiFlexGroup,
  EuiFlexItem,
  EuiPageTemplate,
  EuiPanel,
  EuiSkeletonRectangle,
  EuiSpacer,
  EuiText,
} from '@elastic/eui';
import { hasNoData, PageState } from '../app/PageState';
import { useBookData } from '../data/BookData';
import { formatDate } from '../format';
import { TermsPopover } from '../grid/MonthGrid';
import { LoadErrorBanner } from '../report/LoadErrorBanner';
import { loadReportData, REPORT_KEY } from '../report/loadBook';
import { SKELETON_MAPPING } from '../report/ReportPage';
import type { ReportData } from '../report/types';
import { GroupedPeriodTable } from './GroupedPeriodTable';
import { lastBookedDay, periodRows, runningYearPeriod, type Period } from './model';
import { actualRanges, parsePeriod, periodQuery, samePeriod } from './period';
import { PeriodControl } from './PeriodControl';
import { countText, OVERVIEW_HASH, OVERVIEW_TERMS, OVERVIEW_TITLE, overviewTables, periodText, TERMS_LABEL } from './overview';

/**
 * The page "Übersicht" with the books of the data layer. It needs a `BookDataProvider`. The page
 * uses the data of the page "Jahresbericht" (`REPORT_KEY`), so the two pages load the book once.
 */
export interface OverviewPageProps {
  /** The query of the hash: "?von=2026-01&bis=2026-12" (PG-3). */
  subPath?: string;
  /** Called with the new hash when the user selects a period. Default: it sets `location.hash`. */
  onNavigate?: (hash: string) => void;
}

function setLocationHash(hash: string): void {
  window.location.hash = hash;
}

export function OverviewPage({ subPath, onNavigate }: OverviewPageProps) {
  const report = useBookData(REPORT_KEY, loadReportData);

  if (report.status === 'loading') {
    return (
      <>
        <EuiPageTemplate.Header pageTitle={OVERVIEW_TITLE} />
        <EuiPageTemplate.Section>
          {/* "Übersicht wird geladen": the singular form of the skeleton label (ST-4). */}
          <EuiContext i18n={{ mapping: SKELETON_MAPPING }}>
            <EuiSkeletonRectangle isLoading contentAriaLabel={OVERVIEW_TITLE} width="100%" height={320} borderRadius="m" />
          </EuiContext>
        </EuiPageTemplate.Section>
      </>
    );
  }
  if (hasNoData(report)) {
    return (
      <>
        <EuiPageTemplate.Header pageTitle={OVERVIEW_TITLE} />
        <PageState state={report} />
      </>
    );
  }
  return <OverviewView data={report.data} subPath={subPath} onNavigate={onNavigate} />;
}

export interface OverviewViewProps {
  /** The books of the report and the source of the data. */
  data: ReportData;
  /** The query of the hash with the period: "?von=2026-01&bis=2026-12". Without it: the running year. */
  subPath?: string;
  /** Called with the new hash when the user selects a period. Default: it sets `location.hash`. */
  onNavigate?: (hash: string) => void;
}

/** The page "Übersicht" for loaded data. `OverviewPage` shows it. */
export function OverviewView({ data, subPath, onNavigate = setLocationHash }: OverviewViewProps) {
  const thisYear = useMemo(() => runningYearPeriod(data.books), [data]);
  const bookedUntil = useMemo(() => lastBookedDay(data.books), [data]);
  // Q11: the running month is the month of the last booked day. The fields start in Jänner of the
  // oldest book.
  const running = thisYear?.to ?? null;
  const first = useMemo(
    () => (data.books.length === 0 ? null : `${Math.min(...data.books.map((book) => book.year))}-01`),
    [data],
  );
  const period = useMemo(
    () => (thisYear && running ? parsePeriod(subPath, thisYear, running) : null),
    [subPath, thisYear, running],
  );
  const ranges = useMemo(() => (running ? actualRanges(running) : []), [running]);
  const selectPeriod = (next: Period) => onNavigate(`${OVERVIEW_HASH}${periodQuery(next, subPath)}`);
  const rows = useMemo(() => (period ? periodRows(data.books, period) : []), [data, period]);
  const tables = useMemo(() => (period ? overviewTables(rows, period) : null), [rows, period]);
  // The two tables share the collapsed groups. A group is expanded at the start.
  const [collapsed, setCollapsed] = useState<ReadonlySet<string>>(() => new Set());
  const toggleGroup = (id: string) =>
    setCollapsed((current) => {
      const next = new Set(current);
      if (!next.delete(id)) next.add(id);
      return next;
    });

  return (
    <>
      <EuiPageTemplate.Header
        pageTitle={OVERVIEW_TITLE}
        description={bookedUntil ? `Gebucht bis ${formatDate(bookedUntil)}.` : undefined}
        rightSideItems={
          period && first && running
            ? [<PeriodControl key="period" period={period} ranges={ranges} first={first} last={running} onChange={selectPeriod} />]
            : undefined
        }
      />
      {!period || !tables || rows.length === 0 ? (
        // ST-1, ST-2: a different period can have data, so the action selects the running year.
        // In the running year, only the chat can add a booking or a budget: no button.
        <EuiPageTemplate.EmptyPrompt
          title={<h2>Keine Buchungen in diesem Zeitraum</h2>}
          body={
            <p>
              {period
                ? `Das Haushaltsbuch hat für ${periodText(period)} keine Buchung und kein Budget.`
                : 'Das Haushaltsbuch hat keine Buchung und kein Budget.'}
              {period && thisYear && !samePeriod(period, thisYear) ? '' : ' Importiere im Chat einen Kontoauszug.'}
            </p>
          }
          actions={
            period && thisYear && !samePeriod(period, thisYear) ? (
              <EuiButton fill onClick={() => selectPeriod(thisYear)}>
                Dieses Jahr anzeigen
              </EuiButton>
            ) : undefined
          }
        />
      ) : (
        <EuiPageTemplate.Section>
          {data.loadError && <LoadErrorBanner error={data.loadError} />}
          <EuiPanel hasBorder>
            {/* TB-2: the count at the upper left. H-25: the link to the terms at the upper right. */}
            <EuiFlexGroup gutterSize="m" alignItems="center" justifyContent="spaceBetween" responsive={false} wrap>
              <EuiFlexItem grow={false}>
                <EuiText size="xs" data-test-subj="overviewCount">
                  {countText(rows.length, tables.groupCount)}
                </EuiText>
              </EuiFlexItem>
              <EuiFlexItem grow={false}>
                <TermsPopover label={TERMS_LABEL} items={OVERVIEW_TERMS} />
              </EuiFlexItem>
            </EuiFlexGroup>
            <EuiSpacer size="s" />
            {tables.income && (
              <GroupedPeriodTable config={tables.income} collapsed={collapsed} onToggleGroup={toggleGroup} />
            )}
            {tables.income && tables.expenses && <EuiSpacer size="l" />}
            {tables.expenses && (
              <GroupedPeriodTable config={tables.expenses} collapsed={collapsed} onToggleGroup={toggleGroup} />
            )}
          </EuiPanel>
        </EuiPageTemplate.Section>
      )}
    </>
  );
}
