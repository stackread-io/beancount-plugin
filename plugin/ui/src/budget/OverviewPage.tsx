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
// The forecast (ticket #207): V10 and V11 (one view in two modes: `OverviewView` and
// `ForecastView` share `BudgetLayout`, the hooks of the hash and of the search, the period control,
// the chart and the tables), Q1a, ST-1 to ST-3 and CR-10 (without an active plan, "Forecast" shows
// only the empty state with the filled action "Plan erstellen"; no page header), V26, V-7 and A-4
// (the block "Grundlage: dein aktiver Plan" directly below the page header: a panel with a title,
// a description list and a link), V21 (the ranges of src/budget/forecast.ts; the month fields stop
// at the end of the plan), V20 and V23 (the callouts "Kein Plan aktiv" and "Dein Plan gilt ab
// (Monat)" of "Übersicht" when its period has no budget). The page reads the active plan as the
// page "Aktiver Plan" does (src/plan/PlanPages.tsx: `ACTIVE_PLAN_KEY`, `loadActivePlan`): one
// load for both. EUI pages (read December 2026, CR-15): components/display/description-list/
// (EuiDescriptionList with `listItems`, `type="column"`, `compressed`),
// components/containers/panel/ (EuiPanel `color="subdued"`), components/display/title/ (EuiTitle
// with a heading), components/navigation/link/ (EuiLink with `href`),
// components/display/empty-prompt/ and components/templates/page-template/
// (EuiPageTemplate.EmptyPrompt for a fully empty page).
import { useMemo, useRef, useState, type ReactNode } from 'react';
import {
  EuiButton,
  EuiCallOut,
  EuiContext,
  EuiDescriptionList,
  EuiEmptyPrompt,
  EuiFieldSearch,
  EuiFilterButton,
  EuiFilterGroup,
  EuiFlexGroup,
  EuiFlexItem,
  EuiFormRow,
  EuiLink,
  EuiPageTemplate,
  EuiPanel,
  EuiPopover,
  EuiScreenReaderLive,
  EuiSelectable,
  EuiSkeletonRectangle,
  EuiSpacer,
  EuiText,
  EuiTitle,
} from '@elastic/eui';
import { hasNoData, PageState } from '../app/PageState';
import { TimeChart, type TimeChartProps } from '../chart/TimeChart';
import { useBookData, useWorkingData } from '../data/BookData';
import type { ActivePlan } from '../data/DataSource';
import { formatDate, formatLongDate, formatMonth } from '../format';
import { TermsPopover, type MonthGridTerm } from '../grid/MonthGrid';
import { SyntaxHelp, SyntaxHelpButton, syntaxExamples } from '../list/SyntaxHelp';
import { LAST_VALID_NOTE, useLastValidQuery, useQuerySearch } from '../list/useQuerySearch';
import { ACTIVE_PLAN_HASH, ACTIVE_PLAN_KEY, loadActivePlan, NEW_PLAN_HASH } from '../plan/PlanPages';
import { LoadErrorBanner } from '../report/LoadErrorBanner';
import { loadReportData, REPORT_KEY } from '../report/loadBook';
import { SKELETON_MAPPING } from '../report/ReportPage';
import type { ReportData } from '../report/types';
import {
  defaultForecastPeriod,
  forecastBudgetMonths,
  forecastLast,
  forecastRanges,
  forecastRows,
  forecastStart,
  planPeriod,
} from './forecast';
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
import { actualRanges, parsePeriod, samePeriod, type PeriodRange } from './period';
import { PeriodControl } from './PeriodControl';
import { forecastChartConfig, overviewChartConfig } from './overviewChart';
import {
  budgetMonthsText,
  countText,
  CREATE_PLAN_LABEL,
  FORECAST_HASH,
  FORECAST_TITLE,
  forecastTables,
  forecastTerms,
  NO_PLAN_FORECAST_TEXT,
  NO_PLAN_OVERVIEW_TEXT,
  NO_PLAN_TITLE,
  OVERVIEW_HASH,
  OVERVIEW_TITLE,
  overviewTables,
  overviewTerms,
  PLAN_BASIS_TITLE,
  planBasisFacts,
  planLaterText,
  planLaterTitle,
  periodText,
  STALE_DATA_TEXT,
  staleDataTitle,
  TERMS_LABEL,
  VIEW_ACTIVE_PLAN,
  type OverviewTables,
} from './overview';
import {
  categoryItems,
  categorySearch,
  forecastItems,
  forecastSearch,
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
  type BudgetSearch,
  type FilterItem,
  type ViewState,
} from './search';

/** The props of both pages. Each page needs a `BookDataProvider`. */
export interface BudgetPageProps {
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

/** The page header and a skeleton for the first load (ST-4). */
function LoadingPage({ title }: { title: string }) {
  return (
    <>
      <EuiPageTemplate.Header pageTitle={title} />
      <EuiPageTemplate.Section>
        {/* "Übersicht wird geladen": the singular form of the skeleton label (ST-4). */}
        <EuiContext i18n={{ mapping: SKELETON_MAPPING }}>
          <EuiSkeletonRectangle isLoading contentAriaLabel={title} width="100%" height={320} borderRadius="m" />
        </EuiContext>
      </EuiPageTemplate.Section>
    </>
  );
}

/**
 * The page "Übersicht" with the books of the data layer. The page uses the data of the page
 * "Jahresbericht" (`REPORT_KEY`), so the two pages load the book once. It reads the active plan
 * for its callouts (V20, V23); until the plan loads, or when it cannot load, the page shows no
 * callout of the plan.
 */
export function OverviewPage({ subPath, onNavigate, onReplace, today }: BudgetPageProps) {
  const report = useBookData(REPORT_KEY, loadReportData);
  const plan = useWorkingData(ACTIVE_PLAN_KEY, loadActivePlan);

  if (report.status === 'loading') return <LoadingPage title={OVERVIEW_TITLE} />;
  if (hasNoData(report)) {
    return (
      <>
        <EuiPageTemplate.Header pageTitle={OVERVIEW_TITLE} />
        <PageState state={report} />
      </>
    );
  }
  // PROTOTYPE of spec #453 (throwaway, not for main): the dev server shows the states of the run
  // dev/design/runs/2026-12-20-budget-status-source/. The tests and the build do not use it.
  if (import.meta.env.DEV && import.meta.env.MODE !== 'test') {
    return <ProtoOverview data={report.data} subPath={subPath} onNavigate={onNavigate} onReplace={onReplace} today={today} />;
  }
  return (
    <OverviewView
      data={report.data}
      plan={plan.status === 'ready' ? plan.data : undefined}
      subPath={subPath}
      onNavigate={onNavigate}
      onReplace={onReplace}
      today={today}
    />
  );
}

// ---- PROTOTYPE of spec #453 (throwaway) ----
// The search parameters before the hash select the state and the variant:
// "?plan=mit" (default): the budget of the book comes from an approved plan.
// "?plan=ohne": the book has no plan. `report_book` gives no average budget (Q1).
// "?plan=heute": the page of today: an average budget without a plan, and no text of the source.
// "?variant=A|B|C": the place of the text that tells the source of the budget (Q5).
type ProtoPlanState = 'mit' | 'ohne' | 'heute';
type ProtoVariant = 'A' | 'B' | 'C';

const PROTO_PLAN: ActivePlan = {
  name: 'Schuldenfrei in 2 Jahren',
  goal_kind: 'schulden',
  goal_text: 'Ich will in 2 Jahren schuldenfrei sein.',
  approved: '2025-12-13',
  first_month: '2026-01',
  goal_month: '2027-12',
  reachable: true,
  currency: 'EUR',
  amounts: {},
} as ActivePlan;

const PROTO_STATES: Array<[ProtoPlanState, string]> = [
  ['mit', 'Mit Plan'],
  ['ohne', 'Ohne Plan'],
  ['heute', 'Heute: Durchschnitt ohne Plan'],
];
const PROTO_VARIANTS: Array<[ProtoVariant, string]> = [
  ['A', 'A: Block unter dem Seitenkopf'],
  ['B', 'B: Zeile unter den Tabellen'],
  ['C', 'C: nur in „Begriffe anzeigen“'],
];

function protoParams(): { state: ProtoPlanState; variant: ProtoVariant } {
  const params = new URLSearchParams(window.location.search);
  const state = params.get('plan');
  const variant = params.get('variant');
  return {
    state: state === 'ohne' || state === 'heute' ? state : 'mit',
    variant: variant === 'B' || variant === 'C' ? variant : 'A',
  };
}

function ProtoOverview({ data, ...rest }: Omit<OverviewViewProps, 'plan'>) {
  const { state, variant } = protoParams();
  // "ohne": the book has no `custom "plan"` entry, so each category has the budget 0.
  const shown = useMemo<ReportData>(
    () =>
      state === 'ohne'
        ? {
            ...data,
            books: data.books.map((book) => ({
              ...book,
              categories: book.categories.map((category) => ({ ...category, budget: category.budget.map(() => 0) })),
            })),
          }
        : data,
    [data, state],
  );
  const href = (nextState: ProtoPlanState, nextVariant: ProtoVariant) =>
    `${window.location.pathname}?plan=${nextState}&variant=${nextVariant}${window.location.hash}`;
  return (
    <>
      <OverviewView
        data={shown}
        plan={state === 'mit' ? PROTO_PLAN : null}
        sourceVariant={state === 'mit' ? variant : undefined}
        {...rest}
      />
      <EuiPageTemplate.Section paddingSize="l" color="subdued">
        <EuiText size="xs">
          <p>
            Prototyp Spec #453. Zustand:{' '}
            {PROTO_STATES.map(([id, label]) => (
              <span key={id}>
                {id === state ? <strong>{label}</strong> : <EuiLink href={href(id, variant)}>{label}</EuiLink>}
                {' · '}
              </span>
            ))}
            Quelle des Budgets:{' '}
            {PROTO_VARIANTS.map(([id, label]) => (
              <span key={id}>
                {id === variant ? <strong>{label}</strong> : <EuiLink href={href('mit', id)}>{label}</EuiLink>}
                {' · '}
              </span>
            ))}
          </p>
        </EuiText>
      </EuiPageTemplate.Section>
    </>
  );
}

/** Variant A: the block of the plan directly below the page header, as "Forecast" has it (V26). */
function ProtoPlanSource({ plan }: { plan: ActivePlan }) {
  return (
    <EuiPanel color="subdued" paddingSize="m" data-test-subj="overviewPlanSource">
      <EuiFlexGroup gutterSize="m" alignItems="baseline" justifyContent="spaceBetween" responsive={false} wrap>
        <EuiFlexItem grow={false}>
          <EuiTitle size="xs">
            <h2>Dein Budget kommt aus deinem aktiven Plan</h2>
          </EuiTitle>
        </EuiFlexItem>
        <EuiFlexItem grow={false}>
          <EuiLink href={ACTIVE_PLAN_HASH}>{VIEW_ACTIVE_PLAN}</EuiLink>
        </EuiFlexItem>
      </EuiFlexGroup>
      <EuiSpacer size="s" />
      <EuiDescriptionList
        type="column"
        compressed
        columnWidths={[1, 4]}
        listItems={[
          { title: 'Plan', description: plan.name },
          { title: 'Freigegeben am', description: formatDate(plan.approved) },
          { title: 'Gilt', description: `ab ${formatMonth(plan.first_month)}` },
        ]}
      />
    </EuiPanel>
  );
}

/** The term "Budget" names the approved plan (H-27). Variant C names the plan itself. */
function protoTerms(terms: MonthGridTerm[], plan: ActivePlan, variant: ProtoVariant): MonthGridTerm[] {
  const source =
    variant === 'C'
      ? `dein Plan „${plan.name}“ (freigegeben am ${formatLongDate(plan.approved)})`
      : 'dein freigegebener Plan';
  return terms.map((item) =>
    item.term === 'Budget'
      ? {
          term: 'Budget',
          definition: `Der Betrag, den ${source} für die Kategorie im Zeitraum vorsieht. Der laufende Monat zählt mit seinem ganzen Budget.`,
        }
      : item,
  );
}

/** The empty state of "Forecast" without an active plan (Q1a, V23). No page header (ST-3). */
function NoPlanForecast() {
  return (
    <EuiPageTemplate.EmptyPrompt
      title={<h2>{NO_PLAN_TITLE}</h2>}
      body={<p>{NO_PLAN_FORECAST_TEXT}</p>}
      actions={
        <EuiButton fill href={NEW_PLAN_HASH}>
          {CREATE_PLAN_LABEL}
        </EuiButton>
      }
    />
  );
}

/** The page "Forecast" with the books and the active plan of the data layer. */
export function ForecastPage({ subPath, onNavigate, onReplace, today }: BudgetPageProps) {
  const report = useBookData(REPORT_KEY, loadReportData);
  const plan = useWorkingData(ACTIVE_PLAN_KEY, loadActivePlan);

  const failed = hasNoData(report) ? report : hasNoData(plan) ? plan : null;
  if (failed) {
    return (
      <>
        <EuiPageTemplate.Header pageTitle={FORECAST_TITLE} />
        <PageState state={failed} />
      </>
    );
  }
  if (report.status !== 'ready' || plan.status !== 'ready') return <LoadingPage title={FORECAST_TITLE} />;
  if (!plan.data) return <NoPlanForecast />;
  return (
    <ForecastView
      data={report.data}
      plan={plan.data}
      subPath={subPath}
      onNavigate={onNavigate}
      onReplace={onReplace}
      today={today}
    />
  );
}

export interface OverviewViewProps {
  /** The books of the report and the source of the data. */
  data: ReportData;
  /**
   * The active plan (V20, V23): `null` without a plan; `undefined` when the page does not know it
   * yet. It only sets the callouts of a period without budget.
   */
  plan?: ActivePlan | null;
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
  /** PROTOTYPE of spec #453: the place of the text that tells the source of the budget. */
  sourceVariant?: 'A' | 'B' | 'C';
}

export interface ForecastViewProps extends Omit<OverviewViewProps, 'plan'> {
  /** The active plan: the source of the forecast. */
  plan: ActivePlan;
}

/** The search text and the collapsed groups of the hash, and the changes of them (PG-3). */
function useViewState(
  base: string,
  subPath: string | undefined,
  onNavigate: (hash: string) => void,
  onReplace: (hash: string) => void,
) {
  // The page keeps them as a state and writes them into the hash without a "hashchange". A new
  // hash from outside (a link, the back button, a new period) sets them again: the state follows
  // `subPath`.
  const [view, setView] = useState<ViewState & { subPath?: string }>(() => ({ subPath, ...parseViewState(subPath) }));
  if (view.subPath !== subPath) setView({ subPath, ...parseViewState(subPath) });
  const { query, collapsed } = view;
  const changeView = (next: ViewState) => {
    setView({ subPath, ...next });
    onReplace(`${base}${viewQuery(next, subPath)}`);
  };
  return {
    query,
    collapsed,
    changeQuery: (next: string) => changeView({ query: next, collapsed }),
    // The two tables share the collapsed groups. A group is expanded at the start.
    toggleGroup: (id: string) => {
      const next = new Set(collapsed);
      if (!next.delete(id)) next.add(id);
      changeView({ query, collapsed: next });
    },
    // A new period keeps the search and the collapsed groups.
    selectPeriod: (next: Period) => onNavigate(`${base}${periodViewQuery(next, view, subPath)}`),
  };
}

/** The result of the search on the items of a page, and the state of its filters. */
function useCategoryFilter<I extends FilterItem>(query: string, items: I[], search: BudgetSearch<I>) {
  // The tables show the result of the last search without an error (H-32, H-33).
  const { validQuery, queryError } = useQuerySearch(query, search.fields);
  const found = useMemo(() => matchingAccounts(validQuery, items, search.fields), [validQuery, items, search.fields]);
  // T3: the count of a toggle is the number of rows that the toggle would show.
  const { validQuery: baseQuery } = useLastValidQuery(withoutStatus(query, search.filterFields), search.filterFields);
  const counts = useMemo(() => toggleCounts(baseQuery, items, search.filterFields), [baseQuery, items, search.filterFields]);
  const examples = useMemo(() => syntaxExamples(search.config, search.fields, items), [search, items]);
  return { validQuery, queryError, found, counts, examples };
}

interface BudgetLayoutProps<I extends FilterItem> {
  data: ReportData;
  title: string;
  bookedUntil: string | null;
  /** The period control, or `null` without a book. */
  periodControl: { period: Period; ranges: PeriodRange[]; first: string; last: string } | null;
  /** The parts between the page header and the callout of old data: the block of the plan (V26). */
  basis?: ReactNode;
  /** The callouts after the callout of old data: the callouts of the plan (V20). */
  callouts?: ReactNode;
  staleDays: number;
  period: Period | null;
  /** The period of the action "Dieses Jahr anzeigen" of the empty state. */
  home: Period | null;
  /** The number of rows of the period without the search. */
  allRowCount: number;
  view: ReturnType<typeof useViewState>;
  search: BudgetSearch<I>;
  filter: ReturnType<typeof useCategoryFilter<I>>;
  withBudget: boolean;
  groupNames: string[];
  chart: Omit<TimeChartProps, 'height'> | null;
  tables: OverviewTables | null;
  rowCount: number;
  terms: MonthGridTerm[];
  budgetNote: string | null;
  /** PROTOTYPE of spec #453, variant B: the source of the budget as a text line under the tables. */
  sourceNote?: ReactNode;
}

/** The parts of both pages (V10, V11). The page computes the content; this component shows it. */
function BudgetLayout<I extends FilterItem>({
  data,
  title,
  bookedUntil,
  periodControl,
  basis,
  callouts,
  staleDays,
  period,
  home,
  allRowCount,
  view,
  search,
  filter,
  withBudget,
  groupNames,
  chart,
  tables,
  rowCount,
  terms,
  budgetNote,
  sourceNote,
}: BudgetLayoutProps<I>) {
  const { query, collapsed, changeQuery, toggleGroup, selectPeriod } = view;
  const { queryError, counts, examples } = filter;
  const pressed = pressedStatuses(query, search.filterFields);
  const activeGroups = selectedGroups(query, groupNames, search.filterFields);
  const [isGroupMenuOpen, setIsGroupMenuOpen] = useState(false);
  // The reference of the search syntax (V31). Its first example is the placeholder (H-20b).
  const [isHelpOpen, setIsHelpOpen] = useState(false);
  const helpButtonRef = useRef<HTMLButtonElement>(null);
  const resetFilters = () => changeQuery('');
  const isHome = !period || !home || samePeriod(period, home);

  const toolbar = (
    <EuiFlexGroup gutterSize="m" alignItems="flexStart" wrap>
      <EuiFlexItem grow style={{ minWidth: '18em' }} /* ui-standard-ignore: IM-2 c: the search field keeps 18em before the filters wrap below it, EuiFlexItem has no width prop */>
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
          {withBudget &&
            STATUS_TOGGLES.map((status) => {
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
                  onClick={() => changeQuery(toggleStatus(query, status, search.filterFields))}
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
                changeQuery(setGroups(query, selected, groupNames, search.filterFields));
              }}
            >
              {(list) => <div style={{ minWidth: '14em' }} /* ui-standard-ignore: IM-2 c: the list of the groups shows the longest group name on one line */>{list}</div>}
            </EuiSelectable>
          </EuiPopover>
        </EuiFilterGroup>
      </EuiFlexItem>
    </EuiFlexGroup>
  );

  return (
    <>
      <EuiPageTemplate.Header
        pageTitle={title}
        description={bookedUntil ? `Gebucht bis ${formatDate(bookedUntil)}.` : undefined}
        rightSideItems={
          periodControl
            ? [
                <PeriodControl
                  key="period"
                  period={periodControl.period}
                  ranges={periodControl.ranges}
                  first={periodControl.first}
                  last={periodControl.last}
                  onChange={selectPeriod}
                />,
              ]
            : undefined
        }
      />
      {basis && (
        <EuiPageTemplate.Section paddingSize="l">
          {basis}
        </EuiPageTemplate.Section>
      )}
      {staleDays > 0 && (
        // Q16, ST-2: an information callout below the page header. The import is in the chat: no button.
        <EuiPageTemplate.Section paddingSize="l">
          <EuiCallOut
            title={staleDataTitle(staleDays)}
            iconType="clock"
            text={STALE_DATA_TEXT}
            data-test-subj="overviewStaleData"
          />
        </EuiPageTemplate.Section>
      )}
      {callouts && (
        <EuiPageTemplate.Section paddingSize="l">
          {callouts}
        </EuiPageTemplate.Section>
      )}
      {!period || !tables || allRowCount === 0 ? (
        // ST-1, ST-2: a different period can have data, so the action selects the running year.
        // In the running year, only the chat can add a booking or a budget: no button.
        <EuiPageTemplate.EmptyPrompt
          title={<h2>Keine Buchungen in diesem Zeitraum</h2>}
          body={
            <p>
              {period
                ? `Das Haushaltsbuch hat für ${periodText(period)} keine Buchung und kein Budget.`
                : 'Das Haushaltsbuch hat keine Buchung und kein Budget.'}
              {isHome ? ' Importiere im Chat einen Kontoauszug.' : ''}
            </p>
          }
          actions={
            !isHome && home ? (
              <EuiButton fill onClick={() => selectPeriod(home)}>
                Dieses Jahr anzeigen
              </EuiButton>
            ) : undefined
          }
        />
      ) : (
        <EuiPageTemplate.Section>
          {data.loadError && <LoadErrorBanner error={data.loadError} shownBy={`die Seite „${title}“`} />}
          {/* V19: the search controls the chart and the tables, so it is above them. */}
          {toolbar}
          <EuiSpacer size="m" />
          {rowCount === 0 ? (
            // ST-2: the search and the filters remove each category. The action removes them.
            // PG-17: an empty state in the content of the page is 16 px, h2 under the h1.
            <EuiEmptyPrompt
              titleSize="xs"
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
                      {countText(rowCount, tables.groupCount)}
                      {queryError ? `, ${LAST_VALID_NOTE}` : ''}
                    </EuiText>
                  </EuiFlexItem>
                  <EuiFlexItem grow={false}>
                    <TermsPopover label={TERMS_LABEL} items={terms} />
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
                {sourceNote && (
                  <>
                    <EuiSpacer size="s" />
                    <EuiText size="xs" color="subdued" data-test-subj="overviewBudgetSource">
                      <p>{sourceNote}</p>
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

/** The first month of the month fields: Jänner of the oldest book. */
function firstMonthOf(data: ReportData): string | null {
  return data.books.length === 0 ? null : `${Math.min(...data.books.map((book) => book.year))}-01`;
}

/** The page "Übersicht" for loaded data. `OverviewPage` shows it. */
export function OverviewView({
  data,
  plan,
  subPath,
  onNavigate = setLocationHash,
  onReplace = replaceLocationHash,
  today,
  sourceVariant,
}: OverviewViewProps) {
  const thisYear = useMemo(() => runningYearPeriod(data.books), [data]);
  const bookedUntil = useMemo(() => lastBookedDay(data.books), [data]);
  // Q11: the running month is the month of the last booked day. The fields start in Jänner of the
  // oldest book.
  const running = thisYear?.to ?? null;
  const first = useMemo(() => firstMonthOf(data), [data]);
  const period = useMemo(
    () => (thisYear && running ? parsePeriod(subPath, thisYear, running) : null),
    [subPath, thisYear, running],
  );
  const ranges = useMemo(() => (running ? actualRanges(running) : []), [running]);
  const view = useViewState(OVERVIEW_HASH, subPath, onNavigate, onReplace);

  const allRows = useMemo(() => (period ? periodRows(data.books, period) : []), [data, period]);
  const items = useMemo(() => categoryItems(allRows), [allRows]);
  // V5, V20: the months with budget entries. Without one, the page shows only the booked amounts.
  const withBudgetMonths = useMemo(() => (period ? budgetMonths(data.books, period) : []), [data, period]);
  const withBudget = withBudgetMonths.length > 0;
  const search = categorySearch(withBudget);
  const filter = useCategoryFilter(view.query, items, search);
  const rows = useMemo(() => allRows.filter((row) => filter.found.has(row.account)), [allRows, filter.found]);
  const tables = useMemo(() => (period ? overviewTables(rows, period, withBudget) : null), [rows, period, withBudget]);
  // V7 to V9: with a search or a filter, the chart shows categories, else groups. It follows the
  // last valid search, as the tables do (H-33).
  const hasClauses = (filter.validQuery?.ast.clauses.length ?? 0) > 0;
  const chart = useMemo(
    () => (period ? overviewChartConfig(rows, period, hasClauses, bookedUntil) : null),
    [rows, period, hasClauses, bookedUntil],
  );
  const groupNames = useMemo(() => GROUP_ORDER.filter((group) => allRows.some((row) => row.group === group)), [allRows]);

  // V20, V23: a period without budget tells why. The plan is unknown until it loads: no callout.
  let callouts: ReactNode = null;
  if (period && !withBudget && plan === null) {
    callouts = (
      <EuiCallOut title={NO_PLAN_TITLE} iconType="flag" data-test-subj="overviewNoPlan">
        <p>
          {NO_PLAN_OVERVIEW_TEXT} <EuiLink href={NEW_PLAN_HASH}>{CREATE_PLAN_LABEL}</EuiLink>
        </p>
      </EuiCallOut>
    );
  } else if (period && !withBudget && plan && plan.first_month > period.to) {
    callouts = (
      <EuiCallOut title={planLaterTitle(plan)} iconType="flag" text={planLaterText(period)} data-test-subj="overviewPlanLater" />
    );
  }

  return (
    <BudgetLayout
      data={data}
      title={OVERVIEW_TITLE}
      bookedUntil={bookedUntil}
      periodControl={period && first && running ? { period, ranges, first, last: running } : null}
      basis={sourceVariant === 'A' && withBudget && plan ? <ProtoPlanSource plan={plan} /> : undefined}
      sourceNote={
        sourceVariant === 'B' && withBudget && plan ? (
          <>
            Budget aus deinem Plan „{plan.name}“, freigegeben am {formatLongDate(plan.approved)}.{' '}
            <EuiLink href={ACTIVE_PLAN_HASH}>{VIEW_ACTIVE_PLAN}</EuiLink>
          </>
        ) : undefined
      }
      callouts={callouts}
      staleDays={daysSinceLastBooking(bookedUntil, today ?? isoDay(new Date()))}
      period={period}
      home={thisYear}
      allRowCount={allRows.length}
      view={view}
      search={search}
      filter={filter}
      withBudget={withBudget}
      groupNames={groupNames}
      chart={chart}
      tables={tables}
      rowCount={rows.length}
      terms={sourceVariant && plan ? protoTerms(overviewTerms(withBudget), plan, sourceVariant) : overviewTerms(withBudget)}
      budgetNote={period ? budgetMonthsText(withBudgetMonths, monthsOf(period).length) : null}
    />
  );
}

/** The block "Grundlage: dein aktiver Plan" directly below the page header (V26). */
function PlanBasis({ plan, start, bookedUntil }: { plan: ActivePlan; start: string | null; bookedUntil: string | null }) {
  return (
    <EuiPanel color="subdued" paddingSize="m" data-test-subj="forecastPlanBasis">
      <EuiFlexGroup gutterSize="m" alignItems="baseline" justifyContent="spaceBetween" responsive={false} wrap>
        <EuiFlexItem grow={false}>
          {/* PG-16, D-6a: a panel title is xs. */}
          <EuiTitle size="xs">
            <h2>{PLAN_BASIS_TITLE}</h2>
          </EuiTitle>
        </EuiFlexItem>
        <EuiFlexItem grow={false}>
          <EuiLink href={ACTIVE_PLAN_HASH}>{VIEW_ACTIVE_PLAN}</EuiLink>
        </EuiFlexItem>
      </EuiFlexGroup>
      <EuiSpacer size="s" />
      <EuiDescriptionList
        type="column"
        compressed
        columnWidths={[1, 4]}
        listItems={planBasisFacts(plan, start, bookedUntil)}
      />
    </EuiPanel>
  );
}

/** The page "Forecast" for loaded data and an active plan. `ForecastPage` shows it. */
export function ForecastView({
  data,
  plan,
  subPath,
  onNavigate = setLocationHash,
  onReplace = replaceLocationHash,
  today,
}: ForecastViewProps) {
  const thisYear = useMemo(() => runningYearPeriod(data.books), [data]);
  const bookedUntil = useMemo(() => lastBookedDay(data.books), [data]);
  const running = thisYear?.to ?? null;
  const first = useMemo(() => firstMonthOf(data), [data]);
  // V21: the ranges and the month fields end at the last month of the plan.
  const last = running ? forecastLast(plan, running) : null;
  const ranges = useMemo(() => (running ? forecastRanges(plan, running) : []), [plan, running]);
  const period = useMemo(
    () => (running && last ? parsePeriod(subPath, defaultForecastPeriod(plan, running), last) : null),
    [subPath, plan, running, last],
  );
  const start = running ? forecastStart(plan, running) : null;
  const view = useViewState(FORECAST_HASH, subPath, onNavigate, onReplace);

  const allRows = useMemo(
    () => (period && running ? forecastRows(data.books, plan, period, running) : []),
    [data, plan, period, running],
  );
  const items = useMemo(() => forecastItems(allRows), [allRows]);
  const withBudgetMonths = useMemo(() => (period ? forecastBudgetMonths(data.books, plan, period) : []), [data, plan, period]);
  const withBudget = withBudgetMonths.length > 0;
  const search = forecastSearch(withBudget);
  const filter = useCategoryFilter(view.query, items, search);
  const rows = useMemo(() => allRows.filter((row) => filter.found.has(row.account)), [allRows, filter.found]);
  const tables = useMemo(() => (period ? forecastTables(rows, period, withBudget) : null), [rows, period, withBudget]);
  const hasClauses = (filter.validQuery?.ast.clauses.length ?? 0) > 0;
  const chart = useMemo(
    () => (period ? forecastChartConfig(rows, period, hasClauses, bookedUntil, start, planPeriod(plan)) : null),
    [rows, period, hasClauses, bookedUntil, start, plan],
  );
  const groupNames = useMemo(() => GROUP_ORDER.filter((group) => allRows.some((row) => row.group === group)), [allRows]);

  return (
    <BudgetLayout
      data={data}
      title={FORECAST_TITLE}
      bookedUntil={bookedUntil}
      periodControl={period && first && last ? { period, ranges, first, last } : null}
      basis={<PlanBasis plan={plan} start={start} bookedUntil={bookedUntil} />}
      staleDays={daysSinceLastBooking(bookedUntil, today ?? isoDay(new Date()))}
      period={period}
      // The default period: the empty state of another period selects it.
      home={running ? defaultForecastPeriod(plan, running) : null}
      allRowCount={allRows.length}
      view={view}
      search={search}
      filter={filter}
      withBudget={withBudget}
      groupNames={groupNames}
      chart={chart}
      tables={tables}
      rowCount={rows.length}
      terms={forecastTerms(withBudget)}
      budgetNote={period ? budgetMonthsText(withBudgetMonths, monthsOf(period).length) : null}
    />
  );
}
