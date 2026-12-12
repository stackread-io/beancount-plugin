import { describe, expect, it, vi } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { demoHousehold } from '../demo/haushalt';
import { NBSP } from '../format';
import { stubChartSize } from '../test/chartSize';
import { renderWithEui } from '../test/renderWithEui';
import { parseReportPath, reportHash, ReportPage } from './ReportPage';
import type { Book, ReportData } from './types';

stubChartSize();

const demo = (): ReportData => ({ books: [demoHousehold()], isDemo: true });

function withBook(change: (book: Book) => Book, isDemo = false): ReportData {
  return { books: [change(demoHousehold())], isDemo };
}

async function renderReport(data: ReportData, subPath?: string, onNavigate?: (hash: string) => void) {
  renderWithEui(<ReportPage subPath={subPath} load={() => Promise.resolve(data)} onNavigate={onNavigate} />);
  await waitFor(() => expect(screen.queryByRole('progressbar')).not.toBeInTheDocument());
}

/** The titles of the charts and the empty states: the headings of level 2. */
const headings = () => screen.getAllByRole('heading', { level: 2 }).map((heading) => heading.textContent);

describe('ReportPage', () => {
  it('shows the skeleton "Bericht wird geladen" while the data loads (ST-4)', () => {
    renderWithEui(<ReportPage load={() => new Promise(() => {})} />);
    expect(screen.getByRole('progressbar', { name: 'Bericht wird geladen' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Bericht', level: 1 })).toBeInTheDocument();
  });

  it('shows the header, the badge "Testbuch", the chart of the expenses and two tabs', async () => {
    await renderReport(demo(), 'ausgaben');
    expect(screen.getByRole('heading', { name: 'Bericht 2026', level: 1 })).toBeInTheDocument();
    expect(screen.getByText('Buchungen bis 7. Dezember 2026.')).toBeInTheDocument();
    expect(screen.getByText('Testbuch')).toBeInTheDocument();
    expect(headings()).toEqual(['Ausgaben 2026 je Monat in €: ausgegeben, erwartet und Budget']);
    expect(screen.getByText(/^Ausgaben je Monat 2026 gegen das Budget\. \d+ von 11 Monaten/)).toBeInTheDocument();
    // The legend: the booked amount, the expected amount of the running month and the budget.
    expect(screen.getByText('Ausgegeben')).toBeInTheDocument();
    expect(screen.getByText('Erwartet bis Monatsende')).toBeInTheDocument();
    expect(screen.getByText('Budget')).toBeInTheDocument();
    expect(screen.getAllByRole('tab').map((tab) => tab.textContent)).toEqual(['Ausgaben', 'Einnahmen']);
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
    expect(screen.getByText('Eingenommen')).toBeInTheDocument();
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
    expect(screen.getByRole('heading', { name: 'Bericht 2026', level: 1 })).toBeInTheDocument();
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
    expect(screen.getByRole('heading', { name: 'Bericht 2025', level: 1 })).toBeInTheDocument();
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

  it('writes the tab and the year', () => {
    expect(reportHash('ausgaben')).toBe('#bericht/ausgaben');
    expect(reportHash('einnahmen', 2025)).toBe('#bericht/einnahmen?jahr=2025');
  });
});
