// EventDetailPage: the detail page of one event, for example a budget overrun (pattern PT-9).
// EUI pages (read December 2026, CR-15, IM-1):
//   components/templates/page-template/ and components/layout/page-header/ (rightSideItems: the
//   first item is at the right end), components/containers/tabs/ (EuiTab with href, the selected
//   tab in the URL hash, size "m"), components/display/description-list/,
//   components/display/badge/, components/containers/panel/, components/display/empty-prompt/,
//   components/tabular-content/tables/basic-table/, components/navigation/buttons/button/
//   (EuiButtonEmpty with href and flush), getting-started/theming/utilities/typography/
//   (eui-textNumber for the values of the history, IM-2).
// Rules: PG-2 (a sub-page has the link "Zurück zu (Seite)" above its title, no breadcrumbs), PG-1, CR-8 and BU-4 (one primary action at maximum, at the right end of the page header),
// PG-3 and BU-6 (tabs, 6 at maximum, the selected tab in the hash), BU-5 (4 facts at maximum in one
// row),
// PG-11 and CR-4 (status as a badge with text), HS-0 to HS-5 and PG-12 (status colors from the
// theme, SEVERITY_BADGE_COLOR in list/columns.tsx),
// D-27 (the chart at full width), ST-1 and CR-10 (empty state of the history), AP-1 (no row of
// metric tiles at the top), F-13 (the caller formats each value with format.ts).
import type { ReactNode } from 'react';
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
  EuiSpacer,
  EuiTab,
  EuiTabs,
  EuiTitle,
  type EuiBasicTableColumn,
} from '@elastic/eui';
import { SEVERITY_BADGE_COLOR } from '../list/columns';
import type { Severity } from '../list/types';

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

/** One earlier event. The caller formats the values with format.ts (F-13). */
export interface EventHistoryItem {
  id: string;
  /** The period, for example "Juli 2026". */
  period: string;
  /** The event as a sentence, for example "Lebensmittel über Plan". */
  event: string;
  /** The value, for example "85 €". */
  value: string;
}

export interface EventHistory {
  title: string;
  /** The column titles of the table. */
  columns: { period: string; event: string; value: string };
  items: EventHistoryItem[];
  /** The empty state when there are no earlier events (ST-1). */
  empty: { title: string; body: string; action?: ReactNode };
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
  const columns: Array<EuiBasicTableColumn<EventHistoryItem>> = [
    { field: 'period', name: history.columns.period, width: '12em' },
    { field: 'event', name: history.columns.event },
    // PG-4, PG-7: amounts right-aligned with digits of equal width. Large values only here (AP-1).
    {
      field: 'value',
      name: history.columns.value,
      align: 'right',
      width: '10em',
      render: (value: string) => <strong className="eui-textNumber">{value}</strong>,
    },
  ];

  return (
    <EuiPanel hasBorder>
      <EuiTitle size="xs">
        <h2>{history.title}</h2>
      </EuiTitle>
      <EuiSpacer size="s" />
      {history.items.length === 0 ? (
        <EuiEmptyPrompt
          titleSize="xs"
          title={<h3>{history.empty.title}</h3>}
          body={<p>{history.empty.body}</p>}
          actions={history.empty.action}
          hasBorder={false}
        />
      ) : (
        <EuiBasicTable tableCaption={history.title} items={history.items} columns={columns} /* ui-standard-ignore: TB-13 pending: #251 adds the toolbar */ />
      )}
    </EuiPanel>
  );
}
