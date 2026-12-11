import { describe, expect, it } from 'vitest';
import { fireEvent, screen, within } from '@testing-library/react';
import { NBSP } from '../format';
import { stubChartSize } from '../test/chartSize';
import { renderWithEui } from '../test/renderWithEui';
import { GroupedTrendTable, newestEntries, type GroupedTrendConfig, type TrendEntry, type TrendGroup } from './GroupedTrendTable';

stubChartSize(128, 32);

const config: GroupedTrendConfig = {
  title: 'Ausgaben nach Empfänger',
  valueType: 'amount',
  columnNames: { group: 'Empfänger', value: 'Betrag', trend: 'Verlauf', change: 'Änderung' },
  entryColumnNames: { date: 'Datum', payee: 'Empfänger', amount: 'Betrag' },
  trendLabel: (group) => `Verlauf der Ausgaben bei ${group.name}`,
  trendDescription: (group) => `Höchster Monat ${Math.max(...group.trend)} €.`,
  texts: {
    singular: 'Empfänger',
    plural: 'Empfänger',
    searchPlaceholder: 'Empfänger durchsuchen',
    firstUse: { title: 'Noch keine Ausgaben', body: 'Nach dem Import stehen die Ausgaben hier.' },
    noResults: { title: 'Keine Empfänger gefunden', body: 'Kein Empfänger passt zur Suche.' },
  },
};

function entries(name: string, count: number): TrendEntry[] {
  return Array.from({ length: count }, (_, index) => ({
    id: `${name}-${index + 1}`,
    date: `2026-${String(index + 1).padStart(2, '0')}-15`,
    payee: name,
    amount: 10 + index,
  }));
}

function group(id: string, name: string, value: number, change: number | null, entryCount = 3): TrendGroup {
  return { id, name, value, trend: [1, 2, 3, 4], change, entries: entries(name, entryCount) };
}

const groups: TrendGroup[] = [
  group('a', 'Bäckerei', 520.5, 10),
  group('b', 'Hausverwaltung', 10680, -12),
  group('c', 'Elektromarkt', 838, null, 8),
  group('d', 'Stadtwerke', 1373, 0),
];

/** The data rows of the main table, without the rows of an expanded row. */
function groupRows(): HTMLElement[] {
  // The first table is the main table; an expanded row holds a table of entries.
  const table = screen.getAllByRole('table')[0];
  return within(table)
    .getAllByRole('row')
    .slice(1)
    .filter((row) => row.closest('table') === table && !row.querySelector('table'));
}

/** The text of an element without the invisible copy markers of EuiBasicTable. */
const textOf = (element: Element) => (element.textContent ?? '').replace(/[↦↵✄𐘗]/gu, '');

describe('GroupedTrendTable (PT-7)', () => {
  it('shows the columns "Empfänger", "Betrag", "Verlauf", "Änderung" (L-3)', () => {
    renderWithEui(<GroupedTrendTable config={config} groups={groups} />);
    for (const name of ['Empfänger', 'Betrag', 'Verlauf', 'Änderung']) {
      expect(screen.getByRole('columnheader', { name: new RegExp(`^${name}`) })).toBeInTheDocument();
    }
  });

  it('sorts the groups by value, the largest first (PG-9, C-7)', () => {
    renderWithEui(<GroupedTrendTable config={config} groups={groups} />);
    const names = groupRows().map((row) => textOf(within(row).getAllByRole('cell')[0]));
    expect(names).toEqual(['Hausverwaltung', 'Stadtwerke', 'Elektromarkt', 'Bäckerei']);
    expect(textOf(groupRows()[0])).toContain(`10.680,00${NBSP}€`);
  });

  it('shows the change with sign and text, and "Neu" for a new group (F-4)', () => {
    renderWithEui(<GroupedTrendTable config={config} groups={groups} />);
    const [hausverwaltung, stadtwerke, elektromarkt, baeckerei] = groupRows();
    expect(textOf(hausverwaltung)).toContain(`−12${NBSP}%`);
    expect(textOf(stadtwerke)).toContain(`±0${NBSP}%`);
    expect(textOf(elektromarkt)).toContain('Neu');
    expect(textOf(baeckerei)).toContain(`+10${NBSP}%`);
  });

  it('uses the count line and the pagination of ListTable (TB-2, TB-7)', () => {
    const many = Array.from({ length: 30 }, (_, index) => group(`g${index}`, `Empfänger ${index + 1}`, index, 5));
    renderWithEui(<GroupedTrendTable config={config} groups={many} />);
    expect(screen.getByText('1–25 von 30 Empfänger')).toBeInTheDocument();
    expect(groupRows()).toHaveLength(25);
    fireEvent.click(screen.getByRole('link', { name: 'Nächste Seite' }));
    expect(screen.getByText('26–30 von 30 Empfänger')).toBeInTheDocument();
  });

  it('gives each sparkline an accessible name (D-31)', () => {
    const { container } = renderWithEui(<GroupedTrendTable config={config} groups={groups} />);
    const figures = [...container.querySelectorAll('figure[aria-labelledby]')];
    expect(figures).toHaveLength(groups.length);
    expect(figures.map((figure) => figure.getAttribute('aria-labelledby')).every(Boolean)).toBe(true);
    expect(figures[0]).toHaveAccessibleName('Verlauf der Ausgaben bei Hausverwaltung');
    expect(figures[0]).toHaveAccessibleDescription('Höchster Monat 4 €.');
  });

  it('expands a row with the newest 5 entries and collapses it again', () => {
    renderWithEui(<GroupedTrendTable config={config} groups={groups} />);
    const elektromarkt = groupRows()[2];
    fireEvent.click(within(elektromarkt).getByRole('button', { name: 'Zeile aufklappen' }));

    const collapse = within(elektromarkt).getByRole('button', { name: 'Zeile zuklappen' });
    expect(collapse).toHaveAttribute('aria-expanded', 'true');
    const entryTable = screen.getAllByRole('table')[1];
    const rows = within(entryTable).getAllByRole('row').slice(1);
    expect(rows).toHaveLength(5);
    // The newest first: 15.08.2026, with date, payee and amount through format.ts.
    expect(textOf(rows[0])).toContain('15.08.2026');
    expect(textOf(rows[0])).toContain('Elektromarkt');
    expect(textOf(rows[0])).toContain(`17,00${NBSP}€`);
    expect(textOf(rows[4])).toContain('15.04.2026');

    // A second row expands at the same time.
    fireEvent.click(within(groupRows()[0]).getByRole('button', { name: 'Zeile aufklappen' }));
    expect(screen.getAllByRole('table')).toHaveLength(3);

    fireEvent.click(collapse);
    expect(screen.getAllByRole('table')).toHaveLength(2);
  });

  it('shows the empty state when no group has data (ST-1)', () => {
    renderWithEui(<GroupedTrendTable config={config} groups={[group('x', 'Leer', 0, null, 0)]} />);
    expect(screen.getByRole('heading', { name: 'Noch keine Ausgaben' })).toBeInTheDocument();
    expect(screen.queryByRole('table')).toBeNull();
  });
});

describe('newestEntries', () => {
  it('gives the newest 5 entries, the newest first', () => {
    const result = newestEntries(entries('A', 8).reverse());
    expect(result.map((entry) => entry.date)).toEqual(['2026-08-15', '2026-07-15', '2026-06-15', '2026-05-15', '2026-04-15']);
  });
});
