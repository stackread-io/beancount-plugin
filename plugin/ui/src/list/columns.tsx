// Columns of ListTable by column type (PT-10).
// EUI pages (read December 2026, CR-15, IM-1): components/tables/basic/,
// components/tables/layout-guidelines/, utilities/text-truncation/ (EuiTextBlockTruncate: the CSS
// line-clamp after a number of lines, for the text of the row link), getting-started/theming/utilities/typography/
// (eui-textNumber, eui-textNoWrap), components/display/health/, components/display/badge/,
// components/display/tooltip/ (EuiToolTip around an element that the keyboard reaches; a screen
// reader reads the content as the description of the element).
// Rules: PG-4 (numbers and amounts right, text left), PG-5 (no wrap of amounts, numbers, dates;
// text of the user wraps and is cut after 4 lines), PG-6 (width by the kind of column: text in em
// with a maximum width, the sparkline with a fixed width in px), PG-7 (tabular numerals), PG-11
// and CR-4 (status with a text), HS-7, HS-9 and
// PG-12 (status colors of the theme: 3:1 for the dot, 4.5:1 for the badge text), CR-6 and F-13
// (values only through src/format.ts), C-18 to C-20 (sparkline), F-4 and CR-4 (change with an icon
// and a text), HS-3 (a warning status tells where the user repairs the object: `tooltip`), F-5
// (whole euros for the sum of a category in a period), F-9 and F-10 (month with its year), PG-5
// and H-4 (help of a column: a question-mark icon with a tooltip), F-12 (a text cell with a
// tooltip: the short name of an account in the cell, the full account in the tooltip), E-20 and
// CR-4 (a status badge can have an icon before its text: `StatusValue.icon`).
import {
  EuiBadge,
  EuiFlexGroup,
  EuiFlexItem,
  EuiHealth,
  EuiLink,
  EuiTextBlockTruncate,
  EuiToolTip,
  type EuiBasicTableColumn,
} from '@elastic/eui';
import { formatAmount, formatCurrencyAmount, formatCount, formatDate, formatMonth, formatSignedAmount, formatWholeAmount } from '../format';
import { ChangeIndicator } from '../trend/ChangeIndicator';
import { Sparkline } from '../trend/Sparkline';
import type { ColumnType, ListColumn, Severity, StatusConfig } from './types';

// Digits of equal width, so that the decimal places line up (PG-7), and no wrap (PG-5): the EUI
// utility classes eui-textNumber and eui-textNoWrap on the span of a value (IM-2).

/**
 * The theme tokens of the status dot for HS-0 to HS-5 (HS-9, PG-12). The text tokens of the
 * levels reach 3:1 on the row background in the light and the dark mode. In the dark mode,
 * `textSuccess`, `textWarning` and `textRisk` are the severity colors.
 */
export type SeverityColors = Record<
  'textSubdued' | 'textSuccess' | 'textNeutral' | 'textWarning' | 'textRisk' | 'textDanger',
  string
>;

/** The theme token of the status dot for each severity level (HS-9, PG-12). */
export const SEVERITY_TOKEN: Record<Severity, keyof SeverityColors> = {
  unknown: 'textSubdued',
  good: 'textSuccess',
  neutral: 'textNeutral',
  warning: 'textWarning',
  risk: 'textRisk',
  danger: 'textDanger',
};

/**
 * The named `EuiBadge` color for each severity level (HS-9, PG-12, CR-14). A named color gives a
 * light background and a text token of the theme, with a contrast of 4.5:1 for the text, in the
 * light and the dark mode. HS-0 has no named severity color: it uses the gray `default` badge.
 */
export const SEVERITY_BADGE_COLOR: Record<
  Severity,
  'default' | 'success' | 'neutral' | 'warning' | 'risk' | 'danger'
> = {
  unknown: 'default',
  good: 'success',
  neutral: 'neutral',
  warning: 'warning',
  risk: 'risk',
  danger: 'danger',
};

/**
 * Alignment and width in em of each column type (PG-4, PG-6). Text and tags use `widthEm`. The
 * sparkline has a fixed width in px (`SPARKLINE_COLUMN_WIDTH_PX`).
 */
export const COLUMN_LAYOUT: Record<ColumnType, { align: 'left' | 'right'; widthEm?: number }> = {
  text: { align: 'left' },
  tags: { align: 'left' },
  amount: { align: 'right', widthEm: 9 },
  wholeAmount: { align: 'right', widthEm: 8 },
  signedAmount: { align: 'right', widthEm: 8 },
  number: { align: 'right', widthEm: 6 },
  date: { align: 'left', widthEm: 7 },
  month: { align: 'left', widthEm: 10 },
  status: { align: 'left', widthEm: 10 },
  sparkline: { align: 'left' },
  change: { align: 'right', widthEm: 7 },
};

const DEFAULT_TEXT_WIDTH_EM = 12;

/** The column types with text of the user: they wrap, are cut after 4 lines and have a maximum width (PG-5, PG-6). */
const USER_TEXT_TYPES: ReadonlySet<ColumnType> = new Set<ColumnType>(['text', 'tags']);

/** The lines of a cell with text of the user before the cut (PG-5). */
export const TEXT_LINES = 4;

/** The width of the sparkline column in px: the plot and the padding of the cell (PG-6). */
export const SPARKLINE_COLUMN_WIDTH_PX = 144;

/** The width props of a column by the kind of column (PG-6). */
function widthProps<T>(column: ListColumn<T>): { width: string; minWidth: string; maxWidth?: string } {
  if (column.type === 'sparkline') {
    // A fixed element: the same width in px for all three props.
    const width = `${SPARKLINE_COLUMN_WIDTH_PX}px`;
    return { width, minWidth: width, maxWidth: width };
  }
  const layout = COLUMN_LAYOUT[column.type];
  // A status column can be wider than its default: a value without a status entry is a text.
  const widthEm =
    (column.type === 'status' ? column.widthEm : undefined) ?? layout.widthEm ?? column.widthEm ?? DEFAULT_TEXT_WIDTH_EM;
  const props = { width: `${widthEm}em`, minWidth: `${widthEm}em` };
  if (!USER_TEXT_TYPES.has(column.type)) return props;
  return { ...props, maxWidth: `${column.maxWidthEm ?? 2 * widthEm}em` };
}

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

/** The status of one item as a dot or a badge with a text (PG-11, PG-12, HS-7). */
export function StatusCell<T>({
  value,
  status,
  colors,
  item,
}: {
  value: unknown;
  status: StatusConfig<T>;
  colors: SeverityColors;
  /** The item of the row, for a tooltip that depends on the item (`StatusConfig.tooltip`). */
  item?: T;
}) {
  const entry = status.values[String(value)];
  if (!entry) return <>{String(value ?? '')}</>;
  const tooltip = (item !== undefined ? status.tooltip?.(item) : undefined) ?? entry.tooltip;
  if (status.display === 'badge') {
    // IM-1 row "Status badge with an icon": the icon is before the text. With a tooltip, the badge
    // gets the keyboard focus and is the child of the tooltip (tooltip page, PG-12).
    const badge = (
      <EuiBadge
        color={SEVERITY_BADGE_COLOR[entry.severity]}
        iconType={entry.icon}
        iconSide="left"
        tabIndex={tooltip ? 0 : undefined}
      >
        {entry.label}
      </EuiBadge>
    );
    return tooltip ? <EuiToolTip content={tooltip}>{badge}</EuiToolTip> : badge;
  }
  const mark = (
    <EuiHealth color={colors[SEVERITY_TOKEN[entry.severity]]} textSize="s">
      {entry.label}
    </EuiHealth>
  );
  if (!tooltip) return mark;
  // The tooltip needs an element that the keyboard reaches (tooltip page, PG-12).
  return (
    <EuiToolTip content={tooltip}>
      <span
        tabIndex={0}
        style={{ display: 'inline-flex', verticalAlign: 'middle' }} // ui-standard-ignore: IM-2 e: PG-11, a status with a tooltip stays on the line of a status without a tooltip; EuiToolTip needs a span that the keyboard reaches
      >
        {mark}
      </span>
    </EuiToolTip>
  );
}

/** The column types that never sort: their value is not one text or one number. */
const UNSORTABLE_TYPES: ReadonlySet<ColumnType> = new Set<ColumnType>(['tags', 'sparkline', 'change']);

/** The accessible name of the question-mark icon of a column: "Erklärung zu Budget" (A-2, Q12a of spec #450). */
export const helpIconLabel = (columnName: string): string => `Erklärung zu ${columnName}`;

/**
 * The `nameTooltip` of a column with `help` (PG-5, H-4): a question-mark icon in the primary color
 * directly after the title, with the definition in a tooltip (components/tables/basic/). The
 * keyboard reaches the tooltip in both cases (PG-12):
 * - A column that does not sort: EUI renders `EuiIconTip`. The icon takes the focus and has the
 *   name "Erklärung zu <Spaltentitel>".
 * - A column that sorts: EUI puts the tooltip on the sort button of the title. The icon is in the
 *   button and has no name of its own, so the name of the button stays the title. The tooltip is
 *   the accessible description of the button while it shows.
 */
function helpTooltip(columnName: string, help: string, sortable: boolean) {
  return {
    content: help,
    iconProps: sortable ? { color: 'primary' } : { color: 'primary', 'aria-label': helpIconLabel(columnName) },
  };
}

/** The EUI column for one column of the configuration. */
export function toEuiColumn<T extends object>(
  column: ListColumn<T>,
  status: StatusConfig<T> | undefined,
  colors: SeverityColors,
  link?: ItemLink<T>,
  /** False for a table without the `sorting` prop: then no column title is a sort button. */
  tableSorts = true,
): EuiBasicTableColumn<T> {
  const layout = COLUMN_LAYOUT[column.type];
  const sortable = !UNSORTABLE_TYPES.has(column.type) && (column.sortable ?? true);
  const base = {
    field: column.field,
    name: column.name,
    sortable,
    align: layout.align,
    ...widthProps(column),
    // PG-5: text of the user wraps and is cut after 4 lines. Amounts, numbers, dates, months,
    // status and changes do not wrap and are not cut.
    truncateText: USER_TEXT_TYPES.has(column.type) ? { lines: TEXT_LINES } : false,
    ...(column.help ? { nameTooltip: helpTooltip(column.name, column.help, tableSorts && sortable) } : {}),
  } as const;

  switch (column.type) {
    case 'amount': {
      // F-6: an amount in a currency that is not the euro shows the ISO code after the number.
      const { currency } = column;
      return {
        ...base,
        // An amount without a value gives an empty cell, for example no balance after a paid payment.
        render: (value: number | null | undefined, item: T) =>
          value === null || value === undefined ? (
            ''
          ) : (
            <span className="eui-textNumber eui-textNoWrap">
              {currency ? formatCurrencyAmount(value, currency(item)) : formatAmount(value)}
            </span>
          ),
      };
    }
    case 'wholeAmount':
      return { ...base, render: (value: number) => <span className="eui-textNumber eui-textNoWrap">{formatWholeAmount(value)}</span> };
    case 'signedAmount':
      return { ...base, render: (value: number) => <span className="eui-textNumber eui-textNoWrap">{formatSignedAmount(value)}</span> };
    case 'month':
      return { ...base, render: (value: string) => <span className="eui-textNumber eui-textNoWrap">{formatMonth(value)}</span> };
    case 'number':
      // A number without a value gives an empty cell, for example a rule that the book skips has
      // no place in the order (spec #136, F1): no "0", no "NaN".
      return {
        ...base,
        render: (value: number | null | undefined) =>
          value === null || value === undefined ? '' : <span className="eui-textNumber eui-textNoWrap">{formatCount(value)}</span>,
      };
    case 'date':
      // A date without a value gives an empty cell, for example a single payment that is over has
      // no next date (spec #136, R10).
      return {
        ...base,
        render: (value: string | null | undefined) =>
          value === null || value === undefined ? '' : <span className="eui-textNumber eui-textNoWrap">{formatDate(value)}</span>,
      };
    case 'status':
      return {
        ...base,
        render: (value: unknown, item: T) =>
          status ? <StatusCell value={value} status={status} colors={colors} item={item} /> : String(value ?? ''),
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
        // Enter opens the details (PT-8, PG-12). The button is a block of its own: the cut of the
        // cell does not reach into it, so the text in the button has its own cut (PG-5).
        return {
          ...base,
          render: (value: unknown, item: T) => (
            <EuiLink {...{ [ITEM_LINK_ATTRIBUTE]: link.idOf(item) }} onClick={() => link.onOpen(item)}>
              <EuiTextBlockTruncate lines={TEXT_LINES} cloneElement>
                <span>{String(value ?? '')}</span>
              </EuiTextBlockTruncate>
            </EuiLink>
          ),
        };
      }
      if (column.tooltip) {
        const { tooltip } = column;
        // F-12: the cell shows a short text, the tooltip shows the full text. The tooltip needs an
        // element that the keyboard reaches (tooltip page, PG-12).
        return {
          ...base,
          render: (value: unknown, item: T) => {
            const text = String(value ?? '');
            const content = tooltip(item);
            if (!content || !text) return text;
            return (
              <EuiToolTip content={content}>
                <span tabIndex={0}>{text}</span>
              </EuiToolTip>
            );
          },
        };
      }
      return { ...base, textOnly: true };
  }
}
