import { describe, expect, it } from 'vitest';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { titleSize } from '../test/headings';
import { renderWithEui } from '../test/renderWithEui';
import { MonthGrid, sumRows, type MonthGridCell, type MonthGridConfig, type MonthGridRow } from './MonthGrid';

/** 12 cells with the same value; `change` sets single months (1 to 12). */
function months(value: number | null, change: Record<number, MonthGridCell> = {}): MonthGridCell[] {
  return Array.from({ length: 12 }, (_, index) => change[index + 1] ?? { value });
}

const rent: MonthGridRow = { id: 'rent', name: 'Miete', months: months(1150), years: [13800, 13800, 13800, 0] };
const food: MonthGridRow = {
  id: 'food',
  name: 'Lebensmittel',
  months: months(600, {
    3: { value: 671, overBudget: true },
    10: { value: 992, overBudget: true, note: 'Familienfeier mit 20 Gästen' },
    12: { value: null },
  }),
  years: [7263, 7440, 7883, 443],
};
const car: MonthGridRow = { id: 'car', name: 'Auto', months: months(180.4, { 12: { value: null } }), years: [1984.4, 2160, 2164.4, -80] };

function config(change: Partial<MonthGridConfig> = {}): MonthGridConfig {
  return {
    title: 'Ausgaben 2026 je Kategorie und Monat in €: Ausgegeben',
    rowColumnName: 'Kategorie',
    year: 2026,
    runningMonth: 12,
    monthFormat: 'amount',
    yearColumns: [
      { id: 'booked', name: 'Ausgegeben', format: 'amount' },
      { id: 'budget', name: 'Budget', format: 'amount' },
      { id: 'expected', name: 'Erwartet bis Jahresende', format: 'amount' },
      { id: 'difference', name: 'Unterschied zum Budget', format: 'signed' },
    ],
    groups: [
      { id: 'fixed', name: 'Fixkosten', rows: [rent] },
      { id: 'variable', name: 'Variabel', rows: [food, car] },
    ],
    texts: {
      count: { one: 'Kategorie', other: 'Kategorien' },
      sum: 'Summe',
      overBudget: 'Über Budget',
      withNote: 'Mit Notiz',
      runningMonth: 'laufender Monat',
      explanation: 'Dezember 2026 ist der laufende Monat. Seine Spalte hat einen grauen Hintergrund.',
      terms: {
        label: 'Begriffe',
        items: [
          { term: 'Ausgegeben', definition: 'Die gebuchten Ausgaben bis heute.' },
          { term: 'Budget', definition: 'Der Betrag für das ganze Jahr.' },
        ],
      },
      empty: { title: 'Noch keine Kategorien', body: 'Lege im Chat ein Budget an.' },
    },
    ...change,
  };
}

/** The text of each cell of the row with this name. Testing Library keeps the no-break space. */
function cellsOf(name: string): string[] {
  const row = screen.getByRole('rowheader', { name }).closest('tr')!;
  return within(row)
    .getAllByRole('cell')
    .map((cell) => cell.textContent ?? '');
}

const subj = (name: string) => Array.from(document.querySelectorAll<HTMLElement>(`[data-test-subj="${name}"]`));
const euro = (text: string): string => `${text} €`;

describe('sumRows', () => {
  it('adds the months and the year columns; a month without a value in each row is null', () => {
    const sums = sumRows([food, car], 4);
    expect(sums.months[0]).toBe(780.4);
    expect(sums.months[9]).toBe(1172.4);
    expect(sums.months[11]).toBeNull();
    expect(sums.years).toEqual([9247.4, 9600, 10047.4, 363]);
  });
});

describe('MonthGrid (PT-13)', () => {
  it('shows the columns: the row name, 12 short months (F-9) and the year columns', () => {
    renderWithEui(<MonthGrid config={config()} />);
    expect(screen.getByRole('table', { name: 'Ausgaben 2026 je Kategorie und Monat in €: Ausgegeben' })).toBeInTheDocument();
    const headers = screen.getAllByRole('columnheader').map((header) => header.textContent);
    expect(headers).toEqual([
      'Kategorie',
      'Jän.', 'Feb.', 'März', 'Apr.', 'Mai', 'Juni', 'Juli', 'Aug.', 'Sep.', 'Okt.', 'Nov.',
      'Dez., laufender Monat',
      'Ausgegeben', 'Budget', 'Erwartet bis Jahresende', 'Unterschied zum Budget',
    ]);
  });

  it('shows a group row with the sums of its rows, in whole euros (PG-13, F-5)', () => {
    renderWithEui(<MonthGrid config={config()} />);
    const group = cellsOf('Variabel');
    expect(group[0]).toBe(euro('780'));
    expect(group[2]).toBe(euro('851'));
    // No row of the group has a value in Dezember.
    expect(group[11]).toBe('');
    expect(group.slice(12)).toEqual([euro('9.247'), euro('9.600'), euro('10.047'), `+${euro('363')}`]);
    expect(subj('monthGridGroupRow')).toHaveLength(2);
  });

  it('shows no group row for a group without a name', () => {
    renderWithEui(<MonthGrid config={config({ groups: [{ id: 'all', rows: [rent, food] }] })} />);
    expect(subj('monthGridGroupRow')).toHaveLength(0);
    expect(screen.getByRole('rowheader', { name: 'Miete' })).toBeInTheDocument();
  });

  it('shows the footer row "Summe" with the sums of all rows (PG-8)', () => {
    renderWithEui(<MonthGrid config={config()} />);
    const footer = document.querySelector('tfoot')!;
    const cells = within(footer as HTMLElement)
      .getAllByRole('cell')
      .map((cell) => cell.textContent);
    expect(cells[0]).toBe('Summe');
    expect(cells[1]).toBe(euro('1.930'));
    expect(cells[12]).toBe(euro('1.150'));
    expect(cells.slice(13)).toEqual([euro('23.047'), euro('23.400'), euro('23.847'), `+${euro('363')}`]);
  });

  it('shows the count line and all rows on one page, without pagination (PG-13, CR-9)', () => {
    const many = Array.from({ length: 40 }, (_, index) => ({ ...rent, id: `row-${index}`, name: `Kategorie ${index + 1}` }));
    renderWithEui(<MonthGrid config={config({ groups: [{ id: 'all', rows: many }] })} />);
    expect(subj('monthGridCount')[0]).toHaveTextContent(/^40 Kategorien$/);
    expect(screen.getAllByRole('rowheader')).toHaveLength(40);
    expect(document.querySelector('.euiPagination')).toBeNull();
    expect(screen.queryByText(/Zeilen pro Seite/)).not.toBeInTheDocument();
  });

  it('writes the count of one row in the singular', () => {
    renderWithEui(<MonthGrid config={config({ groups: [{ id: 'all', rows: [rent] }] })} />);
    expect(subj('monthGridCount')[0]).toHaveTextContent(/^1 Kategorie$/);
  });

  it('marks the running month: a background in the column, a text in its title and a text line (CR-4)', () => {
    renderWithEui(<MonthGrid config={config()} />);
    const running = screen.getByRole('columnheader', { name: /^Dez\.\s*, laufender Monat$/ });
    const other = screen.getByRole('columnheader', { name: 'Nov.' });
    expect(running.style.backgroundColor).not.toBe('');
    expect(other.style.backgroundColor).toBe('');
    const row = screen.getByRole('rowheader', { name: 'Miete' }).closest('tr')!;
    const cells = within(row).getAllByRole('cell');
    expect(cells[11].style.backgroundColor).toBe(running.style.backgroundColor);
    expect(cells[10].style.backgroundColor).toBe('');
    expect(screen.getByText('Dezember 2026 ist der laufende Monat. Seine Spalte hat einen grauen Hintergrund.')).toBeInTheDocument();
  });

  it('marks no month without a running month', () => {
    renderWithEui(<MonthGrid config={config({ runningMonth: null })} />);
    expect(screen.getByRole('columnheader', { name: 'Dez.' }).style.backgroundColor).toBe('');
  });

  it('aligns amounts right, with tabular numerals and without a line break (PG-4, PG-5, PG-7)', () => {
    renderWithEui(<MonthGrid config={config()} />);
    /** EUI writes the alignment of a cell into the class of its content element. */
    const isRight = (cell: HTMLElement) => /-right/.test(cell.querySelector('.euiTableCellContent')!.className);
    const footer = document.querySelector('tfoot') as HTMLElement;
    // A category row, a group row and the footer row.
    const rows = [
      screen.getByRole('rowheader', { name: 'Miete' }).closest('tr')!,
      screen.getByRole('rowheader', { name: 'Fixkosten' }).closest('tr')!,
      footer.querySelector('tr')!,
    ];
    for (const row of rows) {
      const cells = within(row).getAllByRole('cell').filter((cell) => cell.textContent !== 'Summe');
      expect(cells).toHaveLength(16);
      for (const cell of cells) {
        expect(isRight(cell)).toBe(true);
        const amount = within(cell).getByText(/€/);
        // EUI utility classes (IM-2): tabular numerals and no line break.
        expect(amount).toHaveClass('eui-textNumber', 'eui-textNoWrap');
      }
    }
    expect(isRight(screen.getByRole('rowheader', { name: 'Miete' }))).toBe(false);
    expect(isRight(within(footer).getByText('Summe').closest('td')!)).toBe(false);
  });

  it('shows the sums bold with <strong>: the group row and the footer row', () => {
    renderWithEui(<MonthGrid config={config()} />);
    const footer = document.querySelector('tfoot') as HTMLElement;
    expect(within(footer).getByText('Summe').tagName).toBe('STRONG');
    expect(screen.getByText('Fixkosten').tagName).toBe('STRONG');
    const groupRow = screen.getByRole('rowheader', { name: 'Fixkosten' }).closest('tr')!;
    for (const cell of within(groupRow).getAllByRole('cell')) {
      expect(within(cell).getByText(/€/).tagName).toBe('STRONG');
    }
    const row = screen.getByRole('rowheader', { name: 'Miete' }).closest('tr')!;
    expect(within(within(row).getAllByRole('cell')[0]).getByText(/€/).tagName).toBe('SPAN');
  });

  it('keeps the sticky first column above the icons that scroll under it', () => {
    renderWithEui(<MonthGrid config={config()} />);
    const footer = document.querySelector('tfoot') as HTMLElement;
    const sticky = [
      screen.getAllByRole('columnheader')[0],
      screen.getByRole('rowheader', { name: 'Miete' }),
      screen.getByRole('rowheader', { name: 'Fixkosten' }),
      within(footer).getByText('Summe').closest('td')!,
    ];
    for (const cell of sticky) expect(cell.style.zIndex).toBe('1');
  });

  it('formats a signed column and signed months with formatSignedAmount (F-4)', () => {
    renderWithEui(<MonthGrid config={config({ monthFormat: 'signed' })} />);
    const cells = cellsOf('Auto');
    expect(cells[0]).toBe(`+${euro('180')}`);
    expect(cells[15]).toBe(`−${euro('80')}`);
    expect(cellsOf('Miete')[15]).toBe(`±${euro('0')}`);
  });

  it('gives the icons "Über Budget" and "Mit Notiz" an accessible text (A-2, CR-4)', () => {
    renderWithEui(<MonthGrid config={config()} />);
    const row = screen.getByRole('rowheader', { name: 'Lebensmittel' }).closest('tr')!;
    const cells = within(row).getAllByRole('cell');
    expect(within(cells[2]).getByLabelText('Über Budget')).toBeInTheDocument();
    expect(within(cells[9]).getByLabelText('Über Budget')).toBeInTheDocument();
    expect(within(cells[9]).getByLabelText('Mit Notiz')).toBeInTheDocument();
    expect(within(cells[0]).queryByLabelText('Über Budget')).not.toBeInTheDocument();
    expect(screen.getAllByLabelText('Über Budget')).toHaveLength(2);
    expect(screen.getAllByLabelText('Mit Notiz')).toHaveLength(1);
  });

  it('shows the note in a tooltip on a focusable element (H-4)', async () => {
    const user = userEvent.setup();
    renderWithEui(<MonthGrid config={config()} />);
    const icon = screen.getByLabelText('Mit Notiz');
    expect(icon).toHaveAttribute('tabindex', '0');
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
    icon.focus();
    expect(await screen.findByRole('tooltip')).toHaveTextContent('Familienfeier mit 20 Gästen');
    expect(icon).toHaveAccessibleDescription('Familienfeier mit 20 Gästen');
    await user.tab();
    const over = screen.getAllByLabelText('Über Budget');
    expect(over[0]).toHaveAttribute('tabindex', '0');
  });

  it('opens one popover "Begriffe" with a definition list (H-25 to H-27)', async () => {
    const user = userEvent.setup();
    renderWithEui(<MonthGrid config={config()} />);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Begriffe' }));
    const popover = await screen.findByRole('dialog');
    expect(within(popover).getByText('Begriffe')).toBeInTheDocument();
    expect(within(popover).getAllByRole('term').map((term) => term.textContent)).toEqual(['Ausgegeben', 'Budget']);
    expect(within(popover).getByText('Der Betrag für das ganze Jahr.')).toBeInTheDocument();
  });

  it('shows the controls and no link without terms', () => {
    const { texts } = config();
    renderWithEui(
      <MonthGrid config={config({ texts: { ...texts, terms: undefined } })} controls={<button type="button">Ansicht wählen</button>} />,
    );
    expect(screen.getByRole('button', { name: 'Ansicht wählen' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Begriffe' })).not.toBeInTheDocument();
  });

  it('shows the empty state in place of the table without rows (ST-1)', () => {
    renderWithEui(<MonthGrid config={config({ groups: [] })} />);
    // PG-17, PG-20: 16 px, and h2 as the first heading in a tab.
    expect(titleSize(screen.getByRole('heading', { name: 'Noch keine Kategorien', level: 2 }))).toBe('xs');
    expect(screen.getByText('Lege im Chat ein Budget an.')).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });

  it('takes the heading level of the empty state from the caller (PG-21)', () => {
    renderWithEui(<MonthGrid config={config({ groups: [] })} emptyTitleLevel={3} />);
    expect(screen.getByRole('heading', { name: 'Noch keine Kategorien', level: 3 })).toBeInTheDocument();
  });
});
