// The content of the tabs "Ausgaben" and "Einnahmen" of the page "Bericht": a button group that
// selects the values of the table, and MonthGrid (PT-13) with the categories and the months.
// EUI pages (read December 2026, CR-15, IM-1): components/navigation/buttons/group/ (options API
// with `legend`, `options` with a unique `id` each, `idSelected`, `onChange`; no `color`); see
// src/grid/MonthGrid.tsx for the grid.
// Rules: PG-3 (the selected view is in the hash, so a reload shows the same view), IM-1 (a legend
// for the button group), V-11 and the glossary (the labels of the views).
import { useMemo } from 'react';
import { EuiButtonGroup } from '@elastic/eui';
import { MonthGrid } from '../grid/MonthGrid';
import type { CategoryRow } from './model';
import { gridViews, monthGridConfig, type GridView } from './monthGrid';
import type { Book, CategoryKind } from './types';


export interface YearGridTabProps {
  book: Book;
  kind: CategoryKind;
  /** The rows of the kind (`categoryRows()`). */
  rows: CategoryRow[];
  view: GridView;
  /** Called when the user selects a view. The page puts the view into the hash. */
  onSelectView: (view: GridView) => void;
  /** The heading level of the empty state (PG-21). Default: 2, the first heading in a tab (PG-20). */
  emptyTitleLevel?: 2 | 3 | 4;
}

export function YearGridTab({ book, kind, rows, view, onSelectView, emptyTitleLevel }: YearGridTabProps) {
  // Each option needs an id that is unique on the page: the catalog shows two grids.
  const prefix = `reportGridView-${kind}-`;
  const config = useMemo(() => monthGridConfig(book, kind, rows, view), [book, kind, rows, view]);
  return (
    <MonthGrid
      config={config}
      emptyTitleLevel={emptyTitleLevel}
      controls={
        <EuiButtonGroup
          legend="Werte der Tabelle"
          options={gridViews(kind).map((item) => ({ id: `${prefix}${item.id}`, label: item.label }))}
          idSelected={`${prefix}${view}`}
          onChange={(id) => onSelectView(id.slice(prefix.length) as GridView)}
        />
      }
    />
  );
}
