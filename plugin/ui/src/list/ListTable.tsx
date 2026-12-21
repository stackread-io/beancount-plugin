// ListTable: toolbar, count line, table, pagination and empty state of a list (pattern PT-10).
// A tab of a page uses it without a page header; ListPage adds the page header.
// EUI pages (read December 2026, CR-15, IM-1):
//   components/tables/basic/ (selection, row actions, pagination, sorting, table layout)
//   components/tables/in-memory/ (in-memory search, sort and pagination; not used, see below)
//   components/tables/layout-guidelines/ (scrollableInline, tableLayout="auto",
//     responsiveBreakpoint={false}, widths in em, sticky actions column as the last column)
//   patterns/tables/table-pagination/ and patterns/tables/table-selection/
//   The pages of the search toolbar are at the top of TableToolbar.tsx (TB-13): ListTable uses
//     useTableSearch and TableToolbar.
//   utilities/accessibility/ (EuiScreenReaderLive: present from the first render, not in a
//     conditional wrapper)
//   components/navigation/link/ (EuiLink with onClick is a button; color), components/display/icons/
//     (EuiIcon with type and color; aria-hidden for an icon next to its text)
//   components/display/empty-prompt/, components/display/skeleton/, components/display/toast/,
//   containers/modal/ (EuiConfirmModal), components/navigation/context-menu/,
//   components/tables/basic/ "Expanding rows" (itemIdToExpandedRowMap, isExpander column with a
//   hidden column name and an icon button), components/display/tooltip/
// Rules: CR-9, TB-1 to TB-10, TB-13, PG-4 to PG-10, BU-7, FL-1 to FL-3, FL-9, ST-1, ST-2, ST-4, ST-6,
// BU-8, F-13. Search syntax (ADR 0009, spec #81): CR-1, CR-5, E-12 to E-17, P-2, P-6, AP-8, AP-15,
// H-28 to H-34. Syntax reference: H-16, H-20b, H-21, A-4 (the button under the field, with a
// space of size `s`, spec #132 V31; SyntaxHelp.tsx).
// Search in the URL: PG-3 (`query` and `onQueryChange`; ListPage keeps the text in the hash).
//
// EuiBasicTable, not EuiInMemoryTable: the selection of all rows of all pages (TB-5, TB-6) and the
// count line need the state of the selection outside the table. EuiBasicTable keeps only the
// selection of the current page, so ListTable keeps the ids of all selected rows. EuiBasicTable
// clears the selection on a change of the page, of the page size and of the sort order.
import { useEffect, useMemo, useState, type MouseEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import {
  EuiBasicTable,
  EuiButton,
  EuiButtonIcon,
  EuiConfirmModal,
  EuiContextMenuItem,
  EuiContextMenuPanel,
  EuiEmptyPrompt,
  EuiFlexGroup,
  EuiFlexItem,
  EuiLink,
  EuiPopover,
  EuiScreenReaderLive,
  EuiScreenReaderOnly,
  EuiSkeletonLoading,
  EuiSkeletonText,
  EuiSpacer,
  EuiText,
  EuiToolTip,
  useEuiTheme,
  type Criteria,
  type EuiBasicTableColumn,
  type EuiTableSortingType,
} from '@elastic/eui';
import { formatCount, formatCountRange } from '../format';
import { toEuiColumn, type ItemLink } from './columns';
import { PAGE_SIZE_OPTIONS, loadPageSize, savePageSize } from './pageSize';
import { TableToolbar, countNoun, useTableSearch } from './TableToolbar';
import type { ActionResult, Confirmation, ListConfig } from './types';
import { LAST_VALID_NOTE } from './useQuerySearch';
import { useResultToast } from './useResultToast';
import type { EuiIconType } from '@elastic/eui/src/components/icon/icon';

// Icons, checked by the type of the EUI icon names. EUI 124 has no "arrowDown".
const ICON_MENU: EuiIconType = 'chevronSingleDown';
const ICON_EXPAND: EuiIconType = 'chevronSingleRight';
const ICON_COLLAPSE: EuiIconType = 'chevronSingleDown';

export { QUERY_ERROR_DELAY_MS } from './useQuerySearch';
export { SYNTAX_HELP_BUTTON } from './SyntaxHelp';
// The items without the values that a filter hides at first (spec #133). useTableSearch applies it.
export { listedItems } from './TableToolbar';

export interface ListTableProps<T extends object> {
  config: ListConfig<T>;
  items: T[];
  /** Shows a skeleton in place of the table (ST-4). */
  isLoading?: boolean;
  /**
   * Shows the result of an action. ListPage gives its own function, so that the page has one
   * toast list. Without it, ListTable renders its own toast list.
   */
  onResult?: (result: ActionResult | void) => void;
  /**
   * The page header has a primary button. Then the action of the empty state is not filled, so
   * that the page has one primary action (ST-3, BU-4). ListPage sets it.
   */
  hasPagePrimary?: boolean;
  /**
   * Opens the details of a row, for example in DetailFlyout (PT-8). The value of
   * `config.linkField` becomes a link. A click on the row and Enter on the link call it.
   */
  onOpenItem?: (item: T) => void;
  /** The id of the row whose details are open. The row gets `aria-current` and the selected color. */
  openItemId?: string;
  /**
   * Closes the details of the open row. ListTable calls it before it opens the syntax reference,
   * so that one flyout shows next to the list (H-11, PT-8).
   */
  onCloseItem?: () => void;
  /**
   * The search text, when the page keeps it, for example in the URL hash (PG-3, ListPage). Give
   * it together with `onQueryChange`. Without it, ListTable keeps the search text itself.
   */
  query?: string;
  /** Called with the new search text after each change of the search field or of a filter. */
  onQueryChange?: (query: string) => void;
  /**
   * PROTOTYPE #452: an element of the page that gets the toolbar, for example above a filter
   * column. `null`: the element is not there yet, the toolbar does not show.
   */
  toolbarSlot?: HTMLElement | null;
}

type SortState<T> = { field: keyof T & string; direction: 'asc' | 'desc' };

/** Width of the actions column: 2.5em for each icon button in the row. */
function actionsWidthEm(count: number): number {
  const buttons = count > 2 ? 3 : count;
  return Math.max(buttons * 2.5, 6);
}

function compareValues(a: unknown, b: unknown): number {
  if (typeof a === 'number' && typeof b === 'number') return a - b;
  return String(a ?? '').localeCompare(String(b ?? ''), 'de');
}

const isMissing = (value: unknown) => value === null || value === undefined;

/**
 * Sort the items by one field. An item without a value (`null`) stands at the end in each
 * direction, for example a rule that the book skips has no place in the order (spec #136, F1).
 */
export function sortItems<T>(items: T[], field: keyof T, direction: 'asc' | 'desc'): T[] {
  const sign = direction === 'asc' ? 1 : -1;
  return items.sort((x, y) => {
    const a = x[field];
    const b = y[field];
    if (isMissing(a) || isMissing(b)) return Number(isMissing(a)) - Number(isMissing(b));
    return sign * compareValues(a, b);
  });
}

export function ListTable<T extends object>({
  config,
  items,
  isLoading = false,
  onResult,
  hasPagePrimary = false,
  onOpenItem,
  openItemId,
  onCloseItem,
  query,
  onQueryChange,
  toolbarSlot,
}: ListTableProps<T>) {
  const { euiTheme } = useEuiTheme();
  const { texts } = config;
  const idOf = (item: T) => String(item[config.itemId]);

  // The search text is the one state of the search field and of the filter buttons (FL-9). The
  // table shows the result of the last search without an error (TableToolbar.tsx). A change of
  // search or filter starts at page 1 and clears the selection, so that a bulk action never
  // changes a row that the user does not see.
  const tableSearch = useTableSearch({
    schema: config,
    items,
    query,
    onQueryChange,
    onChange: () => {
      setPageIndex(0);
      clearSelection();
    },
  });
  const { queryError, resetFilters } = tableSearch;
  const [pageIndex, setPageIndex] = useState(0);
  const [pageSize, setPageSize] = useState(loadPageSize);
  const [sort, setSort] = useState<SortState<T> | undefined>(config.defaultSort);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());
  const [hiddenColumns, setHiddenColumns] = useState<Set<string>>(
    () => new Set(config.columns.filter((column) => column.visible === false).map((column) => column.field)),
  );
  const hasSelection = selectedIds.size > 0;
  const [expandedIds, setExpandedIds] = useState<Set<string>>(() => new Set());
  const [isBulkOpen, setIsBulkOpen] = useState(false);
  const [ownShowResult, ownToastList] = useResultToast();
  const showResult = onResult ?? ownShowResult;
  const [pending, setPending] = useState<{ confirmation: Confirmation; run: () => ActionResult | void } | null>(null);
  // Search and sort in memory.
  const visibleItems = useMemo(() => {
    const result = [...tableSearch.matches];
    return sort ? sortItems(result, sort.field, sort.direction) : result;
  }, [tableSearch.matches, sort]);

  const total = visibleItems.length;
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const safePageIndex = Math.min(pageIndex, pageCount - 1);
  const pageItems = visibleItems.slice(safePageIndex * pageSize, (safePageIndex + 1) * pageSize);

  // Ids of rows that are no longer in the list (deleted, filtered) are not selected.
  const visibleIds = useMemo(() => new Set(visibleItems.map(idOf)), [visibleItems]);
  const selectedVisible = [...selectedIds].filter((id) => visibleIds.has(id));
  const selectedCount = selectedVisible.length;
  const selectedItems = visibleItems.filter((item) => selectedIds.has(idOf(item)));
  const pageAllSelected = pageItems.length > 0 && pageItems.every((item) => selectedIds.has(idOf(item)));

  const clearSelection = () => setSelectedIds((current) => (current.size === 0 ? current : new Set()));

  // A removed row leaves the selection, so that an undo does not select it again.
  useEffect(() => {
    const ids = new Set(items.map(idOf));
    setSelectedIds((current) => {
      const kept = [...current].filter((id) => ids.has(id));
      return kept.length === current.size ? current : new Set(kept);
    });
  }, [items]);

  // After a deletion on the last page, stay on the page that the user sees.
  useEffect(() => {
    if (pageIndex !== safePageIndex) setPageIndex(safePageIndex);
  }, [pageIndex, safePageIndex]);

  // The page can also change the search text, for example after a change of the URL hash.
  useEffect(() => {
    setPageIndex(0);
    clearSelection();
  }, [query]);

  const runAction = (confirmation: Confirmation | undefined, run: () => ActionResult | void) => {
    if (confirmation) {
      setPending({ confirmation, run });
    } else {
      showResult(run());
    }
  };

  const toggleExpanded = (id: string) =>
    setExpandedIds((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  // The content of each expanded row on the current page (components/tables/basic/).
  const expandedRow = config.expandedRow;
  const itemIdToExpandedRowMap = useMemo(() => {
    if (!expandedRow) return undefined;
    const map: Record<string, ReactNode> = {};
    pageItems.forEach((item) => {
      if (expandedIds.has(idOf(item))) map[idOf(item)] = expandedRow(item);
    });
    return map;
  }, [expandedRow, pageItems, expandedIds]);

  // Columns. The first 2 row actions are primary; EUI puts more actions into the "…" menu (PG-10).
  const columns: Array<EuiBasicTableColumn<T>> = useMemo(() => {
    const link: ItemLink<T> | undefined = onOpenItem ? { idOf, onOpen: onOpenItem } : undefined;
    const dataColumns = config.columns
      .filter((column) => !hiddenColumns.has(column.field))
      .map((column) =>
        toEuiColumn(column, config.status, euiTheme.colors, column.field === config.linkField ? link : undefined),
      );
    // The expand button is the last column, after the actions, as in the example of
    // components/tables/basic/ ("Expanding rows").
    const expanderColumns: Array<EuiBasicTableColumn<T>> = config.expandedRow
      ? [
          {
            align: 'right',
            width: '3em',
            isExpander: true,
            name: (
              <EuiScreenReaderOnly>
                <span>Zeile aufklappen</span>
              </EuiScreenReaderOnly>
            ),
            mobileOptions: { header: false },
            render: (item: T) => {
              const isExpanded = expandedIds.has(idOf(item));
              const label = isExpanded ? 'Zeile zuklappen' : 'Zeile aufklappen';
              return (
                <EuiToolTip content={label} disableScreenReaderOutput>
                  <EuiButtonIcon
                    onClick={() => toggleExpanded(idOf(item))}
                    aria-label={label}
                    aria-expanded={isExpanded}
                    iconType={isExpanded ? ICON_COLLAPSE : ICON_EXPAND}
                  />
                </EuiToolTip>
              );
            },
          },
        ]
      : [];
    const actions = config.rowActions ?? [];
    if (actions.length === 0) return [...dataColumns, ...expanderColumns];
    return [
      ...dataColumns,
      {
        name: 'Aktionen',
        sticky: true,
        // Room for the visible icon buttons on one line: 2 actions, or 2 actions and "…".
        // In rem, not em: EUI sets the width only on the header cell, whose font is smaller than
        // the font of the body cells. With em, a narrow table (for example next to DetailFlyout)
        // makes the column narrower than its buttons, and the buttons wrap (PG-6).
        width: `${actionsWidthEm(actions.length)}rem`,
        minWidth: `${actionsWidthEm(actions.length)}rem`,
        actions: actions.map((action, index) => ({
          name: action.label,
          description: action.label,
          icon: action.icon,
          type: 'icon' as const,
          color: action.isDanger ? ('danger' as const) : ('primary' as const),
          isPrimary: index < 2,
          // PG-10: the row actions are not available while rows are selected. EUI disables them
          // for a selection on the current page; this also covers "Alle 45 auswählen".
          enabled: () => !hasSelection,
          onClick: (item: T) => runAction(action.confirm, () => action.onClick(item)),
        })),
      },
      ...expanderColumns,
    ];
  }, [config, hiddenColumns, euiTheme, hasSelection, expandedIds, onOpenItem]);

  // A click on a row opens its details (PT-8). A click on a control of the row (check box, link,
  // action) does its own task. The keyboard uses the link of the row (PG-12).
  const rowProps = onOpenItem
    ? (item: T) => {
        const isOpen = openItemId !== undefined && idOf(item) === openItemId;
        return {
          onClick: (event: MouseEvent<HTMLTableRowElement>) => {
            const target = event.target as HTMLElement;
            if (target.closest('a, button, input, label, [role="button"]')) return;
            onOpenItem(item);
          },
          // EuiBasicTable puts rowProps after its own isSelected of the check box. Set it only
          // for the open row, so that a selected row keeps its color.
          ...(isOpen ? { isSelected: true, 'aria-current': 'true' as const } : {}),
          style: { cursor: 'pointer' },
        };
      }
    : undefined;

  const onTableChange = ({ page, sort: newSort }: Criteria<T>) => {
    if (page) {
      if (page.size !== pageSize) {
        savePageSize(page.size);
        setPageSize(page.size);
        setPageIndex(0);
      } else {
        setPageIndex(page.index);
      }
    }
    if (newSort) {
      setSort({ field: newSort.field as keyof T & string, direction: newSort.direction });
    }
  };

  const sorting: EuiTableSortingType<T> | undefined = sort
    ? { sort: { field: sort.field as keyof T, direction: sort.direction } }
    : undefined;

  const bulkActions = config.bulkActions ?? [];
  const selection =
    bulkActions.length > 0
      ? {
          selected: pageItems.filter((item) => selectedIds.has(idOf(item))),
          onSelectionChange: (pageSelection: T[]) => {
            const next = new Set(selectedIds);
            pageItems.forEach((item) => next.delete(idOf(item)));
            pageSelection.forEach((item) => next.add(idOf(item)));
            setSelectedIds(next);
          },
        }
      : undefined;

  // ---- Toolbar: search, filters, "Filter zurücksetzen", "Spalten auswählen" (FL-9, TB-2, TB-13) ----
  const toolbarElement = (
    <TableToolbar
      search={tableSearch}
      openItemId={openItemId}
      onCloseItem={onCloseItem}
      columns={{
        options: config.columns.map((column) => ({
          key: column.field,
          label: column.name,
          visible: !hiddenColumns.has(column.field),
        })),
        // At least one column stays visible.
        onChange: (hidden) => {
          if (hidden.size < config.columns.length) setHiddenColumns(hidden);
        },
      }}
    />
  );
  // PROTOTYPE #452: with a slot, the toolbar shows in that element of the page.
  const toolbar = toolbarSlot === undefined ? toolbarElement : toolbarSlot ? createPortal(toolbarElement, toolbarSlot) : null;

  // ---- Count line: only the count, or the selection with the bulk actions (TB-2 to TB-6) ----
  const noun = countNoun(texts, total);
  const first = safePageIndex * pageSize + 1;
  const last = first + pageItems.length - 1;
  const countText =
    first === last ? `${formatCount(first)} von ${formatCount(total)} ${noun}` : `${formatCountRange(first, last)} von ${formatCount(total)} ${noun}`;

  const countLine =
    selectedCount === 0 ? (
      <EuiText size="s" color="subdued">
        <p>{queryError ? `${countText}, ${LAST_VALID_NOTE}` : countText}</p>
      </EuiText>
    ) : (
      <EuiFlexGroup gutterSize="m" alignItems="center" responsive={false} wrap>
        <EuiFlexItem grow={false}>
          <EuiPopover
            isOpen={isBulkOpen}
            closePopover={() => setIsBulkOpen(false)}
            panelPaddingSize="none"
            anchorPosition="downLeft"
            button={
              <EuiButton size="s" iconType={ICON_MENU} iconSide="right" onClick={() => setIsBulkOpen((open) => !open)}>
                {`${formatCount(selectedCount)} ausgewählt`}
              </EuiButton>
            }
          >
            <EuiContextMenuPanel
              items={bulkActions.map((action) => (
                <EuiContextMenuItem
                  key={action.label}
                  onClick={() => {
                    setIsBulkOpen(false);
                    const chosen = selectedItems;
                    runAction(action.confirm?.(chosen), () => {
                      const result = action.onClick(chosen);
                      clearSelection();
                      return result;
                    });
                  }}
                >
                  {action.label}
                </EuiContextMenuItem>
              ))}
            />
          </EuiPopover>
        </EuiFlexItem>
        {selectedCount === total ? (
          <>
            <EuiFlexItem grow={false}>
              <EuiText size="s">
                <p>{`Alle ${formatCount(total)} ausgewählt`}</p>
              </EuiText>
            </EuiFlexItem>
            <EuiFlexItem grow={false}>
              <EuiLink onClick={clearSelection}>Auswahl aufheben</EuiLink>
            </EuiFlexItem>
          </>
        ) : (
          pageAllSelected && (
            <EuiFlexItem grow={false}>
              <EuiLink onClick={() => setSelectedIds(new Set(visibleItems.map(idOf)))}>
                {`Alle ${formatCount(total)} auswählen`}
              </EuiLink>
            </EuiFlexItem>
          )
        )}
        {queryError && (
          <EuiFlexItem grow={false}>
            <EuiText size="s" color="subdued">
              <p>{LAST_VALID_NOTE}</p>
            </EuiText>
          </EuiFlexItem>
        )}
      </EuiFlexGroup>
    );

  // ---- Content: empty state (ST-1, ST-2) or table ----
  // ListPage shows a list without items itself (ST-3, spec #136 R9). The empty state of the first
  // use here is for a direct use of ListTable, for example in a tab. `hasPagePrimary` is for a
  // ListTable under a page header with a primary button.
  let content;
  if (items.length === 0) {
    const action = texts.firstUse.action;
    content = (
      // PG-17, PG-18: the table is the content of the page under its h1, so the title is h2, 16 px.
      <EuiEmptyPrompt
        titleSize="xs"
        title={<h2>{texts.firstUse.title}</h2>}
        body={<p>{texts.firstUse.body}</p>}
        actions={
          action ? (
            <EuiButton fill={!hasPagePrimary} iconType={action.iconType} onClick={() => showResult(action.onClick())}>
              {action.label}
            </EuiButton>
          ) : undefined
        }
      />
    );
  } else if (total === 0) {
    content = (
      <>
        {toolbar}
        <EuiEmptyPrompt
          titleSize="xs"
          title={<h2>{texts.noResults.title}</h2>}
          body={<p>{texts.noResults.body}</p>}
          actions={<EuiButton onClick={resetFilters}>Filter zurücksetzen</EuiButton>}
        />
      </>
    );
  } else {
    content = (
      <>
        {toolbar}
        <EuiSpacer size="m" />
        {countLine}
        <EuiSpacer size="s" />
        <EuiBasicTable<T>
          tableCaption={config.title}
          items={pageItems}
          itemId={config.itemId}
          itemIdToExpandedRowMap={itemIdToExpandedRowMap}
          columns={columns}
          selection={selection}
          rowProps={rowProps}
          sorting={sorting}
          onChange={onTableChange}
          pagination={{
            pageIndex: safePageIndex,
            pageSize,
            totalItemCount: total,
            pageSizeOptions: [...PAGE_SIZE_OPTIONS],
          }}
          tableLayout="auto"
          scrollableInline
          responsiveBreakpoint={false}
        />
      </>
    );
  }

  return (
    <>
      {/* Announces the error of the search, which shows after a pause. Present from the first
          render (utilities/accessibility/). */}
      <EuiScreenReaderLive>{queryError ?? ''}</EuiScreenReaderLive>
      <EuiSkeletonLoading
        isLoading={isLoading}
        contentAriaLabel={texts.plural}
        loadingContent={<EuiSkeletonText lines={8} contentAriaLabel={texts.plural} />}
        loadedContent={content}
      />
      {pending && (
        <EuiConfirmModal
          title={pending.confirmation.title}
          onCancel={() => setPending(null)}
          onConfirm={() => {
            const { run } = pending;
            setPending(null);
            showResult(run());
          }}
          cancelButtonText="Abbrechen"
          confirmButtonText={pending.confirmation.confirmLabel}
          buttonColor="danger"
          defaultFocusedButton="cancel"
        >
          <p>{pending.confirmation.body}</p>
        </EuiConfirmModal>
      )}
      {!onResult && ownToastList}
    </>
  );
}
