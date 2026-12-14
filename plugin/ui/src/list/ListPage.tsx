// ListPage: page header, optional metric row and ListTable (pattern PT-10).
// Put it into AppFrame (PT-11) as a child.
// EUI pages (read December 2026, CR-15, IM-1): components/layout/page-header/,
// components/templates/page-template/, components/navigation/buttons/button/,
// components/display/stat/, components/containers/panel/, components/display/badge/ (the gray
// default badge for a fact that is not a status).
// Rules: PG-1 (title, description of one sentence, actions on the right), CR-8, S-9 and BU-4
// (empty buttons, then secondary buttons, then one primary button at the right end), B-1, B-6 and
// BU-5 (optional metric row, each metric in its own panel, 4 at maximum), AP-1 (accepted
// conflict, ADR 0005), PG-3 (the search text is in the URL hash: "#buchungen?q=betrag%3E100"),
// ST-3 (the empty state of a list without rows is in the center of the page: the guidelines tab
// of the page template, "When to center content", `alignment="center"` on the page section).
//
// EuiPageHeader renders `rightSideItems` from right to left. ListPage gives it one flex group in
// the order of S-9, so the order on the screen and the order of the keyboard are the same.
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import {
  EuiBadge,
  EuiButton,
  EuiButtonEmpty,
  EuiFlexGrid,
  EuiFlexGroup,
  EuiFlexItem,
  EuiPageTemplate,
  EuiPanel,
  EuiSpacer,
  EuiStat,
} from '@elastic/eui';
import { readHashQuery, writeHashQuery } from './hashQuery';
import { ListTable } from './ListTable';
import type { ActionResult, HeaderActions, ListConfig, ListMetric } from './types';
import { useResultToast } from './useResultToast';

/** The maximum of metrics in one row (BU-5). */
export const MAX_METRICS = 4;

export interface ListPageProps<T extends object> {
  config: ListConfig<T>;
  items: T[];
  isLoading?: boolean;
  /** Opens the details of a row (PT-8). See `ListTableProps.onOpenItem`. */
  onOpenItem?: (item: T) => void;
  /** The id of the row whose details are open. */
  openItemId?: string;
  /** Closes the details of the open row. See `ListTableProps.onCloseItem`. */
  onCloseItem?: () => void;
  /**
   * Renders the details of the open row, for example DetailFlyout (PT-8). It gets the function
   * that shows a result in the toast of the page (ST-6).
   */
  renderDetails?: (onResult: (result: ActionResult | void) => void) => ReactNode;
  /**
   * A badge at the right end of the page header, for example "Testbuch" for the demo household.
   * It tells a fact about the data of the page. It is not a status and not an action.
   */
  headerBadge?: string;
  /** Content above the list, for example the error banner of a book that cannot be read (E-16). */
  banner?: ReactNode;
}

/** The buttons of the page header in the order of S-9. Throws for more than one primary action. */
export function HeaderButtons({
  actions,
  onResult,
}: {
  actions: HeaderActions;
  onResult: (result: ActionResult | void) => void;
}) {
  // A list of primary actions is a type error. This check also stops it in JavaScript (BU-4).
  if (Array.isArray(actions.primary)) {
    throw new Error('A page header has one primary action at maximum (CR-8, BU-4).');
  }
  const { empty = [], secondary = [], primary } = actions;
  return (
    <EuiFlexGroup gutterSize="s" alignItems="center" responsive={false} wrap>
      {empty.map((action) => (
        <EuiFlexItem grow={false} key={action.label}>
          <EuiButtonEmpty iconType={action.iconType} onClick={() => onResult(action.onClick())}>
            {action.label}
          </EuiButtonEmpty>
        </EuiFlexItem>
      ))}
      {secondary.map((action) => (
        <EuiFlexItem grow={false} key={action.label}>
          <EuiButton iconType={action.iconType} onClick={() => onResult(action.onClick())}>
            {action.label}
          </EuiButton>
        </EuiFlexItem>
      ))}
      {primary && (
        <EuiFlexItem grow={false}>
          <EuiButton fill iconType={primary.iconType} onClick={() => onResult(primary.onClick())}>
            {primary.label}
          </EuiButton>
        </EuiFlexItem>
      )}
    </EuiFlexGroup>
  );
}

/** The optional metric row: each metric in its own panel (B-6), 4 at maximum (BU-5). */
export function MetricRow({ metrics }: { metrics: ListMetric[] }) {
  if (metrics.length > MAX_METRICS) {
    throw new Error(`A metric row has ${MAX_METRICS} metrics at maximum (BU-5).`);
  }
  return (
    <EuiFlexGrid columns={MAX_METRICS} gutterSize="m">
      {metrics.map((metric) => (
        <EuiFlexItem key={metric.label}>
          <EuiPanel hasBorder hasShadow>
            <EuiStat title={metric.value} description={metric.label} titleSize="s" />
          </EuiPanel>
        </EuiFlexItem>
      ))}
    </EuiFlexGrid>
  );
}

export function ListPage<T extends object>({
  config,
  items,
  isLoading = false,
  onOpenItem,
  openItemId,
  onCloseItem,
  renderDetails,
  headerBadge,
  banner,
}: ListPageProps<T>) {
  const metrics = config.metrics && !isLoading ? config.metrics(items) : [];
  const isEmpty = !isLoading && items.length === 0;
  // One toast list for the header actions and the table (ST-6).
  const [showResult, toastList] = useResultToast();
  // The search text is in the URL hash after "?q=", so that a reload and a link keep the search
  // (PG-3, spec #81 Q7). A list page has one list. The page follows a change of the hash, for
  // example a link of the menu or the "back" button of the browser.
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
  // The first item of rightSideItems is at the right end (page-header page).
  const rightSideItems = [
    ...(headerBadge ? [<EuiBadge key="badge">{headerBadge}</EuiBadge>] : []),
    ...(config.headerActions
      ? [<HeaderButtons key="actions" actions={config.headerActions} onResult={showResult} />]
      : []),
  ];
  return (
    <>
      <EuiPageTemplate.Header
        pageTitle={config.title}
        description={config.description}
        rightSideItems={rightSideItems.length > 0 ? rightSideItems : undefined}
      />
      {/* ST-3, page template guidelines: a list without rows is an empty page. Its empty state is
          in the center of the page, vertically and horizontally. */}
      <EuiPageTemplate.Section alignment={isEmpty ? 'center' : 'top'} grow={isEmpty}>
        {banner}
        {metrics.length > 0 && (
          <>
            <MetricRow metrics={metrics} />
            <EuiSpacer size="l" />
          </>
        )}
        <ListTable
          config={config}
          items={items}
          isLoading={isLoading}
          onResult={showResult}
          hasPagePrimary={Boolean(config.headerActions?.primary)}
          onOpenItem={onOpenItem}
          openItemId={openItemId}
          onCloseItem={onCloseItem}
          query={query}
          onQueryChange={changeQuery}
        />
      </EuiPageTemplate.Section>
      {renderDetails?.(showResult)}
      {toastList}
    </>
  );
}
