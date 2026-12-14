// The content of the page "Budget > Übersicht" (PT-16, ADR 0014): the UI texts and the two
// `GroupedPeriodTable` configurations. No EUI component (IM-1): a typed configuration.
// Rules: CR-1, L-3 and V-11 (German (Austria), sentence case, the terms of the glossary for the
// target group "Private": "Budget", "Ausgegeben", "Eingenommen", "Übrig", "Unterschied zum
// Budget", "Ohne Budget"), F-3 (income and expenses have their own column titles; amounts are
// positive), F-4 with its exception R9 ("Übrig" has no "+"; "Unterschied zum Budget" has a sign),
// F-7 (a no-break space between a number and its unit), F-10 (the period as "Jänner–Dezember
// 2026"), PG-11, CR-4, E-20 and HS-3 (a status with a text; "Über Budget" has the warning level,
// an icon and a tooltip that tells the next step; a group row shows the count), H-5 (a tooltip has
// fewer than 40 words), H-25 to H-27 (one list of terms), TB-2 and PG-13 (the count line), L-11.
// The states of ticket #206: V5 and V20 (a period without budget months shows only the booked
// amounts; the terms list only the columns that show, H-26), F-11 (the text line names the budget
// months when the status uses fewer months than the page), Q16 and ST-2 (the callout of old data,
// without a button), F-7 (a no-break space between the count and "Tagen").
import { formatCount, formatMonth, formatMonthRange, NBSP } from '../format';
import type { MonthGridTerm } from '../grid/MonthGrid';
import type { StatusValue } from '../list/types';
import type { GroupedPeriodTableConfig, PeriodTableGroup } from './GroupedPeriodTable';
import { monthRuns, periodGroups, sumRows, type BudgetStatus, type IsoMonth, type Period, type PeriodGroup, type PeriodRow } from './model';

/** The title of the page. It is also the label of its link in the side menu (V-11). */
export const OVERVIEW_TITLE = 'Übersicht';
export const OVERVIEW_HASH = '#budget/uebersicht';

/** The status of an expense category (V15, V30). The text of each value is plan.md, section 4. */
export const BUDGET_STATUS: Record<BudgetStatus, StatusValue> = {
  in: { label: 'Im Budget', severity: 'good' },
  over: {
    label: 'Über Budget',
    severity: 'warning',
    icon: 'warning',
    tooltip:
      'Über Budget. Frag im Chat nach den Buchungen dieser Kategorie, oder pass das Budget in einem neuen Plan an.',
  },
  none: { label: 'Ohne Budget', severity: 'unknown' },
};

/** The link and the title of the popover with the terms (H-26). */
export const TERMS_LABEL = 'Begriffe anzeigen';

/** The terms of the columns of both tables (H-27). */
export const OVERVIEW_TERMS: MonthGridTerm[] = [
  {
    term: 'Budget',
    definition:
      'Der Betrag, den das Haushaltsbuch für die Kategorie im Zeitraum vorsieht. Der laufende Monat zählt mit seinem ganzen Budget.',
  },
  { term: 'Ausgegeben', definition: 'Die Summe der gebuchten Ausgaben der Kategorie im Zeitraum.' },
  {
    term: 'Übrig',
    definition:
      'Budget minus Ausgegeben. Ein Wert mit „−“ heißt: Die Kategorie ist über dem Budget oder hat kein Budget.',
  },
  { term: 'Eingenommen', definition: 'Die Summe der gebuchten Einnahmen der Kategorie im Zeitraum.' },
  {
    term: 'Unterschied zum Budget',
    definition: 'Eingenommen minus Budget. Ein Wert mit „+“ heißt: mehr als im Budget.',
  },
];

/** The terms that show: without budget months only "Ausgegeben" and "Eingenommen" (V5, H-26). */
export function overviewTerms(withBudget: boolean): MonthGridTerm[] {
  return withBudget
    ? OVERVIEW_TERMS
    : OVERVIEW_TERMS.filter((item) => item.term === 'Ausgegeben' || item.term === 'Eingenommen');
}

/**
 * The text line under the tables when only some months of the period have budget entries (V20,
 * F-11): "Budget und Status zählen nur die Monate mit Budget: Jänner–Dezember 2027." `null` when
 * each month or no month of the period has budget entries.
 */
export function budgetMonthsText(months: IsoMonth[], periodMonths: number): string | null {
  if (months.length === 0 || months.length === periodMonths) return null;
  return `Budget und Status zählen nur die Monate mit Budget: ${monthRuns(months).map(periodText).join(', ')}.`;
}

/** The title of the callout of old data (Q16): "Letzte Buchung vor 6 Tagen", "vor 1 Tag". */
export function staleDataTitle(days: number): string {
  return days === 1 ? `Letzte Buchung vor 1${NBSP}Tag` : `Letzte Buchung vor ${formatCount(days)}${NBSP}Tagen`;
}

/** The text of the callout of old data (Q16). No button: the import is in the chat (ST-2). */
export const STALE_DATA_TEXT = 'Importiere im Chat einen Kontoauszug, dann sind die Werte aktuell.';

/** "Dezember 2026" for one month, "Jänner–Dezember 2026" for more (F-10). */
export function periodText({ from, to }: Period): string {
  return from === to ? formatMonth(from) : formatMonthRange(from, to);
}

/** The count line: "18 Kategorien in 4 Gruppen" (TB-2, PG-13). */
export function countText(categories: number, groups: number): string {
  return `${formatCount(categories)} ${categories === 1 ? 'Kategorie' : 'Kategorien'} in ${formatCount(groups)} ${
    groups === 1 ? 'Gruppe' : 'Gruppen'
  }`;
}

/** The warning of a group row: the count of its categories over the budget, with a tooltip (E-20). */
function groupWarning(group: PeriodGroup): PeriodTableGroup['warning'] {
  if (group.over === 0) return undefined;
  const over = formatCount(group.over);
  const all = formatCount(group.rows.length);
  return {
    label: `${over} über Budget`,
    tooltip:
      group.rows.length === 1
        ? 'Die Kategorie dieser Gruppe ist über dem Budget.'
        : `${over} von ${all} Kategorien dieser Gruppe ${group.over === 1 ? 'ist' : 'sind'} über dem Budget.`,
  };
}

function tableGroups(groups: PeriodGroup[], withBudget: boolean): PeriodTableGroup[] {
  return groups.map((group) => ({
    id: group.group,
    name: group.group,
    sums: withBudget ? [group.budget, group.booked, group.rest] : [group.booked],
    warning: withBudget ? groupWarning(group) : undefined,
    rows: group.rows.map((row) => ({
      id: row.account,
      name: row.label,
      // F-12: the label in the cell, the account in the tooltip.
      nameTooltip: row.account,
      values: withBudget ? [row.budget, row.booked, row.rest] : [row.booked],
      status: withBudget ? (row.status ?? undefined) : undefined,
    })),
  }));
}

const GROUP_TEXTS: GroupedPeriodTableConfig['texts'] = {
  collapseGroup: (name) => `Gruppe ${name} einklappen`,
  expandGroup: (name) => `Gruppe ${name} ausklappen`,
};

export interface OverviewTables {
  /** The table "Einnahmen". `null` without an income category. */
  income: GroupedPeriodTableConfig | null;
  /** The table of the expense groups with the footer "Summe Ausgaben". `null` without an expense category. */
  expenses: GroupedPeriodTableConfig | null;
  /** The number of group rows of both tables. */
  groupCount: number;
}

/**
 * The two tables of the page for the rows of a period (V3). Both have 3 amount columns and the
 * space of the status column, so that their columns align. Income rows have no status.
 * `withBudget` false (V5: no month of the period has budget entries): both tables have only the
 * booked amount, "Eingenommen" or "Ausgegeben", and no status column.
 */
export function overviewTables(rows: PeriodRow[], period: Period, withBudget = true): OverviewTables {
  const range = periodText(period);
  const income = periodGroups(rows, 'income');
  const expenses = periodGroups(rows, 'expense');
  const expenseSum = sumRows(rows.filter((row) => row.kind === 'expense'));
  return {
    groupCount: income.length + expenses.length,
    income:
      income.length === 0
        ? null
        : {
            title: `Einnahmen nach Kategorie, ${range}`,
            rowColumnName: 'Kategorie',
            columns: withBudget
              ? [
                  { id: 'budget', name: 'Budget', format: 'amount' },
                  { id: 'booked', name: 'Eingenommen', format: 'amount' },
                  { id: 'rest', name: 'Unterschied zum Budget', format: 'signed' },
                ]
              : [{ id: 'booked', name: 'Eingenommen', format: 'amount' }],
            groups: tableGroups(income, withBudget),
            statusColumn: withBudget ? 'space' : 'none',
            texts: GROUP_TEXTS,
          },
    expenses:
      expenses.length === 0
        ? null
        : {
            title: `Ausgaben nach Gruppe und Kategorie, ${range}`,
            rowColumnName: 'Kategorie',
            columns: withBudget
              ? [
                  { id: 'budget', name: 'Budget', format: 'amount' },
                  { id: 'booked', name: 'Ausgegeben', format: 'amount' },
                  // R9: a remaining amount has no "+".
                  { id: 'rest', name: 'Übrig', format: 'amount' },
                ]
              : [{ id: 'booked', name: 'Ausgegeben', format: 'amount' }],
            groups: tableGroups(expenses, withBudget),
            ...(withBudget
              ? { statusColumn: 'show' as const, status: { columnName: 'Status', values: BUDGET_STATUS } }
              : { statusColumn: 'none' as const }),
            footer: {
              name: 'Summe Ausgaben',
              sums: withBudget ? [expenseSum.budget, expenseSum.booked, expenseSum.rest] : [expenseSum.booked],
            },
            texts: GROUP_TEXTS,
          },
  };
}
