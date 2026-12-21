import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { titleSize } from '../test/headings';
import { renderWithEui } from '../test/renderWithEui';
import { ListTable, QUERY_ERROR_DELAY_MS, listedItems } from './ListTable';
import { PAGE_SIZE_STORAGE_KEY } from './pageSize';
import type { ItemAction, ListConfig } from './types';

interface Item {
  id: string;
  name: string;
  date: string;
  amount: number;
  count: number;
  status: 'ok' | 'check';
  tags: string[];
}

const items: Item[] = Array.from({ length: 45 }, (_, index) => ({
  id: `i-${index + 1}`,
  name: `Eintrag ${String(index + 1).padStart(2, '0')}`,
  date: `2026-11-${String((index % 28) + 1).padStart(2, '0')}`,
  amount: index === 0 ? -1234.5 : index * 10,
  count: index * 100,
  status: index % 3 === 0 ? 'check' : 'ok',
  tags: index === 0 ? ['Dauerauftrag'] : [],
}));

function makeConfig(overrides: Partial<ListConfig<Item>> = {}): ListConfig<Item> {
  return {
    title: 'Einträge',
    itemId: 'id',
    texts: {
      singular: 'Eintrag',
      plural: 'Einträge',
      searchPlaceholder: 'Einträge durchsuchen',
      firstUse: {
        title: 'Noch keine Einträge',
        body: 'Nach dem Import stehen die Einträge hier.',
        action: { label: 'Einträge importieren', onClick: () => undefined },
      },
      noResults: { title: 'Keine Einträge gefunden', body: 'Kein Eintrag passt zur Suche oder zum Filter.' },
    },
    columns: [
      { field: 'name', name: 'Name', type: 'text' },
      { field: 'date', name: 'Datum', type: 'date' },
      { field: 'status', name: 'Status', type: 'status' },
      { field: 'tags', name: 'Schlagwörter', type: 'tags' },
      { field: 'count', name: 'Anzahl', type: 'number' },
      { field: 'amount', name: 'Betrag', type: 'amount' },
    ],
    searchFields: ['name'],
    filters: [{ field: 'status', label: 'Status' }],
    status: {
      field: 'status',
      display: 'health',
      values: { ok: { label: 'Gebucht', severity: 'good' }, check: { label: 'Offen', severity: 'warning' } },
    },
    defaultSort: { field: 'name', direction: 'asc' },
    bulkActions: [{ label: 'Einträge löschen', onClick: () => undefined }],
    ...overrides,
  };
}

const bodyRows = () => screen.getAllByRole('row').filter((row) => within(row).queryAllByRole('columnheader').length === 0);

beforeEach(() => {
  window.localStorage.clear();
});

describe('ListTable pagination (CR-9, TB-7 to TB-10)', () => {
  it('shows 25 rows and the count line by default', () => {
    renderWithEui(<ListTable config={makeConfig()} items={items} />);
    expect(bodyRows()).toHaveLength(25);
    expect(screen.getByText('1–25 von 45 Einträge')).toBeInTheDocument();
  });

  it('offers 10, 25, 50 and 100 rows and saves the selected number', async () => {
    const user = userEvent.setup();
    renderWithEui(<ListTable config={makeConfig()} items={items} />);
    fireEvent.click(screen.getByRole('button', { name: /Zeilen pro Seite/ }));
    const options = await screen.findAllByRole('menuitem');
    expect(options.map((option) => option.textContent)).toEqual(['10 Zeilen', '25 Zeilen', '50 Zeilen', '100 Zeilen']);
    await user.click(screen.getByRole('menuitem', { name: '10 Zeilen' }));
    expect(bodyRows()).toHaveLength(10);
    expect(screen.getByText('1–10 von 45 Einträge')).toBeInTheDocument();
    expect(window.localStorage.getItem(PAGE_SIZE_STORAGE_KEY)).toBe('10');
  });

  it('uses the saved number of rows again', () => {
    window.localStorage.setItem(PAGE_SIZE_STORAGE_KEY, '50');
    renderWithEui(<ListTable config={makeConfig()} items={items} />);
    expect(bodyRows()).toHaveLength(45);
  });

  it('ignores a saved number that is not an option', () => {
    window.localStorage.setItem(PAGE_SIZE_STORAGE_KEY, '7');
    renderWithEui(<ListTable config={makeConfig()} items={items} />);
    expect(bodyRows()).toHaveLength(25);
  });
});

describe('ListTable count line and selection (TB-2 to TB-6)', () => {
  it('shows only the count when no row is selected, and the column control in the toolbar', () => {
    renderWithEui(<ListTable config={makeConfig()} items={items} />);
    const count = screen.getByText('1–25 von 45 Einträge');
    expect(count.closest('p')?.parentElement?.textContent).toBe('1–25 von 45 Einträge');
    expect(screen.queryByRole('button', { name: /ausgewählt/ })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Spalten auswählen' })).toBeInTheDocument();
  });

  it('replaces the count with "2 ausgewählt" and opens the bulk actions', async () => {
    renderWithEui(<ListTable config={makeConfig()} items={items} />);
    fireEvent.click(screen.getByRole('checkbox', { name: 'Zeile 1 auswählen' }));
    fireEvent.click(screen.getByRole('checkbox', { name: 'Zeile 2 auswählen' }));
    expect(screen.queryByText('1–25 von 45 Einträge')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '2 ausgewählt' }));
    expect(await screen.findByRole('menuitem', { name: 'Einträge löschen' })).toBeInTheDocument();
  });

  it('offers "Alle 45 auswählen", then "Alle 45 ausgewählt" and "Auswahl aufheben"', () => {
    renderWithEui(<ListTable config={makeConfig()} items={items} />);
    fireEvent.click(screen.getByRole('checkbox', { name: 'Alle Zeilen dieser Seite auswählen' }));
    expect(screen.getByRole('button', { name: '25 ausgewählt' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Alle 45 auswählen' }));
    expect(screen.getByRole('button', { name: '45 ausgewählt' })).toBeInTheDocument();
    expect(screen.getByText('Alle 45 ausgewählt')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Auswahl aufheben' }));
    expect(screen.getByText('1–25 von 45 Einträge')).toBeInTheDocument();
  });

  it('gives the bulk action the rows of all pages', async () => {
    const onClick = vi.fn((chosen: Item[]) => ({ message: `${chosen.length} Einträge gelöscht` }));
    renderWithEui(<ListTable config={makeConfig({ bulkActions: [{ label: 'Einträge löschen', onClick }] })} items={items} />);
    fireEvent.click(screen.getByRole('checkbox', { name: 'Alle Zeilen dieser Seite auswählen' }));
    fireEvent.click(screen.getByRole('button', { name: 'Alle 45 auswählen' }));
    fireEvent.click(screen.getByRole('button', { name: '45 ausgewählt' }));
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Einträge löschen' }));
    expect(onClick).toHaveBeenCalledTimes(1);
    expect(onClick.mock.calls[0][0]).toHaveLength(45);
    expect(await screen.findByText('45 Einträge gelöscht')).toBeInTheDocument();
  });
});

describe('ListTable columns (PG-4 to PG-7, PG-11, CR-6)', () => {
  it('formats amounts, numbers and dates with src/format.ts and aligns numbers right', () => {
    renderWithEui(<ListTable config={makeConfig()} items={items} />);
    const amount = screen.getByText('−1.234,50 €');
    expect(screen.getByText('01.11.2026', { selector: 'span' })).toBeInTheDocument();
    expect(screen.getAllByText('1.000').length).toBeGreaterThan(0);
    const amountCell = amount.closest('td')!;
    const nameCell = screen.getByText('Eintrag 01').closest('td')!;
    expect(amountCell.innerHTML).toContain('right');
    expect(nameCell.innerHTML).not.toContain('right');
  });

  it('formats whole amounts, differences and months with src/format.ts (F-4, F-5, F-10)', () => {
    interface Row {
      id: string;
      month: string;
      budget: number;
      difference: number;
    }
    const config: ListConfig<Row> = {
      ...(makeConfig() as unknown as ListConfig<Row>),
      columns: [
        { field: 'month', name: 'Monat', type: 'month' },
        { field: 'budget', name: 'Budget', type: 'wholeAmount' },
        { field: 'difference', name: 'Unterschied', type: 'signedAmount' },
      ],
      searchFields: [],
      filters: [],
      status: undefined,
      defaultSort: { field: 'month', direction: 'asc' },
    };
    const rows: Row[] = [
      { id: 'b', month: '2026-10', budget: 1620.4, difference: 371.6 },
      { id: 'a', month: '2026-04', budget: 180, difference: -108 },
    ];
    renderWithEui(<ListTable config={config} items={rows} />);
    // The column sorts by time, not by the name of the month.
    const months = screen.getAllByText(/ 2026$/).map((cell) => cell.textContent);
    expect(months).toEqual(['April 2026', 'Oktober 2026']);
    expect(screen.getByText('1.620 €').closest('td')!.innerHTML).toContain('right');
    expect(screen.getByText('+372 €')).toBeInTheDocument();
    expect(screen.getByText('−108 €')).toBeInTheDocument();
  });

  it('shows an empty cell for an amount without a value', () => {
    const config = makeConfig({
      columns: [
        { field: 'name', name: 'Name', type: 'text' },
        { field: 'rest' as keyof Item & string, name: 'Rest', type: 'amount' },
      ],
    });
    renderWithEui(<ListTable config={config} items={items.map((item) => ({ ...item, rest: null }))} />);
    const cells = within(bodyRows()[0]).getAllByRole('cell');
    expect(cells[cells.length - 1].textContent?.replace(/[↦↵]/g, '')).toBe('');
  });

  it('puts a question-mark icon with a tooltip next to the title of a column with help (PG-5, H-4)', async () => {
    const help = 'Betrag: der gebuchte Betrag der Buchung.';
    const config = makeConfig({
      columns: [
        { field: 'name', name: 'Name', type: 'text' },
        { field: 'amount', name: 'Betrag', type: 'amount', sortable: false, help },
      ],
    });
    renderWithEui(<ListTable config={config} items={items} />);
    const icon = screen.getByRole('button', { name: 'Erklärung zu Betrag' });
    expect(icon.closest('th')).toHaveTextContent('Betrag');
    fireEvent.mouseOver(icon);
    expect(await screen.findByText(help)).toBeInTheDocument();
  });

  it('lets the keyboard reach the help of a column that does not sort: the icon has the name "Erklärung zu <Spaltentitel>" (PG-12, A-2)', async () => {
    const help = 'Betrag: der gebuchte Betrag der Buchung.';
    const config = makeConfig({
      columns: [
        { field: 'name', name: 'Name', type: 'text' },
        { field: 'amount', name: 'Betrag', type: 'amount', sortable: false, help },
      ],
    });
    renderWithEui(<ListTable config={config} items={items} />);
    const icon = screen.getByRole('button', { name: 'Erklärung zu Betrag' });
    expect(icon).toHaveAttribute('tabindex', '0');
    act(() => icon.focus());
    expect(icon).toHaveFocus();
    expect(await screen.findByRole('tooltip')).toHaveTextContent(help);
    await waitFor(() => expect(icon).toHaveAccessibleDescription(help));
  });

  it('lets the keyboard reach the help of a column that sorts: the definition describes the sort button (PG-12)', async () => {
    const help = 'Betrag: der gebuchte Betrag der Buchung.';
    const config = makeConfig({
      columns: [
        { field: 'name', name: 'Name', type: 'text' },
        { field: 'amount', name: 'Betrag', type: 'amount', help },
      ],
    });
    renderWithEui(<ListTable config={config} items={items} />);
    // The icon is in the sort button and has no name of its own: the name of the button is the title.
    expect(screen.queryByRole('button', { name: /Erklärung/ })).not.toBeInTheDocument();
    const button = within(screen.getByRole('columnheader', { name: /Betrag/ })).getByRole('button', { name: 'Betrag' });
    act(() => button.focus());
    expect(button).toHaveFocus();
    expect(await screen.findByRole('tooltip')).toHaveTextContent(help);
    await waitFor(() => expect(button).toHaveAccessibleDescription(help));
  });

  it('gives the help icon its name in a table without a sort: no title is a sort button', () => {
    const help = 'Betrag: der gebuchte Betrag der Buchung.';
    const config = makeConfig({
      defaultSort: undefined,
      columns: [
        { field: 'name', name: 'Name', type: 'text' },
        { field: 'amount', name: 'Betrag', type: 'amount', help },
      ],
    });
    renderWithEui(<ListTable config={config} items={items} />);
    expect(screen.getByRole('button', { name: 'Erklärung zu Betrag' })).toHaveAttribute('tabindex', '0');
  });

  it('shows a status with a tooltip on an element that the keyboard reaches (HS-3, PG-12)', async () => {
    const config = makeConfig({
      status: {
        field: 'status',
        display: 'badge',
        values: {
          ok: { label: 'Gebucht', severity: 'good' },
          check: { label: 'Offen', severity: 'warning', tooltip: 'Buch die Zahlung im Chat.' },
        },
      },
    });
    renderWithEui(<ListTable config={config} items={items.slice(0, 2)} />);
    const anchor = screen.getByText('Offen').closest('[tabindex="0"]') as HTMLElement;
    expect(anchor).toBeInTheDocument();
    expect(screen.getByText('Gebucht').closest('[tabindex="0"]')).toBeNull();
    fireEvent.mouseOver(anchor);
    expect(await screen.findByText('Buch die Zahlung im Chat.')).toBeInTheDocument();
  });

  it('shows the status tooltip of one item in place of the tooltip of its value (HS-3)', async () => {
    const config = makeConfig({
      status: {
        field: 'status',
        display: 'badge',
        values: {
          ok: { label: 'Gebucht', severity: 'good' },
          check: { label: 'Offen', severity: 'warning', tooltip: 'Buch die Zahlung im Chat.' },
        },
        tooltip: (item) => (item.id === 'i-1' ? `Der Betrag von ${item.name} fehlt. Schreib ihn im Chat.` : undefined),
      },
    });
    renderWithEui(<ListTable config={config} items={items.slice(0, 4)} />);
    const [first, second] = screen.getAllByText('Offen').map((mark) => mark.closest('[tabindex="0"]') as HTMLElement);
    fireEvent.mouseOver(first);
    expect(await screen.findByText('Der Betrag von Eintrag 01 fehlt. Schreib ihn im Chat.')).toBeInTheDocument();
    fireEvent.mouseOut(first);
    // An item without its own tooltip keeps the tooltip of the value.
    fireEvent.mouseOver(second);
    expect(await screen.findByText('Buch die Zahlung im Chat.')).toBeInTheDocument();
    expect(screen.getAllByText('Gebucht')[0].closest('[tabindex="0"]')).toBeNull();
  });

  it('shows the tooltip of a text cell on an element that the keyboard reaches (F-12, PG-12)', async () => {
    const config = makeConfig({
      columns: [
        {
          field: 'name',
          name: 'Name',
          type: 'text',
          tooltip: (item) => (item.id === 'i-2' ? undefined : `Voller Name: ${item.name}`),
        },
      ],
    });
    renderWithEui(<ListTable config={config} items={items.slice(0, 2)} />);
    const anchor = screen.getByText('Eintrag 01').closest('[tabindex="0"]') as HTMLElement;
    expect(anchor).toBeInTheDocument();
    // A cell without a text for the tooltip is plain text.
    expect(screen.getByText('Eintrag 02').closest('[tabindex="0"]')).toBeNull();
    fireEvent.mouseOver(anchor);
    expect(await screen.findByText('Voller Name: Eintrag 01')).toBeInTheDocument();
  });

  it('shows a value without a status entry as plain text, in the width of the column', () => {
    const config = makeConfig({
      columns: [
        { field: 'name', name: 'Name', type: 'status', widthEm: 18 },
        { field: 'status', name: 'Status', type: 'status' },
      ],
    });
    renderWithEui(<ListTable config={config} items={items.slice(0, 2)} />);
    expect(screen.getByText('Eintrag 01').closest('.euiBadge, .euiHealth')).toBeNull();
    expect(screen.getByRole('columnheader', { name: /Name/ }).getAttribute('style')).toContain('18em');
    expect(screen.getByRole('columnheader', { name: /Status/ }).getAttribute('style')).toContain('10em');
  });

  it('sets the width of each column in em', () => {
    renderWithEui(<ListTable config={makeConfig()} items={items} />);
    const header = screen.getByRole('columnheader', { name: /Betrag/ });
    expect(header.getAttribute('style')).toContain('9em');
  });

  it('limits a text column to 2 × its width and cuts the text after 4 lines (PG-5, PG-6)', () => {
    const longName = 'Ein sehr langer Empfänger mit einer Beschreibung über viele Zeilen '.repeat(4);
    renderWithEui(<ListTable config={makeConfig()} items={[{ ...items[0], name: longName }]} />);
    const style = screen.getByRole('columnheader', { name: /Name/ }).getAttribute('style') ?? '';
    expect(style).toMatch(/(^|;\s*)width: 12em/);
    expect(style).toContain('min-width: 12em');
    expect(style).toContain('max-width: 24em');
    // EUI cuts the text with EuiTextBlockTruncate (truncateText: { lines: 4 }).
    const cell = screen.getByText(longName.trim(), { exact: false }).closest('[class*="euiTextBlockTruncate"]');
    expect(cell).not.toBeNull();
    expect(screen.getByRole('columnheader', { name: /Betrag/ }).getAttribute('style')).not.toContain('max-width');
  });

  it('cuts the text of the row link after 4 lines inside the button (PG-5)', () => {
    renderWithEui(<ListTable config={makeConfig({ linkField: 'name' })} items={items.slice(0, 1)} onOpenItem={() => undefined} />);
    const link = screen.getByRole('button', { name: 'Eintrag 01' });
    // The button is a block of its own: the cut of the cell does not reach into it.
    expect(link.querySelector('[class*="euiTextBlockTruncate"]')).not.toBeNull();
  });

  it('gives a sparkline column a fixed width of 144 px (PG-6)', () => {
    const config = makeConfig({
      columns: [
        { field: 'name', name: 'Name', type: 'text' },
        {
          field: 'tags',
          name: 'Verlauf',
          type: 'sparkline',
          ariaLabel: (item) => `Verlauf ${item.name}`,
          ariaDescription: () => 'Keine Werte.',
        },
      ],
    });
    renderWithEui(<ListTable config={config} items={[{ ...items[1], tags: [] }]} />);
    const style = screen.getByRole('columnheader', { name: /Verlauf/ }).getAttribute('style') ?? '';
    expect(style).toMatch(/(^|;\s*)width: 144px/);
    expect(style).toContain('min-width: 144px');
    expect(style).toContain('max-width: 144px');
  });

  it('shows the status as a dot with a text', () => {
    renderWithEui(<ListTable config={makeConfig()} items={items} />);
    expect(screen.getAllByText('Offen').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Gebucht').length).toBeGreaterThan(0);
  });

  it('hides and shows columns with "Spalten auswählen"', async () => {
    const user = userEvent.setup();
    renderWithEui(<ListTable config={makeConfig()} items={items} />);
    fireEvent.click(screen.getByRole('button', { name: 'Spalten auswählen' }));
    await user.click(await screen.findByRole('option', { name: /Anzahl/ }));
    expect(screen.queryByRole('columnheader', { name: /Anzahl/ })).not.toBeInTheDocument();
  });
});

describe('ListTable row actions (PG-10, BU-7)', () => {
  const action = (label: string): ItemAction<Item> => ({ label, icon: 'pencil', onClick: () => undefined });

  it('shows 2 actions in the row', () => {
    renderWithEui(
      <ListTable config={makeConfig({ rowActions: [action('A bearbeiten'), action('B löschen')] })} items={items.slice(0, 1)} />,
    );
    const row = bodyRows()[0];
    expect(within(row).getByRole('button', { name: 'A bearbeiten' })).toBeInTheDocument();
    expect(within(row).getByRole('button', { name: 'B löschen' })).toBeInTheDocument();
    expect(within(row).queryByRole('button', { name: /Weitere Aktionen/ })).not.toBeInTheDocument();
  });

  it('puts more than 2 actions into the "…" menu and shows 2 at maximum', async () => {
    renderWithEui(
      <ListTable
        config={makeConfig({ rowActions: [action('A bearbeiten'), action('B kopieren'), action('C löschen')] })}
        items={items.slice(0, 1)}
      />,
    );
    const row = bodyRows()[0];
    const inline = within(row)
      .getAllByRole('button')
      .filter((button) => /bearbeiten|kopieren|löschen/.test(button.getAttribute('aria-label') ?? ''));
    expect(inline.length).toBeLessThanOrEqual(2);
    expect(within(row).queryByRole('button', { name: 'C löschen' })).not.toBeInTheDocument();
    fireEvent.click(within(row).getByRole('button', { name: /Weitere Aktionen/ }));
    expect(await screen.findByRole('menuitem', { name: /C löschen/ })).toBeInTheDocument();
  });
});

describe('ListTable row actions while rows are selected (PG-10)', () => {
  it('turns off the row actions while a row is selected', () => {
    const remove = vi.fn();
    renderWithEui(
      <ListTable
        config={makeConfig({ rowActions: [{ label: 'Eintrag löschen', icon: 'trash', onClick: remove }] })}
        items={items}
      />,
    );
    fireEvent.click(screen.getByRole('checkbox', { name: 'Zeile 1 auswählen' }));
    const action = within(bodyRows()[1]).getByRole('button', { name: 'Eintrag löschen' });
    expect(action).toHaveAttribute('aria-disabled', 'true');
    fireEvent.click(action);
    expect(remove).not.toHaveBeenCalled();
  });

  it('clears the selection on a change of the page, as EuiBasicTable does', () => {
    renderWithEui(<ListTable config={makeConfig()} items={items} />);
    fireEvent.click(screen.getByRole('checkbox', { name: 'Zeile 1 auswählen' }));
    expect(screen.getByRole('button', { name: '1 ausgewählt' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('link', { name: 'Nächste Seite' }));
    expect(screen.getByText('26–45 von 45 Einträge')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /ausgewählt/ })).not.toBeInTheDocument();
  });
});

describe('ListTable filters (FL-9)', () => {
  it('shows the count of options and "Filter zurücksetzen" for an active filter', async () => {
    const user = userEvent.setup();
    renderWithEui(<ListTable config={makeConfig()} items={items} />);
    const button = screen.getByRole('button', { name: /^Status.*Filter verfügbar/ });
    expect(within(button).getByText('2')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Filter zurücksetzen' })).not.toBeInTheDocument();
    fireEvent.click(button);
    fireEvent.click(await screen.findByRole('option', { name: /Offen/ }));
    expect(screen.getByText('1–15 von 15 Einträge')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Filter zurücksetzen' }));
    expect(screen.getByText('1–25 von 45 Einträge')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Filter zurücksetzen' })).not.toBeInTheDocument();
  });
});

describe('ListTable values that a filter hides at first (spec #133, Q5)', () => {
  // 15 of the 45 items have the status "check" ("Offen").
  const hiding = makeConfig({ filters: [{ field: 'status', label: 'Status', hiddenValues: ['check'] }] });
  const searchBox = () => screen.getByRole('searchbox', { name: 'Einträge durchsuchen' });

  it('does not show and does not count the items with a hidden value, and keeps the option', () => {
    renderWithEui(<ListTable config={hiding} items={items} />);
    expect(screen.getByText('1–25 von 30 Einträge')).toBeInTheDocument();
    expect(screen.queryByText('Offen')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Filter zurücksetzen' })).toBeNull();
    // The filter button keeps the hidden value as an option: 2 options.
    expect(screen.getByRole('button', { name: /^Status.*2 Filter verfügbar/ })).toBeInTheDocument();
  });

  it('does not find a hidden item with a word or with a clause of a different field', () => {
    renderWithEui(<ListTable config={hiding} items={items} />);
    fireEvent.change(searchBox(), { target: { value: '"Eintrag 01"' } });
    expect(screen.getByRole('heading', { name: 'Keine Einträge gefunden' })).toBeInTheDocument();
    fireEvent.change(searchBox(), { target: { value: 'anzahl<=300' } });
    expect(screen.getByText('1–2 von 2 Einträge')).toBeInTheDocument();
  });

  it('shows the items when the search text has a clause of the field of the filter', () => {
    renderWithEui(<ListTable config={hiding} items={items} />);
    fireEvent.change(searchBox(), { target: { value: 'status:offen' } });
    expect(screen.getByText('1–15 von 15 Einträge')).toBeInTheDocument();
    fireEvent.change(searchBox(), { target: { value: 'status:(offen ODER gebucht)' } });
    expect(screen.getByText('1–25 von 45 Einträge')).toBeInTheDocument();
    fireEvent.change(searchBox(), { target: { value: '-status:gebucht' } });
    expect(screen.getByText('1–15 von 15 Einträge')).toBeInTheDocument();
  });

  it('shows all items of a list in which each item has a hidden value (ST-1)', () => {
    const onlyHidden = items.filter((item) => item.status === 'check');
    renderWithEui(<ListTable config={hiding} items={onlyHidden} />);
    expect(screen.getByText('1–15 von 15 Einträge')).toBeInTheDocument();
    expect(listedItems(hiding, onlyHidden, [])).toBe(onlyHidden);
    expect(listedItems(makeConfig(), items, [])).toBe(items);
    expect(listedItems(hiding, items, [])).toHaveLength(30);
  });
});

describe('ListTable search syntax feld:wert (spec #81, ADR 0009)', () => {
  const searchBox = () => screen.getByRole('searchbox', { name: 'Einträge durchsuchen' }) as HTMLInputElement;
  const type = (value: string) => fireEvent.change(searchBox(), { target: { value } });
  const statusFilter = () => screen.getByRole('button', { name: /^Status.*Filter/ });
  const numberError = '„12x“ ist keine Zahl. Gib eine Zahl ein, zum Beispiel betrag>12,50.';

  afterEach(() => {
    vi.useRealTimers();
  });

  it('shows only the rows that match the clauses, and their count', () => {
    renderWithEui(<ListTable config={makeConfig()} items={items} />);
    type('name:eintrag betrag>400');
    expect(bodyRows()).toHaveLength(4);
    expect(screen.getByText('1–4 von 4 Einträge')).toBeInTheDocument();
    type('NAME:"eintrag 07"');
    expect(bodyRows()).toHaveLength(1);
    expect(screen.getByText('1 von 1 Eintrag')).toBeInTheDocument();
    type('schlagwoerter:dauer');
    expect(screen.getByText('1 von 1 Eintrag')).toBeInTheDocument();
    type('-status:gebucht datum>=2026-11-20');
    expect(screen.getByText('1–3 von 3 Einträge')).toBeInTheDocument();
  });

  it('searches a word without a field in the search fields, as before', () => {
    renderWithEui(<ListTable config={makeConfig()} items={items} />);
    type('eintrag 1');
    expect(screen.getByText('1–14 von 14 Einträge')).toBeInTheDocument();
    // "Offen" is the text of a status, not a text of the search field "name".
    type('offen');
    expect(screen.getByRole('heading', { name: 'Keine Einträge gefunden' })).toBeInTheDocument();
  });

  it('shows an error under the field after a pause, keeps the last valid result and announces the error', () => {
    vi.useFakeTimers();
    renderWithEui(<ListTable config={makeConfig()} items={items} />);
    // The live region is there from the first render. EuiScreenReaderLive has two regions and
    // writes each new text into the other one.
    const live = screen.getAllByRole('status')[0].parentElement!;
    expect(live).toHaveTextContent('');
    type('betrag>400');
    expect(screen.getByText('1–4 von 4 Einträge')).toBeInTheDocument();

    type('betrag>12x');
    act(() => {
      vi.advanceTimersByTime(QUERY_ERROR_DELAY_MS - 1);
    });
    expect(screen.queryByText(numberError)).not.toBeInTheDocument();
    expect(searchBox()).not.toHaveAttribute('aria-invalid', 'true');
    act(() => {
      vi.advanceTimersByTime(1);
    });

    const error = screen.getByText(numberError, { selector: '.euiFormErrorText' });
    expect(searchBox()).toHaveAttribute('aria-invalid', 'true');
    expect(searchBox().getAttribute('aria-describedby')?.split(' ')).toContain(error.id);
    expect(live).toHaveTextContent(numberError);
    expect(within(live).getByText(numberError)).toHaveAttribute('aria-live', 'polite');
    // The table keeps the result of "betrag>400", and the count line says so.
    expect(bodyRows()).toHaveLength(4);
    expect(screen.getByText('1–4 von 4 Einträge, Ergebnis der letzten gültigen Suche')).toBeInTheDocument();

    type('betrag>420');
    expect(screen.queryByText(numberError, { selector: '.euiFormErrorText' })).not.toBeInTheDocument();
    expect(live).toHaveTextContent('');
    expect(searchBox()).not.toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByText('1–2 von 2 Einträge')).toBeInTheDocument();
  });

  it('changes a message that shows at once when the text gets a different error', () => {
    vi.useFakeTimers();
    renderWithEui(<ListTable config={makeConfig()} items={items} />);
    type('betrag>12x');
    act(() => {
      vi.advanceTimersByTime(QUERY_ERROR_DELAY_MS);
    });
    expect(screen.getByText(numberError, { selector: '.euiFormErrorText' })).toBeInTheDocument();
    type('foo:1');
    expect(screen.queryByText(numberError, { selector: '.euiFormErrorText' })).not.toBeInTheDocument();
    expect(screen.getByText(/^„foo“ ist kein Feld dieser Liste\./, { selector: '.euiFormErrorText' })).toBeInTheDocument();
  });

  it('keeps the filter button and the table in agreement when an option is a part of a different option', async () => {
    const config = makeConfig({
      status: {
        field: 'status',
        display: 'health',
        values: { ok: { label: 'Nicht offen', severity: 'good' }, check: { label: 'Offen', severity: 'warning' } },
      },
    });
    renderWithEui(<ListTable config={config} items={items} />);
    fireEvent.click(statusFilter());
    fireEvent.click(await screen.findByRole('option', { name: /^Offen/ }));
    expect(searchBox().value).toBe('status=offen');
    expect(screen.getByText('1–15 von 15 Einträge')).toBeInTheDocument();
    expect(statusFilter()).toHaveAccessibleName(/1 aktive Filter/);
    // A typed "contains" clause finds both texts, and the button marks both options.
    type('status:offen');
    expect(screen.getByText('1–25 von 45 Einträge')).toBeInTheDocument();
    expect(statusFilter()).toHaveAccessibleName(/2 aktive Filter/);
    // The popover stays open. The wait lets EUI move the popover after the change.
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
  });

  it('does not show an error that the user repairs during the pause', () => {
    vi.useFakeTimers();
    renderWithEui(<ListTable config={makeConfig()} items={items} />);
    type('status:');
    act(() => {
      vi.advanceTimersByTime(QUERY_ERROR_DELAY_MS - 100);
    });
    type('status:offen');
    act(() => {
      vi.advanceTimersByTime(QUERY_ERROR_DELAY_MS);
    });
    expect(screen.queryByText(/fehlt ein Wert/)).not.toBeInTheDocument();
    expect(screen.getByText('1–15 von 15 Einträge')).toBeInTheDocument();
  });

  it('shows the note of the last valid search also while rows are selected', () => {
    vi.useFakeTimers();
    renderWithEui(<ListTable config={makeConfig()} items={items} />);
    type('foo:bar');
    act(() => {
      vi.advanceTimersByTime(QUERY_ERROR_DELAY_MS);
    });
    expect(screen.getByText('1–25 von 45 Einträge, Ergebnis der letzten gültigen Suche')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('checkbox', { name: 'Zeile 1 auswählen' }));
    expect(screen.getByRole('button', { name: '1 ausgewählt' })).toBeInTheDocument();
    expect(screen.getByText('Ergebnis der letzten gültigen Suche')).toBeInTheDocument();
  });

  it('writes the clause of a filter button into the text and keeps the other text as typed', async () => {
    const user = userEvent.setup();
    renderWithEui(<ListTable config={makeConfig()} items={items} />);
    type('Eintrag  betrag>100');
    fireEvent.click(statusFilter());
    fireEvent.click(await screen.findByRole('option', { name: /Offen/ }));
    expect(searchBox().value).toBe('Eintrag  betrag>100 status:offen');
    expect(screen.getByText('1–11 von 11 Einträge')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('option', { name: /Gebucht/ }));
    expect(searchBox().value).toBe('Eintrag  betrag>100 status:(gebucht ODER offen)');
    expect(screen.getByText('1–25 von 34 Einträge')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('option', { name: /Gebucht/ }));
    await user.click(screen.getByRole('option', { name: /Offen/ }));
    expect(searchBox().value).toBe('Eintrag  betrag>100');
  });

  it('marks the filter button and its count for a typed clause, and keeps the count of options', async () => {
    renderWithEui(<ListTable config={makeConfig()} items={items} />);
    type('Status:(Offen ODER gebucht) betrag>100');
    const button = statusFilter();
    expect(button).toHaveAccessibleName(/2 aktive Filter/);
    type('status:offen');
    expect(button).toHaveAccessibleName(/1 aktive Filter/);
    fireEvent.click(button);
    expect(await screen.findByRole('option', { name: /Offen/ })).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByRole('option', { name: /Gebucht/ })).toHaveAttribute('aria-checked', 'false');
    type('betrag>100');
    expect(button).toHaveAccessibleName(/2 Filter verfügbar/);
    // The popover stays open. The wait lets EUI move the popover after the change.
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    expect(within(button).getByText('2')).toBeInTheDocument();
  });

  it('empties the query with "Filter zurücksetzen"', () => {
    renderWithEui(<ListTable config={makeConfig()} items={items} />);
    type('status:offen betrag>100');
    fireEvent.click(screen.getByRole('button', { name: 'Filter zurücksetzen' }));
    expect(searchBox().value).toBe('');
    expect(screen.getByText('1–25 von 45 Einträge')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Filter zurücksetzen' })).not.toBeInTheDocument();
  });

  it('aligns the toolbar at the top, so that the buttons stay in line with the field (P6)', () => {
    renderWithEui(<ListTable config={makeConfig()} items={items} />);
    type('status:offen');
    const toolbar = searchBox().closest('.euiFlexGroup')!;
    expect(toolbar.className).toMatch(/flexStart-flexStart/);
    // Each button sits in an EuiFormRow with display="center": the row is as high as the field.
    for (const name of ['Spalten auswählen', 'Filter zurücksetzen']) {
      const row = screen.getByRole('button', { name }).closest<HTMLElement>('.euiFormRow')!;
      expect(row.className).toMatch(/euiFormRow-center/);
      expect(row.closest('.euiFlexGroup')).toBe(toolbar);
    }
  });

  it('keeps the buttons in line with the field when the error line opens (E-17)', () => {
    vi.useFakeTimers();
    renderWithEui(<ListTable config={makeConfig()} items={items} />);
    type('betrag>12x');
    act(() => {
      vi.advanceTimersByTime(QUERY_ERROR_DELAY_MS);
    });
    expect(screen.getByText(numberError, { selector: '.euiFormErrorText' })).toBeInTheDocument();
    for (const name of ['Spalten auswählen', 'Filter zurücksetzen']) {
      const row = screen.getByRole('button', { name }).closest<HTMLElement>('.euiFormRow')!;
      expect(row.className).toMatch(/euiFormRow-center/);
      expect(row.querySelector('.euiFormErrorText')).toBeNull();
    }
  });
});

describe('ListTable empty states and loading (ST-1, ST-2, ST-4)', () => {
  it('shows the empty state of the first use with its action', () => {
    const onClick = vi.fn();
    const config = makeConfig();
    config.texts.firstUse.action = { label: 'Einträge importieren', onClick };
    renderWithEui(<ListTable config={config} items={[]} />);
    expect(screen.getByRole('heading', { name: 'Noch keine Einträge' })).toBeInTheDocument();
    expect(screen.getByText('Nach dem Import stehen die Einträge hier.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Einträge importieren' }));
    expect(onClick).toHaveBeenCalled();
  });

  it('does not fill the action of the empty state when the page header has a primary button', () => {
    renderWithEui(<ListTable config={makeConfig()} items={[]} hasPagePrimary />);
    expect(screen.getByRole('button', { name: 'Einträge importieren' }).className).not.toMatch(/fill/);
  });

  it('shows the empty state "no results" with "Filter zurücksetzen"', () => {
    renderWithEui(<ListTable config={makeConfig()} items={items} />);
    fireEvent.change(screen.getByRole('searchbox', { name: 'Einträge durchsuchen' }), { target: { value: 'xyz' } });
    expect(screen.getByRole('heading', { name: 'Keine Einträge gefunden' })).toBeInTheDocument();
    expect(screen.getByText('Kein Eintrag passt zur Suche oder zum Filter.')).toBeInTheDocument();
    const reset = screen.getAllByRole('button', { name: 'Filter zurücksetzen' });
    fireEvent.click(reset[reset.length - 1]);
    expect(screen.getByText('1–25 von 45 Einträge')).toBeInTheDocument();
  });

  it('shows the titles of both empty states as h2 at 16 px, under the h1 of the page (PG-17, PG-18)', () => {
    const { unmount } = renderWithEui(<ListTable config={makeConfig()} items={[]} />);
    const firstUse = screen.getByRole('heading', { name: 'Noch keine Einträge', level: 2 });
    expect(titleSize(firstUse)).toBe('xs');
    unmount();
    renderWithEui(<ListTable config={makeConfig()} items={items} />);
    fireEvent.change(screen.getByRole('searchbox', { name: 'Einträge durchsuchen' }), { target: { value: 'xyz' } });
    expect(titleSize(screen.getByRole('heading', { name: 'Keine Einträge gefunden', level: 2 }))).toBe('xs');
  });

  it('shows a skeleton with an accessible label while loading', () => {
    renderWithEui(<ListTable config={makeConfig()} items={[]} isLoading />);
    expect(screen.getByRole('progressbar', { name: 'Einträge werden geladen' })).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });
});

describe('ListTable actions with toast or confirmation (FL-1 to FL-3, ST-6)', () => {
  it('runs an action that the book can undo at once and gives "Rückgängig machen"', async () => {
    const undo = vi.fn();
    const remove = vi.fn(() => ({ message: 'Eintrag gelöscht', undo }));
    renderWithEui(
      <ListTable
        config={makeConfig({ rowActions: [{ label: 'Eintrag löschen', icon: 'trash', onClick: remove }] })}
        items={items.slice(0, 3)}
      />,
    );
    fireEvent.click(within(bodyRows()[0]).getByRole('button', { name: 'Eintrag löschen' }));
    expect(remove).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(await screen.findByText('Eintrag gelöscht')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Rückgängig machen' }));
    expect(undo).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(screen.queryByText('Eintrag gelöscht')).not.toBeInTheDocument());
  });

  it('asks before an action that cannot be undone', async () => {
    const remove = vi.fn(() => ({ message: 'Eintrag endgültig gelöscht' }));
    renderWithEui(
      <ListTable
        config={makeConfig({
          rowActions: [
            {
              label: 'Eintrag endgültig löschen',
              icon: 'trash',
              isDanger: true,
              confirm: {
                title: 'Diesen Eintrag endgültig löschen?',
                body: 'Das Buch hat danach keine Kopie dieses Eintrags.',
                confirmLabel: 'Eintrag löschen',
              },
              onClick: remove,
            },
          ],
        })}
        items={items.slice(0, 3)}
      />,
    );
    fireEvent.click(within(bodyRows()[0]).getByRole('button', { name: 'Eintrag endgültig löschen' }));
    const dialog = await screen.findByRole('alertdialog');
    expect(within(dialog).getByText('Diesen Eintrag endgültig löschen?')).toBeInTheDocument();
    expect(within(dialog).getByText('Das Buch hat danach keine Kopie dieses Eintrags.')).toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Abbrechen' }));
    expect(remove).not.toHaveBeenCalled();

    fireEvent.click(within(bodyRows()[0]).getByRole('button', { name: 'Eintrag endgültig löschen' }));
    const again = await screen.findByRole('alertdialog');
    await act(async () => {
      fireEvent.click(within(again).getByRole('button', { name: 'Eintrag löschen' }));
    });
    expect(remove).toHaveBeenCalledTimes(1);
    expect(await screen.findByText('Eintrag endgültig gelöscht')).toBeInTheDocument();
  });
});

describe('ListTable inside a tab (spec #41 R3-Q10)', () => {
  it('renders without a page header', () => {
    renderWithEui(<ListTable config={makeConfig()} items={items} />);
    expect(screen.queryByRole('heading', { level: 1 })).not.toBeInTheDocument();
    expect(screen.getByRole('table')).toBeInTheDocument();
  });
});

describe('ListTable row link to the details (PT-8)', () => {
  it('opens the details with a click on the row or on the link, not with the check box', () => {
    const onOpenItem = vi.fn();
    renderWithEui(
      <ListTable config={makeConfig({ linkField: 'name' })} items={items} onOpenItem={onOpenItem} openItemId="i-2" />,
    );
    const rows = bodyRows();
    const link = rows[0].querySelector<HTMLElement>('[data-item-link="i-1"]')!;
    expect(link).toHaveTextContent('Eintrag 01');
    fireEvent.click(link);
    expect(onOpenItem).toHaveBeenLastCalledWith(items[0]);
    fireEvent.click(within(rows[0]).getByText('Offen').closest('td')!);
    expect(onOpenItem).toHaveBeenCalledTimes(2);
    fireEvent.click(within(rows[0]).getByRole('checkbox'));
    expect(onOpenItem).toHaveBeenCalledTimes(2);
    expect(rows[1]).toHaveAttribute('aria-current', 'true');
    expect(rows[0]).not.toHaveAttribute('aria-current');
  });

  it('shows plain text without onOpenItem', () => {
    renderWithEui(<ListTable config={makeConfig({ linkField: 'name' })} items={items} />);
    expect(document.querySelector('[data-item-link]')).toBeNull();
  });
});
