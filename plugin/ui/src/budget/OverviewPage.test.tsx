import { describe, expect, it, vi } from 'vitest';
import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ERROR_STATES, NO_BOOK } from '../app/PageState';
import { BookDataProvider } from '../data/BookData';
import { demoHousehold } from '../demo/haushalt';
import { MINUS, NBSP } from '../format';
import type { Book, ReportData } from '../report/types';
import { FakeSource } from '../test/fakeSource';
import { renderWithEui } from '../test/renderWithEui';
import { OverviewPage, OverviewView } from './OverviewPage';
import { BUDGET_STATUS, budgetMonthsText, countText, OVERVIEW_TERMS, overviewTables, overviewTerms, periodText, staleDataTitle } from './overview';
import { periodRows } from './model';

const demo = (): ReportData => ({ books: [demoHousehold()], isDemo: true });
const withBook = (change: (book: Book) => Book): ReportData => ({ books: [change(demoHousehold())], isDemo: false });

const INCOME = 'Einnahmen nach Kategorie, Jänner–Dezember 2026';
const EXPENSES = 'Ausgaben nach Gruppe und Kategorie, Jänner–Dezember 2026';
/** EUI marks a part for a test with `data-test-subj`. */
const countLine = () => document.querySelector('[data-test-subj="overviewCount"]');
const table = (name: string) => screen.getByRole('table', { name });
const rowOf = (name: string | RegExp, tableName = EXPENSES) =>
  within(table(tableName)).getByRole('rowheader', { name }).closest('tr')!;
const cellsOf = (name: string | RegExp, tableName = EXPENSES) =>
  within(rowOf(name, tableName))
    .getAllByRole('cell')
    .map((cell) => cell.textContent ?? '');
/** "1.234 €" or "−80 €" as a number. */
const amount = (text: string): number =>
  Number(text.replace(`${NBSP}€`, '').replace(/\./g, '').replace(MINUS, '-').replace('+', '').replace('±', ''));

describe('OverviewView: page header (PG-1, Q11)', () => {
  it('shows the title, the last booked day and no action', () => {
    renderWithEui(<OverviewView data={demo()} />);
    expect(screen.getByRole('heading', { name: 'Übersicht', level: 1 })).toBeInTheDocument();
    expect(screen.getByText('Gebucht bis 07.12.2026.')).toBeInTheDocument();
    // The page does not write (ST-2): the only buttons are the period, the search, the filters, the
    // terms and the group buttons.
    const buttons = screen.getAllByRole('button').map((button) => button.textContent || button.getAttribute('aria-label'));
    expect(buttons).toEqual([
      'Jänner–Dezember 2026',
      'Suchsyntax anzeigen',
      'Über Budget (3)',
      'Ohne Budget',
      'Gruppe4',
      'Begriffe anzeigen',
      'Gruppe Einnahmen einklappen',
      'Gruppe Fixkosten einklappen',
      'Gruppe Variabel einklappen',
      'Gruppe Sparen und Kredit einklappen',
    ]);
  });

  it('starts with the search, the chart and the tables, not with a row of metrics (AP-1)', () => {
    const { container } = renderWithEui(<OverviewView data={demo()} />);
    expect(container.querySelector('.euiStat')).toBeNull();
    // The headings: the page title and the title of the chart (ticket #205).
    expect(screen.getAllByRole('heading').map((heading) => heading.textContent)).toEqual([
      'Übersicht',
      'Gebucht in € je Monat nach Gruppe, Jänner–Dezember 2026',
    ]);
  });
});

describe('OverviewView: the demo book (PT-16)', () => {
  it('shows the count line "18 Kategorien in 4 Gruppen" (TB-2)', () => {
    renderWithEui(<OverviewView data={demo()} />);
    expect(countLine()).toHaveTextContent('18 Kategorien in 4 Gruppen');
  });

  it('shows two tables in one panel: income, then the expense groups (V3)', () => {
    renderWithEui(<OverviewView data={demo()} />);
    const headers = (name: string) =>
      within(table(name))
        .getAllByRole('columnheader')
        .map((header) => header.textContent);
    expect(headers(INCOME)).toEqual(['Kategorie', 'Budget', 'Eingenommen', 'Unterschied zum Budget']);
    expect(headers(EXPENSES)).toEqual(['Kategorie', 'Budget', 'Ausgegeben', 'Übrig', 'Status']);
    expect(table(INCOME).closest('.euiPanel')).toBe(table(EXPENSES).closest('.euiPanel'));
    expect(table(INCOME).compareDocumentPosition(table(EXPENSES)) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('shows 4 group rows with the count of their categories', () => {
    renderWithEui(<OverviewView data={demo()} />);
    expect([...document.querySelectorAll('[data-test-subj="periodTableGroupRow"]')]).toHaveLength(4);
    expect(rowOf(/^Einnahmen/, INCOME)).toHaveTextContent('Einnahmen (4)');
    expect(rowOf(/^Fixkosten/)).toHaveTextContent('Fixkosten (5)');
    expect(rowOf(/^Variabel/)).toHaveTextContent('Variabel (7)');
    expect(rowOf(/^Sparen und Kredit/)).toHaveTextContent('Sparen und Kredit (2)');
  });

  it('shows in each group row the sums of its categories, and in the footer the sums of the expenses', () => {
    renderWithEui(<OverviewView data={demo()} />);
    const footer = [0, 0, 0];
    for (const [tableName, group] of [
      [INCOME, 'Einnahmen'],
      [EXPENSES, 'Fixkosten'],
      [EXPENSES, 'Variabel'],
      [EXPENSES, 'Sparen und Kredit'],
    ] as const) {
      const rows = within(table(tableName)).getAllByRole('row');
      const start = rows.indexOf(rowOf(new RegExp(`^${group}`), tableName));
      const sums = [0, 0, 0];
      let count = 0;
      for (const row of rows.slice(start + 1)) {
        if (row.getAttribute('data-test-subj') === 'periodTableGroupRow' || row.closest('tfoot')) break;
        const cells = within(row).getAllByRole('cell');
        sums.forEach((_, index) => (sums[index] += amount(cells[index].textContent ?? '')));
        count += 1;
      }
      expect(count, group).toBeGreaterThan(0);
      expect(cellsOf(new RegExp(`^${group}`), tableName).slice(0, 3).map(amount), group).toEqual(sums);
      if (tableName === EXPENSES) sums.forEach((value, index) => (footer[index] += value));
    }
    expect(cellsOf('Summe Ausgaben').slice(0, 3).map(amount)).toEqual(footer);
    // "Übrig" of each sum is its budget minus its spent amount.
    expect(footer[2]).toBe(footer[0] - footer[1]);
  });

  it('shows "Übrig" without "+" and "Unterschied zum Budget" with a sign (R9, F-4)', () => {
    renderWithEui(<OverviewView data={demo()} />);
    expect(cellsOf('Internet und Telefon')[2]).toBe(`62${NBSP}€`);
    expect(cellsOf('Miete')[2]).toBe(`0${NBSP}€`);
    expect(cellsOf('Energie')[2]).toBe(`${MINUS}115${NBSP}€`);
    expect(cellsOf('Gehalt Teilzeit', INCOME)[2]).toBe(`±0${NBSP}€`);
    expect(cellsOf('Gehalt Vollzeit', INCOME)[2]).toBe(`${MINUS}2.840${NBSP}€`);
    expect(table(EXPENSES).textContent).not.toContain('+');
  });

  it('marks a category above its budget with the badge "Über Budget", an icon and a tooltip (CR-4, V15)', async () => {
    const user = userEvent.setup();
    renderWithEui(<OverviewView data={demo()} />);
    const [budget, spent, , status] = cellsOf('Energie');
    expect(amount(spent)).toBeGreaterThan(amount(budget));
    expect(status).toBe('Über Budget');
    const badge = within(rowOf('Energie')).getByText('Über Budget').closest('.euiBadge') as HTMLElement;
    expect(badge.querySelector('svg.euiBadge__icon')).not.toBeNull();
    await user.hover(badge);
    expect(await screen.findByRole('tooltip')).toHaveTextContent(
      'Über Budget. Frag im Chat nach den Buchungen dieser Kategorie, oder pass das Budget in einem neuen Plan an.',
    );
  });

  it('shows a status with a text in each expense row, and no status in an income row', () => {
    renderWithEui(<OverviewView data={demo()} />);
    const labels = Object.values(BUDGET_STATUS).map((value) => value.label);
    for (const row of within(table(EXPENSES)).getAllByRole('row')) {
      if (row.closest('thead, tfoot') || row.getAttribute('data-test-subj') === 'periodTableGroupRow') continue;
      expect(labels).toContain(within(row).getAllByRole('cell')[3].textContent);
    }
    expect(table(INCOME).querySelector('.euiBadge')).toBeNull();
  });

  it('shows the count of the categories over the budget in the group row', () => {
    renderWithEui(<OverviewView data={demo()} />);
    expect(cellsOf(/^Fixkosten/)[3]).toBe('1 über Budget');
    expect(cellsOf(/^Variabel/)[3]).toBe('2 über Budget');
    expect(cellsOf(/^Sparen und Kredit/)[3]).toBe('');
  });
});

describe('OverviewView: group rows that collapse', () => {
  it.each([
    ['the mouse', async (user: ReturnType<typeof userEvent.setup>, button: HTMLElement) => user.click(button)],
    ['Enter', async (user: ReturnType<typeof userEvent.setup>, button: HTMLElement) => (act(() => button.focus()), user.keyboard('{Enter}'))],
    ['Space', async (user: ReturnType<typeof userEvent.setup>, button: HTMLElement) => (act(() => button.focus()), user.keyboard(' '))],
  ])('hides the categories of a group with %s and sets aria-expanded to false', async (_, activate) => {
    const user = userEvent.setup();
    renderWithEui(<OverviewView data={demo()} />);
    expect(within(table(EXPENSES)).getByRole('rowheader', { name: 'Miete' })).toBeInTheDocument();
    await activate(user, screen.getByRole('button', { name: 'Gruppe Fixkosten einklappen' }));
    expect(screen.getByRole('button', { name: 'Gruppe Fixkosten ausklappen' })).toHaveAttribute('aria-expanded', 'false');
    expect(within(table(EXPENSES)).queryByRole('rowheader', { name: 'Miete' })).toBeNull();
    // The other groups, the count line and the footer do not change.
    expect(within(table(EXPENSES)).getByRole('rowheader', { name: 'Lebensmittel' })).toBeInTheDocument();
    expect(countLine()).toHaveTextContent('18 Kategorien in 4 Gruppen');
    expect(screen.getByRole('button', { name: 'Gruppe Variabel einklappen' })).toHaveAttribute('aria-expanded', 'true');
  });

  it('collapses the income group in its own table', async () => {
    const user = userEvent.setup();
    renderWithEui(<OverviewView data={demo()} />);
    await user.click(screen.getByRole('button', { name: 'Gruppe Einnahmen einklappen' }));
    expect(within(table(INCOME)).queryByRole('rowheader', { name: 'Familienbeihilfe' })).toBeNull();
    expect(within(table(INCOME)).getAllByRole('row')).toHaveLength(2);
  });
});

describe('OverviewView: terms (H-25 to H-27)', () => {
  it('opens one list with the terms of the columns from the link "Begriffe anzeigen"', async () => {
    const user = userEvent.setup();
    renderWithEui(<OverviewView data={demo()} />);
    await user.click(screen.getByRole('button', { name: 'Begriffe anzeigen' }));
    const dialog = await screen.findByRole('dialog');
    // Q12b of spec #450: the popover title is the noun "Begriffe".
    expect(within(dialog).getByText('Begriffe')).toBeInTheDocument();
    expect(within(dialog).getAllByRole('term').map((term) => term.textContent)).toEqual([
      'Budget',
      'Ausgegeben',
      'Übrig',
      'Eingenommen',
      'Unterschied zum Budget',
    ]);
    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it('has a term for each amount column, and each definition is a full sentence (L-11)', () => {
    const tables = overviewTables(periodRows(demo().books, { from: '2026-01', to: '2026-12' }), { from: '2026-01', to: '2026-12' });
    const columns = new Set([...tables.income!.columns, ...tables.expenses!.columns].map((column) => column.name));
    expect(new Set(OVERVIEW_TERMS.map((item) => item.term))).toEqual(columns);
    for (const item of OVERVIEW_TERMS) expect(item.definition).toMatch(/^[A-ZÄÖÜ].*\.$/);
  });
});

describe('OverviewView: states', () => {
  it('shows the empty state "Keine Buchungen in diesem Zeitraum" under the page header (ST-1, ST-2)', () => {
    renderWithEui(
      <OverviewView
        data={withBook((book) => ({
          ...book,
          transactions: [],
          categories: book.categories.map((category) => ({ ...category, budget: category.budget.map(() => 0) })),
        }))}
      />,
    );
    expect(screen.getByRole('heading', { name: 'Übersicht', level: 1 })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Keine Buchungen in diesem Zeitraum', level: 2 })).toBeInTheDocument();
    expect(
      screen.getByText(
        'Das Haushaltsbuch hat für Jänner–Dezember 2026 keine Buchung und kein Budget. Importiere im Chat einen Kontoauszug.',
      ),
    ).toBeInTheDocument();
    // In the running year only the chat has the action: no button but the period control.
    expect(screen.getAllByRole('button').map((button) => button.textContent)).toEqual(['Jänner–Dezember 2026']);
    expect(screen.queryByRole('table')).toBeNull();
  });

  it('shows the empty state without a period for data without a book', () => {
    renderWithEui(<OverviewView data={{ books: [], isDemo: false }} />);
    expect(screen.getByRole('heading', { name: 'Keine Buchungen in diesem Zeitraum', level: 2 })).toBeInTheDocument();
    expect(screen.queryByText(/Gebucht bis/)).toBeNull();
  });

  it('shows only the expense table for a book without income', () => {
    renderWithEui(
      <OverviewView
        data={withBook((book) => ({ ...book, categories: book.categories.filter((category) => category.kind === 'expense') }))}
      />,
    );
    expect(screen.getAllByRole('table')).toHaveLength(1);
    expect(countLine()).toHaveTextContent('14 Kategorien in 3 Gruppen');
  });

  it('shows the period up to the running month in the names of the tables (Q11)', () => {
    renderWithEui(<OverviewView data={withBook((book) => ({ ...book, today: '2026-03-10' }))} />);
    expect(screen.getByRole('table', { name: 'Einnahmen nach Kategorie, Jänner–März 2026' })).toBeInTheDocument();
    expect(screen.getByText('Gebucht bis 10.03.2026.')).toBeInTheDocument();
  });

  it('shows the error banner of a local book that cannot be read (E-16)', () => {
    renderWithEui(<OverviewView data={{ ...demo(), loadError: { line: 3 } }} />);
    expect(screen.getByText('Das Buch kann nicht gelesen werden')).toBeInTheDocument();
    expect(screen.getByText(/Bis dahin zeigt die Seite „Übersicht“ das Testbuch\./)).toBeInTheDocument();
    expect(screen.getAllByRole('table')).toHaveLength(2);
  });
});

describe('OverviewPage: states of the data (ST-4, E-15)', () => {
  function renderPage(source: FakeSource) {
    return renderWithEui(
      <BookDataProvider source={source}>
        <OverviewPage />
      </BookDataProvider>,
    );
  }

  it('shows a skeleton with the label "Übersicht wird geladen" under the page header, then the tables', async () => {
    renderPage(new FakeSource());
    expect(screen.getByRole('heading', { name: 'Übersicht', level: 1 })).toBeInTheDocument();
    expect(screen.getByRole('progressbar', { name: 'Übersicht wird geladen' })).toBeInTheDocument();
    expect(await screen.findByText('18 Kategorien in 4 Gruppen')).toBeInTheDocument();
    expect(screen.queryByRole('progressbar')).toBeNull();
  });

  it('shows "Noch kein Buch" under the page header when the directory has no book', async () => {
    const source = new FakeSource();
    source.version = { has_book: false, version: '', build: 'b1' };
    renderPage(source);
    expect(await screen.findByRole('heading', { name: NO_BOOK.title, level: 2 })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Übersicht', level: 1 })).toBeInTheDocument();
  });

  it('shows the error state under the page header when the tool fails', async () => {
    const source = new FakeSource();
    source.reportAnswer = 'tool';
    renderPage(source);
    expect(await screen.findByRole('heading', { name: ERROR_STATES.tool.title, level: 2 })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Übersicht', level: 1 })).toBeInTheDocument();
  });
});

describe('texts of the page', () => {
  it('writes a period of one month and of more months (F-10)', () => {
    expect(periodText({ from: '2026-12', to: '2026-12' })).toBe('Dezember 2026');
    expect(periodText({ from: '2026-01', to: '2026-12' })).toBe('Jänner–Dezember 2026');
    expect(periodText({ from: '2025-11', to: '2026-02' })).toBe('November 2025–Februar 2026');
  });

  it('writes the count line with the singular and the plural', () => {
    expect(countText(18, 4)).toBe('18 Kategorien in 4 Gruppen');
    expect(countText(1, 1)).toBe('1 Kategorie in 1 Gruppe');
    expect(countText(1234, 2)).toBe('1.234 Kategorien in 2 Gruppen');
  });

  it('writes the tooltip of a group for one and for more categories over the budget', () => {
    const rows = periodRows(demo().books, { from: '2026-01', to: '2026-12' });
    const groups = overviewTables(rows, { from: '2026-01', to: '2026-12' }).expenses!.groups;
    expect(groups.map((group) => group.warning)).toEqual([
      { label: '1 über Budget', tooltip: '1 von 5 Kategorien dieser Gruppe ist über dem Budget.' },
      { label: '2 über Budget', tooltip: '2 von 7 Kategorien dieser Gruppe sind über dem Budget.' },
      undefined,
    ]);
    const single = overviewTables(rows.filter((row) => row.label === 'Energie'), { from: '2026-01', to: '2026-12' });
    expect(single.expenses!.groups[0].warning?.tooltip).toBe('Die Kategorie dieser Gruppe ist über dem Budget.');
  });
});

describe('OverviewView: the period (ticket #203, FL-8, PG-3)', () => {
  const button = () => screen.getByRole('button', { name: /^Zeitraum auswählen, / });

  it('shows the running year up to the running month without a period in the hash (Q11)', () => {
    renderWithEui(<OverviewView data={demo()} />);
    expect(button()).toHaveTextContent('Jänner–Dezember 2026');
    expect(table(EXPENSES)).toBeInTheDocument();
  });

  it('writes "von" and "bis" into the hash when the user selects "Letzter Monat"', async () => {
    const user = userEvent.setup();
    const onNavigate = vi.fn();
    renderWithEui(<OverviewView data={demo()} onNavigate={onNavigate} />);
    await user.click(button());
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Letzter Monat' }));
    expect(onNavigate).toHaveBeenCalledWith('#budget/uebersicht?von=2026-11&bis=2026-11');
  });

  it('shows the values of the period of the hash (a reload keeps it)', () => {
    renderWithEui(<OverviewView data={demo()} subPath="?von=2026-11&bis=2026-11" />);
    expect(button()).toHaveTextContent(/^November 2026$/);
    const november = 'Ausgaben nach Gruppe und Kategorie, November 2026';
    expect(table(november)).toBeInTheDocument();
    const rows = periodRows(demo().books, { from: '2026-11', to: '2026-11' });
    const miete = rows.find((row) => row.label === 'Miete')!;
    expect(amount(cellsOf('Miete', november)[0])).toBe(miete.budget);
    expect(amount(cellsOf('Miete', november)[1])).toBe(miete.booked);
  });

  it('keeps the other parameters of the hash, for example the search', async () => {
    const user = userEvent.setup();
    const onNavigate = vi.fn();
    renderWithEui(<OverviewView data={demo()} subPath="?q=miete" onNavigate={onNavigate} />);
    await user.click(button());
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Dieser Monat' }));
    expect(onNavigate).toHaveBeenCalledWith('#budget/uebersicht?q=miete&von=2026-12&bis=2026-12');
  });

  it('gives the default period for a wrong value in the hash', () => {
    for (const subPath of ['?von=2026-13&bis=2026-12', '?von=2026-05&bis=2026-03', '?von=2026-01&bis=2027-06', '?von=x']) {
      const { unmount } = renderWithEui(<OverviewView data={demo()} subPath={subPath} />);
      expect(button()).toHaveTextContent('Jänner–Dezember 2026');
      unmount();
    }
  });

  it('shows the empty state with the action "Dieses Jahr anzeigen" for a period without data (ST-2)', async () => {
    const user = userEvent.setup();
    const onNavigate = vi.fn();
    renderWithEui(<OverviewView data={demo()} subPath="?von=2020-01&bis=2020-12" onNavigate={onNavigate} />);
    expect(button()).toHaveTextContent('Jänner–Dezember 2020');
    expect(screen.getByRole('heading', { name: 'Keine Buchungen in diesem Zeitraum', level: 2 })).toBeInTheDocument();
    expect(screen.getByText('Das Haushaltsbuch hat für Jänner–Dezember 2020 keine Buchung und kein Budget.')).toBeInTheDocument();
    expect(screen.queryByRole('table')).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Dieses Jahr anzeigen' }));
    expect(onNavigate).toHaveBeenCalledWith('#budget/uebersicht?von=2026-01&bis=2026-12');
  });
});

describe('OverviewView: a period without budget months (V5, V20, ticket #206)', () => {
  const noBudget = (): ReportData =>
    withBook((book) => ({
      ...book,
      categories: book.categories.map((category) => ({ ...category, budget: category.budget.map(() => 0) })),
    }));

  it('shows only the booked amounts: no column "Budget", "Übrig" or "Status"', () => {
    renderWithEui(<OverviewView data={noBudget()} today="2026-12-07" />);
    const headers = (name: string) =>
      within(table(name))
        .getAllByRole('columnheader')
        .map((header) => header.textContent);
    expect(headers(INCOME)).toEqual(['Kategorie', 'Eingenommen']);
    expect(headers(EXPENSES)).toEqual(['Kategorie', 'Ausgegeben']);
    expect(screen.queryByText('Ohne Budget')).toBeNull();
    expect(screen.queryByText(/über Budget/i)).toBeNull();
    expect(document.querySelector('[data-test-subj="overviewBudgetMonths"]')).toBeNull();
  });

  it('shows no toggle: only the menu "Gruppe" stays in the filter group', () => {
    renderWithEui(<OverviewView data={noBudget()} today="2026-12-07" />);
    expect(screen.queryByRole('button', { name: /^Über Budget/ })).toBeNull();
    expect(screen.queryByRole('button', { name: /^Ohne Budget/ })).toBeNull();
    expect(screen.getAllByRole('button').map((button) => button.textContent)).toContain('Gruppe4');
  });

  it('lists only the terms of the columns that show (H-26)', async () => {
    const user = userEvent.setup();
    renderWithEui(<OverviewView data={noBudget()} today="2026-12-07" />);
    await user.click(screen.getByRole('button', { name: 'Begriffe anzeigen' }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText('Ausgegeben')).toBeInTheDocument();
    expect(within(dialog).getByText('Eingenommen')).toBeInTheDocument();
    expect(within(dialog).queryByText('Budget')).toBeNull();
    expect(within(dialog).queryByText('Übrig')).toBeNull();
  });

  it('has a search with only the fields that show: a budget field is an error', async () => {
    renderWithEui(<OverviewView data={noBudget()} today="2026-12-07" subPath="?q=budget%3E0" />);
    // The error shows after a pause (E-17). The tables keep each category.
    expect(await screen.findByText(/budget/i, { selector: '.euiFormErrorText' }, { timeout: 3000 })).toBeInTheDocument();
    renderWithEui(<OverviewView data={noBudget()} today="2026-12-07" subPath="?q=ausgegeben%3E1000" />);
    expect(screen.getAllByRole('table').length).toBeGreaterThan(0);
  });
});

describe('OverviewView: a period with budget entries only in some months (V20, F-11)', () => {
  const book: Book = {
    year: 2026,
    today: '2026-03-10',
    openingBalance: 0,
    overdraftLimit: 0,
    categories: [
      { account: 'Expenses:Lebensmittel', label: 'Lebensmittel', kind: 'expense', group: 'Variabel', budget: [0, 400, 400, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
      { account: 'Expenses:Miete', label: 'Miete', kind: 'expense', group: 'Fixkosten', budget: [0, 900, 900, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
    ],
    transactions: [
      { date: '2026-01-10', account: 'Expenses:Lebensmittel', payee: 'Supermarkt', amount: 1000 },
      { date: '2026-02-10', account: 'Expenses:Lebensmittel', payee: 'Supermarkt', amount: 300 },
      { date: '2026-03-02', account: 'Expenses:Lebensmittel', payee: 'Supermarkt', amount: 100 },
      { date: '2026-02-03', account: 'Expenses:Miete', payee: 'Hausverwaltung', amount: 900 },
    ],
    schedules: [],
    notes: [],
    entries: [],
    events: [],
    accounts: [],
  };
  const data: ReportData = { books: [book], isDemo: false };
  const tableName = 'Ausgaben nach Gruppe und Kategorie, Jänner–März 2026';

  it('names the budget months in a text line under the tables', () => {
    renderWithEui(<OverviewView data={data} today="2026-03-10" />);
    expect(document.querySelector('[data-test-subj="overviewBudgetMonths"]')).toHaveTextContent(
      'Budget und Status zählen nur die Monate mit Budget: Februar–März 2026.',
    );
  });

  it('gives the status of a row only from the budget months', () => {
    renderWithEui(<OverviewView data={data} today="2026-03-10" />);
    // 1.400 € booked in the period, but only 400 € in Februar and März, against a budget of 800 €.
    expect(cellsOf('Lebensmittel', tableName)).toEqual([`800${NBSP}€`, `1.400${NBSP}€`, `${MINUS}600${NBSP}€`, 'Im Budget']);
  });

  it('shows no text line when each month of the period has budget entries', () => {
    renderWithEui(<OverviewView data={data} today="2026-03-10" subPath="?von=2026-02&bis=2026-03" />);
    expect(document.querySelector('[data-test-subj="overviewBudgetMonths"]')).toBeNull();
  });
});

describe('OverviewView: old data (Q16)', () => {
  const callout = () => document.querySelector('[data-test-subj="overviewStaleData"]');

  it('shows the callout with the count of days when today is 6 days after the last booked day', () => {
    renderWithEui(<OverviewView data={demo()} today="2026-12-13" />);
    expect(callout()?.textContent).toContain(`Letzte Buchung vor 6${NBSP}Tagen`);
    expect(callout()).toHaveTextContent('Importiere im Chat einen Kontoauszug, dann sind die Werte aktuell.');
    // ST-2: the import is in the chat, so the callout has no button.
    expect(within(callout() as HTMLElement).queryByRole('button')).toBeNull();
  });

  it('shows no callout when today is the last booked day', () => {
    renderWithEui(<OverviewView data={demo()} today="2026-12-07" />);
    expect(callout()).toBeNull();
  });

  it('shows the callout also above the empty state of a period without data', () => {
    renderWithEui(<OverviewView data={demo()} today="2026-12-08" subPath="?von=2020-01&bis=2020-02" />);
    expect(callout()?.textContent).toContain(`Letzte Buchung vor 1${NBSP}Tag`);
  });
});

describe('texts of the states (ticket #206)', () => {
  it('writes the title of the callout with the singular and the plural (F-7)', () => {
    expect(staleDataTitle(1)).toBe(`Letzte Buchung vor 1${NBSP}Tag`);
    expect(staleDataTitle(6)).toBe(`Letzte Buchung vor 6${NBSP}Tagen`);
    expect(staleDataTitle(1234)).toBe(`Letzte Buchung vor 1.234${NBSP}Tagen`);
  });

  it('writes the budget months as runs, and no text for all or no months', () => {
    expect(budgetMonthsText(['2027-01', '2027-02', '2027-12'], 24)).toBe(
      'Budget und Status zählen nur die Monate mit Budget: Jänner–Februar 2027, Dezember 2027.',
    );
    expect(budgetMonthsText(['2027-01'], 1)).toBeNull();
    expect(budgetMonthsText([], 12)).toBeNull();
  });

  it('keeps all terms with a budget, and only the booked amounts without one', () => {
    expect(overviewTerms(true)).toBe(OVERVIEW_TERMS);
    expect(overviewTerms(false).map((item) => item.term)).toEqual(['Ausgegeben', 'Eingenommen']);
  });
});
