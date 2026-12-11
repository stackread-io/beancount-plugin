// Columns of ListTable by column type (PT-10).
// EUI pages (read December 2026, CR-15, IM-1): components/tables/basic/,
// components/tables/layout-guidelines/, components/display/health/, components/display/badge/.
// Rules: PG-4 (numbers and amounts right, text left), PG-5 (no wrap of amounts, numbers, dates),
// PG-6 (width in em), PG-7 (tabular numerals), PG-11 and CR-4 (status with a text), HS-7 (severity
// colors of the theme), CR-6 and F-13 (values only through src/format.ts), C-18 to C-20
// (sparkline), F-4 and CR-4 (change with an icon and a text).
import { EuiBadge, EuiFlexGroup, EuiFlexItem, EuiHealth, EuiLink, type EuiBasicTableColumn } from '@elastic/eui';
import { formatAmount, formatCount, formatDate } from '../format';
import { ChangeIndicator } from '../trend/ChangeIndicator';
import { Sparkline } from '../trend/Sparkline';
import type { ColumnType, ListColumn, Severity, StatusConfig } from './types';

// Digits of equal width, so that the decimal places line up (PG-7).
// An inline style, because a component imports only React and EUI (spec #41, Q2).
const tabularNums = { fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' } as const;

/** The severity tokens of the theme (HS-0 to HS-5, HS-7). */
export type SeverityColors = Record<
  'unknown' | 'success' | 'neutral' | 'warning' | 'risk' | 'danger',
  string
>;

/** The severity token of the theme for each severity level (HS-7). */
export const SEVERITY_TOKEN: Record<Severity, keyof SeverityColors> = {
  unknown: 'unknown',
  good: 'success',
  neutral: 'neutral',
  warning: 'warning',
  risk: 'risk',
  danger: 'danger',
};

/** Alignment and width in em of each column type (PG-4, PG-6). Text and tags use `widthEm`. */
export const COLUMN_LAYOUT: Record<ColumnType, { align: 'left' | 'right'; widthEm?: number }> = {
  text: { align: 'left' },
  tags: { align: 'left' },
  amount: { align: 'right', widthEm: 9 },
  number: { align: 'right', widthEm: 6 },
  date: { align: 'left', widthEm: 7 },
  status: { align: 'left', widthEm: 10 },
  sparkline: { align: 'left', widthEm: 9 },
  change: { align: 'right', widthEm: 7 },
};

const DEFAULT_TEXT_WIDTH_EM = 12;

/** The data attribute of the link that opens the details of a row (PT-8). */
export const ITEM_LINK_ATTRIBUTE = 'data-item-link';

/** The link of a row that opens its details (PT-8). The focus goes back to it (PG-12). */
export interface ItemLink<T> {
  idOf: (item: T) => string;
  onOpen: (item: T) => void;
}

/** The link of the row with this id, or null. The focus goes back to it after the details close. */
export function findItemLink(id: string): HTMLElement | null {
  return document.querySelector<HTMLElement>(`[${ITEM_LINK_ATTRIBUTE}="${CSS.escape(id)}"]`);
}

/** The status of one item as a dot or a badge with a text (PG-11, HS-7). */
export function StatusCell<T>({
  value,
  status,
  colors,
}: {
  value: unknown;
  status: StatusConfig<T>;
  colors: SeverityColors;
}) {
  const entry = status.values[String(value)];
  if (!entry) return <>{String(value ?? '')}</>;
  const color = colors[SEVERITY_TOKEN[entry.severity]];
  return status.display === 'badge' ? (
    <EuiBadge color={color}>{entry.label}</EuiBadge>
  ) : (
    <EuiHealth color={color} textSize="s">
      {entry.label}
    </EuiHealth>
  );
}

/** The EUI column for one column of the configuration. */
export function toEuiColumn<T extends object>(
  column: ListColumn<T>,
  status: StatusConfig<T> | undefined,
  colors: SeverityColors,
  link?: ItemLink<T>,
): EuiBasicTableColumn<T> {
  const layout = COLUMN_LAYOUT[column.type];
  const widthEm = layout.widthEm ?? column.widthEm ?? DEFAULT_TEXT_WIDTH_EM;
  const base = {
    field: column.field,
    name: column.name,
    sortable: column.sortable ?? true,
    align: layout.align,
    width: `${widthEm}em`,
    minWidth: `${widthEm}em`,
    truncateText: false,
  } as const;

  switch (column.type) {
    case 'amount':
      return { ...base, render: (value: number) => <span style={tabularNums}>{formatAmount(value)}</span> };
    case 'number':
      return { ...base, render: (value: number) => <span style={tabularNums}>{formatCount(value)}</span> };
    case 'date':
      return { ...base, render: (value: string) => <span style={tabularNums}>{formatDate(value)}</span> };
    case 'status':
      return {
        ...base,
        render: (value: unknown) =>
          status ? <StatusCell value={value} status={status} colors={colors} /> : String(value ?? ''),
      };
    case 'tags':
      return {
        ...base,
        sortable: false,
        render: (value: string[] | undefined) => (
          <EuiFlexGroup gutterSize="xs" wrap responsive={false}>
            {(value ?? []).map((tag) => (
              <EuiFlexItem grow={false} key={tag}>
                <EuiBadge color="hollow">{tag}</EuiBadge>
              </EuiFlexItem>
            ))}
          </EuiFlexGroup>
        ),
      };
    case 'sparkline': {
      const { ariaLabel, ariaDescription } = column;
      // D-31, D-33: each sparkline has its own name and description.
      if (!ariaLabel || !ariaDescription) {
        throw new Error(`The sparkline column "${column.name}" needs ariaLabel and ariaDescription (D-31, D-33).`);
      }
      return {
        ...base,
        sortable: false,
        render: (value: number[], item: T) => (
          <Sparkline values={value ?? []} ariaLabel={ariaLabel(item)} ariaDescription={ariaDescription(item)} />
        ),
      };
    }
    case 'change':
      return { ...base, sortable: false, render: (value: number | null) => <ChangeIndicator percent={value} /> };
    case 'text':
    default:
      if (link) {
        // EuiLink without href renders a button with link style. The keyboard reaches it, and
        // Enter opens the details (PT-8, PG-12).
        return {
          ...base,
          render: (value: unknown, item: T) => (
            <EuiLink {...{ [ITEM_LINK_ATTRIBUTE]: link.idOf(item) }} onClick={() => link.onOpen(item)}>
              {String(value ?? '')}
            </EuiLink>
          ),
        };
      }
      return { ...base, textOnly: true };
  }
}
