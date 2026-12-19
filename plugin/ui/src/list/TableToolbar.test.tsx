// Tests of useTableSearch, TableToolbar and TableCount with a plain SearchSchema, not a ListConfig
// (spec #247, ticket #248): a table without ListTable gets the same toolbar (TB-13).
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { EuiButtonEmpty } from '@elastic/eui';
import { renderWithEui } from '../test/renderWithEui';
import { TableCount, TableToolbar, useTableSearch } from './TableToolbar';
import { QUERY_ERROR_DELAY_MS } from './useQuerySearch';
import { SYNTAX_HELP_BUTTON } from './SyntaxHelp';
import type { SearchSchema } from './types';

interface Row {
  category: string;
  group: string;
  expected: number;
  status: 'over' | 'ok';
}

const rows: Row[] = [
  { category: 'Lebensmittel', group: 'Haushalt', expected: 7400, status: 'over' },
  { category: 'Drogerie', group: 'Haushalt', expected: 600, status: 'ok' },
  { category: 'Treibstoff', group: 'Auto', expected: 1300, status: 'ok' },
];

// A plain schema: no title, no itemId, no firstUse, no noResults. It is not a ListConfig.
const schema: SearchSchema<Row> = {
  texts: { singular: 'Kategorie', plural: 'Kategorien', searchPlaceholder: 'Kategorien durchsuchen' },
  columns: [
    { field: 'category', name: 'Kategorie', type: 'text' },
    { field: 'expected', name: 'Erwartet bis Jahresende', type: 'wholeAmount', searchName: 'erwartet' },
    { field: 'status', name: 'Status', type: 'status' },
  ],
  searchFields: ['category'],
  // A field of a filter without a column: `gruppe` (H-28).
  filters: [
    { field: 'group', label: 'Gruppe' },
    { field: 'status', label: 'Status' },
  ],
  status: {
    field: 'status',
    display: 'badge',
    values: { over: { label: 'Über Budget', severity: 'warning' }, ok: { label: 'Im Budget', severity: 'good' } },
  },
};

function Table({ onChange }: { onChange?: () => void }) {
  const search = useTableSearch({ schema, items: rows, onChange });
  const [hidden, setHidden] = useState<Set<string>>(() => new Set());
  return (
    <>
      <TableToolbar
        search={search}
        controls={<EuiButtonEmpty size="s">Ansicht</EuiButtonEmpty>}
        extra={<EuiButtonEmpty size="s">Begriffe</EuiButtonEmpty>}
        columns={{
          options: [{ key: 'expected', label: 'Erwartet bis Jahresende', visible: !hidden.has('expected') }],
          onChange: setHidden,
        }}
      />
      <TableCount search={search} />
      <ul aria-label="Zeilen">
        {search.matches.map((row) => (
          <li key={row.category}>{row.category}</li>
        ))}
      </ul>
      <p data-testid="hidden">{[...hidden].join(',')}</p>
    </>
  );
}

const searchBox = () => screen.getByRole('searchbox', { name: 'Kategorien durchsuchen' });
const type = (text: string) => fireEvent.change(searchBox(), { target: { value: text } });
const shownRows = () =>
  within(screen.getByRole('list', { name: 'Zeilen' }))
    .queryAllByRole('listitem')
    .map((item) => item.textContent);

afterEach(() => {
  vi.useRealTimers();
});

describe('useTableSearch and TableToolbar with a plain SearchSchema (TB-13)', () => {
  it('shows the toolbar with the controls, the button to the reference and the count line', () => {
    renderWithEui(<Table />);
    expect(searchBox()).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Ansicht' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Begriffe' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: SYNTAX_HELP_BUTTON })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Gruppe/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Spalten auswählen' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Filter zurücksetzen' })).not.toBeInTheDocument();
    expect(screen.getByText('3 von 3 Kategorien')).toBeInTheDocument();
  });

  it('finds the rows of a clause, calls onChange and empties the search with "Filter zurücksetzen"', () => {
    const onChange = vi.fn();
    renderWithEui(<Table onChange={onChange} />);
    type('gruppe:haushalt erwartet>1000');
    expect(shownRows()).toEqual(['Lebensmittel']);
    expect(screen.getByText('1 von 3 Kategorien')).toBeInTheDocument();
    expect(onChange).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: 'Filter zurücksetzen' }));
    expect(searchBox()).toHaveValue('');
    expect(shownRows()).toHaveLength(3);
  });

  it('writes the clause of a filter into the search text (FL-9)', async () => {
    renderWithEui(<Table />);
    fireEvent.click(screen.getByRole('button', { name: /Status/ }));
    await userEvent.click(screen.getByRole('option', { name: /Über Budget/ }));
    expect(searchBox()).toHaveValue('status:"über budget"');
    expect(shownRows()).toEqual(['Lebensmittel']);
  });

  it('shows the error after a pause and keeps the last valid result with the note (E-17, FL-9)', () => {
    vi.useFakeTimers();
    renderWithEui(<Table />);
    type('treib');
    type('erwartet>12x');
    act(() => {
      vi.advanceTimersByTime(QUERY_ERROR_DELAY_MS);
    });
    expect(searchBox()).toHaveAttribute('aria-invalid', 'true');
    expect(shownRows()).toEqual(['Treibstoff']);
    expect(screen.getByText('1 von 3 Kategorien, Ergebnis der letzten gültigen Suche')).toBeInTheDocument();
  });

  it('gives the hidden columns of "Spalten auswählen" to the table', async () => {
    renderWithEui(<Table />);
    fireEvent.click(screen.getByRole('button', { name: 'Spalten auswählen' }));
    await userEvent.click(screen.getByRole('option', { name: /Erwartet bis Jahresende/ }));
    expect(screen.getByTestId('hidden')).toHaveTextContent('expected');
  });

  it('lists the short field name with the full column title in the syntax reference (H-28, Q11)', () => {
    renderWithEui(<Table />);
    fireEvent.click(screen.getByRole('button', { name: SYNTAX_HELP_BUTTON }));
    const reference = screen.getByRole('heading', { name: 'Suchsyntax der Kategorien' }).closest('.euiFlyout') as HTMLElement;
    const names = within(reference).getAllByRole('term').map((term) => term.textContent);
    expect(names).toEqual(expect.arrayContaining(['kategorie', 'erwartet', 'status', 'gruppe']));
    expect(names).not.toContain('erwartetbisjahresende');
    const expected = within(reference).getByText('erwartet').closest('dt')!.nextElementSibling!;
    expect(expected).toHaveTextContent('Spalte „Erwartet bis Jahresende“. Betrag:');
  });
});
