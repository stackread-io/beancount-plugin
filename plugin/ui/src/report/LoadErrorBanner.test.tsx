import { describe, expect, it } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import { demoHousehold } from '../demo/haushalt';
import { stubChartSize } from '../test/chartSize';
import { renderWithEui } from '../test/renderWithEui';
import { BookDataProvider } from '../data/BookData';
import type { DataSource } from '../data/DataSource';
import { demoReportBook, demoSource } from '../data/demoSource';
import { LoadErrorBanner } from './LoadErrorBanner';
import { ReportPage } from './ReportPage';
import type { Book } from './types';

stubChartSize();

/** A local book of the year 2025 in the shape of the export. No real book data. */
const localBook: Book = {
  year: 2025,
  today: '2025-04-07',
  openingBalance: 1200.5,
  overdraftLimit: 0,
  categories: [
    { account: 'Expenses:Wohnen:Miete', label: 'Miete', kind: 'expense', group: 'Fixkosten', budget: Array<number>(12).fill(900) },
  ],
  transactions: [
    { date: '2025-03-03', account: 'Expenses:Wohnen:Miete', payee: 'Hausverwaltung', amount: 900 },
    { date: '2025-04-07', account: 'Expenses:Wohnen:Miete', payee: 'Hausverwaltung', amount: 900 },
  ],
  schedules: [],
  notes: [],
  entries: [],
  events: [],
  accounts: [],
};
const fileText = `${JSON.stringify(localBook, null, 1)}\n`;

/** Render the page with the demo source of the app and the text of `local.json`. */
async function renderWithFile(text: string | null) {
  const source: DataSource = { ...demoSource, reportBook: () => demoReportBook(async () => text) };
  renderWithEui(
    <BookDataProvider source={source}>
      <ReportPage />
    </BookDataProvider>,
  );
  await screen.findByRole('tablist');
  await waitFor(() => expect(screen.queryByRole('progressbar')).not.toBeInTheDocument());
}

const BANNER_TITLE = 'Das Buch kann nicht gelesen werden';
const ADVICE = 'Exportiere das Buch erneut. Bis dahin zeigt der Bericht das Testbuch.';

describe('ReportPage with the demo source and a local book (local.json)', () => {
  it('shows the title of a valid local book and no badge "Testbuch"', async () => {
    await renderWithFile(fileText);
    expect(screen.getByRole('heading', { name: 'Jahresbericht 2025', level: 1 })).toBeInTheDocument();
    expect(screen.getByText('Buchungen bis 7. April 2025.')).toBeInTheDocument();
    expect(screen.queryByText('Testbuch')).not.toBeInTheDocument();
    expect(screen.queryByText(BANNER_TITLE)).not.toBeInTheDocument();
  });

  it('shows the demo household with the badge and no banner without a local file', async () => {
    await renderWithFile(null);
    expect(screen.getByRole('heading', { name: `Jahresbericht ${demoHousehold().year}`, level: 1 })).toBeInTheDocument();
    expect(screen.getByText('Testbuch')).toBeInTheDocument();
    expect(screen.queryByText(BANNER_TITLE)).not.toBeInTheDocument();
  });

  it('shows the error banner with the line of the error and the demo household for a broken file (E-16)', async () => {
    // Line 3 loses its colon.
    await renderWithFile(fileText.replace('"today":', '"today"'));
    expect(screen.getByText(BANNER_TITLE)).toBeInTheDocument();
    expect(
      screen.getByText(`Die Datei local.json hat einen Fehler in Zeile 3. ${ADVICE}`),
    ).toBeInTheDocument();
    // The banner has the danger color and no button: the export is a command outside the app.
    const banner = screen.getByText(BANNER_TITLE).closest('.euiCallOut')!;
    expect(banner).toHaveClass('euiCallOut--danger');
    expect(banner.querySelector('button, a')).toBeNull();
    // The report shows the demo household.
    expect(screen.getByRole('heading', { name: `Jahresbericht ${demoHousehold().year}`, level: 1 })).toBeInTheDocument();
    expect(screen.getByText('Testbuch')).toBeInTheDocument();
    expect(screen.getAllByRole('tab').length).toBeGreaterThan(0);
    // The banner is the first content under the page header (E-16).
    const section = banner.parentElement!;
    expect(section.firstElementChild).toBe(banner);
  });

  it('names the entry of a file that does not match the type', async () => {
    const book = { ...localBook, categories: [{ ...localBook.categories[0], budget: [900] }] };
    await renderWithFile(JSON.stringify(book));
    expect(screen.getByText(BANNER_TITLE)).toBeInTheDocument();
    expect(
      screen.getByText(
        `In der Datei local.json fehlt der Eintrag „categories[0].budget“, oder er hat eine andere Form. ${ADVICE}`,
      ),
    ).toBeInTheDocument();
    expect(screen.getByText('Testbuch')).toBeInTheDocument();
  });

  it('names what shows the demo household', () => {
    renderWithEui(<LoadErrorBanner error={{ line: null }} shownBy="das Journal" />);
    expect(
      screen.getByText('Die Datei local.json hat einen Fehler. Exportiere das Buch erneut. Bis dahin zeigt das Journal das Testbuch.'),
    ).toBeInTheDocument();
  });

  it('shows the banner without a line when the place of the error is not known', async () => {
    await renderWithFile('[]');
    expect(screen.getByText(`Die Datei local.json hat einen Fehler. ${ADVICE}`)).toBeInTheDocument();
  });
});
