// The search and the filters of the page "Budget > Übersicht" (PT-16, ADR 0014: V16, V19, V28 to
// V31): the search syntax of spec #81 on the categories of a period, the toggles "Über Budget" and
// "Ohne Budget", the menu "Gruppe", and the search and the collapsed groups in the URL hash. No EUI
// component (IM-1): pure functions; OverviewPage.tsx shows the controls.
// Rules: H-28 (a field has the name of its column, in lowercase, without spaces: `kategorie`,
// `gruppe`, `budget`, `ausgegeben`, `eingenommen`, `übrig`, `unterschiedzumbudget`, `status`),
// P-2 (a word without a field searches the category and the group), FL-9 (each filter writes one
// clause into the search text and removes it again; a typed clause marks its control), V29 (a
// count is text in brackets; no "(0)"), H-34 and the review findings T3 and T6 of the design run
// (a count is the number of rows that the toggle would show; a toggle is pressed only when the
// clause selects its value alone), PG-3 (the search and the collapsed groups are in the hash:
// "…&q=gruppe%3Avariabel&zu=Einnahmen,Variabel"), V-11 (the status text of the badge is the text
// of the toggle and of the search). Ticket #206, V5: a period without budget months has a search
// with only the fields of the columns that show (`NO_BUDGET_SEARCH`): `kategorie`, `gruppe`,
// `ausgegeben`, `eingenommen`.
import { formatCount } from '../format';
import { executeQuery, queryFields, selectedOptions, setFieldValues, type ParsedQuery, type QueryField } from '../list/querySyntax';
import type { ListConfig } from '../list/types';
import { GROUP_ORDER, type BudgetStatus, type Period, type PeriodRow } from './model';
import { BUDGET_STATUS } from './overview';
import { periodQuery } from './period';

/** One category as the search reads it: one field for each column of the two tables (H-28). */
export interface CategoryItem {
  account: string;
  label: string;
  group: string;
  budget: number;
  /** "Ausgegeben": the booked amount of an expense category, `null` for income. */
  spent: number | null;
  /** "Eingenommen": the booked amount of an income category, `null` for expenses. */
  received: number | null;
  /** "Übrig" of an expense category, `null` for income. */
  rest: number | null;
  /** "Unterschied zum Budget" of an income category, `null` for expenses. */
  difference: number | null;
  /** `null` for income: it has no status (V3). */
  status: BudgetStatus | null;
}

export function categoryItems(rows: PeriodRow[]): CategoryItem[] {
  return rows.map((row) => {
    const isExpense = row.kind === 'expense';
    return {
      account: row.account,
      label: row.label,
      group: row.group,
      budget: row.budget,
      spent: isExpense ? row.booked : null,
      received: isExpense ? null : row.booked,
      rest: isExpense ? row.rest : null,
      difference: isExpense ? null : row.rest,
      status: row.status,
    };
  });
}

/**
 * The search configuration of the categories. Only the parts that the search syntax and the
 * syntax reference read: the columns give the fields (`queryFields`), the texts give the title of
 * the reference ("Suchsyntax der Kategorien") and the accessible name of the field (H-18).
 */
export const CATEGORY_SEARCH: ListConfig<CategoryItem> = {
  title: 'Übersicht',
  itemId: 'account',
  texts: {
    singular: 'Kategorie',
    plural: 'Kategorien',
    searchPlaceholder: 'Kategorien durchsuchen',
    firstUse: { title: 'Keine Buchungen in diesem Zeitraum', body: '' },
    noResults: { title: 'Keine Kategorie gefunden', body: 'Die Suche und die Filter lassen keine Kategorie übrig.' },
  },
  columns: [
    { field: 'label', name: 'Kategorie', type: 'text' },
    // The group is the group row of the tables, not a column. It is a field of the search.
    { field: 'group', name: 'Gruppe', type: 'text' },
    { field: 'budget', name: 'Budget', type: 'wholeAmount' },
    { field: 'spent', name: 'Ausgegeben', type: 'wholeAmount' },
    { field: 'received', name: 'Eingenommen', type: 'wholeAmount' },
    { field: 'rest', name: 'Übrig', type: 'wholeAmount' },
    { field: 'difference', name: 'Unterschied zum Budget', type: 'signedAmount' },
    { field: 'status', name: 'Status', type: 'status' },
  ],
  searchFields: ['label', 'group'],
  status: { field: 'status', display: 'badge', values: BUDGET_STATUS },
};

export const CATEGORY_FIELDS: Array<QueryField<CategoryItem>> = queryFields(CATEGORY_SEARCH);

/** The fields of the columns of a period without budget months (V5): no budget, no status. */
const NO_BUDGET_COLUMNS = new Set<keyof CategoryItem>(['label', 'group', 'spent', 'received']);

/** The search configuration of a period without budget months (V5): only the fields that show. */
export const NO_BUDGET_SEARCH: ListConfig<CategoryItem> = {
  ...CATEGORY_SEARCH,
  columns: CATEGORY_SEARCH.columns.filter((column) => NO_BUDGET_COLUMNS.has(column.field as keyof CategoryItem)),
  status: undefined,
};

export const NO_BUDGET_FIELDS: Array<QueryField<CategoryItem>> = queryFields(NO_BUDGET_SEARCH);

/** The search configuration and its fields for a period with or without budget months. */
export function categorySearch(withBudget: boolean): {
  config: ListConfig<CategoryItem>;
  fields: Array<QueryField<CategoryItem>>;
} {
  return withBudget
    ? { config: CATEGORY_SEARCH, fields: CATEGORY_FIELDS }
    : { config: NO_BUDGET_SEARCH, fields: NO_BUDGET_FIELDS };
}
const STATUS_FIELD = CATEGORY_FIELDS.find((field) => field.field === 'status')!;
const GROUP_FIELD = CATEGORY_FIELDS.find((field) => field.field === 'group')!;
/** The texts of all status values, so that a filter clause finds only its value. */
const STATUS_LABELS = Object.values(BUDGET_STATUS).map((value) => value.label);

/** The statuses of the toggles, in their order in the filter group (V16, V30). */
export const STATUS_TOGGLES: readonly BudgetStatus[] = ['over', 'none'];

/** The label of a toggle: "Über Budget (5)", without "(0)" (V29). */
export function toggleLabel(status: BudgetStatus, count: number): string {
  const label = BUDGET_STATUS[status].label;
  return count > 0 ? `${label} (${formatCount(count)})` : label;
}

/** The statuses of the toggles that the search text selects alone (review T6). */
export function pressedStatuses(text: string): BudgetStatus[] {
  const selected = selectedOptions(text, CATEGORY_FIELDS, STATUS_FIELD, STATUS_LABELS);
  return STATUS_TOGGLES.filter((status) => selected.includes(BUDGET_STATUS[status].label));
}

/**
 * The search text after a click on a toggle: it adds the value of the toggle to the `status`
 * clause, or removes it. The two toggles combine: `status:("über budget" ODER "ohne budget")`.
 */
export function toggleStatus(text: string, status: BudgetStatus): string {
  const pressed = pressedStatuses(text);
  const next = pressed.includes(status) ? pressed.filter((value) => value !== status) : [...pressed, status];
  const labels = next.map((value) => BUDGET_STATUS[value].label);
  return setFieldValues(text, CATEGORY_FIELDS, STATUS_FIELD, labels, STATUS_LABELS);
}

/** The search text without the `status` clause of the toggles. The other text stays. */
export function withoutStatus(text: string): string {
  return setFieldValues(text, CATEGORY_FIELDS, STATUS_FIELD, [], STATUS_LABELS);
}

/** The groups of the menu "Gruppe" that the search text selects alone: `gruppe:variabel` marks "Variabel". */
export function selectedGroups(text: string, groups: string[]): string[] {
  return selectedOptions(text, CATEGORY_FIELDS, GROUP_FIELD, groups);
}

/** The search text with the `gruppe` clause of the menu: `gruppe:(fixkosten ODER variabel)`. */
export function setGroups(text: string, selected: string[], groups: string[]): string {
  return setFieldValues(text, CATEGORY_FIELDS, GROUP_FIELD, selected, groups);
}

/** The accounts of the items that the query finds. Without a query: each item. */
export function matchingAccounts(
  query: ParsedQuery | null,
  items: CategoryItem[],
  fields: Array<QueryField<CategoryItem>> = CATEGORY_FIELDS,
): Set<string> {
  const found = query ? executeQuery(query, items, fields, CATEGORY_SEARCH.searchFields) : items;
  return new Set(found.map((item) => item.account));
}

/**
 * The count of each toggle: the rows of its status in the result of the search without the
 * `status` clause (review T3). So the count is the number of rows that the toggle would show.
 * `query` is the parsed text of `withoutStatus`.
 */
export function toggleCounts(query: ParsedQuery | null, items: CategoryItem[]): Record<BudgetStatus, number> {
  const found = matchingAccounts(query, items);
  const counts: Record<BudgetStatus, number> = { in: 0, over: 0, none: 0 };
  for (const item of items) {
    if (item.status !== null && found.has(item.account)) counts[item.status] += 1;
  }
  return counts;
}

// ---- The hash (PG-3) ----

/** The parameter of the search text in the hash, as on a list page (spec #81). */
export const SEARCH_PARAM = 'q';
/** The parameter of the collapsed groups: "zu=Einnahmen,Variabel". */
export const COLLAPSED_PARAM = 'zu';

export interface ViewState {
  query: string;
  /** The names of the collapsed groups. */
  collapsed: ReadonlySet<string>;
}

const paramsOf = (query: string | undefined) => new URLSearchParams((query ?? '').replace(/^\?/, ''));

/** The search text and the collapsed groups of the query of a hash. A name that is no group is left out. */
export function parseViewState(query: string | undefined): ViewState {
  const params = paramsOf(query);
  const names = (params.get(COLLAPSED_PARAM) ?? '').split(',');
  return {
    query: params.get(SEARCH_PARAM) ?? '',
    collapsed: new Set(GROUP_ORDER.filter((group) => names.includes(group))),
  };
}

/**
 * The query of a hash with the search text and the collapsed groups. Each other parameter of
 * `base` stays, for example the period "von" and "bis". An empty search and no collapsed group
 * leave out their parameter. The result is "" or starts with "?".
 */
export function viewQuery({ query, collapsed }: ViewState, base?: string): string {
  const params = paramsOf(base);
  if (query.trim() === '') params.delete(SEARCH_PARAM);
  else params.set(SEARCH_PARAM, query);
  const groups = GROUP_ORDER.filter((group) => collapsed.has(group));
  if (groups.length === 0) params.delete(COLLAPSED_PARAM);
  else params.set(COLLAPSED_PARAM, groups.join(','));
  const text = readable(params.toString());
  return text === '' ? '' : `?${text}`;
}

/** The query of a hash with a new period, the search text and the collapsed groups (PG-3). */
export function periodViewQuery(period: Period, view: ViewState, base?: string): string {
  return readable(periodQuery(period, viewQuery(view, base)));
}

/** A comma is allowed in the query of a URL: "zu=Einnahmen,Variabel" stays readable. */
function readable(query: string): string {
  return query.replace(/%2C/g, ',');
}
