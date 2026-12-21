// Typed configuration of a list for one data type (pattern PT-10).
// No EUI component: ListTable and ListPage read this object. A page describes its list without
// EUI components; only the names of the EUI icons are an EUI type.
// Rules: CR-8, S-9 and BU-4 (one primary header action), PG-4 to PG-7 (column types), PG-10 and
// BU-7 (row actions), FL-1 to FL-3 (toast or confirmation), ST-1 and ST-2 (empty states), B-1,
// B-6 and BU-5 (optional metric row).
import type { ReactNode } from 'react';
// EUI 124 exports the type of the icon names only from this module.
import type { EuiIconType } from '@elastic/eui/src/components/icon/icon';

/** The six levels of health and severity (HS-0 to HS-5). */
export type Severity = 'unknown' | 'good' | 'neutral' | 'warning' | 'risk' | 'danger';

/**
 * The type of a column. It sets the alignment, the width in `em`, the tabular numerals and the
 * format function (PG-4 to PG-7, CR-6):
 * - `text`: left, the width of the column configuration, at most 2 × this width
 *   (`maxWidthEm`). The text wraps and is cut after 4 lines (PG-5, PG-6).
 * - `amount`: right, `formatAmount`, tabular numerals. A cell without a value (`null`) is empty.
 *   With `currency`: `formatCurrencyAmount` (F-6).
 * - `wholeAmount`: right, `formatWholeAmount`, tabular numerals: the sum of a category in a period
 *   (F-5).
 * - `signedAmount`: right, `formatSignedAmount` in whole euros, tabular numerals: a difference
 *   (F-4, F-5).
 * - `number`: right, `formatCount`, tabular numerals. A cell without a value (`null`) is empty.
 * - `date`: left, `formatDate`, tabular numerals. A cell without a value (`null`) is empty.
 * - `month`: left, `formatMonth`: "Oktober 2026" (F-9, F-10). The field holds an ISO month
 *   ("2026-10"), so the column sorts by time.
 * - `status`: `EuiHealth` or `EuiBadge` with the text and the severity color (PG-11, HS-7).
 * - `tags`: one hollow `EuiBadge` for each tag. Width and cut as for `text`.
 * - `sparkline`: a line of 12 values or fewer, without axes, labels and tooltips (C-18 to C-20).
 *   The field holds the values (`number[]`). Give `ariaLabel` and `ariaDescription` (D-31, D-33).
 *   Not sortable. A fixed width of 144 px (PG-6).
 * - `change`: right, a change in percent with an arrow icon and a text, `formatChangeOrNew`
 *   (F-4, CR-4). The field holds the percent, or `null` for "Neu". Not sortable.
 */
export type ColumnType =
  | 'text'
  | 'amount'
  | 'wholeAmount'
  | 'signedAmount'
  | 'number'
  | 'date'
  | 'month'
  | 'status'
  | 'tags'
  | 'sparkline'
  | 'change';

/** The part of a column that the search syntax and its reference read (`SearchSchema`). */
export interface SearchColumn<T> {
  /**
   * The field of the item. An `amount`, `wholeAmount`, `signedAmount` or `number` column needs a
   * number, a `date` column an ISO date, a `month` column an ISO month.
   */
  field: keyof T & string;
  /**
   * The column title. Keep it short (PG-5). In lowercase, it is also the name of the field in the
   * search syntax: "Empfänger" gives `empfänger` (H-28). Give each column its own title.
   */
  name: string;
  type: ColumnType;
  /**
   * The name of the field in the search syntax when the column title is long, for example
   * `erwartet` for "Erwartet bis Jahresende" (H-28). Use a word of the title. Without it, the
   * title in lowercase is the name. The syntax reference shows the name and the title.
   */
  searchName?: string;
}

/** One column of the table. */
export interface ListColumn<T> extends SearchColumn<T> {
  /**
   * Only for `text`, `tags` and `status`: the width in `em`. The default is 12, for `status` 10.
   * Give a `status` column more width when a value without a status entry shows as a long text.
   */
  widthEm?: number;
  /**
   * Only for `text` and `tags`: the maximum width in `em`. The default is 2 × `widthEm` (PG-6).
   * Set it when the longest probable value needs a different limit.
   */
  maxWidthEm?: number;
  /** The column can be sorted. The default is true. */
  sortable?: boolean;
  /** The column shows when the list opens. The default is true. "Spalten auswählen" changes it. */
  visible?: boolean;
  /**
   * The explanation of the column: a question-mark icon with this tooltip next to the title
   * (PG-5, H-4). Take the text of a term from `tooltipText()` of src/help/terms.ts: it starts with
   * the full term and has fewer than 40 words (H-5, H-6). The keyboard reaches the tooltip (PG-12):
   * - A column that does not sort: the icon takes the focus. Its accessible name is "Erklärung zu
   *   <Spaltentitel>".
   * - A column that sorts: EUI shows the tooltip on the sort button of the title. The tooltip is
   *   the accessible description of that button.
   */
  help?: string;
  /**
   * Only for `sparkline`, and required there: the accessible name of the chart in each row (D-31),
   * for example "Verlauf der Ausgaben bei Supermarkt Nord, Jänner–Dezember 2026".
   */
  ariaLabel?: (item: T) => string;
  /**
   * Only for `sparkline`, and required there: the accessible description of the chart in each row
   * with the main values (D-33, CR-14).
   */
  ariaDescription?: (item: T) => string;
  /**
   * Only for `text`: a tooltip on the cell of one item, for example the full account of a short
   * account name (F-12). A cell without a text for the tooltip has no tooltip.
   */
  tooltip?: (item: T) => string | undefined;
  /**
   * Only for `amount`: the currency of the amount of one item, as an ISO code. The cell then uses
   * `formatCurrencyAmount`: "1.234,56 €" for "EUR", else the ISO code after the number (F-6).
   * Without it, the amount is in euro.
   */
  currency?: (item: T) => string;
}

/** The text and the severity of one value of the status field. */
export interface StatusValue {
  label: string;
  severity: Severity;
  /**
   * A tooltip on the status. A warning status tells here where the user repairs the object (HS-3),
   * for example "Schreib die Notiz im Chat." Fewer than 40 words (H-5).
   */
  tooltip?: string;
  /**
   * An icon of EUI before the text of a status badge, for example "warning" for a warning status
   * in a table row (E-20, CR-4). Only the display `badge` shows it.
   */
  icon?: string;
}

/**
 * The status of the items (PG-11). The `status` column and the status filter use it. A value of
 * the field without an entry in `values` shows as plain text.
 */
export interface StatusConfig<T> {
  field: keyof T & string;
  /** `health`: a colored dot and a text. `badge`: a colored badge with a text. */
  display: 'health' | 'badge';
  /** The values of the field in their order, with text and severity. */
  values: Record<string, StatusValue>;
  /**
   * The tooltip of the status of one item, when it depends on the item and not only on the value:
   * the cause of an error and where the user repairs it (HS-3). It replaces `StatusValue.tooltip`.
   * Fewer than 40 words (H-5).
   */
  tooltip?: (item: T) => string | undefined;
}

/**
 * One filter button of the toolbar. The options come from the values of the field. The button
 * writes the clause of its field into the search text. Without a column for the field, the label
 * in lowercase is the name of the field in the search syntax.
 */
export interface ListFilter<T> {
  field: keyof T & string;
  label: string;
  /**
   * Values of the field that the list does not show at first, for example the type "Konto
   * eröffnet" in a list of entries. The filter button has them as options. An item with one of
   * these values shows when the search text has a clause of this field: the user selected the
   * option, or typed `art:"konto eröffnet"`. Without such a clause, the count line and the search
   * do not have these items. A list in which each item has such a value shows all items.
   */
  hiddenValues?: string[];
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

/** The UI text of the search toolbar and of the count line of a table (TB-13). German (Austria) (CR-1). */
export interface SearchTexts {
  /**
   * Singular and plural for the count line: "1–25 von 1.234 Buchungen" (TB-2). The plural also
   * names the skeleton: "Buchungen werden geladen" (ST-4, `src/i18n.ts`), and the title of the
   * syntax reference: "Suchsyntax der Buchungen".
   */
  singular: string;
  plural: string;
  /**
   * The plural after "von" in the count line, when it differs from `plural`:
   * "1–12 von 12 Unterschieden".
   */
  pluralDative?: string;
  /**
   * The accessible name of the search field: "Buchungen durchsuchen" (H-18). The placeholder is
   * the first example of the search syntax (H-20b). An empty list has no example; then this text
   * is also the placeholder.
   */
  searchPlaceholder: string;
}

/** The UI text of the list. All text is German (Austria) (CR-1). */
export interface ListTexts extends SearchTexts {
  /** Empty state when the data type has no items yet (ST-1, ST-2). */
  firstUse: { title: string; body: string; action?: HeaderAction };
  /** Empty state when search or filter remove all items (ST-2). Its action is "Filter zurücksetzen". */
  noResults: { title: string; body: string };
}

/**
 * What the search toolbar of a table reads (PT-10, TB-13): the texts, the columns, the search
 * fields, the filters and the status. `queryFields`, `SyntaxHelp`, `useTableSearch` and
 * `TableToolbar` read it. A `ListConfig` is a `SearchSchema`; a table without `ListTable` builds
 * its own.
 */
export interface SearchSchema<T> {
  texts: SearchTexts;
  columns: Array<SearchColumn<T>>;
  /** The text fields that a word without a field searches (P-2). */
  searchFields: Array<keyof T & string>;
  filters?: Array<ListFilter<T>>;
  status?: StatusConfig<T>;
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
  /**
   * The text column whose value is the link that opens the details of a row (PT-8). ListTable
   * uses it only together with `onOpenItem`.
   */
  linkField?: keyof T & string;
  /**
   * The sort order when the list opens (PG-9): transactions by date, the newest first. In each
   * sort, also after a click on a column title, an item without a value in the sort field (`null`)
   * stands at the end in each direction. An empty text (`''`) is a value.
   */
  defaultSort?: { field: keyof T & string; direction: 'asc' | 'desc' };
  rowActions?: Array<ItemAction<T>>;
  /** Without bulk actions, the table has no check boxes. */
  bulkActions?: Array<BulkAction<T>>;
  headerActions?: HeaderActions;
  /**
   * The content of an expanded row. With it, each row has an expand button as the last column
   * (`itemIdToExpandedRowMap`, components/tables/basic/).
   */
  expandedRow?: (item: T) => ReactNode;
  /**
   * The optional metric row, 4 metrics at maximum (BU-5). Give it only if it answers the primary
   * goal of the page (B-1, spec #41 Q7).
   */
  metrics?: (items: T[]) => ListMetric[];
}
