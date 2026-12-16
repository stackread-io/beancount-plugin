import { describe, expect, it } from 'vitest';
import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { EuiProvider } from '@elastic/eui';
import { NBSP } from '../format';
import { Catalog } from './Catalog';

function renderCatalog(hash: string) {
  window.location.hash = hash;
  return render(
    <EuiProvider colorMode="light">
      <Catalog />
    </EuiProvider>,
  );
}

// The accessible name of a row header starts with the name of its token: "Vermögen Bank".
const rowOrNull = (name: string) =>
  [...document.querySelectorAll('[role="treegrid"] [data-tree-name]')].find((element) => element.textContent === name)?.closest('tr') ?? null;
const row = (name: string) => rowOrNull(name)!;

describe('Catalog page #baumtabelle (PT-17)', () => {
  it('shows the tree of the demo accounts and the link in the menu', () => {
    renderCatalog('#baumtabelle');
    expect(screen.getByRole('link', { name: 'Baumtabelle' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('heading', { name: 'Baumtabelle', level: 1 })).toBeInTheDocument();
    const tree = screen.getByRole('treegrid', { name: 'Kontenplan' });
    expect(screen.getByText('15 Konten und Kategorien')).toBeInTheDocument();
    // 2 groups and 15 accounts and categories, each with an indent for its level.
    expect(within(tree).getAllByRole('rowheader')).toHaveLength(17);
    expect(row('Konten')).toHaveAttribute('aria-level', '1');
    expect(row('Ausgaben')).toHaveAttribute('aria-level', '2');
    expect(row('Wohnen')).toHaveAttribute('aria-level', '3');
    expect(row('Miete')).toHaveAttribute('aria-level', '4');
    // The amounts are in one right-aligned column. The group "Kategorien" has no sum.
    expect(row('Girokonto').querySelector('td')!.textContent).toBe(`4.100,00${NBSP}€`);
    expect(row('Depot').querySelector('td')!.textContent).toBe(`1.482,60${NBSP}€12${NBSP}FONDS`);
    expect(row('Kategorien').querySelector('td')!.textContent).toBe('');
    expect(within(row('Altes Sparbuch')).getByText('Geschlossen')).toBeInTheDocument();
    expect(screen.getByRole('rowheader', { name: 'Vermögen Girokonto' })).toBeInTheDocument();
  });

  it('shows the token of each of the 4 types, with the type as its name', () => {
    renderCatalog('#baumtabelle');
    const label = (name: string) => row(name).querySelector('.euiToken [aria-label], .euiToken[aria-label]')?.getAttribute('aria-label');
    expect(label('Bank')).toBe('Vermögen');
    expect(label('Kreditkarte')).toBe('Schulden');
    expect(label('Gehalt')).toBe('Einnahmen');
    expect(label('Miete')).toBe('Ausgaben');
    expect(row('Konten').querySelector('.euiToken')).toBeNull();
  });

  it('collapses a parent with its arrow button', async () => {
    const user = userEvent.setup();
    renderCatalog('#baumtabelle');
    await user.click(screen.getByRole('button', { name: 'Bank zuklappen' }));
    expect(screen.getByRole('button', { name: 'Bank aufklappen' })).toBeInTheDocument();
    expect(row('Bank')).toHaveAttribute('aria-expanded', 'false');
    expect(rowOrNull('Girokonto')).toBeNull();
  });

  it('keeps the selected row in the hash (PG-3)', async () => {
    const user = userEvent.setup();
    renderCatalog('#baumtabelle/girokonto');
    expect(screen.getByRole('link', { name: 'Baumtabelle' })).toHaveAttribute('aria-current', 'page');
    expect(row('Girokonto')).toHaveAttribute('aria-current', 'true');
    act(() => row('Sparkonto').focus());
    await user.keyboard('{Enter}');
    act(() => {
      window.dispatchEvent(new HashChangeEvent('hashchange'));
    });
    expect(window.location.hash).toBe('#baumtabelle/sparkonto');
    expect(row('Sparkonto')).toHaveAttribute('aria-current', 'true');
    expect(row('Girokonto')).not.toHaveAttribute('aria-current');
  });
});
