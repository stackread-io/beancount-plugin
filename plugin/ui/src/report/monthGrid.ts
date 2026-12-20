// The MonthGrid configuration (PT-13) of the tabs "Ausgaben" and "Einnahmen": one row for each
// category, the 12 months and 4 year columns. EUI pages (CR-15, IM-1): none here; see
// src/grid/MonthGrid.tsx.
// Rules: PG-3 (the view of the button group is in the hash), PG-9 and C-7 (categories by the
// amount of the year, the largest first), PG-13 (group rows, footer, count line), F-4 and F-5
// (signed whole euros for a difference), F-10 (periods in full), H-25 to H-27 and BU-11 (one
// definition list with the 4 terms), CR-4 and A-2 (texts of the icons and of the running month),
// ST-1 and ST-2 (empty state: the action is only in the chat; "No results" of the search), H-18
// (the name of the search field), H-28
// (short field names of the long year columns), V-11 and the glossary (Ausgegeben,
// Eingenommen, Budget, Erwartet bis Jahresende, Unterschied zum Budget, Notiz, Kategorie).
import { formatMonth } from '../format';
import type { MonthGridCell, MonthGridConfig, MonthGridGroup, MonthGridRow } from '../grid/MonthGrid';
import { runningMonth, type CategoryRow, type MonthCell } from './model';
import type { Book, CategoryGroup, CategoryKind } from './types';

/** The values of the month cells. `booked`: "Ausgegeben" or "Eingenommen". */
export type GridView = 'booked' | 'budget' | 'difference';

/** The UI words of the two kinds (glossary, target group "Private"). */
const WORDS = {
  expense: { measure: 'Ausgaben', booked: 'Ausgegeben', bookedPath: 'ausgegeben' },
  income: { measure: 'Einnahmen', booked: 'Eingenommen', bookedPath: 'eingenommen' },
} as const;

export const BUDGET_LABEL = 'Budget';
export const DIFFERENCE_LABEL = 'Unterschied';
export const EXPECTED_YEAR_END_LABEL = 'Erwartet bis Jahresende';
export const DIFFERENCE_TO_BUDGET_LABEL = 'Unterschied zum Budget';

/** The texts of the search of the grid (TB-13, H-18, ST-2). */
export const GRID_SEARCH_TEXTS = {
  label: 'Kategorien durchsuchen',
  noResults: { title: 'Keine Kategorie gefunden', body: 'Keine Kategorie passt zur Suche.' },
} as const;

/** The views in the order of the button group, with the label and the part of the hash. */
export function gridViews(kind: CategoryKind): Array<{ id: GridView; label: string; path: string }> {
  return [
    { id: 'booked', label: WORDS[kind].booked, path: WORDS[kind].bookedPath },
    { id: 'budget', label: BUDGET_LABEL, path: 'budget' },
    { id: 'difference', label: DIFFERENCE_LABEL, path: 'unterschied' },
  ];
}

/** "unterschied" → `difference`. An unknown or a missing part gives `booked`. */
export function parseGridView(path?: string): GridView {
  if (path === 'budget') return 'budget';
  if (path === 'unterschied') return 'difference';
  return 'booked';
}

/** The part of the hash of a view. The view `booked` is the default and has no part (PG-3). */
export function gridViewPath(kind: CategoryKind, view: GridView): string | undefined {
  return view === 'booked' ? undefined : gridViews(kind).find((item) => item.id === view)!.path;
}

/** The groups of the expenses in their order (plan of spec #73, section 3). */
const EXPENSE_GROUPS: CategoryGroup[] = ['Fixkosten', 'Variabel', 'Sparen und Kredit'];

/** PG-9, C-7: the largest booked amount of the year first, then the largest budget, then the name. */
function byYearAmount(a: CategoryRow, b: CategoryRow): number {
  return b.spent - a.spent || b.budget - a.budget || a.category.label.localeCompare(b.category.label, 'de');
}

const key = (account: string, month: number): string => `${account}|${month}`;

/**
 * The configuration of the grid of one tab. `rows` are the rows of the kind (`categoryRows()`).
 * A future month has no value in the views `booked` and `difference`. The arrow "Über Budget" is
 * on a month of an expense category in the view `booked`, when the booked amount in whole euros
 * is larger than the budget and the tab has a budget. A note shows in the views `booked` and
 * `difference`.
 */
export function monthGridConfig(book: Book, kind: CategoryKind, rows: CategoryRow[], view: GridView): MonthGridConfig {
  const words = WORDS[kind];
  const running = runningMonth(book);
  const withBudget = rows.some((row) => row.budget > 0);
  const notes = new Map(book.notes.map((note) => [key(note.account, note.month), note.text]));

  const monthCell = (row: CategoryRow, cell: MonthCell): MonthGridCell => {
    if (view === 'budget') return { value: cell.budget };
    if (cell.state === 'future') return { value: null };
    const note = notes.get(key(row.category.account, cell.month));
    if (view === 'difference') return { value: cell.difference, note };
    const overBudget = kind === 'expense' && withBudget && Math.round(cell.spent) > Math.round(cell.budget);
    return { value: cell.spent, note, overBudget };
  };
  const gridRow = (row: CategoryRow): MonthGridRow => ({
    id: row.category.account,
    name: row.category.label,
    months: row.months.map((cell) => monthCell(row, cell)),
    years: [row.spent, row.budget, row.expectedYearEnd, row.difference],
  });

  const sorted = [...rows].sort(byYearAmount);
  let groups: MonthGridGroup[];
  if (kind === 'income') {
    // The income has one group, so it has no group row.
    groups = [{ id: 'income', rows: sorted.map(gridRow) }];
  } else {
    const names = [...EXPENSE_GROUPS, ...sorted.map((row) => row.category.group)].filter(
      (name, index, all) => all.indexOf(name) === index,
    );
    groups = names
      .map((name) => ({
        id: name,
        name,
        rows: sorted.filter((row) => row.category.group === name).map(gridRow),
      }))
      .filter((group) => group.rows.length > 0);
  }

  const viewLabel = gridViews(kind).find((item) => item.id === view)!.label;
  return {
    title: `${words.measure} ${book.year} je Kategorie und Monat in €: ${viewLabel}`,
    rowColumnName: 'Kategorie',
    year: book.year,
    runningMonth: running,
    monthFormat: view === 'difference' ? 'signed' : 'amount',
    yearColumns: [
      { id: 'booked', name: words.booked, format: 'amount' },
      { id: 'budget', name: BUDGET_LABEL, format: 'amount' },
      // Short field names of the long titles in the search syntax (H-28, spec #247 Q11).
      { id: 'expected', name: EXPECTED_YEAR_END_LABEL, format: 'amount', searchName: 'erwartet' },
      { id: 'difference', name: DIFFERENCE_TO_BUDGET_LABEL, format: 'signed', searchName: 'unterschied' },
    ],
    groups,
    texts: {
      count: { one: 'Kategorie', other: 'Kategorien' },
      sum: 'Summe',
      overBudget: 'Über Budget',
      withNote: 'Mit Notiz',
      runningMonth: 'laufender Monat',
      explanation:
        running === null
          ? undefined
          : `${formatMonth(`${book.year}-${String(running).padStart(2, '0')}`)} ist der laufende Monat. Seine Spalte hat einen grauen Hintergrund.`,
      terms: {
        // PROTOTYPE of spec #450: the one text of the link (V-11).
        label: 'Begriffe anzeigen',
        items: [
          { term: words.booked, definition: `Die gebuchten ${words.measure} bis heute.` },
          { term: BUDGET_LABEL, definition: 'Der Betrag für das ganze Jahr.' },
          {
            term: EXPECTED_YEAR_END_LABEL,
            definition: `${words.booked} in den vergangenen Monaten, im laufenden Monat der größere Betrag aus ${words.booked} und ${BUDGET_LABEL}, in den restlichen Monaten das ${BUDGET_LABEL}.`,
          },
          { term: DIFFERENCE_TO_BUDGET_LABEL, definition: `${EXPECTED_YEAR_END_LABEL} minus ${BUDGET_LABEL}.` },
        ],
      },
      empty: {
        title: 'Noch keine Kategorien',
        body: 'Lege im Chat ein Budget an oder importiere einen Kontoauszug. Dann zeigt die Tabelle deine Kategorien.',
      },
    },
  };
}
