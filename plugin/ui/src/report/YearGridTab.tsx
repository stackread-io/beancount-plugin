// The content of the tabs "Ausgaben" and "Einnahmen" of the page "Bericht": a button group that
// selects the values of the table, and MonthGrid (PT-13) with the categories and the months.
// EUI pages (read December 2026, CR-15, IM-1): components/navigation/buttons/group/ (children API
// of EUI 124.0.0: `variant="selection"`, `type="single"`, `legend`, one EuiButton child with an id
// that is unique on the page for each view, `idSelected`, `onChange(id)`; no deprecated `options`,
// `color` or `name`); see src/grid/MonthGrid.tsx for the grid.
// Rules: PG-3 (the selected view and the search text are in the hash, so a reload shows the same
// view and search), TB-13 (the grid has the search toolbar; the button group is at its left), IM-1
// (a legend for the button group), V-11 and the glossary (the labels of the views).
import { useMemo } from 'react';
import { EuiButton, EuiButtonGroup } from '@elastic/eui';
import { MonthGrid } from '../grid/MonthGrid';
import type { CategoryRow } from './model';
import { GRID_SEARCH_TEXTS, gridViews, monthGridConfig, type GridView } from './monthGrid';
import type { Book, CategoryKind } from './types';

export interface YearGridTabProps {
  book: Book;
  kind: CategoryKind;
  /** The rows of the kind (`categoryRows()`). */
  rows: CategoryRow[];
  view: GridView;
  /** Called when the user selects a view. The page puts the view into the hash. */
  onSelectView: (view: GridView) => void;
  /**
   * The search text of the grid, when the page keeps it in the hash after "q=" (PG-3). Give it
   * together with `onQueryChange`. Without it, the grid keeps the search text itself.
   */
  query?: string;
  onQueryChange?: (query: string) => void;
  /** The heading level of the empty state (PG-21). Default: 2, the first heading in a tab (PG-20). */
  emptyTitleLevel?: 2 | 3 | 4;
}

export function YearGridTab({ book, kind, rows, view, onSelectView, query, onQueryChange, emptyTitleLevel }: YearGridTabProps) {
  // Each button needs an id that is unique on the page: the id goes into the DOM, and the catalog
  // shows two grids.
  const prefix = `reportGridView-${kind}-`;
  const config = useMemo(() => monthGridConfig(book, kind, rows, view), [book, kind, rows, view]);
  return (
    <MonthGrid
      config={config}
      search={{ ...GRID_SEARCH_TEXTS, query, onQueryChange }}
      emptyTitleLevel={emptyTitleLevel}
      controls={
        <EuiButtonGroup
          legend="Werte der Tabelle"
          variant="selection"
          type="single"
          idSelected={`${prefix}${view}`}
          onChange={(id) => onSelectView(id.slice(prefix.length) as GridView)}
        >
          {gridViews(kind).map((item) => (
            <EuiButton key={item.id} id={`${prefix}${item.id}`}>
              {item.label}
            </EuiButton>
          ))}
        </EuiButtonGroup>
      }
    />
  );
}
