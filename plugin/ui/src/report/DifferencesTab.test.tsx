import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { demoHousehold } from '../demo/haushalt';
import { NBSP } from '../format';
import { findItemLink } from '../list/columns';
import { stubChartSize } from '../test/chartSize';
import { renderWithEui } from '../test/renderWithEui';
import { REPORT_HASH, ReportView } from './ReportPage';
import type { Book, ReportData } from './types';

stubChartSize();

const FOOD = 'Expenses:Lebensmittel-10';
const CAR = 'Expenses:Auto-08';

/** The page with the hash in a state: a navigation of the page shows the new hash, as in the app. */
function Harness({ data, start }: { data: ReportData; start: string }) {
  const [hash, setHash] = useState(start);
  return (
    <>
      <output data-testid="hash">{hash}</output>
      {/* The tabs are links: the app follows the hash. The harness has this button for it. */}
      <button type="button" onClick={() => setHash('#bericht/unterschiede')}>
        Test: Unterschiede
      </button>
      <ReportView
        subPath={hash.slice(REPORT_HASH.length + 1)}
        data={data}
        onNavigate={setHash}
      />
    </>
  );
}

async function renderReport(start: string, change: (book: Book) => Book = (book) => book) {
  const data: ReportData = { books: [change(demoHousehold())], isDemo: true };
  renderWithEui(<Harness data={data} start={start} />);
  await waitFor(() => expect(screen.queryByRole('progressbar')).not.toBeInTheDocument());
}

const hash = () => screen.getByTestId('hash').textContent;
const rows = () => within(listTable()).getAllByRole('row').slice(1);
// The content element of a cell: the cell also has a hidden mark for a copy of the table.
const cells = (row: HTMLElement) =>
  within(row)
    .getAllByRole('cell')
    .map((cell) => plain(cell.querySelector('.euiTableCellContent')?.textContent ?? ''));
const flyout = () => document.querySelector('.euiFlyout') as HTMLElement;
/** The text with a space for each no-break space of an amount (F-7). */
const plain = (text: string) => text.replaceAll(NBSP, ' ');
/** The titles of the columns, without the hidden marks for a copy of the table. */
const headers = (table: HTMLElement) =>
  within(table)
    .getAllByRole('columnheader')
    .map((header) => header.textContent!.replace(/[↦↵]/g, ''));
/** The text with a no-break space before "€", as format.ts writes it (F-7). */
const nb = (text: string) => text.replaceAll(' €', `${NBSP}€`);
const listTable = () => document.querySelector('.euiPanel table') as HTMLElement;
/** The question-mark icon of a column help: the icon in the primary color in a column title (H-4). */
const HELP_ICON = 'svg.euiIcon[class*="-primary"]';

describe('tab "Unterschiede"', () => {
  it('shows the list with the count, the columns and the largest difference first (TB-2, PG-9)', async () => {
    await renderReport('#bericht/unterschiede');
    expect(screen.getByRole('tab', { name: 'Unterschiede (10)' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('tab', { name: 'Unterschiede (10)' })).toHaveAttribute('href', '#bericht/unterschiede');
    expect(screen.getByText('1–10 von 10 Unterschieden')).toBeInTheDocument();
    expect(headers(listTable())).toEqual([
      'Monat',
      'Kategorie',
      'Budget',
      'Ausgegeben',
      'Unterschied',
      'Notiz',
      'Aktionen',
    ]);
    expect(rows()).toHaveLength(10);
    // Whole euros, the difference with a sign (F-4, F-5), the month with its year (F-10).
    expect(cells(rows()[0]).slice(0, 6)).toEqual([
      'Oktober 2026',
      'Lebensmittel',
      '620 €',
      '992 €',
      '+372 €',
      'Familienfeier mit 20 Gästen',
    ]);
    expect(cells(rows()[5]).slice(0, 5)).toEqual(['April 2026', 'Auto', '180 €', '72 €', '−108 €']);
  });

  // H-4 to H-6: a question-mark icon after the term, with the definition in a tooltip (spec #450).
  it.each([
    ['Budget', 'Budget: der Betrag, den du für eine Kategorie in einem Monat geplant hast.'],
    ['Ausgegeben', 'Ausgegeben: die Summe der gebuchten Ausgaben der Kategorie in diesem Monat.'],
    ['Unterschied', 'Unterschied: Ausgegeben minus Budget. Ein Betrag mit „+“ liegt über dem Budget.'],
  ])('shows the definition of "%s" at the pointer on its icon and at the keyboard focus (PG-12)', async (column, text) => {
    await renderReport('#bericht/unterschiede');
    const header = within(listTable()).getByRole('columnheader', { name: new RegExp(`^${column}`) });
    // The column sorts: the icon is in the sort button, directly after the title.
    const button = within(header).getByRole('button', { name: column });
    const icon = button.querySelector(HELP_ICON) as HTMLElement;
    expect(icon).not.toBeNull();
    expect(icon.previousElementSibling).toHaveTextContent(column);
    await userEvent.hover(icon);
    expect(await screen.findByRole('tooltip')).toHaveTextContent(text);
    await userEvent.unhover(icon);
    await waitFor(() => expect(screen.queryByRole('tooltip')).not.toBeInTheDocument());
    button.focus();
    expect(button).toHaveFocus();
    await waitFor(() => expect(button).toHaveAccessibleDescription(text));
  });

  it('has no help icon at a column with a word of everyday language', async () => {
    await renderReport('#bericht/unterschiede');
    expect(listTable().querySelectorAll(`th ${HELP_ICON}`)).toHaveLength(3);
  });

  it('shows the chart of the expenses in panel 1 by default', async () => {
    await renderReport('#bericht/unterschiede');
    expect(
      screen.getByRole('heading', { name: 'Ausgaben 2026 je Monat in €: ausgegeben, erwartet und Budget', level: 2 }),
    ).toBeInTheDocument();
  });

  it('keeps the chart of the last selected tab "Einnahmen" in panel 1', async () => {
    await renderReport('#bericht/einnahmen');
    expect(screen.getByRole('tab', { name: 'Unterschiede (10)' })).toHaveAttribute('href', '#bericht/unterschiede');
    await userEvent.click(screen.getByRole('button', { name: 'Test: Unterschiede' }));
    expect(
      screen.getByRole('heading', { name: 'Einnahmen 2026 je Monat in €: eingenommen, erwartet und Budget', level: 2 }),
    ).toBeInTheDocument();
    expect(rows()).toHaveLength(10);
  });

  it('shows the status "Notiz fehlt" as a warning badge with a text and a tooltip (PG-11, HS-3, HS-9)', async () => {
    await renderReport('#bericht/unterschiede');
    const row = rows().find((item) => cells(item)[1] === 'Auto' && cells(item)[0] === 'August 2026')!;
    const badge = within(row).getByText('Notiz fehlt').closest('.euiBadge') as HTMLElement;
    expect(badge).toBeInTheDocument();
    // The named badge color of the level (HS-9). statusContrast.test.tsx computes its contrast.
    expect(badge.className).toMatch(/warning/);
    // The keyboard reaches the status, and the tooltip tells where to write the note.
    const anchor = badge.closest('[tabindex="0"]') as HTMLElement;
    fireEvent.mouseOver(anchor);
    expect(await screen.findByText('Schreib die Notiz im Chat.')).toBeInTheDocument();
  });

  it('opens the details with "Details ansehen" and writes the row into the hash (PG-3, BU-7)', async () => {
    await renderReport('#bericht/unterschiede');
    // 1 row action (BU-7): the link of the row and the action are the 2 buttons of the row.
    expect(within(rows()[0]).getAllByRole('button')).toHaveLength(2);
    await userEvent.click(within(rows()[0]).getByRole('button', { name: 'Details ansehen' }));
    expect(hash()).toBe(`#bericht/unterschiede/${FOOD}`);

    const details = flyout();
    expect(within(details).getByRole('heading', { name: 'Lebensmittel im Oktober 2026', level: 2 })).toHaveFocus();
    // 4 key facts (BU-5): the status and 3 amounts.
    const facts = within(details)
      .getAllByRole('term')
      .map((term) => [term.textContent, plain(term.nextElementSibling?.textContent ?? '')]);
    expect(facts).toEqual([
      ['Status', 'Mit Notiz'],
      ['Budget', '620 €'],
      ['Ausgegeben', '992 €'],
      ['Unterschied', '+372 €'],
    ]);
    expect(
      within(details).getByText(
        'Die Ausgaben für Lebensmittel liegen im Oktober 2026 372 € über dem Budget. Notiz: „Familienfeier mit 20 Gästen“',
      ),
    ).toBeInTheDocument();
    // The related transactions of the month: date, payee and amount with cents.
    const section = within(details).getByRole('button', { name: 'Buchungen im Oktober 2026' });
    // The section has rows, so it is open at first (PT-8).
    expect(section).toHaveAttribute('aria-expanded', 'true');
    const table = within(details).getByRole('table');
    expect(headers(table)).toEqual(['Datum', 'Empfänger', 'Betrag']);
    const dates = within(table)
      .getAllByRole('row')
      .slice(1)
      .map((row) => cells(row)[0]);
    expect(dates.length).toBeGreaterThan(0);
    expect(dates.every((date) => /^\d{2}\.10\.2026$/.test(date))).toBe(true);
    // No primary action (BU-4): no filled button in the flyout.
    expect(details.querySelector('.euiFlyoutFooter')).toBeNull();
    expect(within(details).getByRole('link', { name: 'Verlauf ansehen' })).toHaveAttribute(
      'href',
      `#bericht/unterschiede/${FOOD}/verlauf`,
    );
    expect(within(details).getByRole('button', { name: 'Details schließen' })).toBeInTheDocument();
    expect(rows()[0]).toHaveAttribute('aria-current', 'true');
  });

  it('closes the details with Escape and gives the focus back to the row link (PG-12)', async () => {
    await renderReport('#bericht/unterschiede');
    await userEvent.click(within(rows()[0]).getByRole('button', { name: 'Lebensmittel' }));
    expect(hash()).toBe(`#bericht/unterschiede/${FOOD}`);
    expect(within(flyout()).getByRole('heading', { level: 2 })).toHaveFocus();
    await userEvent.keyboard('{Escape}');
    expect(flyout()).toBeNull();
    expect(hash()).toBe('#bericht/unterschiede');
    await waitFor(() => expect(findItemLink(FOOD)).toHaveFocus());
  });

  it('shows the details of the row of the hash after a load, with the status "Notiz fehlt"', async () => {
    await renderReport(`#bericht/unterschiede/${CAR}`);
    const details = flyout();
    expect(within(details).getByRole('heading', { name: 'Auto im August 2026' })).toBeInTheDocument();
    expect(within(details).getByText('Status').nextElementSibling).toHaveTextContent('Notiz fehlt');
    expect(
      within(details).getByText(
        'Die Ausgaben für Auto liegen im August 2026 90 € über dem Budget. Die Notiz fehlt. Schreib die Notiz im Chat.',
      ),
    ).toBeInTheDocument();
    await userEvent.click(within(details).getByRole('button', { name: 'Details schließen' }));
    expect(hash()).toBe('#bericht/unterschiede');
  });

  it('reads the amount and month columns as fields of the search syntax (spec #81)', async () => {
    await renderReport('#bericht/unterschiede');
    const all = rows().length;
    const search = screen.getByRole('searchbox', { name: 'Unterschiede durchsuchen' });
    fireEvent.change(search, { target: { value: 'budget>=0 monat:2026' } });
    await waitFor(() => expect(rows()).toHaveLength(all));
    fireEvent.change(search, { target: { value: 'monat:10.2026' } });
    await waitFor(() => expect(rows().length).toBeLessThan(all));
    expect(rows().every((row) => cells(row).some((cell) => cell === 'Oktober 2026'))).toBe(true);
    // The search text of a table in a tab does not go into the hash: "?jahr=" stays the only parameter.
    expect(hash()).toBe('#bericht/unterschiede');
  });

  it('closes the details when the syntax reference opens: one flyout next to the list (H-11)', async () => {
    await renderReport(`#bericht/unterschiede/${CAR}`);
    expect(within(flyout()).getByRole('heading', { name: 'Auto im August 2026' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Suchsyntax anzeigen' }));
    await waitFor(() => expect(document.querySelectorAll('.euiFlyout')).toHaveLength(1));
    expect(within(flyout()).getByRole('heading', { name: 'Suchsyntax der Unterschiede' })).toBeInTheDocument();
    expect(hash()).toBe('#bericht/unterschiede');
    // The reference names the month column and the amount columns with their formats (H-30).
    const formats = Array.from(flyout().querySelectorAll('dt')).map((term) => [
      term.textContent,
      term.nextElementSibling?.textContent,
    ]);
    expect(formats).toContainEqual(['monat', 'Monat: 11.2026. Jahr: 2026.']);
    expect(formats).toContainEqual(['budget', 'Betrag: 120 oder 1.234,56.']);
    expect(formats).toContainEqual(['unterschied', 'Betrag: 120 oder 1.234,56.']);
  });

  it('shows the list without details for an unknown row in the hash', async () => {
    await renderReport('#bericht/unterschiede/Expenses:Nichts-01/verlauf');
    // The unknown row leaves the hash, so the hash agrees with the page (PG-3).
    await waitFor(() => expect(hash()).toBe('#bericht/unterschiede'));
    expect(flyout()).toBeNull();
    expect(screen.getByText('1–10 von 10 Unterschieden')).toBeInTheDocument();
  });

  it('shows the empty state without a button when no difference is in the list (ST-1, ST-2)', async () => {
    await renderReport('#bericht/unterschiede', (book) => ({
      ...book,
      notes: [],
      transactions: book.transactions.filter((item) => !item.account.startsWith('Expenses:')),
      categories: book.categories.map((item) =>
        item.account.startsWith('Expenses:') ? { ...item, budget: Array<number>(12).fill(0) } : item,
      ),
    }));
    expect(screen.getByRole('tab', { name: 'Unterschiede (0)' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Keine Unterschiede zum Budget', level: 2 })).toBeInTheDocument();
    expect(screen.getByText('Bis November 2026 bleibt jede Kategorie im Budget.')).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });
});

describe('event page of a difference', () => {
  it('shows the title, the facts, the status and no primary action (PT-9, BU-4)', async () => {
    await renderReport(`#bericht/unterschiede/${FOOD}/verlauf`);
    expect(
      screen.getByRole('heading', { name: nb('Lebensmittel: 372 € über Budget im Oktober 2026'), level: 1 }),
    ).toBeInTheDocument();
    // The facts are description lists of EUI. The chart has its own list for a screen reader.
    const facts = [...document.querySelectorAll('.euiDescriptionList dt')].map((term) => [
      term.textContent,
      plain(term.nextElementSibling?.textContent ?? ''),
    ]);
    expect(facts).toEqual([
      ['Budget', '620 €'],
      ['Ausgegeben', '992 €'],
      ['Unterschied', '+372 €'],
      ['Status', 'Mit Notiz'],
    ]);
    expect(document.querySelector('.euiPageHeader .euiButton')).toBeNull();
    expect(screen.queryByRole('heading', { name: 'Jahresbericht 2026' })).not.toBeInTheDocument();
    // PG-2: the link back to the report with the row open, before the title.
    const back = screen.getByRole('link', { name: 'Zurück zu Jahresbericht' });
    expect(back).toHaveAttribute('href', `#bericht/unterschiede/${FOOD}`);
    const title = screen.getByRole('heading', { level: 1 });
    expect(back.compareDocumentPosition(title) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('gives the chart an accessible name and a description (D-7, D-31, D-33)', async () => {
    await renderReport(`#bericht/unterschiede/${FOOD}/verlauf`);
    const title = screen.getByRole('heading', {
      name: 'Ausgaben für Lebensmittel im Oktober 2026 in €, Summe bis zum Tag: ausgegeben und Budget',
      level: 2,
    });
    const chart = document.querySelector(`[aria-labelledby="${title.id}"]`) as HTMLElement;
    expect(chart).toHaveAccessibleName(title.textContent!);
    expect(chart).toHaveAccessibleDescription(
      /^Die Summe der Ausgaben für Lebensmittel steigt im Oktober 2026 auf 992\s€\. Sie liegt ab dem \d+\. Oktober 2026 über dem Budget von 620\s€\.$/,
    );
    // The band and the marker have a text label (D-36).
    expect(screen.getAllByText(/Über Budget/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/^Budget überschritten am \d{2}\.10\.2026$/).length).toBeGreaterThan(0);
  });

  it('lists the other differences of the category, or an empty state (ST-1)', async () => {
    await renderReport('#bericht/unterschiede/Expenses:Auto-04/verlauf');
    expect(screen.getByRole('heading', { name: nb('Auto: 108 € unter Budget im April 2026'), level: 1 })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Weitere Unterschiede bei Auto', level: 2 })).toBeInTheDocument();
    expect(within(screen.getByRole('table')).getAllByRole('row').slice(1).map(cells)).toEqual([
      ['August 2026', 'Notiz fehlt', '+90 €'],
    ]);
  });

  it('shows the empty state for a category with one difference', async () => {
    await renderReport(`#bericht/unterschiede/${FOOD}/verlauf`);
    expect(screen.getByRole('heading', { name: 'Keine weiteren Unterschiede' })).toBeInTheDocument();
    expect(
      screen.getByText('Die Liste „Unterschiede zum Budget“ hat für Lebensmittel keinen anderen Monat.'),
    ).toBeInTheDocument();
  });
});
