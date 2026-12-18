import { beforeEach, describe, expect, it } from 'vitest';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expectNoSkippedLevel, titleSize } from '../test/headings';
import { renderWithEui } from '../test/renderWithEui';
import { Catalog } from './Catalog';

function openCatalog(hash: string) {
  window.location.hash = hash;
  return renderWithEui(<Catalog />);
}

const bodyRows = () => screen.getAllByRole('row').filter((row) => within(row).queryAllByRole('columnheader').length === 0);

beforeEach(() => {
  window.localStorage.clear();
});

describe('Catalog page #buchungen', () => {
  it('shows the list "Buchungen" with 25 rows, the newest first, and no metric row', () => {
    openCatalog('#buchungen');
    expect(screen.getByRole('heading', { name: 'Buchungen', level: 1 })).toBeInTheDocument();
    expect(screen.getByText('1–25 von 60 Buchungen')).toBeInTheDocument();
    expect(bodyRows()).toHaveLength(25);
    expect(within(bodyRows()[0]).getByText('07.12.2026')).toBeInTheDocument();
    expect(document.querySelector('.euiStat')).toBeNull();
    expect(screen.getByRole('button', { name: 'Buchung anlegen' })).toBeInTheDocument();
  });

  it('shows the empty state of the first use and imports the demo data again', async () => {
    openCatalog('#buchungen');
    fireEvent.click(screen.getByRole('button', { name: 'Ohne Daten' }));
    expect(screen.getByRole('heading', { name: 'Noch keine Buchungen' })).toBeInTheDocument();
    const importButtons = screen.getAllByRole('button', { name: 'Kontoauszug importieren' });
    fireEvent.click(importButtons[importButtons.length - 1]);
    expect(screen.getByText('1–25 von 60 Buchungen')).toBeInTheDocument();
    expect(await screen.findByText('60 Buchungen importiert')).toBeInTheDocument();
  });

  it('selects the state of the demo data with the keyboard', async () => {
    openCatalog('#buchungen');
    const group = screen.getByRole('group', { name: 'Zustand im Katalog' });
    within(group).getByRole('button', { name: 'Ohne Daten' }).focus();
    await userEvent.keyboard('{Enter}');
    expect(screen.getByRole('heading', { name: 'Noch keine Buchungen' })).toBeInTheDocument();
    expect(within(screen.getByRole('group', { name: 'Zustand im Katalog' })).getByRole('button', { name: 'Ohne Daten' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(window.location.hash).toBe('#buchungen');
  });

  it('shows the section "Zustand im Katalog" as a section heading and skips no level (PG-16, PG-18)', () => {
    openCatalog('#buchungen');
    expect(titleSize(screen.getByRole('heading', { name: 'Zustand im Katalog', level: 2 }))).toBe('m');
    expectNoSkippedLevel(document.querySelector('main') ?? document.body);
    fireEvent.click(screen.getByRole('button', { name: 'Ohne Daten' }));
    // ST-3, spec #136: a list without rows is a fully empty page (EuiPageTemplate.EmptyPrompt), so
    // its title keeps the size of a full-page empty state, m (PG-16).
    expect(titleSize(screen.getByRole('heading', { name: 'Noch keine Buchungen', level: 2 }))).toBe('m');
    // The fully empty page has no page header, so its first heading is the h2 of the empty state
    // (scale of pages.md: "Empty state of a full page", h2).
    expectNoSkippedLevel(document.querySelector('main') ?? document.body, 2);
  });

  it('shows the skeleton "Buchungen werden geladen"', () => {
    openCatalog('#buchungen');
    fireEvent.click(screen.getByRole('button', { name: 'Wird geladen' }));
    expect(screen.getByRole('progressbar', { name: 'Buchungen werden geladen' })).toBeInTheDocument();
  });
});

describe('Catalog page #regeln', () => {
  it('deletes a rule at once and restores it with "Rückgängig machen"', async () => {
    openCatalog('#regeln');
    expect(screen.getByText('1–12 von 12 Regeln')).toBeInTheDocument();
    const first = bodyRows()[0];
    expect(within(first).getByText('Apotheke')).toBeInTheDocument();
    fireEvent.click(within(first).getByRole('button', { name: 'Regel löschen' }));
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(screen.getByText('1–11 von 11 Regeln')).toBeInTheDocument();
    expect(screen.queryByText('Apotheke')).not.toBeInTheDocument();
    expect(await screen.findByText('Regel gelöscht')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Rückgängig machen' }));
    await waitFor(() => expect(screen.getByText('1–12 von 12 Regeln')).toBeInTheDocument());
    expect(screen.getByText('Apotheke')).toBeInTheDocument();
  });

  it('gives the empty state of the first use the action "Regel anlegen"', async () => {
    openCatalog('#regeln');
    fireEvent.click(screen.getByRole('button', { name: 'Ohne Daten' }));
    expect(screen.getByRole('heading', { name: 'Noch keine Regeln' })).toBeInTheDocument();
    // A fully empty page has no page header (PG-1, ST-3): the action of the empty state is the
    // one primary button of the page.
    const create = screen.getAllByRole('button', { name: 'Regel anlegen' });
    expect(create).toHaveLength(1);
    expect(create[0].className).toMatch(/fill/);
    fireEvent.click(create[0]);
    expect(await screen.findByText('Regel angelegt')).toBeInTheDocument();
    expect(screen.getByText('1 von 1 Regel')).toBeInTheDocument();
  });

  it('shows the status as a badge with a text', () => {
    openCatalog('#regeln');
    expect(screen.getAllByText('Aktiv').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Pausiert').length).toBeGreaterThan(0);
  });
});

// The flyout makes each render slow in jsdom (about 1 to 2 seconds).
describe('Catalog page #buchungen with DetailFlyout (PT-8)', { timeout: 30000 }, () => {
  // EuiLink without href is a button with the name of the payee (components/navigation/link/).
  const rowLink = (row: HTMLElement) => row.querySelector<HTMLElement>('[data-item-link]')!;
  // getByRole on the whole page is slow in jsdom. Search in the flyout.
  const flyout = () => document.querySelector<HTMLElement>('.euiFlyout');
  const inFlyout = () => within(flyout()!);
  // A click writes the row into the hash; the page follows the hashchange event (async in jsdom).
  const flyoutOpens = () => waitFor(() => expect(flyout()).not.toBeNull());
  const flyoutCloses = () => waitFor(() => expect(flyout()).toBeNull());

  it('opens the details with a click on a row; the list stays visible', async () => {
    openCatalog('#buchungen');
    const row = bodyRows()[0];
    const payee = rowLink(row).textContent!;
    fireEvent.click(within(row).getByText('07.12.2026'));
    await flyoutOpens();
    expect(inFlyout().getByRole('heading', { name: payee, level: 2 })).toBeInTheDocument();
    expect(screen.getByText('1–25 von 60 Buchungen')).toBeInTheDocument();
    expect(row).toHaveAttribute('aria-current', 'true');
    expect(window.location.hash).toBe('#buchungen/b-60');
    expect(inFlyout().getByRole('button', { name: 'Buchung bearbeiten' })).toBeInTheDocument();
    expect(inFlyout().getByRole('region', { name: 'Grund' })).toHaveTextContent(/^GrundKategorie .+ gesetzt durch Regel/);
  });

  it('keeps the search text in the hash when a row opens and closes (spec #81 Q7)', async () => {
    openCatalog('#buchungen?q=status%3Aoffen');
    // The demo data have 10 open transactions.
    const count = '1–10 von 10 Buchungen';
    expect(screen.getByText(count)).toBeInTheDocument();
    fireEvent.click(rowLink(bodyRows()[0]));
    await flyoutOpens();
    expect(window.location.hash).toMatch(/^#buchungen\/b-\d+\?q=status%3Aoffen$/);
    expect(screen.getByRole('searchbox', { name: 'Buchungen durchsuchen' })).toHaveValue('status:offen');
    expect(screen.getByText(count)).toBeInTheDocument();
    fireEvent.click(inFlyout().getByRole('button', { name: 'Details schließen' }));
    await flyoutCloses();
    expect(window.location.hash).toBe('#buchungen?q=status%3Aoffen');
    expect(screen.getByText(count)).toBeInTheDocument();
  });

  it('closes the details when the syntax reference opens, and the reference when a row opens (H-11)', async () => {
    openCatalog('#buchungen/b-60');
    await flyoutOpens();
    fireEvent.click(screen.getByRole('button', { name: 'Suchsyntax anzeigen' }));
    await waitFor(() => expect(document.querySelector('.euiFlyout h2')).toHaveTextContent('Suchsyntax der Buchungen'));
    expect(document.querySelectorAll('.euiFlyout')).toHaveLength(1);
    expect(window.location.hash).toBe('#buchungen');
    await waitFor(() => expect(document.querySelector('.euiFlyout h2')).toHaveFocus());
    fireEvent.click(rowLink(bodyRows()[1]));
    await waitFor(() => expect(document.querySelector('.euiFlyout h2')).not.toHaveTextContent('Suchsyntax der Buchungen'));
    expect(document.querySelectorAll('.euiFlyout')).toHaveLength(1);
  });

  it('opens the details with Enter on the row link and gives the focus back after Escape (PG-12)', async () => {
    openCatalog('#buchungen');
    const link = rowLink(bodyRows()[1]);
    expect(link.tagName).toBe('BUTTON');
    link.focus();
    // Enter on a focused button is a click in the browser; jsdom needs the click event.
    fireEvent.click(link);
    await flyoutOpens();
    const title = inFlyout().getByRole('heading', { name: link.textContent!, level: 2 });
    expect(title).toHaveFocus();
    fireEvent.keyDown(title, { key: 'Escape' });
    await flyoutCloses();
    // EUI gives the focus back after the flyout is removed.
    await waitFor(() => expect(rowLink(bodyRows()[1])).toHaveFocus());
    expect(window.location.hash).toBe('#buchungen');
  });

  it('closes with "Details schließen" and gives the focus back to the row link', async () => {
    openCatalog('#buchungen');
    fireEvent.click(rowLink(bodyRows()[2]));
    await flyoutOpens();
    fireEvent.click(inFlyout().getByRole('button', { name: 'Details schließen' }));
    await flyoutCloses();
    await waitFor(() => expect(rowLink(bodyRows()[2])).toHaveFocus());
  });

  it('opens the row of the hash after a reload, and the tab and a related section work', () => {
    openCatalog('#buchungen/b-01');
    expect(inFlyout().getByRole('heading', { name: 'Supermarkt Nord', level: 2 })).toBeInTheDocument();
    expect(document.querySelector('.euiFlyoutHeader')).toHaveTextContent('01.10.2026');
    const related = inFlyout().getByRole('button', { name: /weitere Buchungen bei Supermarkt Nord$/ });
    // The first related section has entries, so it is open at first (PT-8).
    expect(related).toHaveAttribute('aria-expanded', 'true');
    fireEvent.click(related);
    expect(related).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(related);
    expect(related).toHaveAttribute('aria-expanded', 'true');
    fireEvent.click(inFlyout().getByRole('tab', { name: 'Verlauf' }));
    expect(window.location.hash).toBe('#buchungen/b-01/verlauf');
  });

  it('shows the tab of the hash after a reload (PG-3)', () => {
    openCatalog('#buchungen/b-01/verlauf');
    expect(inFlyout().getByRole('tab', { name: 'Verlauf' })).toHaveAttribute('aria-selected', 'true');
    expect(inFlyout().getByRole('tabpanel')).toHaveTextContent('Aus dem Kontoauszug importiert');
  });

  it('closes the details when the hash loses the row, for example by the menu link', () => {
    openCatalog('#buchungen/b-01');
    expect(flyout()).not.toBeNull();
    act(() => {
      window.location.hash = '#buchungen';
      window.dispatchEvent(new HashChangeEvent('hashchange'));
    });
    expect(flyout()).toBeNull();
  });

  it('opens the newest transaction on #details', () => {
    openCatalog('#details');
    expect(document.querySelector('h1')).toHaveTextContent('Buchungen');
    expect(inFlyout().getByRole('button', { name: 'Details schließen' })).toBeInTheDocument();
    expect(bodyRows()[0]).toHaveAttribute('aria-current', 'true');
  });
});
