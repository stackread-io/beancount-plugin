import { describe, expect, it } from 'vitest';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { stubChartSize } from '../test/chartSize';
import { renderWithEui } from '../test/renderWithEui';
import { App, splitHash } from './App';

stubChartSize();

function renderApp(hash: string) {
  window.location.hash = hash;
  return renderWithEui(<App />);
}

const breadcrumbs = () =>
  within(screen.getByRole('navigation', { name: 'Seitenpfad' }))
    .getAllByRole('listitem')
    .map((item) => item.textContent);

describe('App "Haushaltsbuch"', () => {
  it('opens the page "Bericht" with the side menu and the breadcrumbs (PT-11, PG-2)', async () => {
    renderApp('');
    expect(await screen.findByRole('heading', { name: 'Bericht 2026', level: 1 })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Haushaltsbuch' })).toBeInTheDocument();
    expect(screen.getByText('Übersicht')).toBeInTheDocument();
    expect(screen.getByText('Daten')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Bericht' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('link', { name: 'Bericht' })).toHaveAttribute('href', '#bericht/ausgaben');
    expect(screen.getByRole('link', { name: 'Buchungen' })).toHaveAttribute('href', '#buchungen');
    expect(screen.getByRole('link', { name: 'Regeln' })).toHaveAttribute('href', '#regeln');
    expect(breadcrumbs()).toEqual(['Haushaltsbuch', 'Bericht']);
  });

  it('shows the tab "Einnahmen" at #bericht/einnahmen after a load (PG-3, D-7)', async () => {
    renderApp('#bericht/einnahmen');
    expect(await screen.findByRole('tab', { name: 'Einnahmen' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('link', { name: 'Bericht' })).toHaveAttribute('aria-current', 'page');
    const title = screen
      .getAllByRole('heading', { level: 2 })
      .map((heading) => heading.textContent)
      .find((text) => text !== 'Haushaltsbuch');
    expect(title).toMatch(/^Einnahmen/);
  });

  it('shows the view "Unterschied" of the year grid at #bericht/ausgaben/unterschied after a load (PG-3)', async () => {
    renderApp('#bericht/ausgaben/unterschied');
    expect(
      await screen.findByRole('table', { name: 'Ausgaben 2026 je Kategorie und Monat in €: Unterschied' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Unterschied' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('link', { name: 'Bericht' })).toHaveAttribute('aria-current', 'page');
  });

  it('follows a change of the hash to the other tab', async () => {
    renderApp('#bericht/ausgaben');
    expect(await screen.findByRole('tab', { name: 'Ausgaben' })).toHaveAttribute('aria-selected', 'true');
    act(() => {
      window.location.hash = '#bericht/einnahmen';
      window.dispatchEvent(new HashChangeEvent('hashchange'));
    });
    expect(screen.getByRole('tab', { name: 'Einnahmen' })).toHaveAttribute('aria-selected', 'true');
  });

  it('shows the event page of a difference with a breadcrumb back to the open row (PT-9, PG-2)', async () => {
    renderApp('#bericht/unterschiede/Expenses:Auto-04/verlauf');
    expect(await screen.findByRole('heading', { name: /^Auto: 108\s€ unter Budget im April 2026$/, level: 1 })).toBeInTheDocument();
    expect(breadcrumbs()).toEqual(['Haushaltsbuch', 'Bericht', 'Verlauf']);
    const path = screen.getByRole('navigation', { name: 'Seitenpfad' });
    expect(within(path).getByRole('link', { name: 'Bericht' })).toHaveAttribute(
      'href',
      '#bericht/unterschiede/Expenses:Auto-04',
    );
    // Back to the report: the tab "Unterschiede" with the details of the row.
    act(() => {
      window.location.hash = '#bericht/unterschiede/Expenses:Auto-04';
      window.dispatchEvent(new HashChangeEvent('hashchange'));
    });
    expect(screen.getByRole('heading', { name: 'Auto im April 2026', level: 2 })).toBeInTheDocument();
    expect(breadcrumbs()).toEqual(['Haushaltsbuch', 'Bericht']);
  });

  it('shows the lists "Buchungen" and "Regeln" without the control of the catalog', () => {
    renderApp('#buchungen');
    expect(screen.getByRole('heading', { name: 'Buchungen', level: 1 })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Buchungen' })).toHaveAttribute('aria-current', 'page');
    expect(breadcrumbs()).toEqual(['Haushaltsbuch', 'Buchungen']);
    expect(screen.queryByText('Zustand im Katalog')).not.toBeInTheDocument();
    act(() => {
      window.location.hash = '#regeln';
      window.dispatchEvent(new HashChangeEvent('hashchange'));
    });
    expect(screen.getByRole('heading', { name: 'Regeln', level: 1 })).toBeInTheDocument();
    expect(screen.queryByText('Zustand im Katalog')).not.toBeInTheDocument();
  });

  it('shows the rules of the demo source on the page "Regeln" without a source (spec #71)', async () => {
    renderApp('#regeln');
    expect(await screen.findByText('1–13 von 13 Regeln')).toBeInTheDocument();
    expect(screen.getAllByText('Fehler')).toHaveLength(2);
    expect(screen.getByText('Auto:Versicherung')).toBeInTheDocument();
    expect(screen.getByText('Wohnen:Versicherung')).toBeInTheDocument();
    expect(screen.queryByText('Die Verbindung zum Buch ist unterbrochen')).not.toBeInTheDocument();
  });

  it('opens a list with its search text and an open row: "#buchungen/demo-58?q=…" (spec #81, Q7)', async () => {
    // Queries by selector: a query by role in the full app is slow in jsdom.
    const flyout = () => document.querySelector('.euiFlyout');
    const search = () => document.querySelector<HTMLInputElement>('input[type="search"][aria-label="Buchungen durchsuchen"]');
    renderApp('#buchungen/demo-58?q=status%3Aoffen');
    // The list shows after the first load of the data.
    expect(await screen.findByText('1–10 von 10 Buchungen')).toBeInTheDocument();
    expect(search()).toHaveValue('status:offen');
    await waitFor(() => expect(flyout()).not.toBeNull());
    // The row closes; the search text stays in the hash and in the field.
    fireEvent.click(flyout()!.querySelector('button[aria-label="Details schließen"]')!);
    await waitFor(() => expect(flyout()).toBeNull());
    expect(window.location.hash).toBe('#buchungen?q=status%3Aoffen');
    expect(search()).toHaveValue('status:offen');
    expect(screen.getByText('1–10 von 10 Buchungen')).toBeInTheDocument();
  });

  it('shows the transactions of the demo source on the page "Buchungen" without a source (spec #71)', async () => {
    renderApp('#buchungen');
    expect(await screen.findByText('1–25 von 63 Buchungen')).toBeInTheDocument();
    expect(screen.getByText('Umbuchung')).toBeInTheDocument();
    expect(screen.getByText('Mehrere Kategorien')).toBeInTheDocument();
  });

  it('splits the hash into the page and the rest, also with a year and no tab', () => {
    expect(splitHash('#bericht')).toEqual({ page: '#bericht', subPath: undefined });
    expect(splitHash('#bericht/einnahmen?jahr=2025')).toEqual({ page: '#bericht', subPath: 'einnahmen?jahr=2025' });
    expect(splitHash('#bericht/ausgaben/unterschied')).toEqual({ page: '#bericht', subPath: 'ausgaben/unterschied' });
    expect(splitHash('#bericht?jahr=2025')).toEqual({ page: '#bericht', subPath: '?jahr=2025' });
    expect(splitHash('#buchungen/b-60/verlauf')).toEqual({ page: '#buchungen', subPath: 'b-60/verlauf' });
  });

  it('shows "Seite nicht gefunden" with a link to the report for an unknown hash', () => {
    renderApp('#xyz');
    expect(screen.getByRole('heading', { name: 'Seite nicht gefunden', level: 2 })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Bericht öffnen' })).toHaveAttribute('href', '#bericht/ausgaben');
  });
});
