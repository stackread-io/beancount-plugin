// Tests of the page "Berichte › Kennzahlen" (spec #135, ticket #278): the page header, the period
// in the hash, the line chart and its threshold, the empty states and the states of the data; the
// rows of the period (ticket #279), of the running month (ticket #280) and "Ausblick" (ticket #281).
import { describe, expect, it, vi } from 'vitest';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ERROR_STATES, NO_BOOK } from '../app/PageState';
import { BookDataProvider } from '../data/BookData';
import { demoHousehold } from '../demo/haushalt';
import { demoBalances, demoDebts, demoProposal, demoUsualMonth } from '../demo/plan';
import type { ActivePlan } from '../data/DataSource';
import { MINUS } from '../format';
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

describe('KennzahlenView: the row of the running month (V8, ticket #280)', () => {
  const row = () => screen.getByRole('region', { name: 'Kennzahlen im Dezember 2026' });

  it('shows 4 cards in the period "Dieses Jahr" of the demo book', () => {
    renderWithEui(<KennzahlenView data={demo()} plan={null} balances={demoBalances()} />);
    const text = row().textContent ?? '';
    for (const title of ['Ausgaben im Dezember', 'Unterschied zum Budget', 'Ausgaben pro Monat', 'Nettovermögen']) {
      expect(text).toContain(title);
    }
    expect(text).toContain('Gebucht bis 7. Dezember 2026');
    expect(text).toMatch(/[↑↓→] [+−±]\d+\s% zum 1\.–7\. November/);
    expect(text).toContain('Durchschnitt September–November 2026');
    expect(text).toContain('Vermögen minus Schulden');
    expect(screen.getAllByRole('heading', { level: 2 }).map((heading) => heading.textContent)).toContain('Kennzahlen im Dezember 2026');
  });

  it('does not show the row for the period "Dezember 2026" alone or a period without the running month', () => {
    for (const subPath of ['?von=2026-12&bis=2026-12', '?von=2026-01&bis=2026-06']) {
      const { unmount } = renderWithEui(<KennzahlenView data={demo()} subPath={subPath} plan={null} balances={demoBalances()} />);
      expect(screen.queryByRole('region', { name: 'Kennzahlen im Dezember 2026' })).toBeNull();
      unmount();
    }
  });

  it('shows "Kein Budget" without an active plan and opens "Plan › Neuer Plan" (Q16)', async () => {
    const onNavigate = vi.fn();
    renderWithEui(<KennzahlenView data={demo()} plan={null} balances={demoBalances()} onNavigate={onNavigate} />);
    expect(row().textContent).toContain('Kein Budget');
    expect(row().textContent).toContain('Kein Plan aktiv');
    await userEvent.click(within(row()).getByRole('button', { name: 'Unterschied zum Budget' }));
    expect(onNavigate).toHaveBeenCalledWith('#plan/neu');
  });

  it('makes the cards with a target buttons and opens their page (Q17, PG-12)', async () => {
    const onNavigate = vi.fn();
    renderWithEui(<KennzahlenView data={demo()} plan={null} balances={demoBalances()} onNavigate={onNavigate} />);
    const names = within(row())
      .getAllByRole('button')
      .map((button) => button.textContent);
    expect(names).toEqual(['Ausgaben im Dezember', 'Unterschied zum Budget', 'Nettovermögen']);
    await userEvent.click(within(row()).getByRole('button', { name: 'Ausgaben im Dezember' }));
    expect(onNavigate).toHaveBeenLastCalledWith('#budget/uebersicht?von=2026-12&bis=2026-12');
    await userEvent.click(within(row()).getByRole('button', { name: 'Nettovermögen' }));
    expect(onNavigate).toHaveBeenLastCalledWith('#konten/kontenplan');
  });

  it('shows the net worth of the balances of the accounts (Q5)', () => {
    renderWithEui(<KennzahlenView data={demo()} plan={null} balances={demoBalances()} />);
    // Demo: 2.340,18 € + 6.200,00 € on the asset accounts minus the debts gives −1.460 €.
    expect(row().textContent).toContain(`${MINUS}1.460`);
  });

  it('shows "k. A." for the values whose data cannot load (C-30)', () => {
    renderWithEui(<KennzahlenView data={demo()} />);
    expect(row().textContent).toContain('k. A.');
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

describe('KennzahlenView: the row "Ausblick" (Q20, Q21, ticket #281)', () => {
  const row = () => screen.getByRole('region', { name: 'Ausblick' });
  /** The demo book with an approved debt plan, as the demo source gives it after an approval. */
  const debtPlan = (): ActivePlan => ({
    ...demoProposal('Schuldenfrei bis Ende 2028', '2028-12'),
    name: 'Schulden 2028',
    approved: '2026-12-07',
    currency: 'EUR',
    commit: null,
  });
  const outlook = { debts: demoDebts(), usual: demoUsualMonth(), balances: demoBalances() };

  it('shows 4 cards below the row of the running month for the demo book with a debt plan', () => {
    renderWithEui(<KennzahlenView data={demo()} plan={debtPlan()} {...outlook} />);
    const rows = screen.getAllByRole('region').map((region) => region.getAttribute('aria-labelledby'));
    const names = rows.map((id) => (id ? document.getElementById(id)?.textContent : null)).filter(Boolean);
    expect(names.slice(-2)).toEqual(['Kennzahlen im Dezember 2026', 'Ausblick']);
    const text = row().textContent ?? '';
    for (const title of ['Schuldenfrei in', 'Ziel des aktiven Plans', 'Erwarteter Überschuss bis Jahresende', 'Tiefster Kontostand']) {
      expect(text).toContain(title);
    }
    expect(within(row()).getAllByRole('button')).toHaveLength(4);
    expect(text).toContain('Schulden getilgt, Ziel im');
    expect(text).toContain('Gebucht und Forecast, Jänner–Dezember 2026');
    // The progress bar of the plan has a German name for screen readers (L-1).
    expect(within(row()).getByRole('meter')).toHaveAttribute('aria-valuetext');
  });

  it('opens the page of each card (Q17, PG-12)', async () => {
    const onNavigate = vi.fn();
    renderWithEui(<KennzahlenView data={demo()} plan={debtPlan()} {...outlook} onNavigate={onNavigate} />);
    await userEvent.click(within(row()).getByRole('button', { name: 'Schuldenfrei in' }));
    expect(onNavigate).toHaveBeenLastCalledWith('#plan/aktiv');
    await userEvent.click(within(row()).getByRole('button', { name: 'Ziel des aktiven Plans' }));
    expect(onNavigate).toHaveBeenLastCalledWith('#plan/aktiv');
    await userEvent.click(within(row()).getByRole('button', { name: 'Erwarteter Überschuss bis Jahresende' }));
    expect(onNavigate).toHaveBeenLastCalledWith('#budget/forecast?von=2026-01&bis=2026-12');
    await userEvent.click(within(row()).getByRole('button', { name: 'Tiefster Kontostand' }));
    expect(onNavigate).toHaveBeenLastCalledWith('#bericht/prognose/zahlungen/6');
  });

  it('shows "Kein Plan" without an active plan and opens "Plan › Neuer Plan"', async () => {
    const onNavigate = vi.fn();
    renderWithEui(<KennzahlenView data={demo()} plan={null} {...outlook} onNavigate={onNavigate} />);
    expect(row().textContent).toContain('Kein Plan');
    expect(within(row()).queryByRole('meter')).toBeNull();
    await userEvent.click(within(row()).getByRole('button', { name: 'Ziel des aktiven Plans' }));
    expect(onNavigate).toHaveBeenLastCalledWith('#plan/neu');
  });

  it('shows a skeleton in the place of the row while its data load (ST-4)', () => {
    renderWithEui(<KennzahlenView data={demo()} plan={null} {...outlook} outlookLoading />);
    expect(screen.queryByRole('region', { name: 'Ausblick' })).toBeNull();
    expect(screen.getByRole('progressbar', { name: 'Kennzahlen werden geladen' })).toBeInTheDocument();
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

  it('shows a skeleton in the place of the row of the running month while it loads (ST-4)', () => {
    renderWithEui(<KennzahlenView data={demo()} monthLoading />);
    expect(screen.getByRole('progressbar', { name: 'Kennzahlen werden geladen' })).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Kennzahlen im Dezember 2026' })).toBeNull();
    expect(screen.getByRole('region', { name: 'Kennzahlen Jänner–Dezember 2026' })).toBeInTheDocument();
  });

  it('loads the active plan and the balances for the row of the running month (ticket #280)', async () => {
    const source = new FakeSource();
    renderPage(source);
    const row = await screen.findByRole('region', { name: 'Kennzahlen im Dezember 2026' });
    expect(row.textContent).toContain('Kein Budget');
    expect(row.textContent).not.toContain('k. A.');
    expect(source.calls.accountBalances).toBe(1);
  });

  it('shows "k. A." for the net worth when the balances cannot load (C-30)', async () => {
    const source = new FakeSource();
    source.balancesAnswer = 'tool';
    renderPage(source);
    const row = await screen.findByRole('region', { name: 'Kennzahlen im Dezember 2026' });
    expect(row.textContent).toContain('k. A.');
    expect(screen.getByRole('heading', { name: CHART })).toBeInTheDocument();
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
