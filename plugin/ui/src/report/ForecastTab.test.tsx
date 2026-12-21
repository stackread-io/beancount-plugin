import { describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import { EuiProvider, useEuiTheme, type EuiThemeComputed } from '@elastic/eui';
import userEvent from '@testing-library/user-event';
import { demoHousehold } from '../demo/haushalt';
import { NBSP } from '../format';
import { stubChartSize } from '../test/chartSize';
import { contrastRatio, toRgb } from '../test/contrast';
import { expectNoSkippedLevel, titleSize } from '../test/headings';
import { renderWithEui } from '../test/renderWithEui';
import { ReportView } from './ReportPage';
import type { Book, ReportData } from './types';

stubChartSize();

// Testing Library changes the no-break space (F-7) to a space in the text that getByText reads.
const WARNING_TITLE = 'Kontostand sinkt im März 2027 auf −421 €';

/** The demo household without the single payment of 2027: the balance stays above zero. */
function calmBook(): Book {
  const book = demoHousehold();
  return { ...book, schedules: book.schedules.filter((schedule) => schedule.year === undefined) };
}

async function renderReport(subPath: string, book: Book = demoHousehold(), onNavigate?: (hash: string) => void) {
  const data: ReportData = { books: [book], isDemo: true };
  const view = renderWithEui(<ReportView subPath={subPath} data={data} onNavigate={onNavigate} />);
  await waitFor(() => expect(screen.queryByRole('progressbar')).not.toBeInTheDocument());
  return view;
}

const group = (legend: string) => screen.getByRole('group', { name: legend });
const pressed = (legend: string) =>
  within(group(legend))
    .getAllByRole('button')
    .filter((button) => button.getAttribute('aria-pressed') === 'true')
    .map((button) => button.textContent);
const rows = () => screen.getAllByRole('row').slice(1);
const cellsOf = (row: HTMLElement) => within(row).getAllByRole('cell').map((cell) => cell.textContent?.replace(/[↦↵]/g, ''));

describe('tab "Forecast": hash, horizon and chart', () => {
  it('selects the horizon and the view of the hash, and names the period in the chart title (PG-3, D-7)', async () => {
    await renderReport('prognose/zahlungen/6');
    expect(screen.getByRole('tab', { name: 'Forecast' })).toHaveAttribute('aria-selected', 'true');
    expect(pressed('Zeitraum des Forecasts')).toEqual([`Nächste 6${NBSP}Monate`]);
    expect(pressed('Ansicht des Forecasts')).toEqual(['Kommende Zahlungen']);
    expect(
      screen.getByRole('heading', {
        level: 2,
        name: 'Kontostand des Girokontos in € je Tag, Jänner 2026–Juni 2027: gebucht und erwartet',
      }),
    ).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: /Kontostand danach/ })).toBeInTheDocument();
  });

  it('offers the ranges of a forecast with a no-break space and the two views (FL-8, F-7)', async () => {
    await renderReport('prognose');
    expect(within(group('Zeitraum des Forecasts')).getAllByRole('button').map((button) => button.textContent)).toEqual([
      `Nächste 3${NBSP}Monate`,
      `Nächste 6${NBSP}Monate`,
      `Nächste 12${NBSP}Monate`,
    ]);
    expect(within(group('Ansicht des Forecasts')).getAllByRole('button').map((button) => button.textContent)).toEqual([
      'Kommende Zahlungen',
      'Variable Ausgaben laut Budget',
    ]);
  });

  it('follows another hash: 3 months and the variable budget', async () => {
    await renderReport('prognose/variabel/3');
    expect(pressed('Zeitraum des Forecasts')).toEqual([`Nächste 3${NBSP}Monate`]);
    expect(pressed('Ansicht des Forecasts')).toEqual(['Variable Ausgaben laut Budget']);
    expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent('Jänner 2026–März 2027');
  });

  it('writes a new horizon and a new view into the hash', async () => {
    const onNavigate = vi.fn();
    await renderReport('prognose/variabel/6', demoHousehold(), onNavigate);
    await userEvent.click(within(group('Zeitraum des Forecasts')).getByRole('button', { name: `Nächste 3${NBSP}Monate` }));
    expect(onNavigate).toHaveBeenLastCalledWith('#bericht/prognose/variabel/3');
    await userEvent.click(within(group('Ansicht des Forecasts')).getByRole('button', { name: 'Kommende Zahlungen' }));
    expect(onNavigate).toHaveBeenLastCalledWith('#bericht/prognose/zahlungen/6');
  });

  it('selects a horizon and a view with the keyboard, and writes them into the hash', async () => {
    const onNavigate = vi.fn();
    await renderReport('prognose/variabel/6', demoHousehold(), onNavigate);
    within(group('Zeitraum des Forecasts')).getByRole('button', { name: `Nächste 12${NBSP}Monate` }).focus();
    await userEvent.keyboard('{Enter}');
    expect(onNavigate).toHaveBeenLastCalledWith('#bericht/prognose/variabel/12');
    within(group('Ansicht des Forecasts')).getByRole('button', { name: 'Kommende Zahlungen' }).focus();
    await userEvent.keyboard(' ');
    expect(onNavigate).toHaveBeenLastCalledWith('#bericht/prognose/zahlungen/6');
  });

  it('gives each button of the two groups an id that is unique on the page', async () => {
    await renderReport('prognose/zahlungen/6');
    const ids = [group('Zeitraum des Forecasts'), group('Ansicht des Forecasts')]
      .flatMap((item) => within(item).getAllByRole('button'))
      .map((button) => button.id);
    expect(ids.every((id) => id !== '' && document.querySelectorAll(`[id="${id}"]`).length === 1)).toBe(true);
  });

  it('gives the band, "Heute" and "Jahreswechsel" a text label (D-36)', async () => {
    await renderReport('prognose/zahlungen/6');
    // The explanation line names the band with its limit.
    expect(
      screen.getByText(
        'Die Fläche zeigt den Bereich unter dem Überziehungsrahmen (−1.000 €). „Heute“ trennt gebuchte und erwartete Werte.',
      ),
    ).toBeInTheDocument();
    expect(screen.getByText('Heute')).toBeInTheDocument();
    expect(screen.getByText('Jahreswechsel')).toBeInTheDocument();
    expect(screen.getByText('0 €')).toBeInTheDocument();
    // The legend names the booked and the expected part (D-37).
    const legend = screen.getByRole('list', { name: 'Legende' });
    expect(within(legend).getAllByRole('listitem').map((item) => item.textContent)).toEqual(['Gebucht', 'Erwartet']);
  });

  it('gives the chart an accessible name and a description (D-31, D-33)', async () => {
    const { container } = await renderReport('prognose/zahlungen/6');
    const title = screen.getByRole('heading', { level: 2 });
    const chart = container.querySelector(`[aria-labelledby="${title.id}"]`);
    expect(chart).toHaveAccessibleName('Kontostand des Girokontos in € je Tag, Jänner 2026–Juni 2027: gebucht und erwartet');
    expect(chart).toHaveAccessibleDescription(
      `Der Kontostand sinkt bis März 2027 auf −421${NBSP}€ und bleibt über dem Überziehungsrahmen.`,
    );
  });
});

describe('tab "Forecast": lists', () => {
  it('shows the upcoming payments by date, the soonest first, with the count (PG-9, TB-2)', async () => {
    await renderReport('prognose/zahlungen/6');
    expect(screen.getAllByRole('columnheader').map((header) => header.textContent?.replace(/[↦↵]/g, ''))).toEqual([
      'Datum',
      'Empfänger',
      'Kategorie',
      'Betrag',
      'Status',
      'Kontostand danach',
    ]);
    expect(screen.getByText('1–25 von 66 Zahlungen')).toBeInTheDocument();
    // A paid payment has no balance after it. An inflow has no sign, an outflow has "−" (F-3).
    expect(cellsOf(rows()[0])).toEqual(['01.12.2026', 'Praxis am Park', 'Gehalt Teilzeit', `1.450,00${NBSP}€`, 'Bezahlt', '']);
    expect(cellsOf(rows()[5])).toEqual([
      '10.12.2026',
      'Bank',
      'Kreditrate',
      `−320,00${NBSP}€`,
      'Fällig',
      `14.647,98${NBSP}€`,
    ]);
    expect(cellsOf(rows()[7])[4]).toBe('Geplant');
  });

  it('shows each status as a badge in the named color of its level (HS-9)', async () => {
    const book = demoHousehold();
    // Without the booked rent of Dezember, the payment of 03.12.2026 is overdue.
    const overdue: Book = {
      ...book,
      transactions: book.transactions.filter(
        (transaction) => !(transaction.account === 'Expenses:Wohnen:Miete' && transaction.date === '2026-12-03'),
      ),
    };
    await renderReport('prognose/zahlungen/3', overdue);
    const badge = (label: string) => screen.getAllByText(label)[0].closest('.euiBadge');
    expect(badge('Überfällig')?.className).toMatch(/danger/);
    expect(badge('Fällig')?.className).toMatch(/warning/);
    expect(badge('Geplant')?.className).toMatch(/neutral/);
    expect(badge('Bezahlt')?.className).toMatch(/success/);
    // HS-3: a status that needs attention tells where the user repairs it, on an element that the keyboard reaches.
    await userEvent.hover(screen.getAllByText('Überfällig')[0].closest('[tabindex="0"]') as HTMLElement);
    expect(
      await screen.findByText('Überfällig. Keine Buchung passt zu dieser Zahlung. Importiere im Chat den Kontoauszug.'),
    ).toBeInTheDocument();
    expect(screen.getAllByText('Fällig')[0].closest('[tabindex="0"]')).not.toBeNull();
    expect(screen.getAllByText('Geplant')[0].closest('[tabindex="0"]')).toBeNull();
  });

  it('shows more payments for a longer horizon', async () => {
    await renderReport('prognose/zahlungen/12');
    expect(screen.getByText('1–25 von 121 Zahlungen')).toBeInTheDocument();
  });

  it('shows the variable budget of each month in whole euros, with the help of "Im Forecast"', async () => {
    await renderReport('prognose/variabel/6');
    expect(screen.getAllByRole('columnheader').map((header) => header.textContent?.replace(/[↦↵]/g, ''))).toEqual([
      'Monat',
      'Budget',
      'Schon ausgegeben',
      'Im Forecast',
    ]);
    expect(screen.getByText('1–7 von 7 Monaten')).toBeInTheDocument();
    expect(cellsOf(rows()[0])).toEqual(['Dezember 2026', `1.520${NBSP}€`, `252${NBSP}€`, `1.268${NBSP}€`]);
    expect(cellsOf(rows()[1])).toEqual(['Jänner 2027', `1.150${NBSP}€`, `0${NBSP}€`, `1.150${NBSP}€`]);
  });

  // H-4 to H-6: a question-mark icon with a tooltip that starts with the term (spec #450, "Definitions").
  it.each([
    ['prognose/zahlungen/6', 'Kontostand danach', 'Kontostand danach: der erwartete Stand des Girokontos nach dieser Zahlung. Eine bezahlte Zahlung hat keinen Wert.'],
    ['prognose/variabel/6', 'Budget', 'Budget: die Summe der Budgets des Monats für alle Kategorien ohne Dauerauftrag.'],
    ['prognose/variabel/6', 'Schon ausgegeben', 'Schon ausgegeben: die gebuchten Ausgaben des Monats in den Kategorien ohne Dauerauftrag, bis heute.'],
    ['prognose/variabel/6', 'Im Forecast', 'Im Forecast: das Budget minus die schon gebuchten Ausgaben des Monats. Der Forecast verteilt den Betrag gleichmäßig auf die restlichen Tage.'],
  ])('%s: the icon after "%s" takes the focus and shows the definition', async (path, column, text) => {
    await renderReport(path);
    const icon = screen.getByRole('button', { name: `Erklärung zu ${column}` });
    expect(icon.closest('th')).toHaveTextContent(column);
    expect(icon).toHaveAttribute('tabindex', '0');
    await userEvent.hover(icon);
    expect(await screen.findByRole('tooltip')).toHaveTextContent(text);
  });

  it('has a help icon only at the columns with a special term', async () => {
    await renderReport('prognose/zahlungen/6');
    expect(screen.getAllByRole('button', { name: /^Erklärung zu / }).map((icon) => icon.getAttribute('aria-label'))).toEqual([
      'Erklärung zu Kontostand danach',
    ]);
  });

  it('shows the empty state for a book without a schedule; the control of the horizon stays (ST-1, ST-2)', async () => {
    await renderReport('prognose/zahlungen/3', { ...demoHousehold(), schedules: [] });
    expect(screen.getByRole('heading', { name: 'Keine kommenden Zahlungen' })).toBeInTheDocument();
    expect(screen.getByText('In den nächsten 3 Monaten ist keine Zahlung geplant.').textContent).toBe(
      `In den nächsten 3${NBSP}Monaten ist keine Zahlung geplant.`,
    );
    expect(group('Zeitraum des Forecasts')).toBeInTheDocument();
    expect(group('Ansicht des Forecasts')).toBeInTheDocument();
  });

  it('shows the empty state "Keine Zahlungen gefunden" with "Filter zurücksetzen" (ST-2, FL-9)', async () => {
    await renderReport('prognose/zahlungen/3');
    await userEvent.type(screen.getByRole('searchbox', { name: 'Zahlungen durchsuchen' }), 'xyz');
    expect(screen.getByRole('heading', { name: 'Keine Zahlungen gefunden' })).toBeInTheDocument();
    expect(screen.getByText('Keine Zahlung passt zum Filter.')).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: 'Filter zurücksetzen' }).length).toBeGreaterThan(0);
  });

  it('shows only the booked balance for a year that is complete', async () => {
    await renderReport('prognose/zahlungen/6', { ...demoHousehold(), today: '2027-02-01' });
    expect(screen.getByRole('heading', { level: 2, name: /Jänner–Dezember 2026: gebucht$/ })).toBeInTheDocument();
    // PG-17, PG-20: the first heading in the tab is h2, at 16 px in the panel of the tabs.
    expect(titleSize(screen.getByRole('heading', { name: 'Kein Forecast für 2026', level: 2 }))).toBe('xs');
    expectNoSkippedLevel();
    expect(screen.getByText('Den Forecast gibt es nur für das laufende Jahr.')).toBeInTheDocument();
    expect(screen.queryByRole('group', { name: 'Zeitraum des Forecasts' })).not.toBeInTheDocument();
    expect(screen.queryByText('Heute')).not.toBeInTheDocument();
  });

  it('shows the forecast from 1. Jänner of the next year when the book is booked to 31. Dezember (Q5 of spec #119)', async () => {
    // The demo household booked to 31. Dezember, with 5.000 € less at the start: the balance goes
    // below zero in 2027, so the page shows the warning badge.
    const demo = demoHousehold();
    await renderReport('prognose/zahlungen/6', { ...demo, today: '2026-12-31', openingBalance: demo.openingBalance - 5000 });
    expect(
      screen.getByRole('heading', {
        level: 2,
        name: 'Kontostand des Girokontos in € je Tag, Jänner 2026–Juni 2027: gebucht und erwartet',
      }),
    ).toBeInTheDocument();
    expect(screen.getByText(/^Kontostand sinkt im \S+ 2027 auf −/).closest('.euiBadge')?.className).toMatch(/warning/);
    expect(screen.queryByRole('heading', { name: 'Kein Forecast für 2026' })).not.toBeInTheDocument();
    expect(document.querySelector('.euiCallOut--danger')).toBeNull();
  });
});

describe('warning badge for a low balance (E-20a, B-3)', () => {
  it.each(['ausgaben', 'einnahmen', 'unterschiede', 'prognose/variabel/6'])('shows on the tab "%s" with the cause and the link to the payments', async (subPath) => {
    await renderReport(subPath);
    const badge = screen.getByText(WARNING_TITLE).closest('.euiBadge') as HTMLElement;
    expect(badge.className).toMatch(/warning/);
    expect(badge.className).not.toMatch(/danger/);
    // The badge has an icon. EUI loads the icon later and writes `data-icon-type` only on the first load.
    expect(badge.querySelector('.euiIcon')).not.toBeNull();
    // E-20a: no callout in the warning color for the same fact.
    expect(document.querySelector('.euiCallOut--warning')).toBeNull();
    // HS-3: the cause and the recommendation are visible text in the same row, not a tooltip.
    const row = badge.closest('.euiFlexGroup') as HTMLElement;
    const cause = within(row).getByText(
      'Die größte Zahlung davor ist „Küche“ am 15. März 2027 mit 16.200 €. Verschiebe eine Zahlung oder bring Geld auf das Girokonto.',
    );
    expect(cause.closest('.euiText')?.className).toMatch(/subdued/);
    // E-20a: one link, with a verb and a noun. It opens the list of payments.
    const links = within(row).getAllByRole('link');
    expect(links).toHaveLength(1);
    expect(links[0]).toHaveAccessibleName('Kommende Zahlungen ansehen');
    expect(links[0]).toHaveAttribute('href', '#bericht/prognose/zahlungen/6');
  });

  it('is before the chart, under the page header', async () => {
    await renderReport('ausgaben');
    const title = screen.getByText(WARNING_TITLE);
    const chartTitle = screen.getByRole('heading', { level: 2 });
    expect(title.compareDocumentPosition(chartTitle) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('uses the horizon of the hash on the tab "Forecast"', async () => {
    await renderReport('prognose/variabel/12');
    expect(screen.getByRole('link', { name: 'Kommende Zahlungen ansehen' })).toHaveAttribute(
      'href',
      '#bericht/prognose/zahlungen/12',
    );
  });

  it.each(['ausgaben', 'einnahmen', 'unterschiede', 'prognose/zahlungen/12'])(
    'does not show on the tab "%s" when the expected balance stays above zero',
    async (subPath) => {
      await renderReport(subPath, calmBook());
      expect(screen.queryByText(/^Kontostand sinkt/)).not.toBeInTheDocument();
      expect(screen.queryByRole('link', { name: 'Kommende Zahlungen ansehen' })).not.toBeInTheDocument();
    },
  );

  it('keeps the last horizon of the tab "Forecast" on the other tabs', async () => {
    const data: ReportData = { books: [demoHousehold()], isDemo: true };
    const page = (subPath: string) => (
      <EuiProvider colorMode="light">
        <ReportView subPath={subPath} data={data} />
      </EuiProvider>
    );
    const { rerender } = render(page('prognose/variabel/3'));
    await waitFor(() => expect(screen.queryByRole('progressbar')).not.toBeInTheDocument());
    rerender(page('ausgaben'));
    await waitFor(() => expect(screen.getByRole('tab', { name: 'Ausgaben' })).toHaveAttribute('aria-selected', 'true'));
    expect(screen.getByRole('link', { name: 'Kommende Zahlungen ansehen' })).toHaveAttribute('href', '#bericht/prognose/zahlungen/3');
    expect(screen.getByRole('tab', { name: 'Forecast' })).toHaveAttribute('href', '#bericht/prognose/variabel/3');
  });
});

describe.each([
  { name: 'light', colorMode: 'light', highContrast: false },
  { name: 'dark', colorMode: 'dark', highContrast: false },
  { name: 'light high contrast', colorMode: 'light', highContrast: true },
  { name: 'dark high contrast', colorMode: 'dark', highContrast: true },
] as const)('contrast of the warning badge in the $name mode (CR-14)', (mode) => {
  it('gives the badge text and the cause text a contrast of 4.5:1', async () => {
    let theme: EuiThemeComputed | undefined;
    function Probe() {
      theme = useEuiTheme().euiTheme;
      return null;
    }
    const data: ReportData = { books: [demoHousehold()], isDemo: true };
    render(
      <EuiProvider colorMode={mode.colorMode} highContrastMode={mode.highContrast}>
        <Probe />
        <ReportView subPath="ausgaben" data={data} />
      </EuiProvider>,
    );
    await waitFor(() => expect(screen.queryByRole('progressbar')).not.toBeInTheDocument());
    const colors = theme!.colors;
    // The row is on the page, not in a panel: the plain or the subdued page background.
    const backgrounds = [colors.backgroundBasePlain, colors.backgroundBaseSubdued];

    const badge = screen.getByText(WARNING_TITLE).closest('.euiBadge') as HTMLElement;
    const style = getComputedStyle(badge);
    expect(
      contrastRatio(style.getPropertyValue('--euiBadgeTextColor'), style.getPropertyValue('--euiBadgeBackgroundColor')),
    ).toBeGreaterThanOrEqual(4.5);

    const cause = screen.getByText(/^Die größte Zahlung davor ist/).closest('.euiText') as HTMLElement;
    expect(getComputedStyle(cause).color).toBe(toRgb(colors.textSubdued));
    for (const background of backgrounds) {
      expect(contrastRatio(colors.textSubdued, background)).toBeGreaterThanOrEqual(4.5);
    }
  });
});
