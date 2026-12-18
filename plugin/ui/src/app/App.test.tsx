import { describe, expect, it } from 'vitest';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { iconTypes } from '../test/iconTypes';
import { stubChartSize } from '../test/chartSize';
import { renderWithEui } from '../test/renderWithEui';
import { App, resolveHash, splitHash } from './App';
import { appMenu } from './menu';
import { menuWithDrafts } from '../plan/PlanPages';
import { PlannedPage } from './PlannedPage';
import { plannedPages, sentenceText, type PlannedPageConfig } from './planned';

stubChartSize();

function renderApp(hash: string) {
  window.location.hash = hash;
  return renderWithEui(<App />);
}

/** The end user opens a different hash. Async: EUI updates the side menu in a MutationObserver. */
async function goTo(hash: string) {
  await act(async () => {
    window.location.hash = hash;
    window.dispatchEvent(new HashChangeEvent('hashchange'));
  });
}

/** Wait until the frame shows the facts of the book: then the frame has loaded its data. */
const frameLoaded = () => screen.findByLabelText('Haushaltsbuch Muster, Haushaltsbuch wechseln');

const banner = () => document.querySelector('[role="banner"]') as HTMLElement;
const nav = () => screen.getByRole('navigation', { name: 'Navigation' });
const currentLinks = () => [...nav().querySelectorAll('[aria-current="page"]')].map((link) => link.textContent);

// The sections and links of spec #131, Q7, with the hashes of the spec.
const MENU: Array<[string, Array<[string, string]>]> = [
  ['Budget', [['Übersicht', '#budget/uebersicht'], ['Forecast', '#budget/forecast']]],
  ['Konten', [['Kontenplan', '#konten/kontenplan'], ['Journal', '#konten/journal'], ['Ereignisse', '#konten/ereignisse']]],
  ['Plan', [['Neuer Plan', '#plan/neu'], ['Aktiver Plan', '#plan/aktiv']]],
  ['Berichte', [['Kennzahlen', '#berichte/kennzahlen'], ['Jahresbericht', '#bericht/ausgaben']]],
  [
    'Einstellungen',
    [['Allgemein', '#einstellungen/allgemein'], ['Regeln', '#regeln'], ['Daueraufträge', '#einstellungen/dauerauftraege']],
  ],
];
const LINKS = MENU.flatMap(([, links]) => links);
// A hash that no page has. The ticket names "#abc"; the UI standards checker reads that as a color.
const UNKNOWN = '#xyz';

describe('App "Haushaltsbuch": frame', () => {
  it('opens the page "Budget > Übersicht" in the frame with one header for an address without a hash (PT-11, Q19)', async () => {
    renderApp('');
    // The page header mounts again after the load: wait for the table first.
    await screen.findByText('18 Kategorien in 4 Gruppen');
    expect(screen.getByRole('heading', { name: 'Übersicht', level: 1 })).toBeInTheDocument();
    expect(currentLinks()).toEqual(['Übersicht']);
    expect(document.querySelectorAll('[role="banner"]')).toHaveLength(1);
    const header = within(banner());
    // The logo link opens the start page.
    expect(header.getByRole('link', { name: 'Beancount' })).toHaveAttribute('href', '#budget/uebersicht');
    // The book button shows the title of the book (spec #136, R11).
    expect(await header.findByRole('button', { name: 'Haushaltsbuch Muster, Haushaltsbuch wechseln' })).toBeInTheDocument();
    expect(header.getByRole('link', { name: 'Änderungen ansehen' })).toBeInTheDocument();
    expect(header.getByRole('link', { name: 'Dokumentation öffnen' })).toBeInTheDocument();
  });

  it('has no breadcrumbs and no search field in the header (PG-2)', async () => {
    renderApp('');
    await screen.findByText('18 Kategorien in 4 Gruppen');
    expect(screen.queryByRole('navigation', { name: 'Seitenpfad' })).toBeNull();
    expect(document.querySelector('.euiBreadcrumbs')).toBeNull();
    expect(within(banner()).queryByRole('searchbox')).toBeNull();
    expect(within(banner()).queryByRole('combobox')).toBeNull();
    expect(within(banner()).queryByRole('textbox')).toBeNull();
  });

  it('shows the 5 sections with an icon and the 12 links in the order of the spec', async () => {
    // The menu of the spec, before the drafts of the book are in the menu.
    renderApp('#regeln');
    expect(appMenu.groups.map((group) => group.title)).toEqual(MENU.map(([title]) => title));
    expect(LINKS).toHaveLength(12);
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
    await frameLoaded();
  });

  it('names an icon of EUI for each section', () => {
    for (const group of appMenu.groups) {
      expect(iconTypes, `${group.title}: ${group.icon}`).toContain(group.icon);
    }
    expect(new Set(appMenu.groups.map((group) => group.icon)).size).toBe(5);
  });

  it('marks "Regeln" under "Einstellungen" at #regeln (CR-4)', async () => {
    renderApp('#regeln');
    await frameLoaded();
    expect(currentLinks()).toEqual(['Regeln']);
    const section = screen.getByRole('link', { name: 'Regeln' }).closest('.euiSideNavItem--root') as HTMLElement;
    expect(within(section).getByText('Einstellungen')).toBeInTheDocument();
  });

  it('marks "Jahresbericht" at each tab of the report', async () => {
    renderApp('#bericht/einnahmen');
    expect(await screen.findByRole('tab', { name: 'Einnahmen' })).toHaveAttribute('aria-selected', 'true');
    expect(currentLinks()).toEqual(['Jahresbericht']);
    await goTo('#bericht/ausgaben/unterschied');
    expect(currentLinks()).toEqual(['Jahresbericht']);
    await goTo('#bericht?jahr=2026');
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
    await goTo('#bericht/einnahmen');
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
    await goTo(back.getAttribute('href')!);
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

  it('shows the page "Regeln" without the control of the catalog', async () => {
    renderApp('#regeln');
    expect(await screen.findByRole('heading', { name: 'Regeln', level: 1 })).toBeInTheDocument();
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

  it('shows the journal of the book at "#konten/journal", with the link "Journal" as the current page', async () => {
    renderApp('#konten/journal');
    expect(screen.getByRole('heading', { name: 'Journal', level: 1 })).toBeInTheDocument();
    expect(currentLinks()).toEqual(['Journal']);
    expect(within(nav()).getByRole('link', { name: 'Journal' })).toHaveAttribute('href', '#konten/journal');
    expect(await screen.findByText(/^1–25 von [0-9.]+ Einträgen$/)).toBeInTheDocument();
    expect(screen.queryByText('Zustand im Katalog')).not.toBeInTheDocument();
    // The page has no empty state of a planned page.
    expect(screen.queryByText(/^Bis dahin/)).toBeNull();
  });

  it('shows "Seite nicht gefunden" at "#buchungen", the old address of the journal (PG-15)', async () => {
    renderApp('#buchungen');
    await frameLoaded();
    expect(screen.getByRole('heading', { name: 'Seite nicht gefunden' })).toBeInTheDocument();
    expect(currentLinks()).toEqual([]);
    await goTo('#buchungen/b-60');
    expect(screen.getByRole('heading', { name: 'Seite nicht gefunden' })).toBeInTheDocument();
  });

  it('keeps "Journal" current while the details of an entry are open', async () => {
    renderApp('#konten/journal/n-1');
    expect(currentLinks()).toEqual(['Journal']);
    expect(screen.getByRole('heading', { name: 'Journal', level: 1 })).toBeInTheDocument();
    await waitFor(() => expect(document.querySelector('.euiFlyout')).not.toBeNull());
  });

  it('opens the journal with its search text and an open row: "#konten/journal/n-1?q=…" (spec #81, Q7)', async () => {
    // Queries by selector: a query by role in the full app is slow in jsdom.
    const flyout = () => document.querySelector('.euiFlyout');
    const search = () => document.querySelector<HTMLInputElement>('input[type="search"][aria-label="Einträge durchsuchen"]');
    renderApp('#konten/journal/n-1?q=art%3Akontonotiz');
    await waitFor(() => expect(flyout()).not.toBeNull());
    expect(search()).toHaveValue('art:kontonotiz');
    expect(screen.getByText('1 von 1 Eintrag')).toBeInTheDocument();
    // The row closes; the search text stays in the hash and in the field.
    fireEvent.click(flyout()!.querySelector('button[aria-label="Details schließen"]')!);
    await waitFor(() => expect(flyout()).toBeNull());
    expect(window.location.hash).toBe('#konten/journal?q=art%3Akontonotiz');
    expect(search()).toHaveValue('art:kontonotiz');
    expect(screen.getByText('1 von 1 Eintrag')).toBeInTheDocument();
  });

  it('shows the page "Übersicht" at #budget/uebersicht with the tables of the demo household (spec #132)', async () => {
    renderApp('#budget/uebersicht');
    // The page header mounts again after the load: wait for the table first.
    await screen.findByText('18 Kategorien in 4 Gruppen');
    expect(screen.getByRole('heading', { name: 'Übersicht', level: 1 })).toBeInTheDocument();
    expect(screen.getByRole('rowheader', { name: 'Summe Ausgaben' })).toBeInTheDocument();
    expect(currentLinks()).toEqual(['Übersicht']);
    expect(screen.queryByText('Übersicht ist noch nicht verfügbar')).toBeNull();
  });

  it('keeps the page "Übersicht" when the hash has a query (PG-3)', async () => {
    renderApp('#budget/uebersicht?von=2026-01');
    // The page header mounts again after the load: wait for the table first.
    await screen.findByText('18 Kategorien in 4 Gruppen');
    expect(screen.getByRole('heading', { name: 'Übersicht', level: 1 })).toBeInTheDocument();
    expect(currentLinks()).toEqual(['Übersicht']);
  });

  it('shows the period of the hash after a reload, and a new period after a selection (spec #132, ticket #203)', async () => {
    renderApp('#budget/uebersicht?von=2026-11&bis=2026-11');
    expect(await screen.findByRole('table', { name: 'Ausgaben nach Gruppe und Kategorie, November 2026' })).toBeInTheDocument();
    const periodButton = () => screen.getByRole('button', { name: /^Zeitraum auswählen, / });
    expect(periodButton()).toHaveTextContent(/^November 2026$/);
    await goTo('#budget/uebersicht?von=2026-01&bis=2026-03');
    expect(await screen.findByRole('table', { name: 'Ausgaben nach Gruppe und Kategorie, Jänner–März 2026' })).toBeInTheDocument();
    expect(periodButton()).toHaveTextContent('Jänner–März 2026');
    expect(currentLinks()).toEqual(['Übersicht']);
  });

  it('opens the page "Jahresbericht" from its link of the side menu', async () => {
    renderApp('#budget/uebersicht');
    await goTo(within(nav()).getByRole('link', { name: 'Jahresbericht' }).getAttribute('href')!);
    expect(await screen.findByRole('heading', { name: 'Jahresbericht 2026', level: 1 })).toBeInTheDocument();
    expect(currentLinks()).toEqual(['Jahresbericht']);
  });

  it('opens the page "Kennzahlen" from its link of the side menu and marks the link (spec #135)', async () => {
    renderApp('#budget/uebersicht');
    await goTo(within(nav()).getByRole('link', { name: 'Kennzahlen' }).getAttribute('href')!);
    expect(await screen.findByRole('heading', { name: /^Einnahmen und Ausgaben je Monat/ })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Kennzahlen', level: 1 })).toBeInTheDocument();
    expect(currentLinks()).toEqual(['Kennzahlen']);
  });

  it('shows the period of the hash on the page "Kennzahlen" after a reload (PG-3)', async () => {
    renderApp('#berichte/kennzahlen?von=2026-01&bis=2026-03');
    expect(await screen.findByRole('heading', { name: 'Einnahmen und Ausgaben je Monat in €, Jänner–März 2026' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^Zeitraum auswählen, / })).toHaveTextContent('Jänner–März 2026');
    expect(currentLinks()).toEqual(['Kennzahlen']);
  });

  it('splits the hash into the page and the rest, also with a year and no tab', () => {
    expect(splitHash('#bericht')).toEqual({ page: '#bericht', subPath: undefined });
    expect(splitHash('#bericht/einnahmen?jahr=2025')).toEqual({ page: '#bericht', subPath: 'einnahmen?jahr=2025' });
    expect(splitHash('#bericht/ausgaben/unterschied')).toEqual({ page: '#bericht', subPath: 'ausgaben/unterschied' });
    expect(splitHash('#bericht?jahr=2025')).toEqual({ page: '#bericht', subPath: '?jahr=2025' });
    expect(splitHash('#buchungen/b-60/verlauf')).toEqual({ page: '#buchungen', subPath: 'b-60/verlauf' });
  });

  it('gives the page "Journal" the rest of the hash below it, with the search text', () => {
    const journal = { link: { label: 'Journal' }, page: '#konten/journal', hasPage: true };
    expect(resolveHash('#konten/journal')).toMatchObject({ ...journal, subPath: undefined });
    expect(resolveHash('#konten/journal/t-014')).toMatchObject({ ...journal, subPath: 't-014' });
    expect(resolveHash('#konten/journal?q=miete')).toMatchObject({ ...journal, subPath: '?q=miete' });
    // A path that only starts with the text of the page is not below it (PG-15).
    expect(resolveHash('#konten/journalx')).toMatchObject({ link: undefined, hasPage: false });
    expect(resolveHash('#konten/xyz')).toMatchObject({ link: undefined, hasPage: false });
  });

  it('shows the chart of accounts at "#konten/kontenplan", with the link "Kontenplan" as the current page', async () => {
    renderApp('#konten/kontenplan');
    expect(screen.getByRole('heading', { name: 'Kontenplan', level: 1 })).toBeInTheDocument();
    expect(currentLinks()).toEqual(['Kontenplan']);
    expect(await screen.findByRole('treegrid', { name: 'Kontenplan' })).toBeInTheDocument();
    expect(screen.queryByText(/^Bis dahin/)).toBeNull();
  });

  it('gives the page "Kontenplan" the selected account below it, and keeps "Kontenplan" current', async () => {
    const kontenplan = { link: { label: 'Kontenplan' }, page: '#konten/kontenplan', hasPage: true };
    expect(resolveHash('#konten/kontenplan')).toMatchObject({ ...kontenplan, subPath: undefined });
    expect(resolveHash('#konten/kontenplan/Assets:Bank:Giro?q=miete')).toMatchObject({ ...kontenplan, subPath: 'Assets:Bank:Giro?q=miete' });
    expect(resolveHash('#konten/kontenplanx')).toMatchObject({ link: undefined, hasPage: false });
    renderApp('#konten/kontenplan/Assets:Bank:Giro');
    expect(currentLinks()).toEqual(['Kontenplan']);
    expect(await screen.findByRole('heading', { name: 'Giro', level: 2 })).toBeInTheDocument();
  });

  it('finds the link and the page of a hash', () => {
    expect(resolveHash('#regeln')).toMatchObject({ link: { label: 'Regeln' }, hasPage: true });
    expect(resolveHash('#bericht/einnahmen?jahr=2025')).toMatchObject({
      link: { label: 'Jahresbericht' },
      page: '#bericht',
      subPath: 'einnahmen?jahr=2025',
      hasPage: true,
    });
    expect(resolveHash('#konten/journal/t-014?q=miete')).toMatchObject({
      link: { label: 'Journal' },
      page: '#konten/journal',
      subPath: 't-014?q=miete',
      hasPage: true,
    });
    expect(resolveHash('#buchungen/b-60')).toMatchObject({ link: undefined, hasPage: false });
    expect(resolveHash('#konten/journalx')).toMatchObject({ link: undefined, hasPage: false });
    // A page under a section: the full hash is the page, and the query is the sub path.
    expect(resolveHash('#budget/uebersicht')).toMatchObject({
      link: { label: 'Übersicht' },
      page: '#budget/uebersicht',
      subPath: undefined,
      hasPage: true,
    });
    expect(resolveHash('#budget/uebersicht').planned).toBeUndefined();
    expect(resolveHash('#budget/uebersicht?von=2026-01&bis=2026-03')).toMatchObject({
      link: { label: 'Übersicht' },
      page: '#budget/uebersicht',
      subPath: '?von=2026-01&bis=2026-03',
      hasPage: true,
    });
    // It has no page below it (PG-15).
    expect(resolveHash('#budget/uebersicht/2027')).toMatchObject({ link: undefined, hasPage: false });
    expect(resolveHash('#budget/uebersicht/')).toMatchObject({ link: undefined, hasPage: false });
    // Ticket #207: "Forecast" is a page under the section, as "Übersicht".
    expect(resolveHash('#budget/forecast?von=2026-01&bis=2028-06')).toMatchObject({
      link: { label: 'Forecast' },
      page: '#budget/forecast',
      subPath: '?von=2026-01&bis=2028-06',
      hasPage: true,
    });
    expect(resolveHash('#budget/forecast').planned).toBeUndefined();
    expect(resolveHash('#budget/forecast/2027')).toMatchObject({ link: undefined, hasPage: false });
    expect(resolveHash('#budget/prognose')).toMatchObject({ link: undefined, hasPage: false });
    // Spec #135: "Kennzahlen" is a page under the section "Berichte", as "Übersicht".
    expect(resolveHash('#berichte/kennzahlen?von=2026-11&bis=2026-11')).toMatchObject({
      link: { label: 'Kennzahlen' },
      page: '#berichte/kennzahlen',
      subPath: '?von=2026-11&bis=2026-11',
      hasPage: true,
    });
    expect(resolveHash('#berichte/kennzahlen/2027')).toMatchObject({ link: undefined, hasPage: false });
    expect(resolveHash('#berichte')).toMatchObject({ link: undefined, hasPage: false });
    // Spec #136: "Allgemein" and "Daueraufträge" are pages under the section "Einstellungen".
    expect(resolveHash('#einstellungen/allgemein')).toMatchObject({
      link: { label: 'Allgemein' },
      page: '#einstellungen/allgemein',
      hasPage: true,
    });
    expect(resolveHash('#einstellungen/allgemein').planned).toBeUndefined();
    expect(resolveHash('#einstellungen/dauerauftraege?q=miete')).toMatchObject({
      link: { label: 'Daueraufträge' },
      subPath: '?q=miete',
      hasPage: true,
    });
    expect(resolveHash('#plan/aktiv?ansicht=monate')).toMatchObject({
      link: { label: 'Aktiver Plan' },
      page: '#plan',
      subPath: 'aktiv?ansicht=monate',
      hasPage: true,
    });
    expect(resolveHash('#plan/aktiv').planned).toBeUndefined();
    // A page under a section has no page below it (PG-15), also not with a slash at the end.
    expect(resolveHash('#einstellungen/allgemein/2027')).toMatchObject({ link: undefined, hasPage: false });
    expect(resolveHash('#einstellungen/allgemein/')).toMatchObject({ link: undefined, hasPage: false });
    expect(resolveHash('#regeln').planned).toBeUndefined();
    expect(resolveHash('#budget/xyz')).toMatchObject({ link: undefined, hasPage: false });
    expect(resolveHash('#budget')).toMatchObject({ link: undefined, hasPage: false });
    expect(resolveHash(UNKNOWN)).toMatchObject({ link: undefined, hasPage: false });
  });

  it('finds the pages of the section "Plan": one page for each link (spec #134, Q18, PG-15)', () => {
    expect(resolveHash('#plan/neu?jahr=2026')).toMatchObject({ link: { label: 'Neuer Plan' }, subPath: 'neu?jahr=2026', hasPage: true });
    expect(resolveHash('#plan/neu').planned).toBeUndefined();
    const menu = menuWithDrafts(appMenu, [{ id: 'e1', name: 'Schuldenfrei' }]);
    expect(resolveHash('#plan/entwurf/e1', menu)).toMatchObject({ link: { label: 'Schuldenfrei' }, hasPage: true });
    // A draft that does not exist has its page ("Entwurf nicht gefunden") and no link.
    expect(resolveHash('#plan/entwurf/e2', menu)).toMatchObject({ link: undefined, hasPage: true });
    // No other address of the section is a page.
    for (const hash of ['#plan', '#plan/xyz', '#plan/entwurf', '#plan/entwurf/', '#plan/entwurf/e1/x', '#plan/neu/x']) {
      expect(resolveHash(hash, menu), hash).toMatchObject({ link: undefined, hasPage: false });
    }
  });
});

describe('App "Haushaltsbuch": page "Ereignisse" (spec #133, R7)', () => {
  it('shows the 5 events of the demo data at #konten/ereignisse and marks the link', async () => {
    renderApp('#konten/ereignisse');
    expect(await screen.findByText('5 Ereignisse')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Ereignisse', level: 1 })).toBeInTheDocument();
    expect(within(screen.getByRole('list', { name: 'Ereignisse, die neuesten zuerst' })).getAllByRole('listitem')).toHaveLength(5);
    expect(currentLinks()).toEqual(['Ereignisse']);
    expect(screen.queryByText('Ereignisse ist noch nicht verfügbar')).toBeNull();
  });

  it('follows the filter "Art" in the hash, and "Filter zurücksetzen" removes it (FL-9, PG-3)', async () => {
    renderApp('#konten/ereignisse?art=Wohnort');
    expect(await screen.findByText('2 von 5 Ereignissen')).toBeInTheDocument();
    expect(currentLinks()).toEqual(['Ereignisse']);
    fireEvent.click(screen.getByRole('button', { name: 'Filter zurücksetzen' }));
    await goTo(window.location.hash);
    expect(window.location.hash).toBe('#konten/ereignisse');
    expect(screen.getByText('5 Ereignisse')).toBeInTheDocument();
  });

  it('has no planned page of "Ereignisse", and no page below it (PG-15)', () => {
    expect(Object.keys(plannedPages)).not.toContain('#konten/ereignisse');
    expect(resolveHash('#konten/ereignisse')).toMatchObject({
      link: { label: 'Ereignisse' },
      page: '#konten/ereignisse',
      subPath: undefined,
      hasPage: true,
    });
    expect(resolveHash('#konten/ereignisse?art=Wohnort')).toMatchObject({ subPath: '?art=Wohnort', hasPage: true });
    expect(resolveHash('#konten/ereignisse/2026')).toMatchObject({ link: undefined, hasPage: false });
    expect(resolveHash('#konten')).toMatchObject({ link: undefined, hasPage: false });
  });
});

describe('App "Haushaltsbuch": page not found (PG-15)', () => {
  const expectNotFound = () => {
    expect(screen.getByRole('heading', { name: 'Seite nicht gefunden', level: 2 })).toBeInTheDocument();
    expect(screen.getByText('Das Haushaltsbuch hat keine Seite mit dieser Adresse.')).toBeInTheDocument();
    const main = within(screen.getByRole('main'));
    expect(main.getAllByRole('link')).toHaveLength(1);
    expect(main.getByRole('link', { name: 'Übersicht öffnen' })).toHaveAttribute('href', '#budget/uebersicht');
    // ST-3: the whole page is empty, so it has no page header.
    expect(screen.queryByRole('heading', { level: 1 })).toBeNull();
  };

  it('shows "Seite nicht gefunden" with the action "Übersicht öffnen" for an unknown hash', async () => {
    renderApp(UNKNOWN);
    await frameLoaded();
    expectNotFound();
    expect(currentLinks()).toEqual([]);
  });

  it('shows it for an address under a section that matches no link', async () => {
    renderApp('#budget/xyz');
    await frameLoaded();
    expectNotFound();
    expect(currentLinks()).toEqual([]);
    await goTo('#einstellungen');
    expectNotFound();
    expect(currentLinks()).toEqual([]);
  });

  it('shows it for an address below the page "Übersicht" and below the page "Allgemein"', async () => {
    renderApp('#budget/uebersicht/2027');
    await frameLoaded();
    expectNotFound();
    expect(currentLinks()).toEqual([]);
    await goTo('#einstellungen/allgemein/2027');
    expectNotFound();
    expect(currentLinks()).toEqual([]);
  });

  it('opens the page "Übersicht" from the action', async () => {
    renderApp(UNKNOWN);
    await goTo(screen.getByRole('link', { name: 'Übersicht öffnen' }).getAttribute('href')!);
    // The page header mounts again after the load: wait for the table first.
    await screen.findByText('18 Kategorien in 4 Gruppen');
    expect(screen.getByRole('heading', { name: 'Übersicht', level: 1 })).toBeInTheDocument();
    expect(currentLinks()).toEqual(['Übersicht']);
  });
});

// Specs #133 and #136 built the last pages of the menu (spec #131, R9): no link waits for its page.
// PlannedPage stays for a link of a later spec. The tests render it with this test entry.
const TEST_PLANNED: PlannedPageConfig = {
  sentences: [
    ['Diese Seite zeigt die Testwerte des Haushaltsbuchs.'],
    ['Bis dahin zeigst du die Testwerte im Chat mit ', { command: '/beancount:status' }, ' an.'],
  ],
};

describe('App "Haushaltsbuch": pages that a later spec builds (ST-1, CR-10)', () => {
  it('has a page for each link of the menu, and no planned page', () => {
    const withoutPage = LINKS.map(([, hash]) => hash).filter((hash) => !resolveHash(hash).hasPage);
    expect(withoutPage).toEqual([]);
    expect(Object.keys(plannedPages)).toEqual([]);
  });

  it('shows the title and the 2 sentences of a planned page, the slash command in code format (L-22)', () => {
    renderWithEui(<PlannedPage name="Test" page={TEST_PLANNED} />);
    expect(screen.getByRole('heading', { name: 'Test ist noch nicht verfügbar', level: 2 })).toBeInTheDocument();
    expect(screen.getByRole('paragraph')).toHaveTextContent(
      'Diese Seite zeigt die Testwerte des Haushaltsbuchs. Bis dahin zeigst du die Testwerte im Chat mit /beancount:status an.',
      { normalizeWhitespace: false },
    );
    const code = screen.queryAllByText((_, element) => element?.tagName === 'CODE');
    expect(code.map((element) => element.textContent)).toEqual(['/beancount:status']);
  });

  it('has one heading and no action when only the chat has the values (ST-2, ST-3)', () => {
    renderWithEui(<PlannedPage name="Test" page={TEST_PLANNED} />);
    // The whole page is empty: no page header, and the title of the empty state is the only heading.
    expect(screen.getAllByRole('heading').map((heading) => [heading.tagName, heading.textContent])).toEqual([
      ['H2', 'Test ist noch nicht verfügbar'],
    ]);
    expect(screen.queryAllByRole('button')).toEqual([]);
    expect(screen.queryAllByRole('link')).toEqual([]);
  });

  it('has the action "Jahresbericht öffnen" when the report has the values (ST-2)', () => {
    // No planned page has a tab of the report since ticket #207. The action stays for a later page.
    renderWithEui(<PlannedPage name="Test" page={{ sentences: [['Satz eins.'], ['Satz zwei.']], reportHash: '#bericht/prognose' }} />);
    const links = screen.getAllByRole('link');
    // BU-4, S-9: one primary action.
    expect(links.map((link) => link.textContent)).toEqual(['Jahresbericht öffnen']);
    expect(links[0]).toHaveAttribute('href', '#bericht/prognose');
    expect(links[0].className).toMatch(/euiButton/);
  });

  it('follows the rules of the language standard in each text (CR-3, L-9, L-11, L-22, V-1)', () => {
    for (const [hash, page] of [...Object.entries(plannedPages), ['test entry', TEST_PLANNED] as const]) {
      expect(page.sentences, hash).toHaveLength(2);
      for (const sentence of page.sentences) {
        const text = sentenceText(sentence);
        expect(text, hash).not.toMatch(/später|Claude|einfach|bitte|!/i);
        expect(text, hash).toMatch(/^[A-ZÄÖÜ].*\.$/);
        // One sentence: the only period is the last character.
        expect(text.indexOf('.'), hash).toBe(text.length - 1);
        expect(text, hash).not.toMatch(/\b(Sie|Ihr|Ihre|Ihren|Ihrem)\b/);
        for (const part of sentence) {
          if (typeof part === 'string') {
            // A slash command is a part of its own, and it is not the end of the sentence.
            expect(part, hash).not.toMatch(/\/[a-z]+:/);
          } else {
            expect(part.command, hash).toMatch(/^\/beancount:[a-z]+$/);
            expect(sentence.indexOf(part), hash).toBeLessThan(sentence.length - 1);
          }
        }
      }
      expect(page.sentences[1].join(''), hash).toMatch(/^Bis dahin /);
    }
  });
});

describe('App "Haushaltsbuch": user menu (spec #131, Q6)', () => {
  it('opens the page "Allgemein" from "Einstellungen öffnen" and closes the popover', async () => {
    renderApp('#bericht/ausgaben');
    const user = userEvent.setup();
    await user.click(within(banner()).getByRole('button', { name: 'Benutzermenü öffnen' }));
    const popover = await screen.findByRole('dialog', { name: 'Benutzermenü' });
    // The name of the user of the demo book (spec #136, R3).
    expect(await within(popover).findByText('Alex')).toBeInTheDocument();
    const settings = within(popover).getByRole('menuitem', { name: 'Einstellungen öffnen' });
    expect(settings).toHaveAttribute('href', '#einstellungen/allgemein');
    await user.click(settings);
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    // jsdom does not follow the link of a click. The test goes to the address of the link.
    await goTo(settings.getAttribute('href')!);
    expect(currentLinks()).toEqual(['Allgemein']);
    expect(screen.getByRole('heading', { name: 'Allgemein', level: 1 })).toBeInTheDocument();
  });
});
