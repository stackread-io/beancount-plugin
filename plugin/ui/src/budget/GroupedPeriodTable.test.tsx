import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import { act, fireEvent, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NBSP } from '../format';
import { iconTypes } from '../test/iconTypes';
import { renderWithEui } from '../test/renderWithEui';
import { GroupedPeriodTable, type GroupedPeriodTableConfig } from './GroupedPeriodTable';
import { BUDGET_STATUS } from './overview';

const euro = (text: string) => `${text}${NBSP}€`;

const CONFIG: GroupedPeriodTableConfig = {
  title: 'Ausgaben nach Gruppe und Kategorie, Jänner–März 2026',
  rowColumnName: 'Kategorie',
  columns: [
    { id: 'budget', name: 'Budget', format: 'amount' },
    { id: 'booked', name: 'Ausgegeben', format: 'amount' },
    { id: 'rest', name: 'Übrig', format: 'amount' },
  ],
  groups: [
    {
      id: 'Fixkosten',
      name: 'Fixkosten',
      sums: [2100, 2180, -80],
      warning: { label: '1 über Budget', tooltip: '1 von 2 Kategorien dieser Gruppe ist über dem Budget.' },
      rows: [
        { id: 'Expenses:Miete', name: 'Miete', nameTooltip: 'Expenses:Miete', values: [1800, 1800, 0], status: 'in' },
        { id: 'Expenses:Energie', name: 'Energie', nameTooltip: 'Expenses:Energie', values: [300, 380, -80], status: 'over' },
      ],
    },
    {
      id: 'Variabel',
      name: 'Variabel',
      sums: [0, 1234, -1234],
      rows: [{ id: 'Expenses:Urlaub', name: 'Urlaub', values: [0, 1234, -1234], status: 'none' }],
    },
  ],
  statusColumn: 'show',
  status: { columnName: 'Status', values: BUDGET_STATUS },
  footer: { name: 'Summe Ausgaben', sums: [2100, 3414, -1314] },
  texts: {
    collapseGroup: (name) => `Gruppe ${name} einklappen`,
    expandGroup: (name) => `Gruppe ${name} ausklappen`,
  },
};

/** The table with the state of the collapsed groups, as a page holds it. */
function Harness({ config = CONFIG, start = [] }: { config?: GroupedPeriodTableConfig; start?: string[] }) {
  const [collapsed, setCollapsed] = useState<ReadonlySet<string>>(new Set(start));
  return (
    <GroupedPeriodTable
      config={config}
      collapsed={collapsed}
      onToggleGroup={(id) =>
        setCollapsed((current) => {
          const next = new Set(current);
          if (!next.delete(id)) next.add(id);
          return next;
        })
      }
    />
  );
}

const table = () => screen.getByRole('table', { name: CONFIG.title });
const rowOf = (name: string | RegExp) => within(table()).getByRole('rowheader', { name }).closest('tr')!;
const cellsOf = (name: string | RegExp) =>
  within(rowOf(name))
    .getAllByRole('cell')
    .map((cell) => cell.textContent);

describe('GroupedPeriodTable: content (PT-16)', () => {
  it('names the table and its columns', () => {
    renderWithEui(<Harness />);
    expect(
      within(table())
        .getAllByRole('columnheader')
        .map((header) => header.textContent),
    ).toEqual(['Kategorie', 'Budget', 'Ausgegeben', 'Übrig', 'Status']);
  });

  it('shows a group row with the count and the sums, then its rows (PG-13)', () => {
    renderWithEui(<Harness />);
    expect(rowOf(/^Fixkosten/)).toHaveTextContent('Fixkosten (2)');
    expect(cellsOf(/^Fixkosten/)).toEqual([euro('2.100'), euro('2.180'), euro('−80'), '1 über Budget']);
    expect(cellsOf('Miete')).toEqual([euro('1.800'), euro('1.800'), euro('0'), 'Im Budget']);
    expect(cellsOf('Energie')).toEqual([euro('300'), euro('380'), euro('−80'), 'Über Budget']);
    expect(cellsOf('Urlaub')).toEqual([euro('0'), euro('1.234'), euro('−1.234'), 'Ohne Budget']);
    const names = within(table())
      .getAllByRole('rowheader')
      .map((header) => header.textContent?.trim());
    expect(names).toEqual(['Fixkosten (2)', 'Miete', 'Energie', 'Variabel (1)', 'Urlaub', 'Summe Ausgaben']);
  });

  it('shows the footer row with a row header and the sums (PG-8, gap 11 of the design review)', () => {
    renderWithEui(<Harness />);
    const header = within(table()).getByRole('rowheader', { name: 'Summe Ausgaben' });
    expect(header.closest('tfoot')).not.toBeNull();
    expect(cellsOf('Summe Ausgaben')).toEqual([euro('2.100'), euro('3.414'), euro('−1.314'), '']);
  });

  it('shows a signed column with the sign of each value (F-4)', () => {
    const config: GroupedPeriodTableConfig = {
      ...CONFIG,
      title: 'Einnahmen',
      columns: [{ id: 'rest', name: 'Unterschied zum Budget', format: 'signed' }],
      groups: [
        {
          id: 'Einnahmen',
          name: 'Einnahmen',
          sums: [20],
          rows: [
            { id: 'a', name: 'Gehalt', values: [120] },
            { id: 'b', name: 'Beihilfe', values: [-100] },
            { id: 'c', name: 'Zinsen', values: [0] },
          ],
        },
      ],
      statusColumn: 'space',
      status: undefined,
      footer: undefined,
    };
    renderWithEui(<Harness config={config} />);
    const income = screen.getByRole('table', { name: 'Einnahmen' });
    const cells = (name: string) =>
      within(within(income).getByRole('rowheader', { name }).closest('tr')!)
        .getAllByRole('cell')
        .map((cell) => cell.textContent);
    // The last cell is the empty space of the status column.
    expect(cells('Gehalt')).toEqual([euro('+120'), '']);
    expect(cells('Beihilfe')).toEqual([euro('−100'), '']);
    expect(cells('Zinsen')).toEqual([euro('±0'), '']);
    expect(within(income).getAllByRole('columnheader').map((header) => header.textContent)).toEqual([
      'Kategorie',
      'Unterschied zum Budget',
    ]);
    expect(income.querySelector('tfoot')).toBeNull();
    expect(income.querySelector('.euiBadge')).toBeNull();
  });

  it('has no status column without `statusColumn`', () => {
    renderWithEui(<Harness config={{ ...CONFIG, statusColumn: undefined }} />);
    expect(cellsOf('Miete')).toEqual([euro('1.800'), euro('1.800'), euro('0')]);
    expect(within(table()).queryByRole('columnheader', { name: 'Status' })).toBeNull();
  });
});

describe('GroupedPeriodTable: status (PG-11, CR-4, E-20, HS-3)', () => {
  it('shows "Über Budget" as a badge with a warning icon, a text and a tooltip, and gives it the focus', async () => {
    renderWithEui(<Harness />);
    const badge = within(rowOf('Energie')).getByText('Über Budget').closest('.euiBadge') as HTMLElement;
    // EUI loads the path of an icon after the first render: the test checks the icon element.
    expect(badge.querySelector('svg.euiBadge__icon')).not.toBeNull();
    // The badge gets the keyboard focus, and the focus opens the tooltip (PG-12).
    expect(badge).toHaveAttribute('tabindex', '0');
    act(() => badge.focus());
    expect(badge).toHaveFocus();
    expect(await screen.findByRole('tooltip')).toHaveTextContent(BUDGET_STATUS.over.tooltip!);
  });

  it('shows the other statuses as a badge with a text and without an icon', () => {
    renderWithEui(<Harness />);
    for (const [row, label] of [['Miete', 'Im Budget'], ['Urlaub', 'Ohne Budget']] as const) {
      const badge = within(rowOf(row)).getByText(label).closest('.euiBadge') as HTMLElement;
      expect(badge.querySelector('svg')).toBeNull();
      expect(badge).not.toHaveAttribute('tabindex');
    }
  });

  it('shows the count of a group as a badge with a warning icon and a tooltip', async () => {
    renderWithEui(<Harness />);
    const badge = within(rowOf(/^Fixkosten/)).getByText('1 über Budget').closest('.euiBadge') as HTMLElement;
    // EUI loads the path of an icon after the first render: the test checks the icon element.
    expect(badge.querySelector('svg.euiBadge__icon')).not.toBeNull();
    fireEvent.mouseOver(badge);
    expect(await screen.findByRole('tooltip')).toHaveTextContent('1 von 2 Kategorien dieser Gruppe ist über dem Budget.');
    expect(rowOf(/^Variabel/).querySelector('.euiBadge')).toBeNull();
  });

  it('names an icon of EUI and a tooltip of fewer than 40 words for each status (H-5)', () => {
    for (const value of Object.values(BUDGET_STATUS)) {
      if (value.icon) expect(iconTypes).toContain(value.icon);
      // CR-4: only the warning status has an icon, the warning icon.
      expect(value.icon).toBe(value.severity === 'warning' ? 'warning' : undefined);
      if (value.tooltip) expect(value.tooltip.split(/\s+/).length).toBeLessThan(40);
    }
  });

  it('shows the account of a category as the tooltip of its name (F-12)', async () => {
    renderWithEui(<Harness />);
    const name = within(rowOf('Miete')).getByText('Miete');
    expect(name).toHaveAttribute('tabindex', '0');
    fireEvent.mouseOver(name);
    expect(await screen.findByRole('tooltip')).toHaveTextContent('Expenses:Miete');
  });
});

describe('GroupedPeriodTable: group rows that collapse (A-11, A-12, PG-12)', () => {
  const button = (name: string) => screen.getByRole('button', { name });

  it('has a button with the action as its label and `aria-expanded` in each group row', () => {
    renderWithEui(<Harness />);
    expect(button('Gruppe Fixkosten einklappen')).toHaveAttribute('aria-expanded', 'true');
    expect(button('Gruppe Variabel einklappen')).toHaveAttribute('aria-expanded', 'true');
    expect(button('Gruppe Fixkosten einklappen')).not.toHaveAttribute('aria-pressed');
  });

  it('hides the rows of the group after a click, and keeps the sums and the other group', async () => {
    const user = userEvent.setup();
    renderWithEui(<Harness />);
    await user.click(button('Gruppe Fixkosten einklappen'));
    expect(button('Gruppe Fixkosten ausklappen')).toHaveAttribute('aria-expanded', 'false');
    expect(within(table()).queryByRole('rowheader', { name: 'Miete' })).toBeNull();
    expect(within(table()).queryByRole('rowheader', { name: 'Energie' })).toBeNull();
    expect(cellsOf(/^Fixkosten/)).toEqual([euro('2.100'), euro('2.180'), euro('−80'), '1 über Budget']);
    expect(within(table()).getByRole('rowheader', { name: 'Urlaub' })).toBeInTheDocument();
    expect(cellsOf('Summe Ausgaben').slice(0, 3)).toEqual([euro('2.100'), euro('3.414'), euro('−1.314')]);
  });

  it.each([
    ['Enter', '{Enter}'],
    ['Space', ' '],
  ])('collapses and expands the group with the key %s, and keeps the focus on the button', async (_, key) => {
    const user = userEvent.setup();
    renderWithEui(<Harness />);
    // Wrap the focus in act. The focus opens the tooltip of EUI and changes its state.
    act(() => button('Gruppe Fixkosten einklappen').focus());
    await user.keyboard(key);
    expect(button('Gruppe Fixkosten ausklappen')).toHaveAttribute('aria-expanded', 'false');
    expect(within(table()).queryByRole('rowheader', { name: 'Miete' })).toBeNull();
    expect(button('Gruppe Fixkosten ausklappen')).toHaveFocus();
    await user.keyboard(key);
    expect(button('Gruppe Fixkosten einklappen')).toHaveAttribute('aria-expanded', 'true');
    expect(within(table()).getByRole('rowheader', { name: 'Miete' })).toBeInTheDocument();
  });

  it('reaches each group button with the Tab key', async () => {
    const user = userEvent.setup();
    // Both groups are collapsed: the 2 group buttons are the first 2 stops of the table.
    renderWithEui(<Harness start={['Fixkosten', 'Variabel']} />);
    await user.tab();
    expect(button('Gruppe Fixkosten ausklappen')).toHaveFocus();
    await user.tab();
    // The warning badge of the group row is the next stop, then the button of the next group.
    expect(screen.getByText('1 über Budget').closest('.euiBadge')).toHaveFocus();
    await user.tab();
    expect(button('Gruppe Variabel ausklappen')).toHaveFocus();
  });

  it('shows the label of the button as its tooltip', async () => {
    renderWithEui(<Harness />);
    fireEvent.mouseOver(button('Gruppe Variabel einklappen'));
    expect(await screen.findByRole('tooltip')).toHaveTextContent('Gruppe Variabel einklappen');
  });

  it('starts with the collapsed groups of the page', () => {
    renderWithEui(<Harness start={['Variabel']} />);
    expect(button('Gruppe Variabel ausklappen')).toHaveAttribute('aria-expanded', 'false');
    expect(within(table()).queryByRole('rowheader', { name: 'Urlaub' })).toBeNull();
    expect(within(table()).getByRole('rowheader', { name: 'Miete' })).toBeInTheDocument();
  });
});

describe('GroupedPeriodTable: layout (PG-4 to PG-7, PG-13)', () => {
  it('keeps the first column visible on horizontal scroll, with an edge, also in the footer', () => {
    renderWithEui(<Harness />);
    const sticky = table().querySelectorAll('[data-sticky="start"]');
    // The column title, 2 group rows, 3 rows and the footer.
    expect(sticky).toHaveLength(7);
    for (const cell of sticky) {
      // The edge of PG-13, and a level above the icons that scroll under the column.
      expect((cell as HTMLElement).style.borderInlineEnd).not.toBe('');
      expect((cell as HTMLElement).style.zIndex).toBe('1');
    }
    const footer = table().querySelector('tfoot [data-sticky="start"]') as HTMLElement;
    expect(footer.style.getPropertyValue('--euiTableCellStickyBackgroundColor')).not.toBe('');
  });

  it('shows each amount on one line with digits of equal width', () => {
    renderWithEui(<Harness />);
    const amount = within(rowOf('Miete')).getAllByRole('cell')[0].querySelector('.eui-textNumber') as HTMLElement;
    expect(amount.textContent).toBe(euro('1.800'));
    // EUI utility classes (IM-2): tabular numerals and no line break.
    expect(amount).toHaveClass('eui-textNumber', 'eui-textNoWrap');
    expect(amount.tagName).toBe('SPAN');
  });

  it('shows the names and the sums of the group rows and of the footer bold with <strong>', () => {
    renderWithEui(<Harness />);
    for (const name of ['Summe Ausgaben', /^Fixkosten/]) {
      const row = rowOf(name);
      const header = within(row).getByRole('rowheader');
      expect(header.querySelector('strong')?.textContent).toMatch(/Fixkosten|Summe Ausgaben/);
      const amounts = row.querySelectorAll('.eui-textNumber');
      expect(amounts).toHaveLength(3);
      for (const amount of amounts) {
        expect(amount.tagName).toBe('STRONG');
        expect(amount).toHaveClass('eui-textNoWrap');
      }
    }
  });

  it('indents a row under its group row', () => {
    renderWithEui(<Harness />);
    const name = within(rowOf('Miete')).getByRole('rowheader').querySelector('[style*="padding-inline-start"]');
    expect(name).toHaveTextContent('Miete');
    const group = within(rowOf(/^Fixkosten/)).getByRole('rowheader');
    expect(group.querySelector('[style*="padding-inline-start"]')).toBeNull();
  });
});
