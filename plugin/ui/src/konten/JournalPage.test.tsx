import { beforeEach, describe, expect, it } from 'vitest';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { EuiPageTemplate } from '@elastic/eui';
import { demoHousehold } from '../demo/haushalt';
import { MINUS, NBSP } from '../format';
import { BookDataProvider } from '../data/BookData';
import { demoReportBook } from '../data/demoSource';
import type { Book, ReportData } from '../report/types';
import { reportSource } from '../test/fakeSource';
import { renderWithEui } from '../test/renderWithEui';
import { JOURNAL_HASH, JournalPage } from './JournalPage';

const demo = demoHousehold();
const demoData = async (): Promise<ReportData> => ({ books: [demoHousehold()], isDemo: true });
const SHOWN_AT_FIRST = demo.entries.filter((entry) => entry.type !== 'open' && entry.type !== 'close').length;
const OPENED = demo.entries.filter((entry) => entry.type === 'open').length;

const bodyRows = () => screen.getAllByRole('row').filter((row) => within(row).queryAllByRole('columnheader').length === 0);
// EUI adds hidden marks for a copy of the table ("↦" after a cell, "↵" after a row).
const textOf = (element: HTMLElement) => (element.textContent ?? '').replace(/[↦↵]/g, '');
const cellsOf = (row: HTMLElement) => within(row).getAllByRole('cell').map(textOf);
const flyout = () => document.querySelector<HTMLElement>('.euiFlyout');
const search = () => screen.getByRole('searchbox', { name: 'Einträge durchsuchen' });

/** The page follows the hash, as inside the app. */
function Routed() {
  const subPath = window.location.hash.startsWith(`${JOURNAL_HASH}/`)
    ? window.location.hash.slice(JOURNAL_HASH.length + 1)
    : window.location.hash.slice(JOURNAL_HASH.length) || undefined;
  return <JournalPage subPath={subPath} />;
}

async function renderJournal(hash = JOURNAL_HASH, load: () => Promise<ReportData> = demoData) {
  window.location.hash = hash;
  const source = reportSource(await load());
  const view = renderWithEui(
    <BookDataProvider source={source}>
      <EuiPageTemplate>
        <Routed />
      </EuiPageTemplate>
    </BookDataProvider>,
  );
  await waitFor(() => expect(screen.queryByRole('progressbar')).not.toBeInTheDocument());
  const rerender = () =>
    view.rerender(
      <BookDataProvider source={source}>
        <EuiPageTemplate>
          <Routed />
        </EuiPageTemplate>
      </BookDataProvider>,
    );
  return { ...view, rerender };
}

/** The filter button of the toolbar. The sort button of a column has the same text. */
const filterButton = (label: string) =>
  [...document.querySelectorAll<HTMLElement>('.euiFilterButton')].find((button) =>
    button.querySelector(`[data-text="${label}"]`),
  )!;

async function selectFilter(button: string, option: string) {
  fireEvent.click(filterButton(button));
  // user-event waits until EUI has moved the open popover after the click.
  await userEvent.click(await screen.findByRole('option', { name: new RegExp(option) }));
}

beforeEach(() => {
  window.localStorage.clear();
});

describe('Page "Journal" (#konten/journal)', { timeout: 30000 }, () => {
  it('shows the title, the description, the count line and 25 rows, the newest first', async () => {
    await renderJournal();
    expect(screen.getByRole('heading', { name: 'Journal', level: 1 })).toBeInTheDocument();
    expect(screen.getByText('Alle Einträge des Haushaltsbuchs, die neuesten zuerst.')).toBeInTheDocument();
    expect(screen.getByText(`1–25 von ${SHOWN_AT_FIRST} Einträgen`)).toBeInTheDocument();
    const rows = bodyRows();
    expect(rows).toHaveLength(25);
    const newest = demo.entries[demo.entries.length - 1].date;
    expect(cellsOf(rows[0])[0]).toBe(`${newest.slice(8)}.${newest.slice(5, 7)}.${newest.slice(0, 4)}`);
    expect(screen.getAllByRole('columnheader').map(textOf)).toEqual([
      'Datum',
      'Art',
      'Beschreibung',
      'Konto',
      'Status',
      'Betrag',
    ]);
    // The demo household has the badge "Testbuch". The UI only reads: no button in the header.
    expect(screen.getByText('Testbuch')).toBeInTheDocument();
    expect(document.querySelector('.euiPageHeader button')).toBeNull();
  });

  it('shows the skeleton "Einträge werden geladen" until the book is there (ST-4)', async () => {
    window.location.hash = JOURNAL_HASH;
    const source = reportSource('pending');
    renderWithEui(
      <BookDataProvider source={source}>
        <EuiPageTemplate>
          <JournalPage />
        </EuiPageTemplate>
      </BookDataProvider>,
    );
    expect(screen.getByRole('progressbar', { name: 'Einträge werden geladen' })).toBeInTheDocument();
    // The page asks for the book. The skeleton stays until the answer comes.
    await waitFor(() => expect(source.calls.reportBook).toBe(1));
    expect(screen.getByRole('progressbar', { name: 'Einträge werden geladen' })).toBeInTheDocument();
  });

  it('shows no row of the types "Konto eröffnet" and "Konto geschlossen" at first (Q5)', async () => {
    await renderJournal();
    fireEvent.change(search(), { target: { value: 'datum<=01.01.2025' } });
    expect(screen.getByRole('heading', { name: 'Keine Einträge gefunden' })).toBeInTheDocument();
    // The toolbar and the empty state have the action (FL-9, ST-2).
    fireEvent.click(screen.getAllByRole('button', { name: 'Filter zurücksetzen' })[1]);
    expect(screen.getByText(`1–25 von ${SHOWN_AT_FIRST} Einträgen`)).toBeInTheDocument();
    expect(screen.queryByText('Konto eröffnet')).toBeNull();
    expect(screen.queryByText('Konto geschlossen')).toBeNull();
  });

  it('shows the rows of the type "Konto eröffnet" when the filter "Art" selects it', async () => {
    await renderJournal();
    await selectFilter('Art', 'Konto eröffnet');
    expect(search()).toHaveValue('art:"konto eröffnet"');
    expect(screen.getByText(`1–${OPENED} von ${OPENED} Einträgen`)).toBeInTheDocument();
    const rows = bodyRows();
    expect(rows).toHaveLength(OPENED);
    rows.forEach((row) => expect(cellsOf(row)[1]).toBe('Konto eröffnet'));
    // The amount cell and the status cell of an opened account are empty (PG-23).
    expect(cellsOf(rows[0]).slice(4)).toEqual(['', '']);
    await userEvent.click(screen.getByRole('button', { name: 'Filter zurücksetzen' }));
    expect(screen.getByText(`1–25 von ${SHOWN_AT_FIRST} Einträgen`)).toBeInTheDocument();
  });

  it('has the 6 types as options of the filter "Art" and the 2 status values', async () => {
    await renderJournal();
    fireEvent.click(filterButton('Art'));
    const types = (await screen.findAllByRole('option')).map((option) => (option.textContent ?? '').split('. ')[0]);
    expect(types).toEqual(['Buchung', 'Dokument', 'Konto eröffnet', 'Konto geschlossen', 'Kontonotiz', 'Saldoprüfung']);
    fireEvent.click(filterButton('Art'));
    await selectFilter('Status', 'Offen');
    expect(search()).toHaveValue('status:offen');
    expect(screen.getByText('1–3 von 3 Einträgen')).toBeInTheDocument();
    bodyRows().forEach((row) => expect(cellsOf(row)[4]).toBe('Offen'));
  });

  it('shows an empty amount cell and an empty status cell for a balance check (PG-23)', async () => {
    await renderJournal(`${JOURNAL_HASH}?q=art%3Asaldopr%C3%BCfung`);
    const rows = bodyRows();
    expect(rows).toHaveLength(11);
    rows.forEach((row) => {
      const cells = cellsOf(row);
      expect(cells[1]).toBe('Saldoprüfung');
      expect(cells[2]).toMatch(/^Saldo .*€$/);
      expect(cells.slice(4)).toEqual(['', '']);
    });
  });

  it('shows an expense with a minus sign, an income without a sign, and the status "Gebucht" (F-1, F-2, F-3)', async () => {
    await renderJournal(`${JOURNAL_HASH}?q=status%3Agebucht%20konto%3Amiete`);
    const cells = cellsOf(bodyRows()[0]);
    expect(cells.slice(1, 5)).toEqual(['Buchung', 'Hausverwaltung', 'Miete', 'Gebucht']);
    expect(cells[5]).toMatch(new RegExp(`^${MINUS}[0-9.]+,[0-9]{2}${NBSP}€$`));
    fireEvent.change(search(), { target: { value: 'konto:gehalt' } });
    expect(cellsOf(bodyRows()[0])[5]).toMatch(new RegExp(`^[0-9.]+,[0-9]{2}${NBSP}€$`));
  });

  it('searches the description, the note of a transaction and the account, and offers the syntax help', async () => {
    await renderJournal();
    fireEvent.change(search(), { target: { value: 'Mietvertrag' } });
    expect(screen.getByText('1 von 1 Eintrag')).toBeInTheDocument();
    expect(cellsOf(bodyRows()[0]).slice(1, 4)).toEqual(['Dokument', 'Mietvertrag.pdf', 'Miete']);
    expect(window.location.hash).toBe(`${JOURNAL_HASH}?q=Mietvertrag`);
    fireEvent.change(search(), { target: { value: 'betrag<-500 art:buchung' } });
    bodyRows().forEach((row) => expect(cellsOf(row)[1]).toBe('Buchung'));
    expect(screen.getByRole('button', { name: /Suchsyntax anzeigen/ })).toBeInTheDocument();
  });

  it('opens the details of a row with its postings, keeps the row in the hash and closes with Escape', async () => {
    const view = await renderJournal(`${JOURNAL_HASH}?q=konto%3Amiete`);
    const link = within(bodyRows()[0]).getByRole('button', { name: 'Hausverwaltung' });
    fireEvent.click(link);
    const id = demo.entries.filter((entry) => entry.payee === 'Hausverwaltung').pop()!.id;
    expect(window.location.hash).toBe(`${JOURNAL_HASH}/${id}?q=konto%3Amiete`);
    view.rerender();
    await waitFor(() => expect(flyout()).not.toBeNull());
    const details = within(flyout()!);
    expect(details.getByRole('heading', { name: 'Hausverwaltung' })).toBeInTheDocument();
    expect(details.getByText('2 Konten der Buchung')).toBeInTheDocument();
    const postings = within(details.getByRole('table')).getAllByRole('row').slice(1).map(textOf);
    expect(postings[0]).toMatch(new RegExp(`^Miete[0-9.]+,00${NBSP}€$`));
    expect(postings[1]).toMatch(new RegExp(`^Giro${MINUS}[0-9.]+,00${NBSP}€$`));
    expect(details.getByText('Empfänger')).toBeInTheDocument();
    // The UI only reads: the details have no action.
    expect(flyout()!.querySelector('.euiFlyoutFooter')).toBeNull();
    fireEvent.keyDown(document.body, { key: 'Escape' });
    expect(window.location.hash).toBe(`${JOURNAL_HASH}?q=konto%3Amiete`);
    view.rerender();
    await waitFor(() => expect(flyout()).toBeNull());
  });

  it('shows the same row open after a reload (PG-3), and the details of an entry without postings table', async () => {
    await renderJournal(`${JOURNAL_HASH}/n-1`);
    await waitFor(() => expect(flyout()).not.toBeNull());
    const details = within(flyout()!);
    expect(details.getByRole('heading', { name: 'Jahresabrechnung Strom kommt im Jänner' })).toBeInTheDocument();
    expect(details.getAllByText('Kontonotiz').length).toBeGreaterThan(0);
    expect(details.queryByRole('table')).toBeNull();
    expect(details.queryByText('Status')).toBeNull();
    const openRow = document.querySelector('tr[aria-current="true"]');
    expect(openRow?.textContent).toContain('Jahresabrechnung Strom kommt im Jänner');
  });

  it('shows the balance of a balance check in its details', async () => {
    await renderJournal(`${JOURNAL_HASH}/s-12`);
    await waitFor(() => expect(flyout()).not.toBeNull());
    const details = within(flyout()!);
    expect(details.getByText('Saldo')).toBeInTheDocument();
    expect(details.queryByText('Betrag')).toBeNull();
  });

  it('shows the list without details for a row that the book does not have, and removes the row from the hash', async () => {
    await renderJournal(`${JOURNAL_HASH}/kein-eintrag?q=art%3Abuchung`);
    expect(flyout()).toBeNull();
    expect(bodyRows()).toHaveLength(25);
    expect(window.location.hash).toBe(`${JOURNAL_HASH}?q=art%3Abuchung`);
  });

  it('shows the list for a hash with a wrong escape', async () => {
    await renderJournal(`${JOURNAL_HASH}/100%`);
    expect(flyout()).toBeNull();
    expect(bodyRows()).toHaveLength(25);
    expect(window.location.hash).toBe(JOURNAL_HASH);
  });

  it('opens the details of an entry of a type that the list hides at first', async () => {
    await renderJournal(`${JOURNAL_HASH}/c-1`);
    await waitFor(() => expect(flyout()).not.toBeNull());
    expect(within(flyout()!).getAllByText('Konto geschlossen').length).toBeGreaterThan(0);
    expect(window.location.hash).toBe(`${JOURNAL_HASH}/c-1`);
  });

  it('shows the empty state with a sentence about the chat and no button for a book without entries (ST-2)', async () => {
    const empty: Book = { ...demoHousehold(), entries: [] };
    await renderJournal(JOURNAL_HASH, async () => ({ books: [empty], isDemo: false }));
    expect(screen.getByRole('heading', { name: 'Noch keine Einträge' })).toBeInTheDocument();
    expect(screen.getByText('Importiere im Chat einen Kontoauszug. Dann stehen die Buchungen hier.')).toBeInTheDocument();
    expect(document.querySelector('.euiEmptyPrompt button')).toBeNull();
    expect(screen.queryByRole('table')).toBeNull();
    expect(screen.queryByText('Testbuch')).toBeNull();
  });

  it('shows the error banner and the demo household for a local book that cannot be read (E-16)', async () => {
    const answer = await demoReportBook(async () => '{');
    await renderJournal(JOURNAL_HASH, async () => ({ books: [answer.book], isDemo: answer.isDemo, loadError: answer.loadError }));
    expect(screen.getByText('Das Buch kann nicht gelesen werden')).toBeInTheDocument();
    expect(screen.getByText(/Bis dahin zeigt das Journal das Testbuch\.$/)).toBeInTheDocument();
    expect(bodyRows()).toHaveLength(25);
  });

  it('follows a change of the hash', async () => {
    const view = await renderJournal();
    act(() => {
      window.location.hash = `${JOURNAL_HASH}/d-1`;
    });
    view.rerender();
    await waitFor(() => expect(flyout()).not.toBeNull());
    expect(within(flyout()!).getByRole('heading', { name: 'Mietvertrag.pdf' })).toBeInTheDocument();
  });
});
