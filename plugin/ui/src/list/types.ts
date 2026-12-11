// Typed configuration of a list for one data type (pattern PT-10).
// No EUI component: ListTable and ListPage read this object. A page describes its list without
// EUI components; only the names of the EUI icons are an EUI type.
// Rules: CR-8, S-9 and BU-4 (one primary header action), PG-4 to PG-7 (column types), PG-10 and
// BU-7 (row actions), FL-1 to FL-3 (toast or confirmation), ST-1 and ST-2 (empty states), B-1,
// B-6 and BU-5 (optional metric row).
// EUI 124 exports the type of the icon names only from this module.
import type { EuiIconType } from '@elastic/eui/src/components/icon/icon';

/** The six levels of health and severity (HS-0 to HS-5). */
export type Severity = 'unknown' | 'good' | 'neutral' | 'warning' | 'risk' | 'danger';

/**
 * The type of a column. It sets the alignment, the width in `em`, the tabular numerals and the
 * format function (PG-4 to PG-7, CR-6):
 * - `text`: left, the width of the column configuration.
 * - `amount`: right, `formatAmount`, tabular numerals.
 * - `number`: right, `formatCount`, tabular numerals.
 * - `date`: left, `formatDate`, tabular numerals.
 * - `status`: `EuiHealth` or `EuiBadge` with the text and the severity color (PG-11, HS-7).
 * - `tags`: one hollow `EuiBadge` for each tag.
 */
export type ColumnType = 'text' | 'amount' | 'number' | 'date' | 'status' | 'tags';

/** One column of the table. */
export interface ListColumn<T> {
  /** The field of the item. An `amount` or `number` column needs a number, a `date` column an ISO date. */
  field: keyof T & string;
  /** The column title. Keep it short (PG-5). */
  name: string;
  type: ColumnType;
  /** Only for `text` and `tags`: the width in `em`. The default is 12. */
  widthEm?: number;
  /** The column can be sorted. The default is true. */
  sortable?: boolean;
  /** The column shows when the list opens. The default is true. "Spalten auswählen" changes it. */
  visible?: boolean;
}

/** The text and the severity of one value of the status field. */
export interface StatusValue {
  label: string;
  severity: Severity;
}

/** The status of the items (PG-11). The `status` column and the status filter use it. */
export interface StatusConfig<T> {
  field: keyof T & string;
  /** `health`: a colored dot and a text. `badge`: a colored badge with a text. */
  display: 'health' | 'badge';
  /** The values of the field in their order, with text and severity. */
  values: Record<string, StatusValue>;
}

/** One filter button of the toolbar. The options come from the values of the field. */
export interface ListFilter<T> {
  field: keyof T & string;
  label: string;
}

/** The result of an action that changed the items. ListTable shows it in a toast (ST-6). */
export interface ActionResult {
  /** One line with the object and the number: "Regel gelöscht", "2 Buchungen gelöscht". */
  message: string;
  /**
   * Gives the action "Rückgängig machen" in the toast (FL-1, BU-8). Give it for each change that
   * the book can undo.
   */
  undo?: () => void;
}

/**
 * The confirmation before an action that the user cannot undo (FL-1 to FL-3). Do not use it for a
 * change that the book can undo: return an `ActionResult` with `undo` instead.
 */
export interface Confirmation {
  /** A question with context on one line: "Diese Regel löschen?" (FL-2). */
  title: string;
  /** One sentence with the consequence (FL-3). */
  body: string;
  /** The danger button with verb and noun: "Regel löschen" (FL-3, CR-2). */
  confirmLabel: string;
}

/** One action in each row (TB-1, PG-10). The first 2 actions show in the row; more go into "…". */
export interface ItemAction<T> {
  /** Verb and noun: "Regel löschen" (CR-2). It is also the accessible name of the icon button. */
  label: string;
  /** The EUI icon, for example "trash" (components/display/icons/). */
  icon: EuiIconType;
  /** Show the action in the danger color. */
  isDanger?: boolean;
  confirm?: Confirmation;
  onClick: (item: T) => ActionResult | void;
}

/** One action for the selected rows (TB-4). */
export interface BulkAction<T> {
  /** Verb and noun: "Buchungen löschen" (CR-2). */
  label: string;
  confirm?: (items: T[]) => Confirmation;
  onClick: (items: T[]) => ActionResult | void;
}

/** One button of the page header or of an empty state. */
export interface HeaderAction {
  /** Verb and noun: "Buchung anlegen" (CR-2, S-10). */
  label: string;
  iconType?: EuiIconType;
  /** Return a result to show it in a toast (ST-6). */
  onClick: () => ActionResult | void;
}

/**
 * The buttons of the page header (CR-8, S-9, BU-4). ListPage shows them from left to right: the
 * empty buttons, the secondary buttons, then the one primary button at the right end. `primary`
 * is one object, not a list: a second primary action is a type error.
 */
export interface HeaderActions {
  primary?: HeaderAction;
  secondary?: HeaderAction[];
  empty?: HeaderAction[];
}

/** One metric of the optional metric row. `value` is already formatted with `src/format.ts`. */
export interface ListMetric {
  label: string;
  value: string;
}

/** The UI text of the list. All text is German (Austria) (CR-1). */
export interface ListTexts {
  /**
   * Singular and plural for the count line: "1–25 von 1.234 Buchungen" (TB-2). The plural also
   * names the skeleton: "Buchungen werden geladen" (ST-4, `src/i18n.ts`).
   */
  singular: string;
  plural: string;
  /** Placeholder and accessible name of the search field: "Buchungen durchsuchen". */
  searchPlaceholder: string;
  /** Empty state when the data type has no items yet (ST-1, ST-2). */
  firstUse: { title: string; body: string; action?: HeaderAction };
  /** Empty state when search or filter remove all items (ST-2). Its action is "Filter zurücksetzen". */
  noResults: { title: string; body: string };
}

/** The configuration of a list for one data type (PT-10). */
export interface ListConfig<T> {
  /** The page title: "Buchungen". */
  title: string;
  /** Optional description of one sentence under the title (PG-1). */
  description?: string;
  /** The field with the unique id of an item. */
  itemId: keyof T & string;
  texts: ListTexts;
  columns: Array<ListColumn<T>>;
  /** The text fields that the search field reads. */
  searchFields: Array<keyof T & string>;
  filters?: Array<ListFilter<T>>;
  status?: StatusConfig<T>;
  /** The sort order when the list opens (PG-9): transactions by date, the newest first. */
  defaultSort?: { field: keyof T & string; direction: 'asc' | 'desc' };
  rowActions?: Array<ItemAction<T>>;
  /** Without bulk actions, the table has no check boxes. */
  bulkActions?: Array<BulkAction<T>>;
  headerActions?: HeaderActions;
  /**
   * The optional metric row, 4 metrics at maximum (BU-5). Give it only if it answers the primary
   * goal of the page (B-1, spec #41 Q7).
   */
  metrics?: (items: T[]) => ListMetric[];
}
