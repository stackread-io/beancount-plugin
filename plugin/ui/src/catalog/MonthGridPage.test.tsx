import { describe, expect, it } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { EuiProvider } from '@elastic/eui';
import { expectNoSkippedLevel } from '../test/headings';
import { Catalog } from './Catalog';

describe('Catalog page #monatsraster (PT-13)', () => {
  it('shows the two grids with demo data and the link in the menu', async () => {
    const user = userEvent.setup();
    window.location.hash = '#monatsraster';
    render(
      <EuiProvider colorMode="light">
        <Catalog />
      </EuiProvider>,
    );
    expect(screen.getByRole('link', { name: 'Monatsraster' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('heading', { name: 'Monatsraster', level: 1 })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Ausgaben mit Gruppen', level: 2 })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Einnahmen ohne Gruppenzeile', level: 2 })).toBeInTheDocument();
    expect(screen.getAllByRole('table')).toHaveLength(2);
    expectNoSkippedLevel(document.querySelector('main') ?? document.body);
    expect(screen.getByText('14 Kategorien')).toBeInTheDocument();
    expect(screen.getByText('4 Kategorien')).toBeInTheDocument();
    expect(screen.getByRole('rowheader', { name: 'Fixkosten' })).toBeInTheDocument();

    // The button group of the first grid changes only the first grid.
    const groups = screen.getAllByRole('group', { name: 'Werte der Tabelle' });
    await user.click(within(groups[0]).getByRole('button', { name: 'Unterschied' }));
    expect(screen.getByRole('table', { name: 'Ausgaben 2026 je Kategorie und Monat in €: Unterschied' })).toBeInTheDocument();
    expect(screen.getByRole('table', { name: 'Einnahmen 2026 je Kategorie und Monat in €: Eingenommen' })).toBeInTheDocument();

    // Each grid has the search toolbar (TB-13); the search of the first grid changes only it.
    const fields = screen.getAllByRole('searchbox', { name: 'Kategorien durchsuchen' });
    expect(fields).toHaveLength(2);
    await user.type(fields[0], 'miete');
    expect(screen.getByText('1 von 14 Kategorien')).toBeInTheDocument();
    expect(screen.getByText('4 Kategorien')).toBeInTheDocument();
  });
});
