import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { EuiProvider } from '@elastic/eui';
import { stubChartSize } from '../test/chartSize';
import { Catalog } from './Catalog';

stubChartSize();

describe('Catalog page #zeitverlauf (PT-12)', () => {
  it('shows the four time charts with titles after D-7 and the link in the menu', () => {
    window.location.hash = '#zeitverlauf';
    render(
      <EuiProvider colorMode="light">
        <Catalog />
      </EuiProvider>,
    );
    expect(screen.getByRole('link', { name: 'Zeitverlauf' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('heading', { name: 'Zeitverlauf', level: 1 })).toBeInTheDocument();
    // The side menu has the heading "Katalog" of level 2 too.
    const titles = screen
      .getAllByRole('heading', { level: 2 })
      .map((heading) => heading.textContent)
      .filter((text) => text !== 'Katalog');
    expect(titles).toEqual([
      'Kontostand des Girokontos in € je Tag, Oktober 2026–März 2027: gebucht und erwartet',
      'Ausgaben für Lebensmittel in € je Tag, November 2026: Tageswert und Durchschnitt',
      'Ausgaben für Freizeit in € je Monat, Jänner–November 2026',
      'Ausgaben in € je Monat, 2026: ausgegeben, erwartet und Budget',
    ]);
    expect(screen.getByText(/Der Kontostand sinkt bis März 2027 auf −786/)).toBeInTheDocument();
    expect(screen.getByText(/am meisten der Oktober 2026 mit \+412/)).toBeInTheDocument();
    expect(screen.getByText('Erwartet bis Monatsende')).toBeInTheDocument();
  });
});
