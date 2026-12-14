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
// The search and the filters (ticket #204): V19 (the search directly below the page header, above
// the tables), H-18 and H-20b (the accessible name "Kategorien durchsuchen"; the placeholder is an
// example of the syntax), E-17, H-32 and H-33 (an error shows under the field after a pause, and
// the tables keep the last valid result with the note in the count line), V16, V29, V30 and FL-9
// (one filter group: the toggles "Über Budget" and "Ohne Budget" and the menu "Gruppe"; each writes
// one clause into the search text), CR-4 and A-12 (a pressed toggle has a check icon and
// `aria-pressed`; its label stays), V28 (no button "Filter zurücksetzen" in the toolbar: the clear
// button of the field removes the text and each filter; the empty state "Keine Kategorie gefunden"
// has the action), V31 and H-21 (the button "Suchsyntax anzeigen" under the field opens
// SyntaxHelp), PG-3 (the search and the collapsed groups are in the hash; typing does not add an
// entry to the browser history).
// More EUI pages for the search (read December 2026, CR-15): components/forms/search-and-filter/
// search-bar/ (it recommends EuiFieldSearch; the query syntax of EuiSearchBar.Query; no reset
// button), components/forms/layouts/row/ (EuiFormRow with `isInvalid` and `error`; without a label
// the field has an `aria-label`), components/navigation/buttons/filter-group/ (EuiFilterGroup;
// EuiFilterButton with `isToggle`, `isSelected`, `hasActiveFilters`, `withNext`; `numFilters` and
// `numActiveFilters` only for the menu: they count values, not rows), components/forms/selection/
// selectable/ (EuiSelectable with `aria-label`, `options`, `onChange`), components/containers/
// popover/ (EuiPopover with `button`, `isOpen`, `closePopover`), components/navigation/buttons/
// button/ (EuiButton in the empty state), components/containers/flyout/ (SyntaxHelp),
// utilities/accessibility/ (EuiScreenReaderLive for the error).
// The line chart (ticket #205): V7 to V9 and PT-12 (a TimeChart in its own panel between the
// search and the tables; src/budget/overviewChart.ts gives its configuration, src/chart/
// TimeChart.tsx draws it), V19 (the search controls the chart and the tables). EUI pages (read
// December 2026, CR-15): dataviz/theming/, dataviz/accessibility-features/, and the pages that
// TimeChart names.
// The states (ticket #206): V5 and V20 (a period without budget months shows only the booked
// amounts: no status, no toggles, a search with only the fields that show, and the terms that
// show), F-11 (the text line under the tables names the budget months when only some months have
// budget entries), Q16 and ST-2 (an information callout below the page header when today is later
// than the last booked day; no button). EUI pages (read December 2026, CR-15):
// components/display/callout/ (EuiCallOut with `title`, `iconType` and the default color primary
// for information; the short text in `text`) and components/display/text/ (EuiText `size="xs"` and
// `color="subdued"` for the text line).
import { useMemo, useRef, useState } from 'react';
import {
  EuiButton,
  EuiCallOut,
  EuiContext,
  EuiEmptyPrompt,
  EuiFieldSearch,
  EuiFilterButton,
  EuiFilterGroup,
  EuiFlexGroup,
  EuiFlexItem,
  EuiFormRow,
  EuiPageTemplate,
  EuiPanel,
  EuiPopover,
  EuiScreenReaderLive,
  EuiSelectable,
  EuiSkeletonRectangle,
  EuiSpacer,
  EuiText,
} from '@elastic/eui';
import { hasNoData, PageState } from '../app/PageState';
import { TimeChart } from '../chart/TimeChart';
import { useBookData } from '../data/BookData';
import { formatDate } from '../format';
import { TermsPopover } from '../grid/MonthGrid';
import { LoadErrorBanner } from '../report/LoadErrorBanner';
import { loadReportData, REPORT_KEY } from '../report/loadBook';
import { SKELETON_MAPPING } from '../report/ReportPage';
import type { ReportData } from '../report/types';
import { SyntaxHelp, SyntaxHelpButton, syntaxExamples } from '../list/SyntaxHelp';
import { LAST_VALID_NOTE, useLastValidQuery, useQuerySearch } from '../list/useQuerySearch';
import { GroupedPeriodTable } from './GroupedPeriodTable';
import {
  budgetMonths,
  daysSinceLastBooking,
  GROUP_ORDER,
  isoDay,
  lastBookedDay,
  monthsOf,
  periodRows,
  runningYearPeriod,
  type Period,
} from './model';
import { actualRanges, parsePeriod, samePeriod } from './period';
import { PeriodControl } from './PeriodControl';
import { overviewChartConfig } from './overviewChart';
import {
  budgetMonthsText,
  countText,
  OVERVIEW_HASH,
  OVERVIEW_TITLE,
  overviewTables,
  overviewTerms,
  periodText,
  STALE_DATA_TEXT,
  staleDataTitle,
  TERMS_LABEL,
} from './overview';
import {
  CATEGORY_FIELDS,
  categoryItems,
  categorySearch,
  matchingAccounts,
  parseViewState,
  periodViewQuery,
  pressedStatuses,
  selectedGroups,
  setGroups,
  STATUS_TOGGLES,
  toggleCounts,
  toggleLabel,
  toggleStatus,
  viewQuery,
  withoutStatus,
  type ViewState,
} from './search';

/**
 * The page "Übersicht" with the books of the data layer. It needs a `BookDataProvider`. The page
 * uses the data of the page "Jahresbericht" (`REPORT_KEY`), so the two pages load the book once.
 */
export interface OverviewPageProps {
  /** The query of the hash: "?von=2026-01&bis=2026-12&q=…&zu=…" (PG-3). */
  subPath?: string;
  /** Called with the new hash when the user selects a period. Default: it sets `location.hash`. */
  onNavigate?: (hash: string) => void;
  /**
   * Called with the new hash after each change of the search or of a collapsed group. Default:
   * it replaces the hash without an entry in the browser history and without a "hashchange".
   */
  onReplace?: (hash: string) => void;
  /** The date of today as "2026-12-14" (Q16). Default: the date of the browser. */
  today?: string;
}

function setLocationHash(hash: string): void {
  window.location.hash = hash;
}

function replaceLocationHash(hash: string): void {
  window.history.replaceState(window.history.state, '', `${window.location.pathname}${window.location.search}${hash}`);
}

export function OverviewPage({ subPath, onNavigate, onReplace, today }: OverviewPageProps) {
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
  return <OverviewView data={report.data} subPath={subPath} onNavigate={onNavigate} onReplace={onReplace} today={today} />;
}

export interface OverviewViewProps {
  /** The books of the report and the source of the data. */
  data: ReportData;
  /**
   * The query of the hash: the period "?von=2026-01&bis=2026-12" (without it: the running year),
   * the search "q" and the collapsed groups "zu".
   */
  subPath?: string;
  /** Called with the new hash when the user selects a period. Default: it sets `location.hash`. */
  onNavigate?: (hash: string) => void;
  /** Called with the new hash after a change of the search or of a group. Default: `history.replaceState`. */
  onReplace?: (hash: string) => void;
  /** The date of today as "2026-12-14" (Q16). Default: the date of the browser. */
  today?: string;
}

/** The page "Übersicht" for loaded data. `OverviewPage` shows it. */
export function OverviewView({
  data,
  subPath,
  onNavigate = setLocationHash,
  onReplace = replaceLocationHash,
  today,
}: OverviewViewProps) {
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

  // The search text and the collapsed groups (PG-3). The page keeps them as a state and writes
  // them into the hash without a "hashchange". A new hash from outside (a link, the back button, a
  // new period) sets them again: the state follows `subPath`.
  const [view, setView] = useState<ViewState & { subPath?: string }>(() => ({ subPath, ...parseViewState(subPath) }));
  if (view.subPath !== subPath) setView({ subPath, ...parseViewState(subPath) });
  const { query, collapsed } = view;
  const changeView = (next: ViewState) => {
    setView({ subPath, ...next });
    onReplace(`${OVERVIEW_HASH}${viewQuery(next, subPath)}`);
  };
  const changeQuery = (next: string) => changeView({ query: next, collapsed });
  // The two tables share the collapsed groups. A group is expanded at the start.
  const toggleGroup = (id: string) => {
    const next = new Set(collapsed);
    if (!next.delete(id)) next.add(id);
    changeView({ query, collapsed: next });
  };
  // A new period keeps the search and the collapsed groups.
  const selectPeriod = (next: Period) => onNavigate(`${OVERVIEW_HASH}${periodViewQuery(next, view, subPath)}`);

  const allRows = useMemo(() => (period ? periodRows(data.books, period) : []), [data, period]);
  const items = useMemo(() => categoryItems(allRows), [allRows]);
  // V5, V20: the months with budget entries. Without one, the page shows only the booked amounts.
  const withBudgetMonths = useMemo(() => (period ? budgetMonths(data.books, period) : []), [data, period]);
  const withBudget = withBudgetMonths.length > 0;
  const budgetNote = period ? budgetMonthsText(withBudgetMonths, monthsOf(period).length) : null;
  const search = categorySearch(withBudget);
  // Q16: the days from the last booked day to today.
  const staleDays = daysSinceLastBooking(bookedUntil, today ?? isoDay(new Date()));
  // The tables show the result of the last search without an error (H-32, H-33).
  const { validQuery, queryError } = useQuerySearch(query, search.fields);
  const found = useMemo(() => matchingAccounts(validQuery, items, search.fields), [validQuery, items, search.fields]);
  const rows = useMemo(() => allRows.filter((row) => found.has(row.account)), [allRows, found]);
  const tables = useMemo(() => (period ? overviewTables(rows, period, withBudget) : null), [rows, period, withBudget]);
  // V7 to V9: with a search or a filter, the chart shows categories, else groups. It follows the
  // last valid search, as the tables do (H-33).
  const chart = useMemo(
    () => (period ? overviewChartConfig(rows, period, (validQuery?.ast.clauses.length ?? 0) > 0, bookedUntil) : null),
    [rows, period, validQuery, bookedUntil],
  );
  // T3: the count of a toggle is the number of rows that the toggle would show.
  const { validQuery: baseQuery } = useLastValidQuery(withoutStatus(query), CATEGORY_FIELDS);
  const counts = useMemo(() => toggleCounts(baseQuery, items), [baseQuery, items]);
  const pressed = pressedStatuses(query);
  const groupNames = useMemo(() => GROUP_ORDER.filter((group) => allRows.some((row) => row.group === group)), [allRows]);
  const activeGroups = selectedGroups(query, groupNames);
  const [isGroupMenuOpen, setIsGroupMenuOpen] = useState(false);
  // The reference of the search syntax (V31). Its first example is the placeholder (H-20b).
  const [isHelpOpen, setIsHelpOpen] = useState(false);
  const helpButtonRef = useRef<HTMLButtonElement>(null);
  const examples = useMemo(() => syntaxExamples(search.config, search.fields, items), [search, items]);
  const resetFilters = () => changeQuery('');

  const toolbar = (
    <EuiFlexGroup gutterSize="m" alignItems="flexStart" wrap>
      <EuiFlexItem grow style={{ minWidth: '18em' }}>
        {/* The error shows at the field (E-17). EuiFormRow connects it with aria-describedby. */}
        <EuiFormRow fullWidth isInvalid={queryError !== null} error={queryError ?? undefined}>
          <EuiFieldSearch
            fullWidth
            value={query}
            placeholder={examples[0]?.query ?? search.config.texts.searchPlaceholder}
            aria-label={search.config.texts.searchPlaceholder}
            onChange={(event) => changeQuery(event.target.value)}
            isInvalid={queryError !== null}
            isClearable
          />
        </EuiFormRow>
        <SyntaxHelpButton isOpen={isHelpOpen} onClick={() => setIsHelpOpen((open) => !open)} buttonRef={helpButtonRef} />
      </EuiFlexItem>
      <EuiFlexItem grow={false}>
        <EuiFilterGroup>
          {/* V5: without budget months, no row has a status, so the toggles do not show. */}
          {withBudget && STATUS_TOGGLES.map((status) => {
            const isPressed = pressed.includes(status);
            return (
              <EuiFilterButton
                key={status}
                isToggle
                isSelected={isPressed}
                hasActiveFilters={isPressed}
                withNext
                // CR-4: a check icon marks the pressed state, not only the color.
                iconType={isPressed ? 'check' : undefined}
                iconSide="left"
                onClick={() => changeQuery(toggleStatus(query, status))}
              >
                {toggleLabel(status, counts[status])}
              </EuiFilterButton>
            );
          })}
          <EuiPopover
            isOpen={isGroupMenuOpen}
            closePopover={() => setIsGroupMenuOpen(false)}
            panelPaddingSize="none"
            button={
              <EuiFilterButton
                iconType="chevronSingleDown"
                iconSide="right"
                isSelected={isGroupMenuOpen}
                numFilters={groupNames.length}
                hasActiveFilters={activeGroups.length > 0}
                numActiveFilters={activeGroups.length}
                onClick={() => setIsGroupMenuOpen((open) => !open)}
              >
                Gruppe
              </EuiFilterButton>
            }
          >
            <EuiSelectable
              aria-label="Gruppe"
              listProps={{ isVirtualized: false }}
              options={groupNames.map((group) => ({
                key: group,
                label: group,
                checked: activeGroups.includes(group) ? ('on' as const) : undefined,
              }))}
              onChange={(next) => {
                const selected = next.filter((option) => option.checked === 'on').map((option) => option.label);
                changeQuery(setGroups(query, selected, groupNames));
              }}
            >
              {(list) => <div style={{ minWidth: '14em' }}>{list}</div>}
            </EuiSelectable>
          </EuiPopover>
        </EuiFilterGroup>
      </EuiFlexItem>
    </EuiFlexGroup>
  );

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
      {staleDays > 0 && (
        // Q16, ST-2: an information callout below the page header. The import is in the chat: no button.
        <EuiPageTemplate.Section paddingSize="l" style={{ paddingBlockEnd: 0 }}>
          <EuiCallOut
            title={staleDataTitle(staleDays)}
            iconType="clock"
            text={STALE_DATA_TEXT}
            data-test-subj="overviewStaleData"
          />
        </EuiPageTemplate.Section>
      )}
      {!period || !tables || allRows.length === 0 ? (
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
          {/* V19: the search controls the chart and the tables, so it is above them. */}
          {toolbar}
          <EuiSpacer size="m" />
          {rows.length === 0 ? (
            // ST-2: the search and the filters remove each category. The action removes them.
            <EuiEmptyPrompt
              title={<h2>{search.config.texts.noResults.title}</h2>}
              body={<p>{search.config.texts.noResults.body}</p>}
              actions={<EuiButton onClick={resetFilters}>Filter zurücksetzen</EuiButton>}
            />
          ) : (
            <>
              {/* V7 to V9: the chart in its own panel between the search and the tables. */}
              {chart && (
                <>
                  <TimeChart {...chart} height={260} />
                  <EuiSpacer size="m" />
                </>
              )}
              <EuiPanel hasBorder>
                {/* TB-2: the count at the upper left. H-25: the link to the terms at the upper right. */}
                <EuiFlexGroup gutterSize="m" alignItems="center" justifyContent="spaceBetween" responsive={false} wrap>
                  <EuiFlexItem grow={false}>
                    <EuiText size="xs" data-test-subj="overviewCount">
                      {countText(rows.length, tables.groupCount)}
                      {queryError ? `, ${LAST_VALID_NOTE}` : ''}
                    </EuiText>
                  </EuiFlexItem>
                  <EuiFlexItem grow={false}>
                    <TermsPopover label={TERMS_LABEL} items={overviewTerms(withBudget)} />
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
                {budgetNote && (
                  // F-11, V20: the budget and the status use fewer months than the period.
                  <>
                    <EuiSpacer size="s" />
                    <EuiText size="xs" color="subdued" data-test-subj="overviewBudgetMonths">
                      <p>{budgetNote}</p>
                    </EuiText>
                  </>
                )}
              </EuiPanel>
            </>
          )}
        </EuiPageTemplate.Section>
      )}
      {/* Announces the error of the search, which shows after a pause. Present from the first
          render (utilities/accessibility/). */}
      <EuiScreenReaderLive>{queryError ?? ''}</EuiScreenReaderLive>
      {isHelpOpen && (
        <SyntaxHelp
          config={search.config}
          fields={search.fields}
          examples={examples}
          onClose={() => setIsHelpOpen(false)}
          triggerRef={helpButtonRef}
        />
      )}
    </>
  );
}
