// EventDetailPage: the detail page of one event, for example a budget overrun (pattern PT-9).
// EUI pages (read December 2026, CR-15, IM-1):
//   components/templates/page-template/ and components/layout/page-header/ (rightSideItems: the
//   first item is at the right end), components/containers/tabs/ (EuiTab with href, the selected
//   tab in the URL hash, size "m"), components/display/description-list/,
//   components/display/badge/, components/containers/panel/, components/display/empty-prompt/,
//   components/tabular-content/tables/basic-table/, components/navigation/buttons/button/
//   (EuiButtonEmpty with href and flush). The pages of the search toolbar of the history are at the
//   top of list/TableToolbar.tsx (TB-13); utilities/accessibility/ (EuiScreenReaderLive).
// Rules: PG-2 (a sub-page has the link "Zurück zu (Seite)" above its title, no breadcrumbs), PG-1, CR-8 and BU-4 (one primary action at maximum, at the right end of the page header),
// PG-3 and BU-6 (tabs, 6 at maximum, the selected tab in the hash), BU-5 (4 facts at maximum in one
// row),
// PG-11 and CR-4 (status as a badge with text), HS-0 to HS-5 and PG-12 (status colors from the
// theme, SEVERITY_BADGE_COLOR in list/columns.tsx),
// D-27 (the chart at full width), ST-1 and CR-10 (empty state of the history), AP-1 (no row of
// metric tiles at the top), F-13 (the facts: the caller formats each value with format.ts; the
// history: the column types of list/columns.tsx format each value with format.ts).
// History table (spec #247, ticket #251): TB-2 and TB-13 (toolbar and count line through
// TableToolbar and TableCount), FL-9 (the last valid result stays, "Filter zurücksetzen"), PG-3
// (the search text through `query` and `onQueryChange`), PG-4 and PG-7 (the value right-aligned
// with tabular numerals), PG-9 (the caller gives the newest period first), ST-1 and ST-2.
// TableToolbar, not ListTable: the history has few rows and no actions, so it needs no pages; the
// count line of a table without pages tells "2 von 5 Unterschieden", and the empty state of the
// panel stays as it is.
import { useMemo, type ReactNode } from 'react';
import {
  EuiBadge,
  EuiBasicTable,
  EuiButton,
  EuiButtonEmpty,
  EuiDescriptionList,
  EuiEmptyPrompt,
  EuiFlexGroup,
  EuiFlexItem,
  EuiPageTemplate,
  EuiPanel,
  EuiScreenReaderLive,
  EuiSpacer,
  EuiTab,
  EuiTabs,
  EuiTitle,
  useEuiTheme,
} from '@elastic/eui';
import { SEVERITY_BADGE_COLOR, toEuiColumn } from '../list/columns';
import { RESET_FILTERS_LABEL, TableCount, TableToolbar, useTableSearch } from '../list/TableToolbar';
import type { ListColumn, SearchSchema, SearchTexts, Severity } from '../list/types';

/** The severity levels of the status (HS-0 to HS-5). */
export type EventSeverity = Severity;

/** The status of the event: a text and a severity level. The badge always shows the text. */
export interface EventStatus {
  label: string;
  severity: EventSeverity;
}

/** One fact of the grid. The caller formats the value with format.ts (F-13). */
export interface EventFact {
  title: string;
  description: NonNullable<ReactNode>;
}

/** One more tab after the tab "Übersicht". */
export interface EventTab {
  id: string;
  label: string;
  content: ReactNode;
}

/**
 * One earlier event. The values are typed, so that the search syntax reads them (H-28 to H-34) and
 * the table formats them with format.ts (F-13).
 */
export interface EventHistoryItem {
  id: string;
  /** The period as an ISO month, for example "2026-07". The table shows "Juli 2026". */
  period: string;
  /** The event as a sentence, for example "Lebensmittel über Plan". */
  event: string;
  /** The value as a number, for example 85. The table shows "85 €". */
  value: number;
}

/** The format of the value column: `wholeAmount` "85 €" (F-5), `signedAmount` "+85 €" (F-4). */
export type EventHistoryValueType = 'wholeAmount' | 'signedAmount';

export interface EventHistory {
  title: string;
  /**
   * The column titles of the table. In lowercase and without spaces, each title is also the name
   * of its field in the search syntax: "Monat" gives `monat` (H-28).
   */
  columns: { period: string; event: string; value: string };
  /** The format of the value column. The default is `wholeAmount`. */
  valueType?: EventHistoryValueType;
  /** The texts of the search field and of the count line: "2 von 5 Unterschieden" (TB-2). */
  texts: SearchTexts;
  /** The items, the newest period first (PG-9). */
  items: EventHistoryItem[];
  /** The empty state when there are no earlier events (ST-1). */
  empty: { title: string; body: string; action?: ReactNode };
  /** The empty state when the search finds no event (ST-2). Its action is "Filter zurücksetzen". */
  noResults: { title: string; body: string };
  /**
   * The search text, when the page keeps it, for example in the URL hash (PG-3). Give it together
   * with `onQueryChange`. Without it, the table keeps the search text itself.
   */
  query?: string;
  /** Called with the new search text after each change of the search field. */
  onQueryChange?: (query: string) => void;
}

export interface EventDetailPageProps {
  /** The title: a sentence with the value, for example "Lebensmittel: 412 € über Plan im November 2026". */
  title: string;
  /**
   * The link back to the parent page, above the title (PG-2). The label is "Zurück zu (Seite)".
   * Give it when the page is a sub-page.
   */
  backLink?: { label: string; href: string };
  status: EventStatus;
  /**
   * The one primary action of the page (PG-1, BU-4). Leave it out when the user can do the action
   * only in another place, for example in the chat.
   */
  primaryAction?: { label: string; onClick?: () => void; href?: string };
  /**
   * The facts before the status, for example actual, expected and period. The page adds the
   * status as the last fact. 4 facts at maximum in one row (BU-5), so 3 here.
   */
  facts: EventFact[];
  /** The title of the status fact. */
  statusTitle?: string;
  /** The chart, for example ThresholdChart. It gets the full width (D-27). */
  chart: ReactNode;
  history: EventHistory;
  /** The label of the first tab. */
  overviewLabel?: string;
  /** More tabs after the first tab. 6 tabs at maximum in all (BU-6). */
  tabs?: EventTab[];
  /** The id of the selected tab. Without an id, the first tab is selected. */
  selectedTabId?: string;
  /** The link of each tab, for example "#ereignis/plan". The URL hash keeps the tab (PG-3). */
  tabHref: (tabId: string) => string;
}

export const OVERVIEW_TAB_ID = 'uebersicht';
export const MAX_FACTS = 4;
export const MAX_TABS = 6;

export function EventDetailPage({
  title,
  backLink,
  status,
  primaryAction,
  facts,
  chart,
  history,
  statusTitle = 'Status',
  overviewLabel = 'Übersicht',
  tabs = [],
  selectedTabId,
  tabHref,
}: EventDetailPageProps) {
  // BU-5 and BU-6 are limits of the pattern. A wrong configuration is a programming error.
  if (facts.length + 1 > MAX_FACTS) {
    throw new Error(
      `EventDetailPage shows ${MAX_FACTS - 1} facts and the status at maximum (BU-5), got ${facts.length} facts.`,
    );
  }
  if (tabs.length + 1 > MAX_TABS) {
    throw new Error(`EventDetailPage shows ${MAX_TABS} tabs at maximum (BU-6), got ${tabs.length + 1}.`);
  }

  // One mapping for all status badges: 4.5:1 for the text in the light and the dark mode (PG-12).
  const badge = <EuiBadge color={SEVERITY_BADGE_COLOR[status.severity]}>{status.label}</EuiBadge>;
  const allFacts: EventFact[] = [...facts, { title: statusTitle, description: badge }];
  const allTabs = [{ id: OVERVIEW_TAB_ID, label: overviewLabel }, ...tabs];
  const selected = allTabs.some((tab) => tab.id === selectedTabId) ? selectedTabId! : OVERVIEW_TAB_ID;
  const selectedExtraTab = tabs.find((tab) => tab.id === selected);

  return (
    <>
      {backLink && (
        // The header has its own padding, so the section of the link has none at its lower side.
        <EuiPageTemplate.Section grow={false} paddingSize="l" contentProps={{ css: { paddingBlockEnd: 0 } }}>
          <EuiButtonEmpty size="s" flush="left" iconType="sortLeft" href={backLink.href}>
            {backLink.label}
          </EuiButtonEmpty>
        </EuiPageTemplate.Section>
      )}
      <EuiPageTemplate.Header
        pageTitle={title}
        description={badge}
        // The first item of rightSideItems is at the right end (page-header page).
        rightSideItems={
          primaryAction
            ? [
                <EuiButton key="primary" fill href={primaryAction.href} onClick={primaryAction.onClick}>
                  {primaryAction.label}
                </EuiButton>,
              ]
            : undefined
        }
      />
      <EuiPageTemplate.Section>
        <EuiTabs size="m">
          {allTabs.map((tab) => (
            <EuiTab key={tab.id} href={tabHref(tab.id)} isSelected={tab.id === selected}>
              {tab.label}
            </EuiTab>
          ))}
        </EuiTabs>
        <EuiSpacer size="l" />
        {selectedExtraTab ? (
          selectedExtraTab.content
        ) : (
          <Overview facts={allFacts} chart={chart} history={history} />
        )}
      </EuiPageTemplate.Section>
    </>
  );
}

function Overview({
  facts,
  chart,
  history,
}: Pick<EventDetailPageProps, 'facts' | 'chart' | 'history'>) {
  return (
    <>
      {/* A grid of facts in one row, as text in a description list, not as metric tiles (AP-1). */}
      <EuiPanel hasBorder>
        <EuiFlexGroup gutterSize="l" wrap>
          {facts.map((fact) => (
            <EuiFlexItem key={fact.title}>
              <EuiDescriptionList compressed listItems={[fact]} />
            </EuiFlexItem>
          ))}
        </EuiFlexGroup>
      </EuiPanel>
      <EuiSpacer size="l" />
      <EuiPanel hasBorder>{chart}</EuiPanel>
      <EuiSpacer size="l" />
      <HistoryPanel history={history} />
    </>
  );
}

function HistoryPanel({ history }: { history: EventHistory }) {
  const { euiTheme } = useEuiTheme();
  const valueType = history.valueType ?? 'wholeAmount';
  // The caller gives new objects on each render; the schema changes only with its texts.
  const { period, event, value } = history.columns;
  const { singular, plural, pluralDative, searchPlaceholder } = history.texts;
  // Not sortable: the caller gives the newest period first (PG-9), and the table has no sort state.
  const columns: Array<ListColumn<EventHistoryItem>> = useMemo(
    () => [
      { field: 'period', name: period, type: 'month', sortable: false },
      { field: 'event', name: event, type: 'text', widthEm: 18, sortable: false },
      // PG-4, PG-7: the column type sets the right alignment and the digits of equal width.
      { field: 'value', name: value, type: valueType, sortable: false },
    ],
    [period, event, value, valueType],
  );
  const schema: SearchSchema<EventHistoryItem> = useMemo(
    // A word without a field searches the event (P-2).
    () => ({ texts: { singular, plural, pluralDative, searchPlaceholder }, columns, searchFields: ['event'] }),
    [singular, plural, pluralDative, searchPlaceholder, columns],
  );
  const search = useTableSearch({
    schema,
    items: history.items,
    query: history.query,
    onQueryChange: history.onQueryChange,
  });
  const tableColumns = useMemo(
    () => columns.map((column) => toEuiColumn(column, undefined, euiTheme.colors)),
    [columns, euiTheme],
  );

  let content;
  if (history.items.length === 0) {
    content = (
      <EuiEmptyPrompt
        titleSize="xs"
        title={<h3>{history.empty.title}</h3>}
        body={<p>{history.empty.body}</p>}
        actions={history.empty.action}
        hasBorder={false}
      />
    );
  } else if (search.matches.length === 0) {
    content = (
      <>
        <TableToolbar search={search} />
        <EuiEmptyPrompt
          titleSize="xs"
          title={<h3>{history.noResults.title}</h3>}
          body={<p>{history.noResults.body}</p>}
          actions={<EuiButton onClick={search.resetFilters}>{RESET_FILTERS_LABEL}</EuiButton>}
          hasBorder={false}
        />
      </>
    );
  } else {
    content = (
      <>
        <TableToolbar search={search} />
        <EuiSpacer size="m" />
        <TableCount search={search} />
        <EuiSpacer size="s" />
        <EuiBasicTable
          tableCaption={history.title}
          items={search.matches}
          itemId="id"
          columns={tableColumns}
          tableLayout="auto"
          scrollableInline
          responsiveBreakpoint={false}
        />
      </>
    );
  }

  return (
    <EuiPanel hasBorder>
      <EuiTitle size="xs">
        <h2>{history.title}</h2>
      </EuiTitle>
      <EuiSpacer size="s" />
      {/* Announces the error of the search, which shows after a pause. Present from the first
          render (utilities/accessibility/). */}
      <EuiScreenReaderLive>{search.queryError ?? ''}</EuiScreenReaderLive>
      {content}
    </EuiPanel>
  );
}
