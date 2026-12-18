// GroupedTrendTable: one row for each group (payee, category) with its value, a sparkline, the
// change and an expand button; an expanded row shows the newest 5 entries (pattern PT-7).
// It is a configuration of ListTable (PT-10): toolbar, count line, pagination and empty states come
// from ListTable, the columns from its column types `text`, `amount`, `number`, `sparkline`,
// `change` and `status`.
// EUI pages (read December 2026, CR-15, IM-1):
//   components/tables/basic/ ("Expanding rows": itemIdToExpandedRowMap), dataviz/,
//   dataviz/types/time-series/, dataviz/theming/, dataviz/accessibility-features/
// Rules: PG-9 and C-7 (sorted by value, the largest first), C-18 to C-20 and BU-3 (sparkline),
// D-2 and CR-7 (chart theme), D-31 and CR-14 (accessible name of each sparkline), F-2, F-4, F-7,
// L-3, CR-4 and AP-2 (change with sign, icon and text), CR-9, TB-2 and TB-7 (count line and
// pagination of ListTable), ST-1 (empty state), CR-6 and F-13 (values through src/format.ts).
import { EuiBasicTable, useEuiTheme, type EuiBasicTableColumn } from '@elastic/eui';
import { ListTable } from '../list/ListTable';
import { toEuiColumn, type SeverityColors } from '../list/columns';
import type { ListColumn, ListTexts, StatusConfig } from '../list/types';

/** The number of entries in an expanded row. */
export const EXPANDED_ENTRIES = 5;

/** One entry of a group, for example one transaction of a payee. */
export interface TrendEntry {
  id: string;
  /** ISO date "2026-12-07". */
  date: string;
  payee: string;
  amount: number;
}

/** One group: one row of the table. */
export interface TrendGroup {
  id: string;
  /** The group name, for example the payee. */
  name: string;
  /** The amount or the count of the period. The table sorts by this value. */
  value: number;
  /** The values of the sparkline in time order, the oldest first. 12 values or fewer (C-19). */
  trend: number[];
  /** The change in percent against the last period, or `null` for a new group ("Neu"). */
  change: number | null;
  /** Optional: a key of `status.values`. */
  status?: string;
  /** The entries of the group in any order. The expanded row shows the newest 5. */
  entries: TrendEntry[];
}

/** The configuration of a grouped table with trend. All text is German (Austria) (CR-1). */
export interface GroupedTrendConfig {
  /** The caption of the table: "Ausgaben nach Empfänger". */
  title: string;
  /** `amount`: `formatAmount`. `number`: `formatCount`. */
  valueType: 'amount' | 'number';
  /** The column titles (L-3, PG-5). */
  columnNames: { group: string; value: string; trend: string; change: string; status?: string };
  /** The column titles of the expanded row. */
  entryColumnNames: { date: string; payee: string; amount: string };
  /** The width of the group column in `em`. The default is 14. */
  groupWidthEm?: number;
  /** The accessible name of the sparkline of a group (D-31): the group and the period. */
  trendLabel: (group: TrendGroup) => string;
  /** The accessible description of the sparkline of a group (D-33): the main values. */
  trendDescription: (group: TrendGroup) => string;
  /** The text of the count line, the search field and the empty states (TB-2, ST-1, ST-2). */
  texts: ListTexts;
  /** Optional status of a group (PG-11). */
  status?: StatusConfig<TrendGroup>;
}

export interface GroupedTrendTableProps {
  config: GroupedTrendConfig;
  groups: TrendGroup[];
  /** Shows a skeleton in place of the table (ST-4). */
  isLoading?: boolean;
}

/** The newest entries of a group, the newest first. */
export function newestEntries(entries: TrendEntry[], count = EXPANDED_ENTRIES): TrendEntry[] {
  return [...entries].sort((a, b) => b.date.localeCompare(a.date) || a.id.localeCompare(b.id)).slice(0, count);
}

function EntryTable({
  group,
  config,
  colors,
}: {
  group: TrendGroup;
  config: GroupedTrendConfig;
  colors: SeverityColors;
}) {
  const names = config.entryColumnNames;
  const entryColumns: Array<ListColumn<TrendEntry>> = [
    { field: 'date', name: names.date, type: 'date', sortable: false },
    { field: 'payee', name: names.payee, type: 'text', widthEm: 14, sortable: false },
    { field: 'amount', name: names.amount, type: 'amount', sortable: false },
  ];
  const columns: Array<EuiBasicTableColumn<TrendEntry>> = entryColumns.map((column) =>
    toEuiColumn(column, undefined, colors),
  );
  return (
    <EuiBasicTable<TrendEntry> /* ui-standard-ignore: TB-13 sub-table: the newest 5 entries of a group in an expanded row */
      tableCaption={`Neueste Einträge von ${group.name}`}
      items={newestEntries(group.entries)}
      itemId="id"
      columns={columns}
      tableLayout="auto"
      responsiveBreakpoint={false}
      compressed
    />
  );
}

export function GroupedTrendTable({ config, groups, isLoading = false }: GroupedTrendTableProps) {
  const { euiTheme } = useEuiTheme();
  const names = config.columnNames;
  const columns: Array<ListColumn<TrendGroup>> = [
    { field: 'name', name: names.group, type: 'text', widthEm: config.groupWidthEm ?? 14 },
    { field: 'value', name: names.value, type: config.valueType },
    { field: 'trend', name: names.trend, type: 'sparkline', ariaLabel: config.trendLabel, ariaDescription: config.trendDescription },
    { field: 'change', name: names.change, type: 'change' },
  ];
  if (config.status) {
    columns.push({ field: 'status', name: names.status ?? 'Status', type: 'status' });
  }
  // ST-1: a group without entries has no data. Without a group with data, the empty state shows.
  const groupsWithData = groups.filter((group) => group.entries.length > 0);
  return (
    <ListTable<TrendGroup>
      config={{
        title: config.title,
        itemId: 'id',
        texts: config.texts,
        columns,
        searchFields: ['name'],
        filters: config.status ? [{ field: 'status', label: names.status ?? 'Status' }] : undefined,
        status: config.status,
        // PG-9, C-7: groups by value, the largest first.
        defaultSort: { field: 'value', direction: 'desc' },
        expandedRow: (group) => <EntryTable group={group} config={config} colors={euiTheme.colors} />,
      }}
      items={groupsWithData}
      isLoading={isLoading}
    />
  );
}
