import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { demoSchedules } from '../data/demoSource';
import { FakeSource, householdSchedules, setTabVisible } from '../test/fakeSource';
import { renderWithEui } from '../test/renderWithEui';
import { stubChartSize } from '../test/chartSize';
import { App } from './App';
import { FOUND_BODY, FOUND_TITLE } from './DauerauftraegePage';

stubChartSize();

function renderApp(source: FakeSource) {
  window.location.hash = '#einstellungen/dauerauftraege';
  renderWithEui(<App source={source} onNewBuild={vi.fn()} />);
}

const main = () => within(screen.getByRole('main'));
/** The text of one column of each row. A cell holds the column title for small screens first. */
const column = (index: number, title: string) =>
  screen
    .getAllByRole('row')
    .slice(1)
    .map((row) => within(row).getAllByRole('cell')[index].textContent?.replace(title, '').replace(/[↦↵]/g, ''));
const payees = () => column(0, 'Empfänger');
const dates = () => column(2, 'Nächster Termin');

beforeEach(() => {
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
});

afterEach(() => {
  cleanup();
  setTabVisible(true);
  vi.restoreAllMocks();
});

describe('page "Daueraufträge" (spec #136 R6 to R10)', () => {
  it('shows the title, the description, the columns and the count line', async () => {
    renderApp(new FakeSource());
    expect(await screen.findByText('1–12 von 12 Daueraufträgen')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Daueraufträge', level: 1 })).toBeInTheDocument();
    expect(screen.getByText('Diese Seite zeigt die Zahlungen, die sich in festen Abständen wiederholen.')).toBeInTheDocument();
    const titles = within(screen.getAllByRole('row')[0]).getAllByRole('columnheader').map((cell) => cell.textContent?.replace(/[↦↵]/g, ''));
    expect(titles).toEqual(['Empfänger', 'Kategorie', 'Nächster Termin', 'Status', 'Betrag', 'Wiederholung']);
    // Q7 of spec #71: the page only reads.
    expect(main().queryByRole('button', { name: /anlegen|löschen|bearbeiten/ })).not.toBeInTheDocument();
    expect(screen.queryByText(FOUND_TITLE)).not.toBeInTheDocument();
  });

  it('sorts by "Nächster Termin", the soonest first; the row "Beendet" stands at the end in both directions (PG-9, R10)', async () => {
    const source = new FakeSource();
    source.schedulesAnswer = demoSchedules();
    renderApp(source);
    expect(await screen.findByText('1–13 von 13 Daueraufträgen')).toBeInTheDocument();
    const ascending = dates();
    expect(ascending.slice(0, -1)).toEqual(
      [...ascending.slice(0, -1)].sort((a, b) => a!.split('.').reverse().join().localeCompare(b!.split('.').reverse().join())),
    );
    expect(ascending.at(-1)).toBe('');
    expect(payees().at(-1)).toBe('Elektrohandel');
    expect(within(screen.getAllByRole('row').at(-1)!).getByText('Beendet')).toBeInTheDocument();

    fireEvent.click(main().getByRole('button', { name: /Nächster Termin/ }));
    const descending = dates();
    expect(descending.slice(0, -1)).toEqual([...ascending.slice(0, -1)].reverse());
    expect(payees().at(-1)).toBe('Elektrohandel');
  });

  it('shows the full account of a category in a tooltip (F-12)', async () => {
    renderApp(new FakeSource());
    await screen.findByText('1–12 von 12 Daueraufträgen');
    fireEvent.mouseOver(main().getAllByText('Miete')[0]);
    expect(await screen.findByText('Expenses:Wohnen:Miete')).toBeInTheDocument();
  });

  it('filters by "Status"', async () => {
    renderApp(new FakeSource());
    await screen.findByText('1–12 von 12 Daueraufträgen');
    fireEvent.click(main().getByRole('button', { name: /^Status.*Filter verfügbar/ }));
    await userEvent.click(await screen.findByRole('option', { name: /Geplant/ }));
    const statuses = column(3, 'Status');
    expect(statuses.length).toBeGreaterThan(0);
    expect(new Set(statuses)).toEqual(new Set(['Geplant']));
  });

  it('shows the callout "Aus den Buchungen erkannt" between the page header and the list for found schedules (R10)', async () => {
    const source = new FakeSource();
    const list = householdSchedules();
    source.schedulesAnswer = { ...list, schedules: list.schedules.map((item) => ({ ...item, source: 'found' as const })) };
    renderApp(source);
    const title = await screen.findByText(FOUND_TITLE);
    // The body has a no-break space: compare the text, not the normalized text of getByText.
    expect(title.closest('.euiCallOut')?.textContent).toContain(FOUND_BODY);
    expect(FOUND_BODY).toContain('4 Monaten');
    const header = screen.getByRole('heading', { name: 'Daueraufträge', level: 1 });
    const table = screen.getByRole('table');
    // DOCUMENT_POSITION_FOLLOWING: the second node comes after the first.
    expect(header.compareDocumentPosition(title) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(title.compareDocumentPosition(table) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('shows only the empty state, without the page header and without a button, for a book without schedules (ST-1 to ST-3, R9)', async () => {
    const source = new FakeSource();
    source.schedulesAnswer = { today: '2026-12-14', schedules: [], transactions: [] };
    renderApp(source);
    expect(await screen.findByRole('heading', { name: 'Noch keine Daueraufträge' })).toBeInTheDocument();
    expect(
      screen.getByText('Leg im Chat einen Dauerauftrag an, zum Beispiel: „Die Miete zahle ich jeden Monat am Ersten.“'),
    ).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Daueraufträge', level: 1 })).not.toBeInTheDocument();
    expect(main().queryByRole('button')).not.toBeInTheDocument();
  });
});
