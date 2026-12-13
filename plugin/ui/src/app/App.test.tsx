import { describe, expect, it } from 'vitest';
import { act, screen, within } from '@testing-library/react';
import { iconTypes } from '../test/iconTypes';
import { stubChartSize } from '../test/chartSize';
import { renderWithEui } from '../test/renderWithEui';
import { App, BOOK_NAME, resolveHash, splitHash } from './App';
import { appMenu } from './menu';

stubChartSize();

function renderApp(hash: string) {
  window.location.hash = hash;
  return renderWithEui(<App />);
}

function goTo(hash: string) {
  act(() => {
    window.location.hash = hash;
    window.dispatchEvent(new HashChangeEvent('hashchange'));
  });
}

const banner = () => document.querySelector('[role="banner"]') as HTMLElement;
const nav = () => screen.getByRole('navigation', { name: 'Navigation' });
const currentLinks = () => [...nav().querySelectorAll('[aria-current="page"]')].map((link) => link.textContent);

// The sections and links of spec #131, Q7, with the hashes of the spec.
const MENU: Array<[string, Array<[string, string]>]> = [
  ['Budget', [['Übersicht', '#budget/uebersicht'], ['Prognose', '#budget/prognose']]],
  ['Konten', [['Kontenplan', '#konten/kontenplan'], ['Journal', '#buchungen'], ['Ereignisse', '#konten/ereignisse']]],
  ['Plan', [['Neuer Plan', '#plan/neu'], ['Aktiver Plan', '#plan/aktiv']]],
  ['Berichte', [['Jahresbericht', '#bericht/ausgaben']]],
  [
    'Einstellungen',
    [['Allgemein', '#einstellungen/allgemein'], ['Regeln', '#regeln'], ['Daueraufträge', '#einstellungen/dauerauftraege']],
  ],
];
const LINKS = MENU.flatMap(([, links]) => links);
// A hash that no page has. The ticket names "#abc"; the UI standards checker reads that as a color.
const UNKNOWN = '#xyz';

describe('App "Haushaltsbuch": frame', () => {
  it('opens the page "Jahresbericht" in the frame with one header (PT-11)', async () => {
    renderApp('');
    expect(await screen.findByRole('heading', { name: 'Jahresbericht 2026', level: 1 })).toBeInTheDocument();
    expect(document.querySelectorAll('[role="banner"]')).toHaveLength(1);
    const header = within(banner());
    expect(header.getByRole('link', { name: 'Beancount' })).toHaveAttribute('href', '#bericht/ausgaben');
    expect(header.getByRole('button', { name: `${BOOK_NAME}, Haushaltsbuch wechseln` })).toBeInTheDocument();
    expect(header.getByRole('link', { name: 'Änderungen ansehen' })).toBeInTheDocument();
    expect(header.getByRole('link', { name: 'Dokumentation öffnen' })).toBeInTheDocument();
  });

  it('has no breadcrumbs and no search field in the header (PG-2)', async () => {
    renderApp('');
    await screen.findByRole('heading', { name: 'Jahresbericht 2026', level: 1 });
    expect(screen.queryByRole('navigation', { name: 'Seitenpfad' })).toBeNull();
    expect(document.querySelector('.euiBreadcrumbs')).toBeNull();
    expect(within(banner()).queryByRole('searchbox')).toBeNull();
    expect(within(banner()).queryByRole('combobox')).toBeNull();
    expect(within(banner()).queryByRole('textbox')).toBeNull();
  });

  it('shows the 5 sections with an icon and the 11 links in the order of the spec', () => {
    renderApp('#regeln');
    expect(appMenu.groups.map((group) => group.title)).toEqual(MENU.map(([title]) => title));
    expect(LINKS).toHaveLength(11);
    expect(
      within(nav())
        .getAllByRole('link')
        .map((link) => [link.textContent, link.getAttribute('href')]),
    ).toEqual(LINKS);
    for (const [title] of MENU) {
      const label = within(nav()).getByText(title);
      expect(label.closest('a, button')).toBeNull();
      expect(label.closest('.euiSideNavItemButton')?.querySelector('svg.euiIcon')).not.toBeNull();
    }
    expect(nav().querySelectorAll('svg.euiIcon')).toHaveLength(5);
  });

  it('names an icon of EUI for each section', () => {
    for (const group of appMenu.groups) {
      expect(iconTypes, `${group.title}: ${group.icon}`).toContain(group.icon);
    }
    expect(new Set(appMenu.groups.map((group) => group.icon)).size).toBe(5);
  });

  it('marks "Regeln" under "Einstellungen" at #regeln (CR-4)', () => {
    renderApp('#regeln');
    expect(currentLinks()).toEqual(['Regeln']);
    const section = screen.getByRole('link', { name: 'Regeln' }).closest('.euiSideNavItem--root') as HTMLElement;
    expect(within(section).getByText('Einstellungen')).toBeInTheDocument();
  });

  it('marks "Jahresbericht" at each tab of the report', async () => {
    renderApp('#bericht/einnahmen');
    expect(await screen.findByRole('tab', { name: 'Einnahmen' })).toHaveAttribute('aria-selected', 'true');
    expect(currentLinks()).toEqual(['Jahresbericht']);
    goTo('#bericht/ausgaben/unterschied');
    expect(currentLinks()).toEqual(['Jahresbericht']);
    goTo('#bericht?jahr=2026');
    expect(currentLinks()).toEqual(['Jahresbericht']);
  });
});

describe('App "Haushaltsbuch": pages', () => {
  it('shows the tab "Einnahmen" at #bericht/einnahmen after a load (PG-3, D-7)', async () => {
    renderApp('#bericht/einnahmen');
    expect(await screen.findByRole('tab', { name: 'Einnahmen' })).toHaveAttribute('aria-selected', 'true');
    const title = screen.getAllByRole('heading', { level: 2 })[0].textContent;
    expect(title).toMatch(/^Einnahmen/);
  });

  it('shows the view "Unterschied" of the year grid at #bericht/ausgaben/unterschied after a load (PG-3)', async () => {
    renderApp('#bericht/ausgaben/unterschied');
    expect(
      await screen.findByRole('table', { name: 'Ausgaben 2026 je Kategorie und Monat in €: Unterschied' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Unterschied' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('follows a change of the hash to the other tab', async () => {
    renderApp('#bericht/ausgaben');
    expect(await screen.findByRole('tab', { name: 'Ausgaben' })).toHaveAttribute('aria-selected', 'true');
    goTo('#bericht/einnahmen');
    expect(screen.getByRole('tab', { name: 'Einnahmen' })).toHaveAttribute('aria-selected', 'true');
  });

  it('shows the event page of a difference with the link "Zurück zu Jahresbericht" (PT-9, PG-2)', async () => {
    renderApp('#bericht/unterschiede/Expenses:Auto-04/verlauf');
    const title = await screen.findByRole('heading', { name: /^Auto: 108\s€ unter Budget im April 2026$/, level: 1 });
    expect(currentLinks()).toEqual(['Jahresbericht']);
    const back = within(screen.getByRole('main')).getByRole('link', { name: 'Zurück zu Jahresbericht' });
    expect(back).toHaveAttribute('href', '#bericht/unterschiede/Expenses:Auto-04');
    // The link is above the title.
    expect(back.compareDocumentPosition(title) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    // Back to the report: the tab "Unterschiede" with the details of the row.
    goTo(back.getAttribute('href')!);
    expect(screen.getByRole('heading', { name: 'Auto im April 2026', level: 2 })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Jahresbericht 2026', level: 1 })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Zurück zu Jahresbericht' })).toBeNull();
  });

  it('keeps the year in the link back to the report', async () => {
    renderApp('#bericht/unterschiede/Expenses:Auto-04/verlauf?jahr=2026');
    await screen.findByRole('heading', { name: /^Auto: /, level: 1 });
    // 2026 is the newest year, so it has no part in the hash (FL-8).
    expect(screen.getByRole('link', { name: 'Zurück zu Jahresbericht' })).toHaveAttribute(
      'href',
      '#bericht/unterschiede/Expenses:Auto-04',
    );
  });

  it('shows the list of transactions with the title "Journal" and "Regeln", without the control of the catalog', () => {
    renderApp('#buchungen');
    expect(screen.getByRole('heading', { name: 'Journal', level: 1 })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Buchungen', level: 1 })).toBeNull();
    expect(currentLinks()).toEqual(['Journal']);
    expect(screen.queryByText('Zustand im Katalog')).not.toBeInTheDocument();
    goTo('#regeln');
    expect(screen.getByRole('heading', { name: 'Regeln', level: 1 })).toBeInTheDocument();
    expect(screen.queryByText('Zustand im Katalog')).not.toBeInTheDocument();
  });

  it('keeps "Journal" current while the details of a transaction are open', () => {
    renderApp('#buchungen/b-60/verlauf');
    expect(currentLinks()).toEqual(['Journal']);
    expect(screen.getByRole('heading', { name: 'Journal', level: 1 })).toBeInTheDocument();
  });

  it('splits the hash into the page and the rest, also with a year and no tab', () => {
    expect(splitHash('#bericht')).toEqual({ page: '#bericht', subPath: undefined });
    expect(splitHash('#bericht/einnahmen?jahr=2025')).toEqual({ page: '#bericht', subPath: 'einnahmen?jahr=2025' });
    expect(splitHash('#bericht/ausgaben/unterschied')).toEqual({ page: '#bericht', subPath: 'ausgaben/unterschied' });
    expect(splitHash('#bericht?jahr=2025')).toEqual({ page: '#bericht', subPath: '?jahr=2025' });
    expect(splitHash('#buchungen/b-60/verlauf')).toEqual({ page: '#buchungen', subPath: 'b-60/verlauf' });
  });

  it('finds the link and the page of a hash', () => {
    expect(resolveHash('#regeln')).toMatchObject({ link: { label: 'Regeln' }, hasPage: true });
    expect(resolveHash('#bericht/einnahmen?jahr=2025')).toMatchObject({
      link: { label: 'Jahresbericht' },
      page: '#bericht',
      subPath: 'einnahmen?jahr=2025',
      hasPage: true,
    });
    expect(resolveHash('#buchungen/b-60')).toMatchObject({ link: { label: 'Journal' }, subPath: 'b-60', hasPage: true });
    expect(resolveHash('#budget/prognose')).toMatchObject({ link: { label: 'Prognose' }, hasPage: false });
    expect(resolveHash('#budget/xyz')).toMatchObject({ link: undefined, hasPage: false });
    expect(resolveHash('#budget')).toMatchObject({ link: undefined, hasPage: false });
    expect(resolveHash(UNKNOWN)).toMatchObject({ link: undefined, hasPage: false });
  });
});

describe('App "Haushaltsbuch": page not found (PG-15)', () => {
  const expectNotFound = () => {
    expect(screen.getByRole('heading', { name: 'Seite nicht gefunden', level: 2 })).toBeInTheDocument();
    expect(screen.getByText('Das Haushaltsbuch hat keine Seite mit dieser Adresse.')).toBeInTheDocument();
    const main = within(screen.getByRole('main'));
    expect(main.getAllByRole('link')).toHaveLength(1);
    expect(main.getByRole('link', { name: 'Jahresbericht öffnen' })).toHaveAttribute('href', '#bericht/ausgaben');
    // ST-3: the whole page is empty, so it has no page header.
    expect(screen.queryByRole('heading', { level: 1 })).toBeNull();
  };

  it('shows "Seite nicht gefunden" with the action "Jahresbericht öffnen" for an unknown hash', () => {
    renderApp(UNKNOWN);
    expectNotFound();
    expect(currentLinks()).toEqual([]);
  });

  it('shows it for an address under a section that matches no link', () => {
    renderApp('#budget/xyz');
    expectNotFound();
    expect(currentLinks()).toEqual([]);
    goTo('#einstellungen');
    expectNotFound();
    expect(currentLinks()).toEqual([]);
  });

  it('shows it for each of the 8 links whose page a later ticket builds, and marks the link', () => {
    renderApp(UNKNOWN);
    const planned = LINKS.filter(([, hash]) => !['#buchungen', '#bericht/ausgaben', '#regeln'].includes(hash));
    expect(planned).toHaveLength(8);
    for (const [label, hash] of planned) {
      goTo(hash);
      expectNotFound();
      expect(currentLinks(), hash).toEqual([label]);
    }
  });

  it('opens the report from the action', async () => {
    renderApp(UNKNOWN);
    goTo(screen.getByRole('link', { name: 'Jahresbericht öffnen' }).getAttribute('href')!);
    expect(await screen.findByRole('heading', { name: 'Jahresbericht 2026', level: 1 })).toBeInTheDocument();
  });
});
