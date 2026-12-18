import { describe, expect, it, vi } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { demoHousehold } from '../demo/haushalt';
import type { BookEvent, ReportData } from '../report/types';
import { BookDataProvider } from '../data/BookData';
import { reportSource } from '../test/fakeSource';
import { renderWithEui } from '../test/renderWithEui';
import {
  countLine,
  ereignisseHash,
  EreignissePage,
  eventTypes,
  newestFirst,
  parseTypes,
} from './EreignissePage';

const DESCRIPTION = 'Ereignisse sind Einträge mit Datum, die kein Geld bewegen, zum Beispiel ein Umzug.';

function dataWith(events: BookEvent[], isDemo = true): ReportData {
  return { books: [{ ...demoHousehold(), events }], isDemo };
}

const demoData = (): ReportData => ({ books: [demoHousehold()], isDemo: true });

async function renderPage(data: ReportData = demoData(), subPath?: string) {
  const onNavigate = vi.fn();
  const view = renderWithEui(
    <BookDataProvider source={reportSource(data)}>
      <EreignissePage subPath={subPath} onNavigate={onNavigate} />
    </BookDataProvider>,
  );
  await waitFor(() => expect(document.querySelector('.euiSkeletonRectangle')).toBeNull());
  return { ...view, onNavigate };
}

const timeline = () => screen.getByRole('list', { name: 'Ereignisse, die neuesten zuerst' });
const itemTexts = () => within(timeline()).getAllByRole('listitem').map((item) => item.textContent);

describe('EreignissePage: functions', () => {
  it('writes the count line with the singular and with a filter (TB-2, F-13)', () => {
    expect(countLine(5, 5)).toBe('5 Ereignisse');
    expect(countLine(1, 1)).toBe('1 Ereignis');
    expect(countLine(2, 5)).toBe('2 von 5 Ereignissen');
    expect(countLine(1234, 1234)).toBe('1.234 Ereignisse');
  });

  it('sorts the newest first and keeps the order of one day (PG-9)', () => {
    const events: BookEvent[] = [
      { date: '2025-01-01', type: 'Wohnort', description: 'Wien' },
      { date: '2025-01-01', type: 'Arbeitgeber', description: 'A' },
      { date: '2026-03-01', type: 'Wohnort', description: 'Graz' },
    ];
    expect(newestFirst(events).map((event) => event.description)).toEqual(['Graz', 'Wien', 'A']);
    // The list of the book does not change.
    expect(events[0].description).toBe('Wien');
  });

  it('gives each type one time, in the order of the alphabet', () => {
    expect(eventTypes(demoHousehold().events)).toEqual(['Arbeitgeber', 'Versicherung', 'Wohnort']);
  });

  it('reads and writes the filter in the hash (PG-3)', () => {
    expect(parseTypes(undefined)).toEqual([]);
    expect(parseTypes('?art=Wohnort')).toEqual(['Wohnort']);
    expect(parseTypes('?art=Wohnort&art=Arbeitgeber&art=Wohnort&art=')).toEqual(['Wohnort', 'Arbeitgeber']);
    expect(ereignisseHash()).toBe('#konten/ereignisse');
    expect(ereignisseHash(['Wohnort', 'Arbeitgeber'])).toBe('#konten/ereignisse?art=Wohnort&art=Arbeitgeber');
    const special = ['Ärztin & Co'];
    expect(parseTypes(ereignisseHash(special).slice('#konten/ereignisse'.length))).toEqual(special);
  });
});

describe('EreignissePage: timeline (PT-18)', () => {
  it('shows the title and the description that tells the difference to the journal (PG-1, R8)', async () => {
    await renderPage();
    expect(screen.getByRole('heading', { name: 'Ereignisse', level: 1 })).toBeInTheDocument();
    expect(screen.getByText(DESCRIPTION)).toBeInTheDocument();
    expect(screen.getByText('Testbuch')).toBeInTheDocument();
  });

  it('shows "5 Ereignisse" and the 5 events of the demo data, the newest first (TB-2, PG-9, F-8)', async () => {
    await renderPage();
    expect(screen.getByText('5 Ereignisse')).toBeInTheDocument();
    expect(itemTexts()).toEqual([
      '01.09.2026 · Arbeitgeber: Praxis am Park, 20 Stunden in der Woche',
      '15.03.2026 · Versicherung: Haushaltsversicherung bei Versicherung Ost',
      '01.03.2026 · Wohnort: Graz',
      '01.01.2025 · Wohnort: Wien',
      '01.01.2025 · Arbeitgeber: Arbeitgeber GmbH, Vollzeit',
    ]);
    // The count line is above the timeline.
    const count = screen.getByText('5 Ereignisse');
    expect(count.compareDocumentPosition(timeline()) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('writes the type in bold text and gives each item one icon with a name (CR-4, A-2, A-10)', async () => {
    await renderPage();
    const items = within(timeline()).getAllByRole('listitem');
    for (const item of items) {
      expect(item.querySelectorAll('strong')).toHaveLength(1);
      expect(item.querySelectorAll('[data-euiicon-type="calendar"], svg.euiIcon')).toHaveLength(1);
      expect(within(item).getByLabelText('Ereignis')).toBeInTheDocument();
    }
    expect(items[2].querySelector('strong')).toHaveTextContent('Wohnort');
  });

  it('has no badge "Testbuch" for a local book', async () => {
    await renderPage(dataWith(demoHousehold().events, false));
    expect(screen.queryByText('Testbuch')).toBeNull();
  });

  it('shows the events of the newest book', async () => {
    const older = { ...demoHousehold(), year: 2025, events: [{ date: '2025-01-01', type: 'Wohnort', description: 'Wien' }] };
    await renderPage({ books: [older, demoHousehold()], isDemo: true });
    expect(screen.getByText('5 Ereignisse')).toBeInTheDocument();
  });

  it('shows the error banner when the local book cannot be read (E-16)', async () => {
    await renderPage({ ...demoData(), loadError: { line: 3 } });
    expect(screen.getByText('Das Buch kann nicht gelesen werden')).toBeInTheDocument();
    // V-11: the text names this page, not the report.
    expect(screen.getByText(/Bis dahin zeigt die Seite das Testbuch\.$/)).toBeInTheDocument();
    expect(screen.getByText('5 Ereignisse')).toBeInTheDocument();
  });

  it('shows a skeleton with a label while the data loads (ST-4)', async () => {
    const source = reportSource('pending');
    renderWithEui(
      <BookDataProvider source={source}>
        <EreignissePage />
      </BookDataProvider>,
    );
    // The page asks for the book. The skeleton stays until the answer comes.
    await waitFor(() => expect(source.calls.reportBook).toBe(1));
    expect(screen.getByRole('heading', { name: 'Ereignisse', level: 1 })).toBeInTheDocument();
    expect(screen.getByLabelText('Ereignisse werden geladen')).toBeInTheDocument();
  });
});

describe('EreignissePage: filter "Art" (FL-9)', () => {
  it('has the filter with the 3 types of the book, and no reset without a filter', async () => {
    const user = userEvent.setup();
    await renderPage();
    const button = screen.getByRole('button', { name: /^Art/ });
    expect(button).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('button', { name: 'Filter zurücksetzen' })).toBeNull();
    await user.click(button);
    const list = await screen.findByRole('listbox', { name: 'Art' });
    expect(within(list).getAllByRole('option').map((option) => option.textContent)).toEqual([
      'Arbeitgeber',
      'Versicherung',
      'Wohnort',
    ]);
  });

  it('writes the selected type into the hash', async () => {
    const user = userEvent.setup();
    const { onNavigate } = await renderPage();
    await user.click(screen.getByRole('button', { name: /^Art/ }));
    await user.click(await screen.findByRole('option', { name: /Wohnort/ }));
    expect(onNavigate).toHaveBeenCalledWith('#konten/ereignisse?art=Wohnort');
  });

  it('adds a type to the selected types', async () => {
    const user = userEvent.setup();
    const { onNavigate } = await renderPage(demoData(), '?art=Wohnort');
    await user.click(screen.getByRole('button', { name: /^Art/ }));
    await user.click(await screen.findByRole('option', { name: /Versicherung/ }));
    expect(onNavigate).toHaveBeenCalledWith('#konten/ereignisse?art=Versicherung&art=Wohnort');
  });

  it('shows only the events of the type of the hash, and "Filter zurücksetzen" shows all', async () => {
    const user = userEvent.setup();
    const { onNavigate } = await renderPage(demoData(), '?art=Wohnort');
    expect(screen.getByText('2 von 5 Ereignissen')).toBeInTheDocument();
    expect(itemTexts()).toEqual(['01.03.2026 · Wohnort: Graz', '01.01.2025 · Wohnort: Wien']);
    await user.click(screen.getByRole('button', { name: 'Filter zurücksetzen' }));
    expect(onNavigate).toHaveBeenCalledWith('#konten/ereignisse');
  });

  it('shows the events of 2 types', async () => {
    await renderPage(demoData(), '?art=Wohnort&art=Versicherung');
    expect(screen.getByText('3 von 5 Ereignissen')).toBeInTheDocument();
    expect(itemTexts()).toHaveLength(3);
  });

  it('has no filter when the book has one type', async () => {
    await renderPage(dataWith([{ date: '2026-03-01', type: 'Wohnort', description: 'Graz' }]));
    expect(screen.getByText('1 Ereignis')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Art/ })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Filter zurücksetzen' })).toBeNull();
  });
});

describe('EreignissePage: empty states (ST-1, ST-2)', () => {
  it('shows "Noch keine Ereignisse" without a button and without a page header (ST-3)', async () => {
    await renderPage(dataWith([]));
    expect(screen.getAllByRole('heading').map((heading) => [heading.tagName, heading.textContent])).toEqual([
      ['H2', 'Noch keine Ereignisse'],
    ]);
    expect(
      screen.getByText('Sag im Chat, was sich geändert hat, zum Beispiel „Ich bin am 1. März nach Graz gezogen.“'),
    ).toBeInTheDocument();
    expect(screen.queryAllByRole('button')).toEqual([]);
    expect(screen.queryAllByRole('link')).toEqual([]);
    expect(screen.queryByRole('list')).toBeNull();
  });

  it('shows "Keine Ereignisse gefunden" with "Filter zurücksetzen" when no event has the type of the hash', async () => {
    const user = userEvent.setup();
    const { onNavigate } = await renderPage(demoData(), '?art=Umzug');
    expect(screen.getByRole('heading', { name: 'Keine Ereignisse gefunden', level: 2 })).toBeInTheDocument();
    expect(screen.getByText('Kein Ereignis passt zum Filter.')).toBeInTheDocument();
    expect(screen.queryByRole('list', { name: 'Ereignisse, die neuesten zuerst' })).toBeNull();
    // The page header stays: only the content is empty.
    expect(screen.getByRole('heading', { name: 'Ereignisse', level: 1 })).toBeInTheDocument();
    const resets = screen.getAllByRole('button', { name: 'Filter zurücksetzen' });
    await user.click(resets[resets.length - 1]);
    expect(onNavigate).toHaveBeenCalledWith('#konten/ereignisse');
  });
});
