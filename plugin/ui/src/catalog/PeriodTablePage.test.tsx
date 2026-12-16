import { describe, expect, it } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { EuiProvider } from '@elastic/eui';
import { Catalog } from './Catalog';

describe('Catalog page #zeitraumtabelle (PT-16)', () => {
  it('shows the two tables with demo data and the link in the menu', async () => {
    const user = userEvent.setup();
    window.location.hash = '#zeitraumtabelle';
    render(
      <EuiProvider colorMode="light">
        <Catalog />
      </EuiProvider>,
    );
    expect(screen.getByRole('link', { name: 'Zeitraumtabelle' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('heading', { name: 'Zeitraumtabelle', level: 1 })).toBeInTheDocument();
    expect(screen.getAllByRole('table')).toHaveLength(2);
    const expenses = screen.getByRole('table', { name: 'Ausgaben nach Gruppe und Kategorie, Jänner–Dezember 2026' });
    expect(within(expenses).getByRole('rowheader', { name: 'Summe Ausgaben' })).toBeInTheDocument();
    expect(within(expenses).getByRole('rowheader', { name: 'Miete' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Gruppe Fixkosten einklappen' }));
    expect(within(expenses).queryByRole('rowheader', { name: 'Miete' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Gruppe Fixkosten ausklappen' })).toHaveAttribute('aria-expanded', 'false');
  });
});
