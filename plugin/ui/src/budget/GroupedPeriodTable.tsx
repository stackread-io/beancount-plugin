// GroupedPeriodTable: a table of rows by group with one set of amount columns for a period
// (pattern PT-16, ADR 0014). A group row collapses its rows and shows the count and the sums. One
// configuration object sets the content. Two tables with the same number of amount columns and
// the same `statusColumn` have aligned columns.
// EUI pages (read December 2026, CR-15, IM-1):
//   components/tables/custom/ (EuiTable from the low-level parts; `mobileOptions.header` on each
//     EuiTableRowCell; `setScopeRow`; `sticky` only on the first or the last column; a custom
//     table handles its own state; EuiTableFooter),
//   components/tables/layout-guidelines/ (`scrollableInline` with `tableLayout="auto"`,
//     `responsiveBreakpoint={false}`, widths in em, numbers right, no wrap of amounts, column
//     titles not cut),
//   components/navigation/buttons/button/ (EuiButtonIcon with `aria-label`, inside an EuiToolTip
//     with `disableScreenReaderOutput` when the tooltip repeats the label),
//   components/display/badge/ (`color`, `iconType`, `iconSide`),
//   components/display/tooltip/ (the anchor gets the keyboard focus; plain text only),
//   utilities/css-utility-classes/ and getting-started/theming/utilities/typography/
//     (eui-textNumber: tabular numerals, eui-textNoWrap: no line break).
// Rules: PG-13 and CR-9 (all rows on one page, group rows with sums, a footer row, a first column
// that stays visible on horizontal scroll, with an edge and the background of its row), PG-4 to
// PG-8 (amounts right, not cut, widths in em, tabular numerals, footer), PG-11, CR-4 and A-10 (a
// status has a text; a warning status has an icon), E-20 and HS-3 (the warning badge of a row has
// a tooltip that tells the next step; a group row shows the count), A-11 and A-12 (the group
// button has a tooltip with its accessible name, and `aria-expanded`; its label names the
// action), F-12 (the short name of a category; the account is its tooltip), F-1, F-2, F-4, F-5
// and F-13 (each value through src/format.ts).
import type { CSSProperties, ReactNode } from 'react';
import {
  EuiBadge,
  EuiButtonIcon,
  EuiScreenReaderOnly,
  EuiTable,
  EuiTableBody,
  EuiTableFooter,
  EuiTableFooterCell,
  EuiTableHeader,
  EuiTableHeaderCell,
  EuiTableRow,
  EuiTableRowCell,
  EuiText,
  EuiToolTip,
  useEuiFontSize,
  useEuiTheme,
} from '@elastic/eui';
import { formatCount, formatSignedAmount, formatWholeAmount } from '../format';
import { SEVERITY_BADGE_COLOR, StatusCell } from '../list/columns';
import type { StatusConfig } from '../list/types';

/**
 * `amount`: "1.012 €", a value below zero with "−" (F-2). `signed`: a difference with its sign,
 * "+120 €" (F-4). Whole euros (F-5).
 */
export type PeriodValueFormat = 'amount' | 'signed';

export interface PeriodTableColumn {
  id: string;
  /** The column title (L-3, PG-5). */
  name: string;
  format: PeriodValueFormat;
}

/** One row: a category. */
export interface PeriodTableRow {
  id: string;
  /** The short name of the row (F-12). */
  name: string;
  /** The tooltip of the name, for example the account of the category (F-12). */
  nameTooltip?: string;
  /** One value for each column, in the order of `columns`. */
  values: number[];
  /** The value of the status field of `config.status`. Not set: the row has no status. */
  status?: string;
}

/** A warning on a group row: the count of its rows with a warning status (E-20). */
export interface PeriodTableGroupWarning {
  /** The text of the badge: "2 über Budget". */
  label: string;
  /** The tooltip of the badge (HS-3). Fewer than 40 words (H-5). */
  tooltip: string;
}

export interface PeriodTableGroup {
  id: string;
  name: string;
  rows: PeriodTableRow[];
  /** The sums of the group: one value for each column. The caller computes them (F-5). */
  sums: number[];
  warning?: PeriodTableGroupWarning;
}

/** The configuration of a table. All text is German (Austria) (CR-1). */
export interface GroupedPeriodTableConfig {
  /** The caption of the table for a screen reader: the content and the period. */
  title: string;
  /** The title of the first column: "Kategorie". */
  rowColumnName: string;
  columns: PeriodTableColumn[];
  groups: PeriodTableGroup[];
  /**
   * `show`: the last column is the status of each row. `space`: an empty column of the same
   * width, so that the columns of this table align with a table that shows the status.
   * `none`: no column. Default: `none`.
   */
  statusColumn?: 'show' | 'space' | 'none';
  /** The status of the rows (PG-11). Needed for `statusColumn: 'show'`. */
  status?: { columnName: string; values: StatusConfig<PeriodTableRow>['values'] };
  /** The footer row with the sums of all rows (PG-8). The caller computes the sums. */
  footer?: { name: string; sums: number[] };
  texts: {
    /** The label of the button of an expanded group: "Gruppe Fixkosten einklappen" (A-12). */
    collapseGroup: (name: string) => string;
    /** The label of the button of a collapsed group: "Gruppe Fixkosten ausklappen". */
    expandGroup: (name: string) => string;
  };
}

export interface GroupedPeriodTableProps {
  config: GroupedPeriodTableConfig;
  /** The ids of the collapsed groups. The page owns the state, so that two tables share it. */
  collapsed: ReadonlySet<string>;
  /** Called with the id of the group when the user activates its button. */
  onToggleGroup: (id: string) => void;
}

// Widths in em (PG-6). The first column takes the rest of the width. A longer name wraps.
const NAME_MIN_WIDTH = '18em';
/** An amount column: "Unterschied zum Budget" on one line, "−1.234.567 €". */
export const AMOUNT_WIDTH = '14em';
/** The status column: the badge "12 über Budget" with its icon. */
export const STATUS_WIDTH = '11em';

function formatValue(value: number, format: PeriodValueFormat): string {
  return format === 'signed' ? formatSignedAmount(value) : formatWholeAmount(value);
}

export function GroupedPeriodTable({ config, collapsed, onToggleGroup }: GroupedPeriodTableProps) {
  const { euiTheme } = useEuiTheme();
  const headerFontSize = useEuiFontSize('xs').fontSize;
  const { columns, texts, statusColumn = 'none', status, footer } = config;
  const statusConfig: StatusConfig<PeriodTableRow> | undefined =
    statusColumn === 'show' && status ? { field: 'status', display: 'badge', values: status.values } : undefined;

  // The first column stays visible on horizontal scroll (PG-13). It has an edge at its end (PT-16):
  // the sticky prop of EUI 124 draws a line only at the start of the cell, and only while the table
  // can scroll. An icon of EUI makes its own stacking context, so the sticky cells are above the
  // icons: the sticky cells of EUI 124 have no z-index.
  const stickyStyle: CSSProperties = {
    zIndex: 1,
    borderInlineEnd: euiTheme.border.thin,
  };
  const sticky = { side: 'start' } as const;

  const valueCells = (values: number[], Cell: typeof EuiTableRowCell | typeof EuiTableFooterCell, bold: boolean) => {
    // PG-5 and PG-7: an amount stays on one line, with digits of equal width (EUI utility classes).
    // A sum is bold: <strong> has the bold weight of the EUI theme.
    const Amount = bold ? 'strong' : 'span';
    return columns.map((column, index) => (
      <Cell
        key={column.id}
        align="right"
        // EuiTableFooterCell has no mobile header: the table never collapses to cards.
        {...(Cell === EuiTableRowCell ? { mobileOptions: { header: column.name } } : {})}
      >
        <Amount className="eui-textNumber eui-textNoWrap">{formatValue(values[index] ?? 0, column.format)}</Amount>
      </Cell>
    ));
  };

  /** The last cell of a body row: the status, or an empty cell that keeps the width. */
  const statusCell = (content: ReactNode) => {
    if (statusColumn === 'none') return null;
    if (statusColumn === 'space') return <EuiTableRowCell>{null}</EuiTableRowCell>;
    return <EuiTableRowCell mobileOptions={{ header: status?.columnName ?? '' }}>{content}</EuiTableRowCell>;
  };

  return (
    <EuiTable tableLayout="auto" scrollableInline responsiveBreakpoint={false} /* ui-standard-ignore: TB-13 pending: #247 the page has its own toolbar (OverviewPage.tsx, spec #132); a follow-up ticket of spec #247 moves it to TableToolbar */>
      <EuiScreenReaderOnly>
        <caption>{config.title}</caption>
      </EuiScreenReaderOnly>
      <EuiTableHeader>
        <EuiTableHeaderCell
          scope="col"
          minWidth={NAME_MIN_WIDTH}
          sticky={sticky}
          style={stickyStyle} // ui-standard-ignore: IM-2 b: EUI 124 sticky cells have no z-index, so icons show above them, and no edge at their end, which PT-16 asks for
        >
          {config.rowColumnName}
        </EuiTableHeaderCell>
        {columns.map((column) => (
          <EuiTableHeaderCell
            key={column.id}
            scope="col"
            align="right"
            width={AMOUNT_WIDTH}
            minWidth={AMOUNT_WIDTH}
            maxWidth={AMOUNT_WIDTH}
          >
            <span className="eui-textNoWrap">{column.name}</span>
          </EuiTableHeaderCell>
        ))}
        {statusColumn === 'show' && (
          <EuiTableHeaderCell scope="col" width={STATUS_WIDTH} minWidth={STATUS_WIDTH} maxWidth={STATUS_WIDTH}>
            {status?.columnName}
          </EuiTableHeaderCell>
        )}
        {/* An empty cell, not a column title: the rows of this table have no status. It has the
            font size of a column title, so that its width in em is the width of a status column. */}
        {statusColumn === 'space' && (
          <td
            style={{ width: STATUS_WIDTH, minWidth: STATUS_WIDTH, maxWidth: STATUS_WIDTH, fontSize: headerFontSize }} // ui-standard-ignore: IM-2 c: the empty cell has the width of a status column, the xs font size of a column title makes 11em that width; EuiTableHeaderCell would be an empty column title
          />
        )}
      </EuiTableHeader>
      <EuiTableBody>
        {config.groups.map((group) => {
          const isCollapsed = collapsed.has(group.id);
          const action = isCollapsed ? texts.expandGroup(group.name) : texts.collapseGroup(group.name);
          return [
            <EuiTableRow key={`group-${group.id}`} data-test-subj="periodTableGroupRow">
              <EuiTableRowCell
                setScopeRow
                sticky={sticky}
                style={stickyStyle} // ui-standard-ignore: IM-2 b: EUI 124 sticky cells have no z-index, so icons show above them, and no edge at their end, which PT-16 asks for
                mobileOptions={{ header: config.rowColumnName }}
              >
                {/* A-11: the tooltip repeats the accessible name, so a screen reader reads it once. */}
                <EuiToolTip content={action} disableScreenReaderOutput>
                  <EuiButtonIcon
                    iconType={isCollapsed ? 'chevronSingleRight' : 'chevronSingleDown'}
                    color="text"
                    aria-label={action}
                    aria-expanded={!isCollapsed}
                    onClick={() => onToggleGroup(group.id)}
                  />
                </EuiToolTip>{' '}
                <strong>{group.name}</strong>{' '}
                <EuiText component="span" size="xs" color="subdued">
                  ({formatCount(group.rows.length)})
                </EuiText>
              </EuiTableRowCell>
              {valueCells(group.sums, EuiTableRowCell, true)}
              {statusCell(
                group.warning && (
                  <EuiToolTip content={group.warning.tooltip}>
                    <EuiBadge color={SEVERITY_BADGE_COLOR.warning} iconType="warning" iconSide="left" tabIndex={0}>
                      {group.warning.label}
                    </EuiBadge>
                  </EuiToolTip>
                ),
              )}
            </EuiTableRow>,
            ...(isCollapsed
              ? []
              : group.rows.map((row) => (
                  <EuiTableRow key={`row-${group.id}-${row.id}`}>
                    <EuiTableRowCell
                      setScopeRow
                      sticky={sticky}
                      style={stickyStyle} // ui-standard-ignore: IM-2 b: EUI 124 sticky cells have no z-index, so icons show above them, and no edge at their end, which PT-16 asks for
                      mobileOptions={{ header: config.rowColumnName }}
                    >
                      {/* A row is indented under its group row, after the width of the button. */}
                      <span style={{ paddingInlineStart: euiTheme.size.xl }} /* ui-standard-ignore: IM-2 e: PT-16 indents a category under the button of its group row, EuiTableRowCell has no indent prop */>
                        {row.nameTooltip ? (
                          <EuiToolTip content={row.nameTooltip}>
                            <span tabIndex={0}>{row.name}</span>
                          </EuiToolTip>
                        ) : (
                          row.name
                        )}
                      </span>
                    </EuiTableRowCell>
                    {valueCells(row.values, EuiTableRowCell, false)}
                    {statusCell(
                      statusConfig && row.status !== undefined && (
                        <StatusCell value={row.status} status={statusConfig} colors={euiTheme.colors} item={row} />
                      ),
                    )}
                  </EuiTableRow>
                ))),
          ];
        })}
      </EuiTableBody>
      {footer && (
        <EuiTableFooter>
          {/* The sticky cell gets the background of the footer row (custom tables page). The name
              of the footer row is the header of its row (gap 11 of the design review).
              EuiTableFooterCell is a `td`, and HTML allows `scope` only on a `th`: the role gives
              the cell the same meaning. */}
          <EuiTableFooterCell
            role="rowheader"
            sticky={sticky}
            style={ // ui-standard-ignore: IM-2 d: --euiTableCellStickyBackgroundColor of the sticky prop, components/tables/custom/
              {
                ...stickyStyle, // ui-standard-ignore: IM-2 b: EUI 124 sticky cells have no z-index, so icons show above them, and no edge at their end, which PT-16 asks for
                '--euiTableCellStickyBackgroundColor': euiTheme.components.tableFooterBackground,
              } as CSSProperties
            }
          >
            <strong>{footer.name}</strong>
          </EuiTableFooterCell>
          {valueCells(footer.sums, EuiTableFooterCell, true)}
          {statusColumn !== 'none' && <EuiTableFooterCell />}
        </EuiTableFooter>
      )}
    </EuiTable>
  );
}
