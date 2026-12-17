// Tests of the page "Berichte › Kennzahlen" (spec #135, ticket #278): the page header, the period
// in the hash, the line chart and its threshold, the empty states and the states of the data.
import { describe, expect, it, vi } from 'vitest';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ERROR_STATES, NO_BOOK } from '../app/PageState';
import { BookDataProvider } from '../data/BookData';
import { demoHousehold } from '../demo/haushalt';
import type { Book, ReportData } from '../report/types';
import { stubChartSize } from '../test/chartSize';
import { FakeSource } from '../test/fakeSource';
import { renderWithEui } from '../test/renderWithEui';
import { KennzahlenPage, KennzahlenView } from './KennzahlenPage';

stubChartSize();

const demo = (): ReportData => ({ books: [demoHousehold()], isDemo: true });
const withBook = (change: (book: Book) => Book): ReportData => ({ books: [change(demoHousehold())], isDemo: false });
const CHART = 'Einnahmen und Ausgaben je Monat in €, Jänner–November 2026';
const periodButton = () => screen.getByRole('button', { name: /^Zeitraum auswählen, / });
const legendLabels = () =>
  within(screen.getByRole('list', { name: 'Legende' }))
    .getAllByRole('listitem')
    .map((item) => item.textContent);

describe('KennzahlenView: page header (PG-1, V4)', () => {
  it('shows the title, the last booked day, the period and the badge "Testbuch"', () => {
    renderWithEui(<KennzahlenView data={demo()} />);
    expect(screen.getByRole('heading', { name: 'Kennzahlen', level: 1 })).toBeInTheDocument();
    expect(screen.getByText('Buchungen bis 7. Dezember 2026.')).toBeInTheDocument();
    expect(periodButton()).toHaveTextContent('Jänner–Dezember 2026');
    expect(screen.getByText('Testbuch')).toBeInTheDocument();
  });

  it('shows no badge "Testbuch" for a book of the user', () => {
    renderWithEui(<KennzahlenView data={withBook((book) => book)} />);
    expect(screen.queryByText('Testbuch')).toBeNull();
  });

  it('starts with the chart, not with a row of metrics (AP-1, B-3)', () => {
    const { container } = renderWithEui(<KennzahlenView data={demo()} />);
    expect(container.querySelector('.euiStat')).toBeNull();
    expect(screen.getAllByRole('heading').map((heading) => heading.textContent).slice(0, 3)).toEqual([
      'Kennzahlen',
      CHART,
      'Kennzahlen Jänner–Dezember 2026',
    ]);
  });
});

describe('KennzahlenView: the row of the period (PT-17, ticket #279)', () => {
  const row = () => screen.getByRole('region', { name: 'Kennzahlen Jänner–Dezember 2026' });

  it('shows 4 cards with the key figures of the demo book in the period "Dieses Jahr"', () => {
    renderWithEui(<KennzahlenView data={demo()} />);
    const text = row().textContent ?? '';
    for (const title of ['Einnahmen', 'Ausgaben', 'Überschuss', 'Ausgaben pro Monat']) expect(text).toContain(title);
    expect(text).toContain('Gebucht bis 7. Dezember 2026');
    expect(text).toContain('Durchschnitt Jänner–November 2026');
    expect(text).toMatch(/Fixkosten\d+ %/);
    expect(text).toMatch(/Sparquote−?\d+ %/);
    expect(text).not.toContain('k. A.');
  });

  it('makes the cards with a target buttons and opens their page (Q17, PG-12)', async () => {
    const onNavigate = vi.fn();
    renderWithEui(<KennzahlenView data={demo()} onNavigate={onNavigate} />);
    const names = within(row())
      .getAllByRole('button')
      .map((button) => button.textContent);
    expect(names).toEqual(['Einnahmen', 'Ausgaben', 'Ausgaben pro Monat']);
    await userEvent.click(within(row()).getByRole('button', { name: 'Einnahmen' }));
    expect(onNavigate).toHaveBeenCalledWith('#bericht/einnahmen');
  });

  it('names no booked day for a period before the running month (C-31a)', () => {
    renderWithEui(<KennzahlenView data={demo()} subPath="?von=2026-01&bis=2026-06" />);
    const text = screen.getByRole('region', { name: 'Kennzahlen Jänner–Juni 2026' }).textContent ?? '';
    expect(text).not.toContain('Gebucht bis');
    expect(text).toContain('Einnahmen minus Ausgaben');
    expect(text).toContain('Durchschnitt Jänner–Juni 2026');
  });

  it('shows "k. A." for the average without a complete month (C-30)', () => {
    renderWithEui(<KennzahlenView data={demo()} subPath="?von=2026-12&bis=2026-12" />);
    const text = screen.getByRole('region', { name: 'Kennzahlen Dezember 2026' }).textContent ?? '';
    expect(text).toContain('Noch kein Monat abgeschlossen');
    expect(text).toContain('k. A.');
  });
});

describe('KennzahlenView: the line chart (PT-12, V1, V2, V5)', () => {
  it('shows the complete months of the running year with a line for income and one for expenses', () => {
    renderWithEui(<KennzahlenView data={demo()} />);
    expect(screen.getByRole('heading', { name: CHART, level: 2 })).toBeInTheDocument();
    expect(screen.getByText('Nur abgeschlossene Monate')).toBeInTheDocument();
    expect(legendLabels()).toEqual(['Einnahmen', 'Ausgaben']);
    expect(screen.getByRole('link', { name: 'Jahresbericht ansehen' })).toHaveAttribute('href', '#bericht/ausgaben');
  });

  it('shows the chart from 2 complete months of the period on', () => {
    renderWithEui(<KennzahlenView data={demo()} subPath="?von=2026-10&bis=2026-12" />);
    expect(screen.getByRole('heading', { name: 'Einnahmen und Ausgaben je Monat in €, Oktober–November 2026' })).toBeInTheDocument();
    expect(screen.queryByText('Noch zu wenige abgeschlossene Monate')).toBeNull();
  });

  it('shows the empty state of the chart with 1 complete month', () => {
    renderWithEui(<KennzahlenView data={demo()} subPath="?von=2026-11&bis=2026-11" />);
    expect(periodButton()).toHaveTextContent(/^November 2026$/);
    expect(screen.getByRole('heading', { name: 'Noch zu wenige abgeschlossene Monate', level: 2 })).toBeInTheDocument();
    expect(
      screen.getByText(
        'Das Diagramm zeigt Einnahmen und Ausgaben ab 2 abgeschlossenen Monaten im Zeitraum. Wähle im Feld Zeitraum einen längeren Zeitraum aus.',
      ),
    ).toBeInTheDocument();
    expect(screen.queryByRole('list', { name: 'Legende' })).toBeNull();
  });

  it('shows the empty state of the chart for the running month alone (no complete month)', () => {
    renderWithEui(<KennzahlenView data={demo()} subPath="?von=2026-12&bis=2026-12" />);
    expect(screen.getByRole('heading', { name: 'Noch zu wenige abgeschlossene Monate' })).toBeInTheDocument();
  });
});

describe('KennzahlenView: the period (FL-8, PG-3)', () => {
  it('writes "von" and "bis" into the hash when the user selects "Letzter Monat"', async () => {
    const user = userEvent.setup();
    const onNavigate = vi.fn();
    renderWithEui(<KennzahlenView data={demo()} onNavigate={onNavigate} />);
    await user.click(periodButton());
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Letzter Monat' }));
    expect(onNavigate).toHaveBeenCalledWith('#berichte/kennzahlen?von=2026-11&bis=2026-11');
  });

  it('writes no query for the default period "Dieses Jahr"', async () => {
    const user = userEvent.setup();
    const onNavigate = vi.fn();
    renderWithEui(<KennzahlenView data={demo()} subPath="?von=2026-11&bis=2026-11" onNavigate={onNavigate} />);
    await user.click(periodButton());
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Dieses Jahr' }));
    expect(onNavigate).toHaveBeenCalledWith('#berichte/kennzahlen');
  });

  it('gives the default period for a wrong value in the hash', () => {
    for (const subPath of ['?von=2026-13&bis=2026-12', '?von=2026-05&bis=2026-03', '?von=2026-01&bis=2027-06', '?von=x']) {
      const { unmount } = renderWithEui(<KennzahlenView data={demo()} subPath={subPath} />);
      expect(periodButton()).toHaveTextContent('Jänner–Dezember 2026');
      unmount();
    }
  });
});

describe('KennzahlenView: a period without bookings (ST-1, ST-2)', () => {
  it('shows the empty state with the action "Dieses Jahr anzeigen", which sets the default period', async () => {
    const user = userEvent.setup();
    const onNavigate = vi.fn();
    renderWithEui(<KennzahlenView data={demo()} subPath="?von=2020-01&bis=2020-12" onNavigate={onNavigate} />);
    expect(periodButton()).toHaveTextContent('Jänner–Dezember 2020');
    expect(screen.getByRole('heading', { name: 'Keine Buchungen im Zeitraum Jänner–Dezember 2020', level: 2 })).toBeInTheDocument();
    expect(screen.getByText('Wähle im Feld Zeitraum einen anderen Zeitraum aus.')).toBeInTheDocument();
    expect(screen.queryByRole('list', { name: 'Legende' })).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Dieses Jahr anzeigen' }));
    expect(onNavigate).toHaveBeenCalledWith('#berichte/kennzahlen');
  });

  it('leads to the chat in the default period: no button, only an import adds bookings', () => {
    renderWithEui(<KennzahlenView data={withBook((book) => ({ ...book, transactions: [] }))} />);
    expect(screen.getByRole('heading', { name: /^Keine Buchungen im Zeitraum / })).toBeInTheDocument();
    expect(screen.getByText('Importiere im Chat einen Kontoauszug.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Dieses Jahr anzeigen' })).toBeNull();
  });
});

describe('KennzahlenPage: states of the data (ST-4, E-15)', () => {
  function renderPage(source: FakeSource) {
    return renderWithEui(
      <BookDataProvider source={source}>
        <KennzahlenPage />
      </BookDataProvider>,
    );
  }

  it('shows a skeleton with the label "Kennzahlen werden geladen" under the page header, then the chart', async () => {
    renderPage(new FakeSource());
    expect(screen.getByRole('heading', { name: 'Kennzahlen', level: 1 })).toBeInTheDocument();
    expect(screen.getByRole('progressbar', { name: 'Kennzahlen werden geladen' })).toBeInTheDocument();
    expect(await screen.findByRole('heading', { name: CHART })).toBeInTheDocument();
    expect(screen.queryByRole('progressbar')).toBeNull();
  });

  it('shows "Noch kein Buch" under the page header when the directory has no book', async () => {
    const source = new FakeSource();
    source.version = { has_book: false, version: '', build: 'b1' };
    renderPage(source);
    expect(await screen.findByRole('heading', { name: NO_BOOK.title, level: 2 })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Kennzahlen', level: 1 })).toBeInTheDocument();
  });

  it('shows the error state under the page header when the tool fails', async () => {
    const source = new FakeSource();
    source.reportAnswer = 'tool';
    renderPage(source);
    expect(await screen.findByRole('heading', { name: ERROR_STATES.tool.title, level: 2 })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Kennzahlen', level: 1 })).toBeInTheDocument();
  });
});
