// The search toolbar of each table of a page or a tab (pattern PT-10, rule TB-13, spec #247):
// `useTableSearch` (the state of the search), `TableToolbar` (search field, button "Suchsyntax
// anzeigen" with SyntaxHelp, filter buttons, "Filter zurücksetzen", "Spalten auswählen") and
// `TableCount` (the count line of a table without pages). ListTable uses them; a table without
// ListTable uses them with its own `SearchSchema`.
// EUI pages (read December 2026, CR-15, IM-1):
//   components/forms/search-and-filter/search/ (EuiFieldSearch inside EuiFormRow, fullWidth,
//     isInvalid, isClearable)
//   components/forms/search-and-filter/search-bar/ (the query syntax of EuiSearchBar.Query; the
//     EuiSearchBar component is not used, ADR 0009)
//   components/forms/layouts/row/ (EuiFormRow: without a label, the control has an aria-label;
//     fullWidth for a search field; display="center" for a button next to a field)
//   components/forms/layouts/validation/ (isInvalid and error: tell what happened and how to fix
//     it; EuiFormRow connects the error with aria-describedby)
//   components/navigation/buttons/filter-group/ (EuiFilterButton with numFilters,
//     hasActiveFilters and numActiveFilters)
//   components/forms/selection/selectable/ (EuiSelectable with searchable and searchProps in a
//     popover; a width on the element around the list)
//   components/containers/popover/ (EuiPopover with panelPaddingSize="none" and anchorPosition)
//   components/containers/flyout/ (the push flyout of SyntaxHelp next to the details of a row)
//   components/navigation/link/ (the count line has no link; SyntaxHelpButton is an
//     EuiButtonEmpty, spec #132 V31)
//   utilities/accessibility/ (EuiScreenReaderLive: present from the first render, not in a
//     conditional wrapper)
// Rules: TB-2 and TB-13 (the count line and the toolbar of each table), FL-9 (a filter is a clause
// of the search text; the last valid result stays), H-20b (the placeholder is an example), H-21
// (the button under the field), H-22 and H-24 (the reference), H-28 to H-34 (the search syntax),
// E-17 (the error at the field after a pause), PG-3 (the search text in the URL through `query`
// and `onQueryChange`), IM-2 (custom CSS only with a marker).
import { useEffect, useMemo, useRef, useState, type ReactElement } from 'react';
import {
  EuiButtonEmpty,
  EuiFieldSearch,
  EuiFilterButton,
  EuiFilterGroup,
  EuiFlexGroup,
  EuiFlexItem,
  EuiFormRow,
  EuiPopover,
  EuiSelectable,
  EuiText,
  type EuiSelectableOption,
} from '@elastic/eui';
import type { EuiIconType } from '@elastic/eui/src/components/icon/icon';
import { formatCount } from '../format';
import { DateRangeControl, ProtoVariantBar } from './DateRangeProto';
import {
  executeQuery,
  fieldMatches,
  queryFields,
  setFieldValues,
  type ParsedQuery,
  type QueryField,
  type QueryToken,
} from './querySyntax';
import { SyntaxHelp, SyntaxHelpButton, syntaxExamples } from './SyntaxHelp';
import type { ListFilter, SearchSchema, SearchTexts } from './types';
import { LAST_VALID_NOTE, useQuerySearch } from './useQuerySearch';

// Icons, checked by the type of the EUI icon names. EUI 124 has no "arrowDown".
const ICON_MENU: EuiIconType = 'chevronSingleDown';
const ICON_COLUMNS: EuiIconType = 'eye';

/** The text of the button that empties the search text (FL-9). */
export const RESET_FILTERS_LABEL = 'Filter zurücksetzen';
/** The text of the button that hides and shows columns. */
export const CHOOSE_COLUMNS_LABEL = 'Spalten auswählen';

/**
 * The options of a filter: the status values in their order, or the distinct values of the field.
 * The label is also the value of the option in the search text, in lowercase.
 */
function filterValues<T>(schema: SearchSchema<T>, filter: ListFilter<T>, items: T[]): Array<{ value: string; label: string }> {
  if (schema.status && schema.status.field === filter.field) {
    return Object.entries(schema.status.values).map(([value, entry]) => ({ value, label: entry.label }));
  }
  const values = new Set(items.map((item) => String(item[filter.field] ?? '')));
  return [...values]
    .filter((value) => value !== '')
    .sort((a, b) => a.localeCompare(b, 'de'))
    .map((value) => ({ value, label: value }));
}

/** The tokens of an empty search text. */
const NO_TOKENS: never[] = [];

/**
 * The items that the table shows for a search: without the items that a filter hides at first
 * (`ListFilter.hiddenValues`, spec #133). A clause of the field of the filter in the search text
 * shows them. If the filters hide each item, the table shows all items: it is not empty (ST-1).
 */
export function listedItems<T>(
  schema: SearchSchema<T>,
  items: T[],
  tokens: Array<QueryToken<T>>,
): T[] {
  const hiding = (schema.filters ?? []).filter(
    (filter) =>
      (filter.hiddenValues ?? []).length > 0 &&
      !tokens.some((token) => token.type === 'clause' && token.field?.field === filter.field),
  );
  if (hiding.length === 0) return items;
  const listed = items.filter(
    (item) => !hiding.some((filter) => filter.hiddenValues!.includes(String(item[filter.field] ?? ''))),
  );
  return listed.length === 0 ? items : listed;
}

export interface UseTableSearchOptions<T> {
  schema: SearchSchema<T>;
  /** All rows of the table. The filters take their options from them. */
  items: T[];
  /**
   * The search text, when the page keeps it, for example in the URL hash (PG-3). Give it together
   * with `onQueryChange`. Without it, the hook keeps the search text itself.
   */
  query?: string;
  /** Called with the new search text after each change of the search field or of a filter. */
  onQueryChange?: (query: string) => void;
  /** Called after each change of the search text by the user, for example to go to page 1. */
  onChange?: () => void;
}

/** The state of the search of one table. `TableToolbar` and `TableCount` read it. */
export interface TableSearch<T> {
  schema: SearchSchema<T>;
  items: T[];
  /** The fields of the search syntax (`queryFields`). */
  fields: Array<QueryField<T>>;
  /** The search text as the user typed it. It is the one state of the field and the filters (FL-9). */
  search: string;
  /** The query of the last text without an error. `null` before the first valid text. */
  validQuery: ParsedQuery | null;
  /** The message of the error after the pause, or `null` (E-17). */
  queryError: string | null;
  /** The search text is not empty: the toolbar shows "Filter zurücksetzen". */
  hasFilter: boolean;
  /**
   * The rows without the rows that a filter hides at first (`ListFilter.hiddenValues`), for the
   * last valid query (`listedItems`). Without `hiddenValues`, the same as `items`.
   */
  listed: T[];
  /** The rows of `listed` that the last valid query finds, in the order of `items` (FL-9). */
  matches: T[];
  changeSearch: (text: string) => void;
  /** Empties the search text and so each filter. */
  resetFilters: () => void;
}

/** The state of the search of one table: the search text, the parsed query, the error and the result. */
export function useTableSearch<T>({ schema, items, query, onQueryChange, onChange }: UseTableSearchOptions<T>): TableSearch<T> {
  const fields = useMemo(() => queryFields(schema), [schema]);
  const [ownSearch, setOwnSearch] = useState('');
  const search = query ?? ownSearch;
  // The table shows the result of the last search without an error. The error shows after a
  // pause, so that it does not show while the user types a clause.
  const { parsed, validQuery, queryError } = useQuerySearch(search, fields);
  // The tokens of the last search without an error. A ref, not a state: the value follows
  // `parsed` in the same render.
  const lastValidTokens = useRef<Array<QueryToken<T>> | null>(null);
  if (parsed.ok) lastValidTokens.current = parsed.tokens;
  const validTokens = lastValidTokens.current ?? undefined;
  // The items without the items that a filter hides at first (`hiddenValues`).
  const listed = useMemo(
    () => listedItems(schema, items, validTokens ?? NO_TOKENS),
    [schema, items, validTokens],
  );
  const matches = useMemo(
    () => (validQuery ? executeQuery(validQuery, listed, fields, schema.searchFields) : listed),
    [listed, validQuery, fields, schema.searchFields],
  );
  const changeSearch = (text: string) => {
    if (query === undefined) setOwnSearch(text);
    onQueryChange?.(text);
    onChange?.();
  };
  return {
    schema,
    items,
    fields,
    search,
    validQuery,
    queryError,
    hasFilter: search.trim() !== '',
    listed,
    matches,
    changeSearch,
    resetFilters: () => changeSearch(''),
  };
}

/** One entry of "Spalten auswählen". */
export interface ToolbarColumn {
  key: string;
  label: string;
  visible: boolean;
}

export interface TableToolbarProps<T> {
  /** The state of `useTableSearch`. */
  search: TableSearch<T>;
  /** One control at the left of the search field, for example the button group of a grid. */
  controls?: ReactElement;
  /** One element at the right end of the toolbar, for example a link to the terms of a grid (H-25). */
  extra?: ReactElement;
  /**
   * The columns that the user can hide. Without it, the toolbar has no "Spalten auswählen".
   * `onChange` gets the keys of the hidden columns; keep at least one column visible.
   */
  columns?: { options: ToolbarColumn[]; onChange: (hidden: Set<string>) => void };
  /** The id of the row whose details are open. The syntax reference closes when it is set (PT-8). */
  openItemId?: string;
  /** Closes the details of the open row. The button "Suchsyntax anzeigen" calls it first (H-11). */
  onCloseItem?: () => void;
}

/**
 * The toolbar above a table (TB-13): the search field with the search syntax, the button
 * "Suchsyntax anzeigen" and the reference, the filter buttons, "Filter zurücksetzen" when the
 * search text is not empty, and "Spalten auswählen" when `columns` is given.
 */
export function TableToolbar<T>({ search: state, controls, extra, columns, openItemId, onCloseItem }: TableToolbarProps<T>) {
  const { schema, items, fields, search, queryError, hasFilter, changeSearch, resetFilters } = state;
  const [openFilter, setOpenFilter] = useState<string | null>(null);
  const [isColumnsOpen, setIsColumnsOpen] = useState(false);
  // The syntax reference of the table (H-21). Its first example is the placeholder (H-20b).
  const [isHelpOpen, setIsHelpOpen] = useState(false);
  const helpButtonRef = useRef<HTMLButtonElement>(null);
  // The examples come from the items that show at first, so that an example finds a row.
  const examples = useMemo(
    () => syntaxExamples(schema, fields, listedItems(schema, items, NO_TOKENS)),
    [schema, fields, items],
  );
  // The details of a row open in the same place (PT-8). One flyout shows next to the table: the
  // reference closes when the details open, and the details close before the reference opens.
  const [isHelpPending, setIsHelpPending] = useState(false);
  useEffect(() => {
    if (openItemId !== undefined) {
      setIsHelpOpen(false);
    } else if (isHelpPending) {
      setIsHelpPending(false);
      setIsHelpOpen(true);
    }
  }, [openItemId, isHelpPending]);
  const toggleHelp = () => {
    if (isHelpOpen) {
      setIsHelpOpen(false);
    } else if (openItemId !== undefined && onCloseItem) {
      setIsHelpPending(true);
      onCloseItem();
    } else {
      setIsHelpOpen(true);
    }
  };

  const filters = schema.filters ?? [];
  // PROTOTYPE of spec #451: a column of days with the title "Datum".
  const dateField = fields.find(
    (field) => field.kind === 'date' && field.name === 'datum' && schema.columns.some((column) => column.field === field.field && column.type === 'date'),
  );
  // Each element beside the search field sits in an EuiFormRow with display="center": the row is
  // as high as the search field, so the element stays in line with it when the error line opens
  // under the field (components/forms/layouts/row/).
  return (
    <>
      <EuiFlexGroup gutterSize="s" alignItems="flexStart" wrap>
        {controls && (
          <EuiFlexItem grow={false}>
            <EuiFormRow display="center">{controls}</EuiFormRow>
          </EuiFlexItem>
        )}
        <EuiFlexItem grow style={{ minWidth: '16em' }} /* ui-standard-ignore: IM-2 c: the search field with its example query needs 16em */>
          {/* The error shows at the field, not in a tooltip or a toast (E-17, AP-8). EuiFormRow
              connects it with aria-describedby. */}
          <EuiFormRow fullWidth isInvalid={queryError !== null} error={queryError ?? undefined}>
            <EuiFieldSearch
              fullWidth
              value={search}
              // An example of the syntax (H-20b). The accessible name tells what the field searches.
              placeholder={examples[0]?.query ?? schema.texts.searchPlaceholder}
              aria-label={schema.texts.searchPlaceholder}
              onChange={(event) => changeSearch(event.target.value)}
              isInvalid={queryError !== null}
              isClearable
            />
          </EuiFormRow>
          {/* The button to the syntax reference is under the field, with a documentation icon in
              the primary color (H-21, V31). A click opens and closes the reference. */}
          <SyntaxHelpButton isOpen={isHelpOpen} onClick={toggleHelp} buttonRef={helpButtonRef} />
        </EuiFlexItem>
        {/* PROTOTYPE of spec #451: the date control beside the search field, for a table with the
            date field "datum". */}
        {dateField && (
          <EuiFlexItem grow={false}>
            <EuiFormRow display="center">
              <DateRangeControl search={search} fields={fields} field={dateField} items={items} changeSearch={changeSearch} />
            </EuiFormRow>
            <ProtoVariantBar />
          </EuiFlexItem>
        )}
        {filters.length > 0 && (
          <EuiFlexItem grow={false}>
            <EuiFilterGroup>
              {filters.map((filter) => {
                const values = filterValues(schema, filter, items);
                // A typed clause marks the button; a click writes the clause (FL-9).
                const field = fields.find((candidate) => candidate.field === filter.field);
                const active = field ? values.filter(({ label }) => fieldMatches(search, fields, field, label)) : [];
                const options: EuiSelectableOption[] = values.map(({ value, label }) => ({
                  key: value,
                  label,
                  checked: active.some((option) => option.value === value) ? 'on' : undefined,
                }));
                return (
                  <EuiPopover
                    key={filter.field}
                    isOpen={openFilter === filter.field}
                    closePopover={() => setOpenFilter(null)}
                    panelPaddingSize="none"
                    button={
                      <EuiFilterButton
                        iconType={ICON_MENU}
                        iconSide="right"
                        onClick={() => setOpenFilter(openFilter === filter.field ? null : filter.field)}
                        isSelected={openFilter === filter.field}
                        numFilters={values.length}
                        hasActiveFilters={active.length > 0}
                        numActiveFilters={active.length}
                      >
                        {filter.label}
                      </EuiFilterButton>
                    }
                  >
                    <EuiSelectable
                      aria-label={filter.label}
                      listProps={{ isVirtualized: false }}
                      searchable
                      searchProps={{ placeholder: `${filter.label} durchsuchen`, compressed: true }}
                      options={options}
                      onChange={(next) => {
                        if (!field) return;
                        const checked = next.filter((option) => option.checked === 'on').map((option) => option.label);
                        const labels = values.map((option) => option.label);
                        changeSearch(setFieldValues(search, fields, field, checked, labels));
                      }}
                    >
                      {(list, searchBox) => (
                        <div style={{ minWidth: '14em' }} /* ui-standard-ignore: IM-2 a: the EuiSelectable page sets a width on the element around the list in a popover */>
                          {searchBox}
                          {list}
                        </div>
                      )}
                    </EuiSelectable>
                  </EuiPopover>
                );
              })}
            </EuiFilterGroup>
          </EuiFlexItem>
        )}
        {hasFilter && (
          <EuiFlexItem grow={false}>
            <EuiFormRow display="center">
              <EuiButtonEmpty size="s" onClick={resetFilters}>
                {RESET_FILTERS_LABEL}
              </EuiButtonEmpty>
            </EuiFormRow>
          </EuiFlexItem>
        )}
        {columns && (
          <EuiFlexItem grow={false}>
            <EuiFormRow display="center">
              <EuiPopover
                isOpen={isColumnsOpen}
                closePopover={() => setIsColumnsOpen(false)}
                panelPaddingSize="none"
                anchorPosition="downRight"
                button={
                  <EuiButtonEmpty size="s" iconType={ICON_COLUMNS} onClick={() => setIsColumnsOpen((open) => !open)}>
                    {CHOOSE_COLUMNS_LABEL}
                  </EuiButtonEmpty>
                }
              >
                <EuiSelectable
                  aria-label={CHOOSE_COLUMNS_LABEL}
                  listProps={{ isVirtualized: false }}
                  options={columns.options.map((column) => ({
                    key: column.key,
                    label: column.label,
                    checked: column.visible ? 'on' : undefined,
                  }))}
                  onChange={(next) => {
                    columns.onChange(new Set(next.filter((option) => option.checked !== 'on').map((option) => String(option.key))));
                  }}
                >
                  {(list) => (
                    <div style={{ minWidth: '14em' }} /* ui-standard-ignore: IM-2 a: the EuiSelectable page sets a width on the element around the list in a popover */>
                      {list}
                    </div>
                  )}
                </EuiSelectable>
              </EuiPopover>
            </EuiFormRow>
          </EuiFlexItem>
        )}
        {extra && (
          <EuiFlexItem grow={false}>
            <EuiFormRow display="center">{extra}</EuiFormRow>
          </EuiFlexItem>
        )}
      </EuiFlexGroup>
      {isHelpOpen && (
        <SyntaxHelp config={schema} fields={fields} examples={examples} onClose={() => setIsHelpOpen(false)} triggerRef={helpButtonRef} />
      )}
    </>
  );
}

/** The noun of the count line: the singular for 1, else the plural after "von" (TB-2). */
export function countNoun(texts: SearchTexts, total: number): string {
  return total === 1 ? texts.singular : texts.pluralDative ?? texts.plural;
}

export interface TableCountProps<T> {
  /** The state of `useTableSearch`. */
  search: TableSearch<T>;
  /** The number of rows that the table shows. The default is the number of `search.matches`. */
  shown?: number;
}

/**
 * The count line of a table without pages: "5 von 14 Kategorien" (TB-2). During an error of the
 * search, it adds "Ergebnis der letzten gültigen Suche" (FL-9). It does not announce the error:
 * render `<EuiScreenReaderLive>{search.queryError ?? ''}</EuiScreenReaderLive>` once, outside of
 * each conditional wrapper, so that it is present from the first render (utilities/accessibility/).
 */
export function TableCount<T>({ search, shown }: TableCountProps<T>) {
  // The rows that a filter hides at first do not count (`ListFilter.hiddenValues`).
  const total = search.listed.length;
  const count = shown ?? search.matches.length;
  const text = `${formatCount(count)} von ${formatCount(total)} ${countNoun(search.schema.texts, total)}`;
  return (
    <EuiText size="s" color="subdued">
      <p>{search.queryError ? `${text}, ${LAST_VALID_NOTE}` : text}</p>
    </EuiText>
  );
}
