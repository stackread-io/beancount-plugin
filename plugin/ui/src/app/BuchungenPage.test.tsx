import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { FakeSource, posting, setTabVisible, transaction, transactionList } from '../test/fakeSource';
import { renderWithEui } from '../test/renderWithEui';
import { stubChartSize } from '../test/chartSize';
import { App } from './App';
import { openRowId } from './BuchungenPage';
import { CONNECTION_LOST_TITLE } from './ConnectionBanner';
import { ERROR_STATES, NO_BOOK } from './PageState';

stubChartSize();

function renderApp(source: FakeSource, hash = '#buchungen') {
  window.location.hash = hash;
  renderWithEui(<App source={source} onNewBuild={vi.fn()} />);
}

/** The app calls bookVersion again: the same as the next call after 5 seconds. */
async function poll() {
  await act(async () => {
    document.dispatchEvent(new Event('visibilitychange'));
  });
}

const giro = (amount: number) => posting('Assets:Bank:Giro', amount);

/** 3 transactions: an open payment, an income and a transfer. */
function book() {
  return transactionList([
    transaction({
      id: 'aaa111',
      date: '2026-11-03',
      flag: '!',
      payee: 'Supermarkt Nord',
      narration: 'Wocheneinkauf',
      tags: ['haushalt'],
      postings: [posting('Expenses:Lebensmittel', 64.37), giro(-64.37)],
    }),
    transaction({
      id: 'bbb222',
      date: '2026-12-01',
      payee: 'Arbeitgeber GmbH',
      postings: [giro(2840), posting('Income:Gehalt', -2840)],
    }),
    transaction({
      id: 'ccc333',
      date: '2026-11-20',
      payee: '',
      narration: 'Sparen',
      postings: [giro(-200), posting('Assets:Bank:Sparkonto', 200)],
    }),
  ]);
}

function sourceWithBook() {
  const source = new FakeSource();
  source.transactionsAnswer = book();
  return source;
}

const pageHeader = () => screen.queryByRole('heading', { name: 'Journal', level: 1 });
const payees = () =>
  screen
    .getAllByRole('row')
    .slice(1)
    .map((row) => within(row).getAllByRole('cell')[1].textContent?.replace(/^Empfänger|[↦↵]/g, ''));
const flyout = () => document.querySelector<HTMLElement>('.euiFlyout');
const search = () => screen.getByRole('searchbox', { name: 'Buchungen durchsuchen' });

beforeEach(() => {
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
});

afterEach(() => {
  cleanup();
  setTabVisible(true);
  vi.restoreAllMocks();
});

describe('page "Buchungen" with the transactions of the book (spec #71)', () => {
  it('shows the transactions of the book, the newest first, with status, category and amount', async () => {
    renderApp(sourceWithBook());
    expect(await screen.findByText('1–3 von 3 Buchungen')).toBeInTheDocument();
    expect(payees()).toEqual(['Arbeitgeber GmbH', 'Sparen', 'Supermarkt Nord']);
    expect(screen.getByText('2.840,00 €')).toBeInTheDocument();
    expect(screen.getByText('200,00 €')).toBeInTheDocument();
    expect(screen.getByText('−64,37 €')).toBeInTheDocument();
    expect(screen.getByText('Umbuchung')).toBeInTheDocument();
    expect(screen.getAllByText('Gebucht')).toHaveLength(2);
    expect(screen.getAllByText('Offen')).toHaveLength(1);
    expect(screen.queryByText('Neu')).not.toBeInTheDocument();
    expect(screen.getByText('haushalt')).toBeInTheDocument();
  });

  it('shows each date and each amount with tabular numerals on one line (PG-5, PG-7, IM-2)', async () => {
    renderApp(sourceWithBook());
    await screen.findByText('1–3 von 3 Buchungen');
    const values = ['01.12.2026', '20.11.2026', '03.11.2026', '2.840,00 €', '200,00 €', '−64,37 €'].map((text) => screen.getByText(text));
    for (const value of values) {
      expect(value).toHaveClass('eui-textNumber', 'eui-textNoWrap');
      const style = getComputedStyle(value);
      expect(`${style.fontVariantNumeric} ${style.fontFeatureSettings}`).toMatch(/tabular-nums|["']tnum["']/);
      expect(style.whiteSpace).toBe('nowrap');
    }
  });

  it('shows the full account of a category in a tooltip (F-12)', async () => {
    renderApp(sourceWithBook());
    const label = await screen.findByText('Lebensmittel');
    expect(label).toHaveAttribute('tabindex', '0');
    fireEvent.mouseOver(label);
    expect(await screen.findByText('Expenses:Lebensmittel')).toBeInTheDocument();
  });

  it('has no header action, no row action and no check box (Q7)', async () => {
    renderApp(sourceWithBook());
    await screen.findByText('1–3 von 3 Buchungen');
    expect(screen.queryByRole('button', { name: 'Buchung anlegen' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Kontoauszug importieren' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /löschen/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
  });

  it('shows the skeleton with the page header for the first load (ST-4)', async () => {
    renderApp(sourceWithBook());
    expect(pageHeader()).toBeInTheDocument();
    expect(screen.getByLabelText('Buchungen werden geladen')).toBeInTheDocument();
    expect(await screen.findByText('1–3 von 3 Buchungen')).toBeInTheDocument();
    expect(screen.queryByLabelText('Buchungen werden geladen')).not.toBeInTheDocument();
  });

  it('shows the empty state without a button for a book without transactions (ST-1, ST-2)', async () => {
    renderApp(new FakeSource());
    expect(await screen.findByRole('heading', { name: 'Noch keine Buchungen', level: 2 })).toBeInTheDocument();
    expect(screen.getByText('Importiere einen Kontoauszug im Chat mit /beancount:ingest.')).toBeInTheDocument();
    const main = screen.getByRole('main');
    expect(within(main).queryByRole('button')).not.toBeInTheDocument();
  });

  it('shows the empty state "Noch kein Buch" of the data layer without a book', async () => {
    const source = sourceWithBook();
    source.version = { has_book: false, version: '', build: 'b1' };
    renderApp(source);
    expect(await screen.findByRole('heading', { name: NO_BOOK.title, level: 2 })).toBeInTheDocument();
    expect(pageHeader()).toBeInTheDocument();
    expect(source.calls.transactions).toBe(0);
  });

  it('shows the error state of the data layer under the page header when the first load fails (E-15)', async () => {
    const source = new FakeSource();
    source.transactionsAnswer = 'tool';
    renderApp(source);
    expect(await screen.findByRole('heading', { name: ERROR_STATES.tool.title, level: 2 })).toBeInTheDocument();
    expect(pageHeader()).toBeInTheDocument();
    expect(screen.queryByText(CONNECTION_LOST_TITLE)).not.toBeInTheDocument();
  });

  it('shows a new transaction after a change of the book, without a skeleton, and keeps the search (HS-10)', async () => {
    const source = sourceWithBook();
    renderApp(source);
    await screen.findByText('1–3 von 3 Buchungen');
    fireEvent.change(search(), { target: { value: 'status:gebucht' } });
    expect(await screen.findByText('1–2 von 2 Buchungen')).toBeInTheDocument();
    source.transactionsAnswer = transactionList([
      ...book().transactions,
      transaction({ id: 'ddd444', date: '2026-12-05', payee: 'Bäckerei am Platz' }),
    ]);
    source.setVersion('v2');
    await poll();
    expect(await screen.findByText('1–3 von 3 Buchungen')).toBeInTheDocument();
    expect(payees()).toEqual(['Bäckerei am Platz', 'Arbeitgeber GmbH', 'Sparen']);
    expect(search()).toHaveValue('status:gebucht');
    expect(screen.queryByLabelText('Buchungen werden geladen')).not.toBeInTheDocument();
  });

  it('keeps the last transactions and shows the banner when the server gives no answer (E-16)', async () => {
    const source = sourceWithBook();
    renderApp(source);
    await screen.findByText('1–3 von 3 Buchungen');
    source.version = 'noAnswer';
    await poll();
    expect(await screen.findByText(CONNECTION_LOST_TITLE)).toBeInTheDocument();
    expect(screen.getByText('1–3 von 3 Buchungen')).toBeInTheDocument();
  });
});

describe('details of a transaction (spec #71, Q9)', () => {
  it('opens the details of "#buchungen/<id>" after a load of the page (PG-3)', async () => {
    renderApp(sourceWithBook(), '#buchungen/aaa111');
    await waitFor(() => expect(flyout()).not.toBeNull());
    const details = within(flyout()!);
    expect(details.getByRole('heading', { name: 'Supermarkt Nord', level: 2 })).toBeInTheDocument();
    expect(details.getAllByText('03.11.2026').length).toBeGreaterThan(0);
    expect(details.getByText('Offen')).toBeInTheDocument();
    expect(details.getByText('Lebensmittel')).toBeInTheDocument();
    expect(details.getByText('Wocheneinkauf')).toBeInTheDocument();
    expect(details.getByText('haushalt')).toBeInTheDocument();
    // Each posting with the full account and its amount.
    expect(details.getByText('2 Konten dieser Buchung')).toBeInTheDocument();
    expect(details.getByText('Expenses:Lebensmittel')).toBeInTheDocument();
    expect(details.getByText('Assets:Bank:Giro')).toBeInTheDocument();
    expect(details.getByText('64,37 €')).toBeInTheDocument();
    expect(details.getAllByText('−64,37 €')).toHaveLength(2);
  });

  it('has the tab "Übersicht" only and no action', async () => {
    renderApp(sourceWithBook(), '#buchungen/aaa111');
    await waitFor(() => expect(flyout()).not.toBeNull());
    const details = within(flyout()!);
    expect(details.getAllByRole('tab').map((tab) => tab.textContent)).toEqual(['Übersicht']);
    expect(details.queryByText('Verlauf')).not.toBeInTheDocument();
    expect(details.queryByRole('button', { name: 'Buchung bearbeiten' })).not.toBeInTheDocument();
    expect(details.queryByText('Regeln anzeigen')).not.toBeInTheDocument();
  });

  it('writes the open row into the hash and removes it when the details close; the search stays', async () => {
    renderApp(sourceWithBook(), '#buchungen?q=status%3Aoffen');
    // The link of a row is a button with link style (src/list/columns.tsx).
    fireEvent.click(await screen.findByRole('button', { name: 'Supermarkt Nord' }));
    expect(window.location.hash).toBe('#buchungen/aaa111?q=status%3Aoffen');
    act(() => {
      window.dispatchEvent(new HashChangeEvent('hashchange'));
    });
    await waitFor(() => expect(flyout()).not.toBeNull());
    fireEvent.click(flyout()!.querySelector('button[aria-label="Details schließen"]')!);
    expect(window.location.hash).toBe('#buchungen?q=status%3Aoffen');
  });

  it('keeps the open row after a change of the book (HS-10)', async () => {
    const source = sourceWithBook();
    renderApp(source, '#buchungen/bbb222');
    await waitFor(() => expect(flyout()).not.toBeNull());
    source.transactionsAnswer = transactionList([...book().transactions, transaction({ id: 'ddd444' })]);
    source.setVersion('v2');
    await poll();
    expect(await screen.findByText('1–4 von 4 Buchungen')).toBeInTheDocument();
    expect(within(flyout()!).getByRole('heading', { name: 'Arbeitgeber GmbH', level: 2 })).toBeInTheDocument();
  });

  it('shows a posting in a foreign currency with its ISO code, and no amount of the transaction (F-6)', async () => {
    const source = new FakeSource();
    source.transactionsAnswer = transactionList([
      transaction({
        id: 'usd1',
        payee: 'Hotel am Hafen',
        postings: [posting('Expenses:Freizeit:Reisen', 180, 'USD'), posting('Assets:Bank:Reisekonto', -180, 'USD')],
      }),
    ]);
    renderApp(source, '#buchungen/usd1');
    await waitFor(() => expect(flyout()).not.toBeNull());
    const details = within(flyout()!);
    expect(details.getByText('Kein Betrag in EUR')).toBeInTheDocument();
    expect(details.getByText('180,00 USD')).toBeInTheDocument();
    expect(details.getByText('−180,00 USD')).toBeInTheDocument();
  });

  it('shows the amounts of a book in a different operating currency with the ISO code, in the list and in the details (F-6)', async () => {
    const source = new FakeSource();
    source.transactionsAnswer = transactionList(
      [transaction({ id: 'usd2', postings: [posting('Expenses:Food', 64.37, 'USD'), posting('Assets:Checking', -64.37, 'USD')] })],
      'USD',
    );
    renderApp(source, '#buchungen/usd2');
    await waitFor(() => expect(flyout()).not.toBeNull());
    // The row, the key fact and the posting of the bank account.
    expect(screen.getAllByText('−64,37 USD')).toHaveLength(3);
    expect(screen.queryByText(/€/)).not.toBeInTheDocument();
  });

  it('shows only the payee of the book in the field "Empfänger"', async () => {
    renderApp(sourceWithBook(), '#buchungen/ccc333');
    await waitFor(() => expect(flyout()).not.toBeNull());
    const details = within(flyout()!);
    expect(details.getByRole('heading', { name: 'Sparen', level: 2 })).toBeInTheDocument();
    expect(details.getByText('Keiner')).toBeInTheDocument();
    expect(details.getAllByText('Sparen')).toHaveLength(2);
  });

  it('shows no details for an id that the book does not have', async () => {
    renderApp(sourceWithBook(), '#buchungen/unbekannt');
    expect(await screen.findByText('1–3 von 3 Buchungen')).toBeInTheDocument();
    expect(flyout()).toBeNull();
  });

  it('reads the id of the open row from the sub path', () => {
    expect(openRowId(undefined)).toBeUndefined();
    expect(openRowId('?q=status%3Aoffen')).toBeUndefined();
    expect(openRowId('aaa111?q=status%3Aoffen')).toBe('aaa111');
    expect(openRowId('aaa111/verlauf')).toBe('aaa111');
  });
});
