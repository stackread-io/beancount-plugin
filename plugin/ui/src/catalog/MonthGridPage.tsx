// Catalog page "Monatsraster": two configurations of MonthGrid (PT-13) with the demo household:
// the expenses with group rows and the income without a group row. Each grid has the search
// toolbar (TB-13); the catalog keeps the search text in the grid, not in the hash.
// EUI pages (read December 2026, CR-15, IM-1): components/templates/page-template/,
// components/layout/page-header/, components/containers/panel/, components/display/title/; see
// src/grid/MonthGrid.tsx for the grid and src/report/YearGridTab.tsx for the button group.
// Rules: PG-1 (title and a description of one sentence), B-6 (each grid in its own panel), PG-13
// (all rows, count line, group rows, footer), L-3 (sentence case). No real book data (AGENTS.md).
import { useMemo, useState } from 'react';
import { EuiPageTemplate, EuiPanel, EuiSpacer, EuiTitle } from '@elastic/eui';
import { demoHousehold } from '../demo/haushalt';
import { categoryRows } from '../report/model';
import type { GridView } from '../report/monthGrid';
import type { CategoryKind } from '../report/types';
import { YearGridTab } from '../report/YearGridTab';

export const MONTH_GRID_HASH = '#monatsraster';

const SECTIONS: Array<{ kind: CategoryKind; title: string }> = [
  { kind: 'expense', title: 'Ausgaben mit Gruppen' },
  { kind: 'income', title: 'Einnahmen ohne Gruppenzeile' },
];

export function MonthGridPage(_: { subPath?: string }) {
  const book = useMemo(() => demoHousehold(), []);
  const [views, setViews] = useState<Record<CategoryKind, GridView>>({ expense: 'booked', income: 'booked' });
  return (
    <>
      <EuiPageTemplate.Header
        pageTitle="Monatsraster"
        description="Kategorien und Monate eines Jahres mit Suche, Gruppen, Summen und Jahresspalten, mit Testdaten eines Haushalts."
      />
      <EuiPageTemplate.Section>
        {SECTIONS.map(({ kind, title }, index) => (
          <div key={kind}>
            {index > 0 && <EuiSpacer size="l" />}
            <EuiPanel hasBorder>
              <EuiTitle size="xs">
                <h2>{title}</h2>
              </EuiTitle>
              <EuiSpacer size="m" />
              <YearGridTab
                book={book}
                kind={kind}
                rows={categoryRows(book, kind)}
                view={views[kind]}
                emptyTitleLevel={3}
                onSelectView={(view) => setViews((current) => ({ ...current, [kind]: view }))}
              />
            </EuiPanel>
          </div>
        ))}
      </EuiPageTemplate.Section>
    </>
  );
}
