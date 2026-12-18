import { describe, expect, it } from 'vitest';
import { act, render, screen, within } from '@testing-library/react';
import { EuiProvider } from '@elastic/eui';
import { Catalog } from './Catalog';
import { catalogMenu } from '../demo/menu';
import { menuLinks } from '../frame/menu';
import { NotAvailablePage } from './NotAvailablePage';
import { expectNoSkippedLevel } from '../test/headings';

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

  it('uses the new frame: one header, the book button "Katalog", no breadcrumbs (PT-11, PG-2)', () => {
    renderCatalog('');
    const banners = document.querySelectorAll('[role="banner"]');
    expect(banners).toHaveLength(1);
    const header = within(banners[0] as HTMLElement);
    expect(header.getByRole('link', { name: 'Beancount' })).toHaveAttribute('href', '#rahmen');
    expect(header.getByRole('button', { name: 'Katalog, Haushaltsbuch wechseln' })).toHaveTextContent('Katalog');
    expect(header.getByRole('link', { name: 'Änderungen ansehen' })).toBeInTheDocument();
    expect(header.getByRole('link', { name: 'Dokumentation öffnen' })).toBeInTheDocument();
    expect(header.queryByRole('link', { name: 'EUI-Dokumentation' })).toBeNull();
    expect(document.querySelector('.euiBreadcrumbs')).toBeNull();
    expect(header.queryByRole('searchbox')).toBeNull();
    expect(screen.getByRole('navigation', { name: 'Navigation' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Katalog' })).toBeNull();
  });

  // One test for each page: each page has its own time limit.
  it.each(menuLinks(catalogMenu).map((link) => [link.hash, link.label]))('shows the catalog page %s in the frame and marks its link', (hash, label) => {
    renderCatalog('');
    act(() => {
      window.location.hash = hash;
      window.dispatchEvent(new HashChangeEvent('hashchange'));
    });
    expect(document.querySelectorAll('[role="banner"]'), hash).toHaveLength(1);
    expect(screen.getByRole('link', { name: label }), hash).toHaveAttribute('aria-current', 'page');
    expect(screen.queryByRole('heading', { name: 'Seite nicht gefunden' }), hash).toBeNull();
    expect(screen.queryByRole('heading', { name: 'Komponente noch nicht verfügbar' }), hash).toBeNull();
  });

  it('describes the new frame on the page "Rahmen"', () => {
    renderCatalog('#rahmen');
    expect(screen.getByText('Der Rahmen jeder Seite: eine Kopfzeile und das Seitenmenü.')).toBeInTheDocument();
    expect(screen.getByText(/Der Rahmen hat keinen Seitenpfad und keine Suche\./)).toBeInTheDocument();
    expect(screen.getByText(/„Zurück zu \(Seite\)“/)).toBeInTheDocument();
    expect(screen.getByText(/Die Kopfzeile endet mit dem Benutzermenü\./)).toBeInTheDocument();
    expect(screen.getByText(/„Sprache wählen“/)).toBeInTheDocument();
  });

  it('shows the details of the newest transaction at #details (PT-8)', () => {
    renderCatalog('#details');
    expect(screen.getByRole('link', { name: 'Details' })).toHaveAttribute('aria-current', 'page');
    expect(document.querySelector('.euiFlyout h2')).toHaveTextContent('Mobilfunk AG');
  });

  it('shows an empty state for a component of a later ticket', () => {
    // Each link of the demo menu has a page now. A later spec can add a link without a page.
    render(
      <EuiProvider colorMode="light">
        <NotAvailablePage homeHash="#rahmen" reason="planned" />
      </EuiProvider>,
    );
    expect(screen.getByRole('heading', { name: 'Komponente noch nicht verfügbar' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Rahmen öffnen' })).toHaveAttribute('href', '#rahmen');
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
    // PG-18: the section "Zustand im Katalog" under the table is h2.
    expectNoSkippedLevel();
  });

  it('ignores the part of the hash after "?": the page and the sub path stay (spec #81 Q7)', () => {
    renderCatalog('#ereignis/plan?q=abc');
    expect(screen.getByRole('link', { name: 'Ereignis' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('tab', { name: 'Plan' })).toHaveAttribute('aria-selected', 'true');
  });

  it('opens the list of the hash with its search text: "#buchungen?q=betrag%3E100"', () => {
    renderCatalog('#buchungen?q=betrag%3E100');
    expect(screen.getByRole('link', { name: 'Buchungen' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('heading', { name: 'Buchungen', level: 1 })).toBeInTheDocument();
    expect(screen.getByRole('searchbox', { name: 'Buchungen durchsuchen' })).toHaveValue('betrag>100');
    // The demo data have 60 transactions. The search shows fewer.
    expect(screen.queryByText(/von 60 Buchungen/)).not.toBeInTheDocument();
    expect(screen.getByText(/von \d+ Buchung/)).toBeInTheDocument();
  });

  it('opens the home page for a hash with only a search text', () => {
    renderCatalog('#?q=abc');
    expect(screen.getByRole('heading', { name: 'Rahmen', level: 1 })).toBeInTheDocument();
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
