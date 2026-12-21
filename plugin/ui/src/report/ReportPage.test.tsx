import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ERROR_STATES, NO_BOOK, RELOAD_LABEL } from '../app/PageState';
import { BookDataProvider } from '../data/BookData';
import { demoHousehold } from '../demo/haushalt';
import { NBSP } from '../format';
import { stubChartSize } from '../test/chartSize';
import { FakeSource, setTabVisible } from '../test/fakeSource';
import { expectNoSkippedLevel, titleSize } from '../test/headings';
import { renderWithEui } from '../test/renderWithEui';
import {
  differenceHash,
  forecastHash,
  parseForecastState,
  parseReportPath,
  reportHash,
  REPORT_HASH,
  reportSegments,
  ReportPage,
  ReportView,
} from './ReportPage';
import type { Book, ReportData } from './types';

stubChartSize();

const demo = (): ReportData => ({ books: [demoHousehold()], isDemo: true });

function withBook(change: (book: Book) => Book, isDemo = false): ReportData {
  return { books: [change(demoHousehold())], isDemo };
}

async function renderReport(data: ReportData, subPath?: string, onNavigate?: (hash: string) => void) {
  renderWithEui(<ReportView subPath={subPath} data={data} onNavigate={onNavigate} />);
  await waitFor(() => expect(screen.queryByRole('progressbar')).not.toBeInTheDocument());
}

/** The titles of the charts and the empty states: the headings of level 2. */
const headings = () => screen.getAllByRole('heading', { level: 2 }).map((heading) => heading.textContent);

/** The entries of the legend of the chart. The year grid uses the same words. */
const legend = () =>
  within(screen.getByRole('list', { name: 'Legende' }))
    .getAllByRole('listitem')
    .map((item) => item.textContent);

/** The text of each cell of the grid row with this name. */
function gridCells(name: string): string[] {
  const row = screen.getByRole('rowheader', { name }).closest('tr')!;
  return within(row)
    .getAllByRole('cell')
    .map((cell) => cell.textContent ?? '');
}

/** The selected option of the button group "Werte der Tabelle". */
const selectedView = () =>
  within(screen.getByRole('group', { name: 'Werte der Tabelle' }))
    .getAllByRole('button')
    .filter((button) => button.getAttribute('aria-pressed') === 'true')
    .map((button) => button.textContent);

describe('ReportView', () => {
  it('shows the header, the badge "Testbuch", the chart of the expenses and the tabs', async () => {
    await renderReport(demo(), 'ausgaben');
    expect(screen.getByRole('heading', { name: 'Jahresbericht 2026', level: 1 })).toBeInTheDocument();
    expect(screen.getByText('Buchungen bis 7. Dezember 2026.')).toBeInTheDocument();
    expect(screen.getByText('Testbuch')).toBeInTheDocument();
    expect(headings()).toEqual(['Ausgaben 2026 je Monat in €: ausgegeben, erwartet und Budget']);
    expect(screen.getByText(/^Ausgaben je Monat 2026 gegen das Budget\. \d+ von 11 Monaten/)).toBeInTheDocument();
    // The legend: the booked amount, the expected amount of the running month and the budget.
    expect(legend()).toEqual(['Ausgegeben', 'Erwartet bis Monatsende', 'Budget']);
    expect(screen.getAllByRole('tab').map((tab) => tab.textContent)).toEqual([
      'Ausgaben',
      'Einnahmen',
      'Unterschiede (10)',
      'Forecast',
    ]);
    expect(screen.getByRole('tab', { name: 'Forecast' })).toHaveAttribute('href', '#bericht/prognose/zahlungen/6');
    expect(screen.getByRole('tab', { name: 'Ausgaben' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('tab', { name: 'Einnahmen' })).toHaveAttribute('href', '#bericht/einnahmen');
    // One book: no year select. With a budget: no callout.
    expect(screen.queryByLabelText('Jahr')).not.toBeInTheDocument();
    expect(screen.queryByText('Noch kein Budget')).not.toBeInTheDocument();
  });

  it('has no metric row (AP-1)', async () => {
    await renderReport(demo());
    expect(document.querySelector('.euiStat')).toBeNull();
  });

  it('selects the tab "Einnahmen" of the hash and shows its chart (PG-3, D-7)', async () => {
    await renderReport(demo(), 'einnahmen');
    expect(screen.getByRole('tab', { name: 'Einnahmen' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('tab', { name: 'Ausgaben' })).toHaveAttribute('aria-selected', 'false');
    expect(headings()).toEqual(['Einnahmen 2026 je Monat in €: eingenommen, erwartet und Budget']);
    expect(legend()).toContain('Eingenommen');
  });

  it('opens the tab "Ausgaben" for an unknown tab', async () => {
    await renderReport(demo(), 'xyz');
    expect(screen.getByRole('tab', { name: 'Ausgaben' })).toHaveAttribute('aria-selected', 'true');
  });

  it('shows the info callout and the short chart title for a book without a budget', async () => {
    const data = withBook((book) => ({
      ...book,
      categories: book.categories.map((category) => ({ ...category, budget: Array<number>(12).fill(0) })),
    }));
    await renderReport(data);
    expect(screen.getByText('Noch kein Budget')).toBeInTheDocument();
    // Testing Library changes the no-break space of the amount (F-7) to a space.
    const body = screen.getByText(/^Lege im Chat ein Budget an/);
    expect(body.textContent).toBe(
      `Lege im Chat ein Budget an, zum Beispiel „Budget für Lebensmittel: 400${NBSP}€ im Monat“. Dann zeigt der Bericht den Unterschied zum Budget.`,
    );
    expect(headings()).toEqual(['Ausgaben 2026 je Monat in €']);
    expect(screen.queryByText('Erwartet bis Monatsende')).not.toBeInTheDocument();
    // A local book has no badge "Testbuch".
    expect(screen.queryByText('Testbuch')).not.toBeInTheDocument();
  });

  it('shows the income without a budget line when only the expenses have a budget (D-7)', async () => {
    const data = withBook((book) => ({
      ...book,
      categories: book.categories.map((category) =>
        category.kind === 'income' ? { ...category, budget: Array<number>(12).fill(0) } : category,
      ),
    }));
    await renderReport(data, 'einnahmen');
    expect(headings()).toEqual(['Einnahmen 2026 je Monat in €']);
    // The book has a budget, so the callout does not show.
    expect(screen.queryByText('Noch kein Budget')).not.toBeInTheDocument();
  });

  it('fills the page with the empty state for a book without transactions (ST-1 to ST-3)', async () => {
    await renderReport(withBook((book) => ({ ...book, transactions: [] })));
    expect(screen.getByRole('heading', { name: 'Noch keine Buchungen', level: 2 })).toBeInTheDocument();
    expect(
      screen.getByText('Importiere im Chat einen Kontoauszug. Dann zeigt der Bericht deine Ausgaben und Einnahmen.'),
    ).toBeInTheDocument();
    // The whole page is empty: no page header, no tabs, no chart, no button.
    expect(screen.queryByRole('heading', { level: 1 })).not.toBeInTheDocument();
    expect(screen.queryByRole('tab')).not.toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
  });

  it('shows the empty state "Noch keine Einnahmen" in place of the chart', async () => {
    const data = withBook((book) => ({
      ...book,
      transactions: book.transactions.filter((transaction) => !transaction.account.startsWith('Income:')),
    }));
    await renderReport(data, 'einnahmen');
    expect(headings()).toEqual(['Noch keine Einnahmen']);
    expect(
      screen.getByText('Der Bericht zeigt Einnahmen, sobald eine Buchung auf eine Einnahmen-Kategorie geht.'),
    ).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Einnahmen' })).toHaveAttribute('aria-selected', 'true');
  });

  it('shows the year select only for more years and keeps the year in the hash (FL-8, PG-3)', async () => {
    const lastYear: Book = {
      ...demoHousehold(),
      year: 2025,
      transactions: demoHousehold().transactions.map((transaction) => ({
        ...transaction,
        date: transaction.date.replace('2026', '2025'),
      })),
    };
    const data: ReportData = { books: [lastYear, demoHousehold()], isDemo: true };
    const onNavigate = vi.fn();
    await renderReport(data, 'einnahmen', onNavigate);
    // The newest year is the default.
    expect(screen.getByRole('heading', { name: 'Jahresbericht 2026', level: 1 })).toBeInTheDocument();
    const select = screen.getByLabelText('Jahr');
    expect(select).toHaveValue('2026');
    await userEvent.selectOptions(select, '2025');
    expect(onNavigate).toHaveBeenCalledWith('#bericht/einnahmen?jahr=2025');
  });

  it('shows the year of the hash: a past year is complete', async () => {
    const lastYear: Book = {
      ...demoHousehold(),
      year: 2025,
      transactions: demoHousehold().transactions.map((transaction) => ({
        ...transaction,
        date: transaction.date.replace('2026', '2025'),
      })),
    };
    await renderReport({ books: [demoHousehold(), lastYear], isDemo: false }, 'ausgaben?jahr=2025');
    expect(screen.getByRole('heading', { name: 'Jahresbericht 2025', level: 1 })).toBeInTheDocument();
    expect(screen.getByText('Buchungen bis 31. Dezember 2025.')).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Einnahmen' })).toHaveAttribute('href', '#bericht/einnahmen?jahr=2025');
    // No running month in a past year: no expected amount in the chart and in its title (D-7).
    expect(headings()).toEqual(['Ausgaben 2025 je Monat in €: ausgegeben und Budget']);
    expect(screen.queryByText('Erwartet bis Monatsende')).not.toBeInTheDocument();
  });
});

describe('parseReportPath and reportHash', () => {
  it('reads the tab and the year', () => {
    expect(parseReportPath(undefined)).toEqual({ tab: 'ausgaben', year: undefined });
    expect(parseReportPath('einnahmen')).toEqual({ tab: 'einnahmen', year: undefined });
    expect(parseReportPath('einnahmen?jahr=2025')).toEqual({ tab: 'einnahmen', year: 2025 });
    expect(parseReportPath('?jahr=2025')).toEqual({ tab: 'ausgaben', year: 2025 });
    expect(parseReportPath('abc?jahr=x')).toEqual({ tab: 'ausgaben', year: undefined });
  });

  it('reads the open difference and the event page (PG-3)', () => {
    expect(reportSegments(undefined)).toEqual([]);
    expect(reportSegments('unterschiede')).toEqual([]);
    expect(reportSegments('unterschiede/Expenses:Auto-04')).toEqual(['Expenses:Auto-04']);
    expect(reportSegments('unterschiede/Expenses:B%C3%BCcher-04/verlauf?jahr=2025')).toEqual([
      'Expenses:Bücher-04',
      'verlauf',
    ]);
  });

  it('reads the view and the horizon of the tab "Forecast" (PG-3)', () => {
    expect(parseReportPath('prognose/zahlungen/6')).toMatchObject({ tab: 'prognose', year: undefined });
    expect(parseForecastState('prognose/zahlungen/6')).toEqual({ view: 'zahlungen', months: 6 });
    expect(parseForecastState('prognose/variabel/12?jahr=2025')).toEqual({ view: 'variabel', months: 12 });
    // An unknown view or horizon gives the default.
    expect(parseForecastState('prognose')).toEqual({ view: 'zahlungen', months: 6 });
    expect(parseForecastState('prognose/xyz/7')).toEqual({ view: 'zahlungen', months: 6 });
    // The other tabs have no view and no horizon of the forecast in the hash.
    expect(parseForecastState('ausgaben/variabel/3')).toEqual({ view: 'zahlungen', months: 6 });
    expect(parseForecastState(undefined)).toEqual({ view: 'zahlungen', months: 6 });
  });

  it('writes the view and the horizon of the tab "Forecast"', () => {
    expect(forecastHash({ view: 'zahlungen', months: 6 })).toBe('#bericht/prognose/zahlungen/6');
    expect(forecastHash({ view: 'variabel', months: 3 }, 2025)).toBe('#bericht/prognose/variabel/3?jahr=2025');
  });

  it('writes the tab and the year', () => {
    expect(reportHash('ausgaben')).toBe('#bericht/ausgaben');
    expect(reportHash('einnahmen', 2025)).toBe('#bericht/einnahmen?jahr=2025');
    expect(differenceHash(undefined)).toBe('#bericht/unterschiede');
    expect(differenceHash(undefined, 'Expenses:Auto-04')).toBe('#bericht/unterschiede/Expenses:Auto-04');
    expect(differenceHash(2025, 'Expenses:Auto-04', true)).toBe(
      '#bericht/unterschiede/Expenses:Auto-04/verlauf?jahr=2025',
    );
  });

  it('reads and writes the search text next to the year (PG-3, spec #247 Q4)', () => {
    expect(parseReportPath('unterschiede?jahr=2025&q=kategorie%3Aauto')).toEqual({
      tab: 'unterschiede',
      year: 2025,
      q: 'kategorie:auto',
    });
    expect(parseReportPath('unterschiede?q=')).toEqual({ tab: 'unterschiede', year: undefined });
    expect(reportHash('unterschiede', 2025, undefined, 'kategorie:auto')).toBe(
      '#bericht/unterschiede?jahr=2025&q=kategorie%3Aauto',
    );
    expect(reportHash('unterschiede', undefined, undefined, '  ')).toBe('#bericht/unterschiede');
    expect(differenceHash(2025, 'Expenses:Auto-04', false, 'auto')).toBe(
      '#bericht/unterschiede/Expenses:Auto-04?jahr=2025&q=auto',
    );
    expect(forecastHash({ view: 'zahlungen', months: 6 }, undefined, 'miete')).toBe('#bericht/prognose/zahlungen/6?q=miete');
  });

  it('reads the view of a tab and writes it before the year (PG-3)', () => {
    expect(parseReportPath('ausgaben/unterschied')).toEqual({ tab: 'ausgaben', view: 'unterschied', year: undefined });
    expect(parseReportPath('einnahmen/budget?jahr=2025')).toEqual({ tab: 'einnahmen', view: 'budget', year: 2025 });
    expect(reportHash('ausgaben', undefined, 'unterschied')).toBe('#bericht/ausgaben/unterschied');
    expect(reportHash('einnahmen', 2025, 'budget')).toBe('#bericht/einnahmen/budget?jahr=2025');
  });
});

describe('ReportView: year grid of the tabs "Ausgaben" and "Einnahmen" (PT-13)', () => {
  it('shows the year grid of the expenses with groups, the count line and the footer (PG-13)', async () => {
    await renderReport(demo(), 'ausgaben');
    expect(screen.getByRole('table', { name: 'Ausgaben 2026 je Kategorie und Monat in €: Ausgegeben' })).toBeInTheDocument();
    expect(screen.getByText('14 Kategorien')).toBeInTheDocument();
    for (const group of ['Fixkosten', 'Variabel', 'Sparen und Kredit']) {
      expect(screen.getByRole('rowheader', { name: group })).toBeInTheDocument();
    }
    expect(within(document.querySelector('tfoot') as HTMLElement).getByText('Summe')).toBeInTheDocument();
    expect(selectedView()).toEqual(['Ausgegeben']);
    // Whole euros (F-5), the same value as the chart.
    expect(gridCells('Miete')[0]).toBe(`1.150${NBSP}€`);
    expect(screen.getAllByLabelText('Über Budget').length).toBeGreaterThan(0);
    expect(screen.getAllByLabelText('Mit Notiz')).toHaveLength(6);
  });

  it('selects the view "Unterschied" of the hash and shows signed amounts (PG-3, F-4)', async () => {
    const data = withBook((book) => ({
      ...book,
      categories: [
        { account: 'Expenses:A', label: 'Reisen', kind: 'expense', group: 'Variabel', budget: Array<number>(12).fill(100) },
      ],
      transactions: [
        { date: '2026-01-10', account: 'Expenses:A', payee: 'Bahn', amount: 220 },
        { date: '2026-02-10', account: 'Expenses:A', payee: 'Bahn', amount: 20 },
        { date: '2026-03-10', account: 'Expenses:A', payee: 'Bahn', amount: 100 },
      ],
      notes: [],
    }));
    await renderReport(data, 'ausgaben/unterschied');
    expect(selectedView()).toEqual(['Unterschied']);
    expect(screen.getByRole('table', { name: 'Ausgaben 2026 je Kategorie und Monat in €: Unterschied' })).toBeInTheDocument();
    const cells = gridCells('Reisen');
    expect(cells.slice(0, 3)).toEqual([`+120${NBSP}€`, `−80${NBSP}€`, `±0${NBSP}€`]);
    // The view "Unterschied" shows the sign, not the arrow "Über Budget".
    expect(screen.queryByLabelText('Über Budget')).not.toBeInTheDocument();
  });

  it('keeps the year and the view together in the hash (PG-3, FL-8)', async () => {
    const user = userEvent.setup();
    const lastYear: Book = {
      ...demoHousehold(),
      year: 2025,
      transactions: demoHousehold().transactions.map((transaction) => ({
        ...transaction,
        date: transaction.date.replace('2026', '2025'),
      })),
    };
    const data: ReportData = { books: [lastYear, demoHousehold()], isDemo: true };
    const onNavigate = vi.fn();
    await renderReport(data, 'einnahmen?jahr=2025', onNavigate);
    await user.click(screen.getByRole('button', { name: 'Unterschied' }));
    expect(onNavigate).toHaveBeenLastCalledWith('#bericht/einnahmen/unterschied?jahr=2025');
  });

  it('keeps the view when the user selects a year, and drops an unknown view (PG-3)', async () => {
    const user = userEvent.setup();
    const lastYear: Book = { ...demoHousehold(), year: 2025 };
    const data: ReportData = { books: [lastYear, demoHousehold()], isDemo: true };
    const onNavigate = vi.fn();
    const { unmount } = renderWithEui(
      <ReportView subPath="ausgaben/budget" data={data} onNavigate={onNavigate} />,
    );
    await user.selectOptions(await screen.findByLabelText('Jahr'), '2025');
    expect(onNavigate).toHaveBeenLastCalledWith('#bericht/ausgaben/budget?jahr=2025');
    unmount();
    renderWithEui(<ReportView subPath="ausgaben/xyz" data={data} onNavigate={onNavigate} />);
    await user.selectOptions(await screen.findByLabelText('Jahr'), '2025');
    expect(onNavigate).toHaveBeenLastCalledWith('#bericht/ausgaben?jahr=2025');
  });

  it('puts the selected view into the hash (PG-3)', async () => {
    const user = userEvent.setup();
    const onNavigate = vi.fn();
    await renderReport(demo(), 'einnahmen', onNavigate);
    expect(selectedView()).toEqual(['Eingenommen']);
    await user.click(screen.getByRole('button', { name: 'Unterschied' }));
    expect(onNavigate).toHaveBeenLastCalledWith('#bericht/einnahmen/unterschied');
    await user.click(screen.getByRole('button', { name: 'Budget' }));
    expect(onNavigate).toHaveBeenLastCalledWith('#bericht/einnahmen/budget');
  });

  it('selects a view with the keyboard and puts it into the hash (PG-3)', async () => {
    const user = userEvent.setup();
    const onNavigate = vi.fn();
    await renderReport(demo(), 'ausgaben', onNavigate);
    const group = screen.getByRole('group', { name: 'Werte der Tabelle' });
    // The toolbar keeps the focus state of its form rows, so the focus is a React update.
    act(() => within(group).getByRole('button', { name: 'Budget' }).focus());
    await user.keyboard('{Enter}');
    expect(onNavigate).toHaveBeenLastCalledWith('#bericht/ausgaben/budget');
    act(() => within(group).getByRole('button', { name: 'Unterschied' }).focus());
    await user.keyboard(' ');
    expect(onNavigate).toHaveBeenLastCalledWith('#bericht/ausgaben/unterschied');
  });

  it('removes the view from the hash for the default view', async () => {
    const user = userEvent.setup();
    const onNavigate = vi.fn();
    await renderReport(demo(), 'ausgaben/budget', onNavigate);
    expect(selectedView()).toEqual(['Budget']);
    await user.click(screen.getByRole('button', { name: 'Ausgegeben' }));
    expect(onNavigate).toHaveBeenLastCalledWith('#bericht/ausgaben');
  });

  it('shows the income without a group row', async () => {
    await renderReport(demo(), 'einnahmen');
    expect(screen.getByText('4 Kategorien')).toBeInTheDocument();
    expect(screen.queryByRole('rowheader', { name: 'Einnahmen' })).not.toBeInTheDocument();
    expect(screen.getByRole('rowheader', { name: 'Gehalt Vollzeit' })).toBeInTheDocument();
    expect(screen.queryByLabelText('Über Budget')).not.toBeInTheDocument();
  });

  it('opens the popover "Begriffe" with the 4 terms (H-25 to H-27)', async () => {
    const user = userEvent.setup();
    await renderReport(demo(), 'ausgaben');
    await user.click(screen.getByRole('button', { name: 'Begriffe anzeigen' }));
    const popover = await screen.findByRole('dialog');
    expect(within(popover).getAllByRole('term').map((term) => term.textContent)).toEqual([
      'Ausgegeben',
      'Budget',
      'Erwartet bis Jahresende',
      'Unterschied zum Budget',
    ]);
    expect(within(popover).getAllByRole('definition')).toHaveLength(4);
  });

  it('shows the empty state of the grid for a tab without a category (ST-1)', async () => {
    const data = withBook((book) => ({
      ...book,
      categories: book.categories.filter((category) => category.kind === 'expense'),
      transactions: book.transactions.filter((transaction) => !transaction.account.startsWith('Income:')),
    }));
    await renderReport(data, 'einnahmen');
    // PG-20: the first heading in a tab is h2.
    expect(screen.getByRole('heading', { name: 'Noch keine Kategorien', level: 2 })).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });

  it('shows the empty states of a tab without bookings at 16 px, as large as a panel title (PG-17)', async () => {
    const data = withBook((book) => ({
      ...book,
      categories: book.categories.filter((category) => category.kind === 'expense'),
      transactions: book.transactions.filter((transaction) => !transaction.account.startsWith('Income:')),
    }));
    await renderReport(data, 'einnahmen');
    // EuiTitle "xs" is 16 px in the theme Borealis, the size of a panel title (D-6a).
    expect(titleSize(screen.getByRole('heading', { name: 'Noch keine Einnahmen' }))).toBe('xs');
    expect(titleSize(screen.getByRole('heading', { name: 'Noch keine Kategorien' }))).toBe('xs');
    expectNoSkippedLevel();
  });

  it('skips no heading level on the tabs with a chart and a grid (PG-18)', async () => {
    await renderReport(demo(), 'ausgaben');
    expectNoSkippedLevel();
  });
});


describe('ReportPage with the book of the data layer (spec #71)', () => {
  function renderPage(source: FakeSource, subPath = 'ausgaben') {
    return renderWithEui(
      <BookDataProvider source={source}>
        <ReportPage subPath={subPath} />
      </BookDataProvider>,
    );
  }

  /** The provider calls bookVersion again: the same as the next call after 5 seconds. */
  async function poll() {
    await act(async () => {
      document.dispatchEvent(new Event('visibilitychange'));
    });
  }

  const skeleton = () => screen.queryByRole('progressbar', { name: 'Jahresbericht wird geladen' });

  afterEach(() => {
    // Unmount first: a mounted provider calls the source when the tab shows again.
    cleanup();
    setTabVisible(true);
    vi.restoreAllMocks();
  });

  it('shows the skeleton "Jahresbericht wird geladen", then the tabs with the book of the source (ST-4)', async () => {
    const source = new FakeSource();
    source.reportAnswer = { book: demoHousehold(), isDemo: false };
    renderPage(source);
    expect(skeleton()).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Jahresbericht', level: 1 })).toBeInTheDocument();
    expect(screen.queryByRole('tablist')).not.toBeInTheDocument();

    expect(await screen.findByRole('heading', { name: 'Jahresbericht 2026', level: 1 })).toBeInTheDocument();
    expect(screen.getAllByRole('tab').map((tab) => tab.textContent)).toEqual([
      'Ausgaben',
      'Einnahmen',
      'Unterschiede (10)',
      'Forecast',
    ]);
    expect(skeleton()).not.toBeInTheDocument();
    // A book of the server is not the demo household: no badge and no banner for local.json.
    expect(screen.queryByText('Testbuch')).not.toBeInTheDocument();
    expect(source.calls.reportBook).toBe(1);
  });

  it('shows the new data after a change of the version, without a skeleton (HS-10, ST-7)', async () => {
    const source = new FakeSource();
    renderPage(source);
    expect(await screen.findByText('Buchungen bis 7. Dezember 2026.')).toBeInTheDocument();
    expect(gridCells('Miete')[11]).toBe(`1.150${NBSP}€`);

    // The book changes outside the page: the rent of Dezember is 1.300 € now.
    const book = demoHousehold();
    source.reportAnswer = {
      book: {
        ...book,
        transactions: book.transactions.map((item) =>
          item.account === 'Expenses:Wohnen:Miete' && item.date.startsWith('2026-12') ? { ...item, amount: 1300 } : item,
        ),
      },
      isDemo: true,
    };
    source.setVersion('v2');
    await poll();
    // The cell gets the arrow of an amount above the budget: compare the amount only.
    await waitFor(() => expect(gridCells('Miete')[11].trim()).toBe(`1.300${NBSP}€`));
    expect(skeleton()).not.toBeInTheDocument();
    expect(source.calls.reportBook).toBe(2);

    // The same version: no new load.
    await poll();
    expect(source.calls.reportBook).toBe(2);
  });

  it('shows the report of a book without a budget and without a schedule (the defaults of the tool)', async () => {
    const source = new FakeSource();
    const book = demoHousehold();
    source.reportAnswer = {
      book: {
        ...book,
        categories: book.categories.map((category) => ({ ...category, budget: Array<number>(12).fill(0) })),
        schedules: [],
        notes: [],
      },
      isDemo: false,
    };
    renderPage(source);
    expect(await screen.findByRole('heading', { name: 'Jahresbericht 2026', level: 1 })).toBeInTheDocument();
    expect(screen.getByText('Noch kein Budget')).toBeInTheDocument();
    expect(screen.getAllByRole('tab')).toHaveLength(4);
    expect(screen.queryByText(ERROR_STATES.tool.title)).not.toBeInTheDocument();
  });

  it('shows the error state under the page header when the tool gives an error (E-15)', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const source = new FakeSource();
    source.reportAnswer = 'tool';
    renderPage(source);
    expect(await screen.findByRole('heading', { name: ERROR_STATES.tool.title, level: 2 })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Jahresbericht', level: 1 })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: RELOAD_LABEL })).toBeInTheDocument();
    expect(skeleton()).not.toBeInTheDocument();

    // The load runs again with the next answer of bookVersion. The page then shows the report.
    source.reportAnswer = { book: demoHousehold(), isDemo: false };
    await poll();
    expect(await screen.findByRole('heading', { name: 'Jahresbericht 2026', level: 1 })).toBeInTheDocument();
  });

  it('shows the empty state "Noch kein Buch" under the page header without a book', async () => {
    const source = new FakeSource();
    source.version = { has_book: false, version: '', build: 'b1' };
    renderPage(source);
    expect(await screen.findByRole('heading', { name: NO_BOOK.title, level: 2 })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Jahresbericht', level: 1 })).toBeInTheDocument();
    expect(source.calls.reportBook).toBe(0);
  });

  it('keeps the last data when the server gives no answer after the first load (HS-10)', async () => {
    const source = new FakeSource();
    renderPage(source);
    expect(await screen.findByRole('heading', { name: 'Jahresbericht 2026', level: 1 })).toBeInTheDocument();
    source.version = 'noAnswer';
    await poll();
    expect(screen.getByRole('heading', { name: 'Jahresbericht 2026', level: 1 })).toBeInTheDocument();
    expect(screen.getAllByRole('tab')).toHaveLength(4);
  });
});

describe('ReportView: the search text of a tab in the hash (PG-3, spec #247 Q4)', () => {
  /** The demo book of 2026 and a copy of it in 2025. */
  function twoYears(): ReportData {
    const lastYear: Book = {
      ...demoHousehold(),
      year: 2025,
      transactions: demoHousehold().transactions.map((transaction) => ({
        ...transaction,
        date: transaction.date.replace('2026', '2025'),
      })),
    };
    return { books: [lastYear, demoHousehold()], isDemo: true };
  }

  /** The page with a router as in App.tsx: a navigation sets the hash and gives the new sub path. */
  function Routed({ data, start }: { data: ReportData; start: string }) {
    const [subPath, setSubPath] = useState(start);
    const navigate = (hash: string) => {
      window.history.replaceState(null, '', hash);
      setSubPath(hash.slice(`${REPORT_HASH}/`.length));
    };
    return <ReportView data={data} subPath={subPath} onNavigate={navigate} />;
  }

  async function renderRouted(data: ReportData, start: string) {
    window.history.replaceState(null, '', `${REPORT_HASH}/${start}`);
    const view = renderWithEui(<Routed data={data} start={start} />);
    await waitFor(() => expect(screen.queryByRole('progressbar')).not.toBeInTheDocument());
    return view;
  }

  /** The sub path of the current hash, as App.tsx gives it to the page after a reload. */
  const currentSubPath = () => window.location.hash.slice(`${REPORT_HASH}/`.length);

  const differenceRows = () =>
    within(document.querySelector('.euiPanel table') as HTMLElement)
      .getAllByRole('row')
      .slice(1);

  afterEach(() => {
    window.history.replaceState(null, '', window.location.pathname);
  });

  it('writes the search text of "Unterschiede" next to the year, and a reload shows the same search', async () => {
    const data = twoYears();
    const view = await renderRouted(data, 'unterschiede?jahr=2025');
    const entries = window.history.length;
    await userEvent.type(screen.getByRole('searchbox', { name: 'Unterschiede durchsuchen' }), 'kategorie:auto');
    expect(window.location.hash).toBe('#bericht/unterschiede?jahr=2025&q=kategorie%3Aauto');
    // A key replaces the hash: no entry in the browser history for each key.
    expect(window.history.length).toBe(entries);
    const rowsBefore = differenceRows().map((row) => row.textContent);
    expect(rowsBefore.length).toBeGreaterThan(0);
    expect(rowsBefore.every((text) => text?.includes('Auto'))).toBe(true);

    view.unmount();
    await renderRouted(data, currentSubPath());
    expect(screen.getByRole('searchbox', { name: 'Unterschiede durchsuchen' })).toHaveValue('kategorie:auto');
    expect(differenceRows().map((row) => row.textContent)).toEqual(rowsBefore);
  });

  it('writes the search text of the history of an event page, and a reload keeps it (PG-3, ticket #251)', async () => {
    const view = await renderRouted(demo(), 'unterschiede/Expenses:Auto-04/verlauf');
    const field = screen.getByRole('searchbox', { name: 'Unterschiede durchsuchen' });
    expect(screen.getByText('1 von 1 Unterschied')).toBeInTheDocument();
    await userEvent.type(field, 'notiz:fehlt');
    expect(window.location.hash).toBe('#bericht/unterschiede/Expenses:Auto-04/verlauf?q=notiz%3Afehlt');
    expect(screen.getByText('1 von 1 Unterschied')).toBeInTheDocument();

    view.unmount();
    await renderRouted(demo(), currentSubPath());
    expect(screen.getByRole('searchbox', { name: 'Unterschiede durchsuchen' })).toHaveValue('notiz:fehlt');
    expect(screen.getByRole('heading', { name: /^Auto: .* unter Budget im April 2026$/, level: 1 })).toBeInTheDocument();
    await userEvent.clear(screen.getByRole('searchbox', { name: 'Unterschiede durchsuchen' }));
    await userEvent.type(screen.getByRole('searchbox', { name: 'Unterschiede durchsuchen' }), 'urlaub');
    expect(await screen.findByRole('heading', { name: 'Keine Unterschiede gefunden' })).toBeInTheDocument();
    expect(window.location.hash).toBe('#bericht/unterschiede/Expenses:Auto-04/verlauf?q=urlaub');
  });

  it('keeps the search text when the user opens a row and closes it', async () => {
    await renderRouted(demo(), 'unterschiede');
    await userEvent.type(screen.getByRole('searchbox', { name: 'Unterschiede durchsuchen' }), 'kategorie:auto');
    await userEvent.click(within(differenceRows()[0]).getByRole('button', { name: 'Details ansehen' }));
    expect(window.location.hash).toMatch(/^#bericht\/unterschiede\/[^?]+\?q=kategorie%3Aauto$/);
    await waitFor(() => expect(document.querySelector('.euiFlyout')).not.toBeNull());
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(document.querySelector('.euiFlyout')).toBeNull());
    expect(window.location.hash).toBe('#bericht/unterschiede?q=kategorie%3Aauto');
    expect(screen.getByRole('searchbox', { name: 'Unterschiede durchsuchen' })).toHaveValue('kategorie:auto');
  });

  it('keeps the search text for another year and drops it for another tab', async () => {
    await renderRouted(twoYears(), 'unterschiede');
    await userEvent.type(screen.getByRole('searchbox', { name: 'Unterschiede durchsuchen' }), 'auto');
    // The tab of the page keeps the text in its link, the other tabs drop it.
    expect(screen.getByRole('tab', { name: /Unterschiede/ })).toHaveAttribute('href', '#bericht/unterschiede?q=auto');
    expect(screen.getByRole('tab', { name: 'Ausgaben' })).toHaveAttribute('href', '#bericht/ausgaben');
    expect(screen.getByRole('tab', { name: 'Forecast' })).toHaveAttribute('href', '#bericht/prognose/zahlungen/6');
    await userEvent.selectOptions(screen.getByLabelText('Jahr'), '2025');
    expect(window.location.hash).toBe('#bericht/unterschiede?jahr=2025&q=auto');
    expect(screen.getByRole('searchbox', { name: 'Unterschiede durchsuchen' })).toHaveValue('auto');
  });

  it('searches the year grid of "Ausgaben": rows, sum, count line and hash (spec #250)', async () => {
    const view = await renderRouted(demo(), 'ausgaben');
    const count = () => document.querySelector('[data-test-subj="monthGridCount"]')!.textContent;
    expect(count()).toBe('14 Kategorien');
    const total = 14;
    await userEvent.type(screen.getByRole('searchbox', { name: 'Kategorien durchsuchen' }), 'unterschied>0');
    expect(window.location.hash).toBe('#bericht/ausgaben?q=unterschied%3E0');
    // The matching categories: each has a positive difference; the group rows stay.
    const table = screen.getByRole('table');
    const body = table.querySelector('tbody') as HTMLElement;
    const categories = within(body)
      .getAllByRole('row')
      .filter((row) => row.getAttribute('data-test-subj') !== 'monthGridGroupRow');
    expect(categories.length).toBeGreaterThan(0);
    expect(categories.length).toBeLessThan(total);
    for (const row of categories) expect(within(row).getAllByRole('cell').at(-1)!.textContent).toMatch(/^\+/);
    expect(count()).toBe(`${categories.length} von ${total} Kategorien`);
    // "Summe" is the sum of the matching rows: the column "Unterschied zum Budget".
    const differences = categories.map((row) => {
      const text = within(row).getAllByRole('cell').at(-1)!.textContent!;
      return Number(text.replace(/[^\d]/g, ''));
    });
    const footer = within(table.querySelector('tfoot') as HTMLElement).getAllByRole('cell');
    const sum = Number(footer.at(-1)!.textContent!.replace(/[^\d]/g, ''));
    expect(Math.abs(sum - differences.reduce((a, b) => a + b, 0))).toBeLessThanOrEqual(categories.length);

    // The view keeps the search, and a reload shows the same search.
    await userEvent.click(within(screen.getByRole('group', { name: 'Werte der Tabelle' })).getByRole('button', { name: 'Budget' }));
    expect(window.location.hash).toBe('#bericht/ausgaben/budget?q=unterschied%3E0');
    view.unmount();
    await renderRouted(demo(), currentSubPath());
    expect(screen.getByRole('searchbox', { name: 'Kategorien durchsuchen' })).toHaveValue('unterschied>0');
    expect(count()).toBe(`${categories.length} von ${total} Kategorien`);
    // Another tab drops the search.
    expect(screen.getByRole('tab', { name: 'Einnahmen' })).toHaveAttribute('href', '#bericht/einnahmen');
  });

  it('shows the filter "Status" only in the view "Ausgegeben" of the expenses (spec #250, V-8)', async () => {
    const view = await renderRouted(demo(), 'ausgaben');
    await userEvent.click(screen.getByRole('button', { name: /^Status/ }));
    await userEvent.click(await screen.findByRole('option', { name: /Über Budget/ }));
    expect(screen.getByRole('searchbox', { name: 'Kategorien durchsuchen' })).toHaveValue('status:"über budget"');
    const body = screen.getByRole('table').querySelector('tbody') as HTMLElement;
    const categories = within(body)
      .getAllByRole('row')
      .filter((row) => row.getAttribute('data-test-subj') !== 'monthGridGroupRow');
    expect(categories.length).toBeGreaterThan(0);
    for (const row of categories) expect(within(row).getAllByLabelText('Über Budget').length).toBeGreaterThan(0);
    view.unmount();
  });

  // One test for each view: each renders the whole year grid, and one test for all of them takes
  // too long on a slow runner.
  it.each(['ausgaben/budget', 'ausgaben/unterschied', 'einnahmen'])(
    'shows no filter "Status" in the view %s (spec #250, V-8)',
    async (start) => {
      const view = await renderRouted(demo(), start);
      expect(screen.getByRole('searchbox', { name: 'Kategorien durchsuchen' })).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: /^Status/ })).not.toBeInTheDocument();
      view.unmount();
    },
  );

  it('keeps the search text of "Forecast" for the horizon and drops it for the other view', async () => {
    await renderRouted(demo(), 'prognose/zahlungen/6');
    await userEvent.type(screen.getByRole('searchbox', { name: 'Zahlungen durchsuchen' }), 'miete');
    expect(window.location.hash).toBe('#bericht/prognose/zahlungen/6?q=miete');
    await userEvent.click(
      within(screen.getByRole('group', { name: 'Zeitraum des Forecasts' })).getByRole('button', { name: `Nächste 3${NBSP}Monate` }),
    );
    expect(window.location.hash).toBe('#bericht/prognose/zahlungen/3?q=miete');
    expect(screen.getByRole('searchbox', { name: 'Zahlungen durchsuchen' })).toHaveValue('miete');
    await userEvent.click(
      within(screen.getByRole('group', { name: 'Ansicht des Forecasts' })).getByRole('button', {
        name: 'Variable Ausgaben laut Budget',
      }),
    );
    expect(window.location.hash).toBe('#bericht/prognose/variabel/3');
    expect(screen.getByRole('searchbox')).toHaveValue('');
  });
});
