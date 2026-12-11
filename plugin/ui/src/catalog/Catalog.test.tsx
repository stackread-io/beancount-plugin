import { describe, expect, it } from 'vitest';
import { act, render, screen } from '@testing-library/react';
import { EuiProvider } from '@elastic/eui';
import { Catalog } from './Catalog';

function renderCatalog(hash: string) {
  window.location.hash = hash;
  return render(
    <EuiProvider colorMode="light">
      <Catalog />
    </EuiProvider>,
  );
}

describe('Catalog', () => {
  it('opens at #rahmen and shows the frame with the group "Komponenten"', () => {
    renderCatalog('');
    expect(screen.getByRole('heading', { name: 'Rahmen', level: 1 })).toBeInTheDocument();
    expect(screen.getByText('Komponenten')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Rahmen' })).toHaveAttribute('aria-current', 'page');
  });

  it('shows an empty state for a component of a later ticket', () => {
    renderCatalog('#details');
    expect(screen.getByRole('heading', { name: 'Komponente noch nicht verfügbar' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Rahmen öffnen' })).toHaveAttribute('href', '#rahmen');
    expect(screen.getByRole('link', { name: 'Details' })).toHaveAttribute('aria-current', 'page');
  });

  it('shows "Seite nicht gefunden" for a hash that the menu does not have', () => {
    renderCatalog('#xyz');
    expect(screen.getByRole('heading', { name: 'Seite nicht gefunden', level: 2 })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Rahmen öffnen' })).toHaveAttribute('href', '#rahmen');
  });

  it('shows the event page at #ereignis and keeps the tab in the hash (PG-3)', () => {
    renderCatalog('#ereignis/plan');
    expect(screen.getByRole('link', { name: 'Ereignis' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('tab', { name: 'Plan' })).toHaveAttribute('aria-selected', 'true');
  });

  it('shows the grouped table with trend at #trend', () => {
    renderCatalog('#trend');
    expect(screen.getByRole('link', { name: 'Verlauf nach Gruppe' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('heading', { name: 'Ausgaben nach Empfänger', level: 1 })).toBeInTheDocument();
  });

  it('follows a change of the hash', () => {
    renderCatalog('#rahmen');
    act(() => {
      window.location.hash = '#details';
      window.dispatchEvent(new HashChangeEvent('hashchange'));
    });
    expect(screen.getByRole('link', { name: 'Details' })).toHaveAttribute('aria-current', 'page');
  });
});
