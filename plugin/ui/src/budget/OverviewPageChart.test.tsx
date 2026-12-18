// Tests of the line chart of the page "Budget > Übersicht" (ticket #205 of spec #132: V4, V7 to V9).
import { StrictMode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { demoHousehold } from '../demo/haushalt';
import type { ReportData } from '../report/types';
import { stubChartSize } from '../test/chartSize';
import { renderWithEui } from '../test/renderWithEui';
import { OverviewView } from './OverviewPage';

stubChartSize();

const demo = (): ReportData => ({ books: [demoHousehold()], isDemo: true });
const BY_GROUP = 'Gebucht in € je Monat nach Gruppe, Jänner–Dezember 2026';
const EXPENSES = 'Ausgaben nach Gruppe und Kategorie, Jänner–Dezember 2026';
const legendLabels = () =>
  within(screen.getByRole('list', { name: 'Legende' }))
    .getAllByRole('listitem')
    .map((item) => item.textContent);
const searchBox = () => screen.getByRole('searchbox', { name: 'Kategorien durchsuchen' });

describe('OverviewView: the line chart (V7 to V9)', () => {
  it('shows one line for each group without a search, and the legend names them', () => {
    renderWithEui(<OverviewView data={demo()} />);
    expect(screen.getByRole('heading', { name: BY_GROUP, level: 2 })).toBeInTheDocument();
    expect(legendLabels()).toEqual(['Einnahmen', 'Fixkosten', 'Variabel', 'Sparen und Kredit']);
  });

  it('is between the search and the tables (V19)', () => {
    renderWithEui(<OverviewView data={demo()} />);
    const title = screen.getByRole('heading', { name: BY_GROUP });
    expect(searchBox().compareDocumentPosition(title) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(
      title.compareDocumentPosition(screen.getByRole('table', { name: EXPENSES })) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it('shows the 5 largest of the 7 categories of a search and tells it in the title', () => {
    renderWithEui(<OverviewView data={demo()} subPath="?q=gruppe%3Avariabel" />);
    expect(document.querySelector('[data-test-subj="overviewCount"]')).toHaveTextContent('7 Kategorien in 1 Gruppe');
    expect(
      screen.getByRole('heading', {
        name: 'Ausgegeben in € je Monat nach Kategorie, Jänner–Dezember 2026: die 5 größten Kategorien',
      }),
    ).toBeInTheDocument();
    expect(legendLabels()).toHaveLength(5);
  });

  it('draws the new lines after a change of the search, without a reload', async () => {
    const user = userEvent.setup();
    const { container } = renderWithEui(
      <StrictMode>
        <OverviewView data={demo()} onReplace={vi.fn()} />
      </StrictMode>,
    );
    expect(container.querySelector('.echChart canvas')).not.toBeNull();
    await user.click(searchBox());
    await user.paste('gruppe:fixkosten');
    expect(screen.getByRole('heading', { name: /^Ausgegeben in € je Monat nach Kategorie/ })).toBeInTheDocument();
    expect(legendLabels()).not.toContain('Einnahmen');
    expect(container.querySelector('.echChart canvas')).not.toBeNull();
    // The chart has parsed its new specs: it tells its chart type again.
    expect(container.querySelector('.echChart')).toHaveTextContent(/line chart/i);
  });

  it('tells under the chart that the running month is booked only up to the last booked day (V4)', () => {
    renderWithEui(<OverviewView data={demo()} />);
    expect(screen.getByText('Dezember 2026 ist erst bis 07.12.2026 gebucht.')).toBeInTheDocument();
  });

  it('has an accessible description with the sums (D-33)', () => {
    const { container } = renderWithEui(<OverviewView data={demo()} />);
    const title = screen.getByRole('heading', { name: BY_GROUP });
    const chart = container.querySelector(`[aria-labelledby="${title.id}"]`);
    expect(chart).toHaveAccessibleDescription(/^Gebucht je Monat, Jänner–Dezember 2026\. Summen im Zeitraum: Einnahmen /);
  });

  it('shows no chart for a period of 1 month', () => {
    renderWithEui(<OverviewView data={demo()} subPath="?von=2026-11&bis=2026-11" />);
    expect(screen.queryByRole('heading', { name: /je Monat/ })).toBeNull();
    expect(screen.getByRole('table', { name: 'Ausgaben nach Gruppe und Kategorie, November 2026' })).toBeInTheDocument();
  });
});
