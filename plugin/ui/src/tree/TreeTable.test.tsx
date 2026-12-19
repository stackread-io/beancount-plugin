import { describe, expect, it, vi } from 'vitest';
import { act, fireEvent, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MINUS, NBSP } from '../format';
import { EuiContext, EuiProvider } from '@elastic/eui';
import { euiI18nMapping } from '../i18n';
import { renderWithEui } from '../test/renderWithEui';
import { TreeTable, ancestorIds, visibleRows, type TreeTableProps, type TreeTableRow } from './TreeTable';

const rows: TreeTableRow[] = [
  {
    id: 'konten',
    name: 'Konten',
    amount: 12273.1,
    children: [
      {
        id: 'bank',
        name: 'Bank',
        amount: 12500,
        token: <span data-test-subj="token-bank" />,
        children: [
          { id: 'giro', name: 'Girokonto', amount: 4100 },
          { id: 'alt', name: 'Altes Sparbuch', amount: 0, badge: 'Geschlossen' },
        ],
      },
      { id: 'depot', name: 'Depot', amount: 1482.6, amountNote: `12${NBSP}FONDS` },
      { id: 'karte', name: 'Kreditkarte', amount: -312.4 },
    ],
  },
  { id: 'kategorien', name: 'Kategorien', children: [{ id: 'miete', name: 'Miete', amount: 13800 }] },
];

const texts: TreeTableProps['texts'] = {
  label: 'Kontenplan',
  nameColumn: 'Konto',
  amountColumn: 'Saldo',
  count: '5 Konten und Kategorien',
  collapse: (name) => `${name} zuklappen`,
  expand: (name) => `${name} aufklappen`,
  explanation: 'Ein Konto zeigt den Saldo des letzten gebuchten Tages.',
  empty: { title: 'Noch keine Konten', body: 'Lege im Chat ein Konto an.' },
};

function renderTree(change: Partial<TreeTableProps> = {}) {
  return renderWithEui(<TreeTable rows={rows} texts={texts} {...change} />);
}

/** The providers of renderWithEui, for a rerender that keeps the state of the tree. */
const withEui = (ui: React.ReactElement) => (
  <EuiProvider colorMode="light">
    <EuiContext i18n={{ mapping: euiI18nMapping }}>{ui}</EuiContext>
  </EuiProvider>
);
const subject = (name: string, root: ParentNode = document) => [...root.querySelectorAll<HTMLElement>(`[data-test-subj="${name}"]`)];
const row = (name: string) => screen.getByRole('rowheader', { name: new RegExp(`^${name}( Geschlossen)?$`) }).closest('tr')!;
const rowNames = () =>
  within(screen.getByRole('treegrid'))
    .getAllByRole('rowheader')
    .map((cell) => cell.querySelector('[data-tree-name]')!.textContent);

describe('visibleRows and ancestorIds', () => {
  it('gives each row its level and its parent, without the rows below a closed parent', () => {
    const all = visibleRows(rows, new Set());
    expect(all.map((item) => `${item.level} ${item.row.id}`)).toEqual([
      '1 konten', '2 bank', '3 giro', '3 alt', '2 depot', '2 karte', '1 kategorien', '2 miete',
    ]);
    expect(all[2].parentId).toBe('bank');
    expect(all[1].isParent).toBe(true);
    expect(all[2].isParent).toBe(false);
    expect(visibleRows(rows, new Set(['konten'])).map((item) => item.row.id)).toEqual(['konten', 'kategorien', 'miete']);
  });

  it('gives the rows above a row', () => {
    expect(ancestorIds(rows, 'giro')).toEqual(['konten', 'bank']);
    expect(ancestorIds(rows, 'konten')).toEqual([]);
    expect(ancestorIds(rows, 'unknown')).toEqual([]);
  });
});

describe('TreeTable (PT-17)', () => {
  it('renders a tree grid with a name, the count line, the two columns and the text line', () => {
    renderTree();
    expect(screen.getByRole('treegrid', { name: 'Kontenplan' })).toBeInTheDocument();
    expect(subject('treeTableCount')[0]).toHaveTextContent('5 Konten und Kategorien');
    expect(screen.getByRole('columnheader', { name: 'Konto' })).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: 'Saldo' })).toBeInTheDocument();
    expect(screen.getByText('Ein Konto zeigt den Saldo des letzten gebuchten Tages.')).toBeInTheDocument();
    expect(rowNames()).toEqual(['Konten', 'Bank', 'Girokonto', 'Altes Sparbuch', 'Depot', 'Kreditkarte', 'Kategorien', 'Miete']);
  });

  it('gives each row its level, a parent `aria-expanded`, and the name cell the role of the row header (N-5)', () => {
    renderTree();
    expect(row('Konten')).toHaveAttribute('role', 'row');
    expect(row('Konten')).toHaveAttribute('aria-level', '1');
    expect(row('Bank')).toHaveAttribute('aria-level', '2');
    expect(row('Girokonto')).toHaveAttribute('aria-level', '3');
    expect(row('Bank')).toHaveAttribute('aria-expanded', 'true');
    expect(row('Girokonto')).not.toHaveAttribute('aria-expanded');
    expect(row('Girokonto').querySelector('th')).toHaveAttribute('scope', 'row');
  });

  it('indents each level with a token of the theme and keeps a slot for the arrow (AP-15)', () => {
    renderTree();
    const slot = (name: string) => row(name).querySelector<HTMLElement>('[data-tree-indent]')!.style.inlineSize;
    // The slot is euiTheme.size.l (24px) plus one euiTheme.size.base (16px) for each level below
    // the first. jsdom 31 computes the calc() term, so the test compares the computed sum.
    const l = 24;
    const base = 16;
    expect(slot('Konten')).toBe(`calc(${l}px)`);
    expect(slot('Bank')).toBe(`calc(${l + 1 * base}px)`);
    expect(slot('Girokonto')).toBe(`calc(${l + 2 * base}px)`);
    // A row without children has the same slot, without a button.
    expect(within(row('Girokonto')).queryByRole('button')).toBeNull();
  });

  it('shows the amounts right-aligned, on one line, with tabular numerals (PG-4, PG-5, PG-7, F-1, F-2)', () => {
    renderTree();
    const amount = (name: string) => row(name).querySelector('td')!;
    expect(amount('Girokonto').textContent).toBe(`4.100,00${NBSP}€`);
    expect(amount('Kreditkarte').textContent).toBe(`${MINUS}312,40${NBSP}€`);
    expect(amount('Girokonto').querySelector('.euiTableCellContent')!.className).toMatch(/right/);
    // The EUI utility class eui-textNumber gives the tabular numerals (IM-2).
    expect(amount('Girokonto').querySelector('.eui-textNumber.eui-textNoWrap')).not.toBeNull();
  });

  it('shows the second line under the amount, a token and a badge', () => {
    renderTree();
    expect(row('Depot').querySelector('td')!.textContent).toBe(`1.482,60${NBSP}€12${NBSP}FONDS`);
    expect(subject('token-bank', row('Bank'))).toHaveLength(1);
    expect(within(row('Altes Sparbuch')).getByText('Geschlossen')).toHaveClass('euiBadge__text');
  });

  it('shows a row of the first level in bold, and an empty cell for a row without an amount (PG-23)', () => {
    renderTree();
    expect(row('Kategorien').querySelector('td')).toHaveTextContent('');
    expect(row('Kategorien').querySelector<HTMLElement>('[data-tree-name]')!.style.fontWeight).toBe('600');
    expect(row('Bank').querySelector<HTMLElement>('[data-tree-name]')!.style.fontWeight).toBe('');
  });

  it('collapses and opens a parent with its arrow button; the button and its tooltip name the action (A-11)', async () => {
    const user = userEvent.setup();
    renderTree();
    const collapse = screen.getByRole('button', { name: 'Bank zuklappen' });
    await user.hover(collapse);
    expect(await screen.findByRole('tooltip')).toHaveTextContent('Bank zuklappen');
    await user.click(collapse);
    expect(row('Bank')).toHaveAttribute('aria-expanded', 'false');
    expect(rowNames()).toEqual(['Konten', 'Bank', 'Depot', 'Kreditkarte', 'Kategorien', 'Miete']);
    // A collapsed parent keeps the sum of its row.
    expect(row('Bank').querySelector('td')!.textContent).toBe(`12.500,00${NBSP}€`);
    await user.click(screen.getByRole('button', { name: 'Bank aufklappen' }));
    expect(row('Bank')).toHaveAttribute('aria-expanded', 'true');
    expect(rowNames()).toContain('Girokonto');
  });

  it('has one tab stop: the first row, or the selected row (N-5)', () => {
    const { unmount } = renderTree();
    const stops = () => [...screen.getByRole('treegrid').querySelectorAll('[tabindex="0"]')];
    expect(stops()).toEqual([row('Konten')]);
    // The buttons and the links of the tree are not tab stops.
    for (const control of screen.getByRole('treegrid').querySelectorAll('button, a')) {
      expect((control as HTMLElement).tabIndex).toBeLessThan(0);
    }
    unmount();
    renderTree({ selectedId: 'giro', rowHref: (item) => `#tree/${item.id}` });
    expect(stops()).toEqual([row('Girokonto')]);
    for (const control of screen.getByRole('treegrid').querySelectorAll('button, a')) {
      expect((control as HTMLElement).tabIndex).toBeLessThan(0);
    }
  });

  it('leaves the tree with one Tab', async () => {
    const user = userEvent.setup();
    renderWithEui(
      <>
        <button type="button">Davor</button>
        <TreeTable rows={rows} texts={texts} rowHref={(item) => `#tree/${item.id}`} />
        <button type="button">Danach</button>
      </>,
    );
    await user.tab();
    expect(screen.getByRole('button', { name: 'Davor' })).toHaveFocus();
    await user.tab();
    expect(row('Konten')).toHaveFocus();
    await user.tab();
    expect(screen.getByRole('button', { name: 'Danach' })).toHaveFocus();
    await user.tab({ shift: true });
    expect(row('Konten')).toHaveFocus();
  });

  it('moves the focus with the arrow keys, Home and End (N-5)', async () => {
    const user = userEvent.setup();
    renderTree();
    act(() => row('Konten').focus());
    await user.keyboard('{ArrowDown}');
    expect(row('Bank')).toHaveFocus();
    await user.keyboard('{ArrowDown}{ArrowDown}');
    expect(row('Altes Sparbuch')).toHaveFocus();
    await user.keyboard('{ArrowUp}');
    expect(row('Girokonto')).toHaveFocus();
    await user.keyboard('{End}');
    expect(row('Miete')).toHaveFocus();
    await user.keyboard('{ArrowDown}');
    expect(row('Miete')).toHaveFocus();
    await user.keyboard('{Home}');
    expect(row('Konten')).toHaveFocus();
    // The row with the focus is the tab stop now.
    expect(row('Konten')).toHaveAttribute('tabindex', '0');
    expect(row('Miete').tabIndex).toBeLessThan(0);
  });

  it('opens and closes a parent with the right and the left arrow, and moves to the child and the parent', async () => {
    const user = userEvent.setup();
    renderTree();
    act(() => row('Bank').focus());
    await user.keyboard('{ArrowLeft}');
    expect(row('Bank')).toHaveAttribute('aria-expanded', 'false');
    expect(row('Bank')).toHaveFocus();
    // Left arrow on a closed parent: to its parent.
    await user.keyboard('{ArrowLeft}');
    expect(row('Konten')).toHaveFocus();
    await user.keyboard('{ArrowDown}{ArrowRight}');
    expect(row('Bank')).toHaveAttribute('aria-expanded', 'true');
    expect(row('Bank')).toHaveFocus();
    // Right arrow on an open parent: to its first child.
    await user.keyboard('{ArrowRight}');
    expect(row('Girokonto')).toHaveFocus();
    // Right arrow on a row without children: nothing. Left arrow: to its parent.
    await user.keyboard('{ArrowRight}');
    expect(row('Girokonto')).toHaveFocus();
    await user.keyboard('{ArrowLeft}');
    expect(row('Bank')).toHaveFocus();
  });

  it('selects a row one time with Enter and with a click, and opens its address', async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();
    window.location.hash = '';
    renderTree({ onSelect, rowHref: (item) => `#tree/${item.id}` });
    act(() => row('Girokonto').focus());
    await user.keyboard('{Enter}');
    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(onSelect.mock.calls[0][0].id).toBe('giro');
    expect(window.location.hash).toBe('#tree/giro');
    await user.click(row('Kreditkarte').querySelector('td')!);
    expect(onSelect).toHaveBeenCalledTimes(2);
    expect(window.location.hash).toBe('#tree/karte');
    // The name is a link to the address of the row.
    expect(within(row('Depot')).getByRole('link', { name: 'Depot' })).toHaveAttribute('href', '#tree/depot');
    // The arrow button does not select the row.
    await user.click(screen.getByRole('button', { name: 'Bank zuklappen' }));
    expect(onSelect).toHaveBeenCalledTimes(2);
  });

  it('gives the focus back to the row after a click on its link or its arrow button (N-5)', async () => {
    const user = userEvent.setup();
    renderTree({ rowHref: (item) => `#tree/${item.id}` });
    await user.click(within(row('Girokonto')).getByRole('link', { name: 'Girokonto' }));
    expect(row('Girokonto')).toHaveFocus();
    await user.keyboard('{ArrowDown}');
    expect(row('Altes Sparbuch')).toHaveFocus();
    await user.click(screen.getByRole('button', { name: 'Bank zuklappen' }));
    expect(row('Bank')).toHaveFocus();
    await user.keyboard('{ArrowDown}');
    expect(row('Depot')).toHaveFocus();
  });

  it('selects a row with Space, and keeps a parent closed when the rows change', async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();
    const { rerender } = renderTree({ onSelect, selectedId: 'giro' });
    act(() => row('Depot').focus());
    await user.keyboard(' ');
    expect(onSelect).toHaveBeenCalledTimes(1);
    await user.click(screen.getByRole('button', { name: 'Bank zuklappen' }));
    rerender(withEui(<TreeTable rows={[...rows]} texts={texts} onSelect={onSelect} selectedId="giro" />));
    expect(row('Bank')).toHaveAttribute('aria-expanded', 'false');
  });

  it('names a row header with its token, its name and its badge, without the arrow button', () => {
    renderTree();
    expect(screen.getByRole('rowheader', { name: 'Bank' })).toBeInTheDocument();
    expect(screen.getByRole('rowheader', { name: 'Altes Sparbuch Geschlossen' })).toBeInTheDocument();
  });

  it('is not clickable without an address and without onSelect', () => {
    renderTree();
    expect(row('Bank')).not.toHaveClass('euiTableRow-isClickable');
  });

  it('marks the selected row with `aria-current`, the selected background and a line (CR-4)', () => {
    renderTree({ selectedId: 'giro' });
    expect(row('Girokonto')).toHaveAttribute('aria-current', 'true');
    expect(row('Girokonto')).toHaveClass('euiTableRow-isSelected');
    const [line] = subject('treeTableSelectedLine', row('Girokonto'));
    expect(line.style.borderInlineStart).toMatch(/^2px solid/);
    expect(row('Bank')).not.toHaveAttribute('aria-current');
    expect(subject('treeTableSelectedLine')).toHaveLength(1);
  });

  it('opens the rows above a selected row', async () => {
    const user = userEvent.setup();
    const { rerender } = renderTree();
    await user.click(screen.getByRole('button', { name: 'Konten zuklappen' }));
    expect(rowNames()).not.toContain('Girokonto');
    rerender(withEui(<TreeTable rows={rows} texts={texts} selectedId="giro" />));
    expect(row('Konten')).toHaveAttribute('aria-expanded', 'true');
    expect(row('Girokonto')).toHaveAttribute('aria-current', 'true');
  });

  it('moves the line of the selection to the closed row that hides the selected row (CR-4)', async () => {
    const user = userEvent.setup();
    renderTree({ selectedId: 'giro' });
    await user.click(screen.getByRole('button', { name: 'Bank zuklappen' }));
    expect(subject('treeTableSelectedLine', row('Bank'))).toHaveLength(1);
    expect(row('Bank')).not.toHaveAttribute('aria-current');
    await user.click(screen.getByRole('button', { name: 'Konten zuklappen' }));
    expect(subject('treeTableSelectedLine', row('Konten'))).toHaveLength(1);
    expect(subject('treeTableSelectedLine')).toHaveLength(1);
  });

  it('shows the focus on the row for the keyboard (PG-12)', () => {
    renderTree();
    const first = row('Konten');
    fireEvent.focus(first);
    // jsdom matches :focus-visible for a focus without a pointer.
    act(() => first.focus());
    expect(first.style.outline).toMatch(/^2px solid/);
    fireEvent.blur(first);
    expect(first.style.outline).toBe('');
  });

  it('shows an empty state for a tree without rows (ST-1)', () => {
    renderTree({ rows: [] });
    expect(screen.getByRole('heading', { name: 'Noch keine Konten' })).toBeInTheDocument();
    expect(screen.getByText('Lege im Chat ein Konto an.')).toBeInTheDocument();
    expect(screen.queryByRole('treegrid')).toBeNull();
  });
});
