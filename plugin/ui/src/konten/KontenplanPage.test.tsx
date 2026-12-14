import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { EuiPageTemplate } from '@elastic/eui';
import { demoHousehold } from '../demo/haushalt';
import { formatAmount, MINUS, NBSP } from '../format';
import { BookDataProvider } from '../data/BookData';
import { isAccountOrBelow } from '../report/entries';
import type { ReportData } from '../report/types';
import { reportSource } from '../test/fakeSource';
import { renderWithEui } from '../test/renderWithEui';
import { accountTree, countRows, findNode, shownTree } from './accountTree';
import { KONTENPLAN_HASH, KontenplanPage, countText, explanationText, kontenplanHash, selectedIdOf } from './KontenplanPage';

const demo = demoHousehold();
const demoData = (): ReportData => ({ books: [demoHousehold()], isDemo: true });
const demoTree = accountTree({ accounts: demo.accounts, entries: demo.entries, categories: demo.categories, today: demo.today });

// EUI adds hidden marks for a copy of the table ("↦" after a cell, "↵" after a row).
const textOf = (element: Element) => (element.textContent ?? '').replace(/[↦↵]/g, '');
const tree = () => screen.getByRole('treegrid', { name: 'Kontenplan' });
const treeRow = (name: string) =>
  within(tree()).getByRole('rowheader', { name: new RegExp(`^(Vermögen|Schulden|Einnahmen|Ausgaben)? ?${name}( Geschlossen)?$`) }).closest('tr')!;
/** The table of the entries: the table that is not the tree. */
const entryTable = () => [...document.querySelectorAll('table')].find((table) => table.getAttribute('role') !== 'treegrid')!;
const entryRows = () => [...entryTable().querySelectorAll('tbody tr')].filter((row) => row.querySelectorAll('td').length > 1);
const selectedAmount = () => document.querySelector('[data-test-subj="kontenplanAmount"]')?.textContent;
const amountsOf = () => entryRows().map((row) => textOf([...row.querySelectorAll('td')].at(-1)!));

/** The page follows the hash, as inside the app. */
function Routed() {
  const hash = window.location.hash;
  const subPath = hash.startsWith(`${KONTENPLAN_HASH}/`) ? hash.slice(KONTENPLAN_HASH.length + 1) : hash.slice(KONTENPLAN_HASH.length) || undefined;
  return <KontenplanPage subPath={subPath} />;
}

async function renderPage(hash = KONTENPLAN_HASH, data: ReportData | 'pending' = demoData()) {
  window.location.hash = hash;
  const source = reportSource(data);
  const ui = () => (
    <BookDataProvider source={source}>
      <EuiPageTemplate>
        <Routed />
      </EuiPageTemplate>
    </BookDataProvider>
  );
  const view = renderWithEui(ui());
  // The page follows a change of the hash, as App does.
  const onHashChange = () => view.rerender(ui());
  window.addEventListener('hashchange', onHashChange);
  removeListener = () => window.removeEventListener('hashchange', onHashChange);
  if (data !== 'pending') await waitFor(() => expect(screen.queryByRole('progressbar')).not.toBeInTheDocument());
  return view;
}

const goTo = async (hash: string) => {
  window.location.hash = hash;
  window.dispatchEvent(new HashChangeEvent('hashchange'));
  await waitFor(() => expect(window.location.hash).toBe(hash));
};

let removeListener = () => {};

beforeEach(() => {
  window.localStorage.clear();
});

afterEach(() => {
  removeListener();
  removeListener = () => {};
});

describe('KontenplanPage helpers', () => {
  it('keeps the account readable in the hash and reads it back', () => {
    expect(kontenplanHash('Assets:Bank:Giro')).toBe('#konten/kontenplan/Assets:Bank:Giro');
    expect(kontenplanHash()).toBe('#konten/kontenplan');
    expect(selectedIdOf('Assets:Bank:Giro?q=miete')).toBe('Assets:Bank:Giro');
    expect(selectedIdOf('Assets%3ABank%3AGiro')).toBe('Assets:Bank:Giro');
    expect(selectedIdOf('?q=miete')).toBeUndefined();
    expect(selectedIdOf('100%')).toBe('100%');
  });

  it('writes the count line and the text under the tree (TB-2, F-11)', () => {
    expect(countText(15)).toBe('15 Konten und Kategorien');
    expect(countText(1)).toBe('1 Konto oder Kategorie');
    expect(explanationText('2026-12-07')).toBe('Ein Konto zeigt den Saldo am 7. Dezember 2026. Eine Kategorie zeigt die Summe vom 1. Jänner bis 7. Dezember 2026.');
  });
});

describe('Page "Kontenplan" (#konten/kontenplan)', { timeout: 30000 }, () => {
  it('shows the tree with the two groups, the sum of "Konten", no sum of "Kategorien", and "Alle Konten" above the entries', async () => {
    await renderPage();
    expect(screen.getByRole('heading', { name: 'Kontenplan', level: 1 })).toBeInTheDocument();
    expect(screen.getByText('Alle Konten und Kategorien des Haushaltsbuchs mit ihrem Saldo.')).toBeInTheDocument();
    expect(screen.getByText('Testbuch')).toBeInTheDocument();
    const konten = textOf(treeRow('Konten'));
    expect(konten).toContain(formatAmount(findNode(demoTree, 'Konten')!.amount!));
    expect(konten).toContain(`12${NBSP}FONDS`);
    expect(textOf(treeRow('Kategorien').querySelector('td')!)).toBe('');
    expect(textOf(treeRow('Ausgaben'))).toContain(formatAmount(findNode(demoTree, 'Expenses')!.amount!));
    expect(screen.getByText(countText(countRows(shownTree(demoTree, false))))).toBeInTheDocument();
    expect(screen.getByText(explanationText(demo.today))).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Alle Konten', level: 2 })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Alle Konten anzeigen' })).toBeNull();
    // Equity is hidden (Q2).
    expect(screen.queryByText(/Equity/)).toBeNull();
  });

  it('selects an account with a click: the hash, `aria-current`, its entries and "Saldo: …"', async () => {
    const user = userEvent.setup();
    await renderPage();
    await user.click(within(treeRow('Giro')).getByRole('link', { name: 'Giro' }));
    expect(window.location.hash).toBe('#konten/kontenplan/Assets:Bank:Giro');
    await goTo('#konten/kontenplan/Assets:Bank:Giro');
    expect(await screen.findByRole('heading', { name: 'Giro', level: 2 })).toBeInTheDocument();
    expect(treeRow('Giro')).toHaveAttribute('aria-current', 'true');
    const giro = demo.accounts.find((account) => account.account === 'Assets:Bank:Giro')!;
    expect(selectedAmount()).toBe(`Saldo: ${formatAmount(giro.balance!)}`);
    expect(screen.getByRole('link', { name: 'Alle Konten anzeigen' })).toHaveAttribute('href', KONTENPLAN_HASH);
    const own = demo.entries.filter((entry) => entry.type !== 'open' && entry.type !== 'close' && entry.postings.some((posting) => posting.account === 'Assets:Bank:Giro'));
    expect(screen.getByText(new RegExp(`von ${own.length.toLocaleString('de-DE')} Einträgen$`))).toBeInTheDocument();
    // F-3: an outflow of the account has "−", an inflow has no sign.
    const amounts = amountsOf().filter((text) => text !== '');
    expect(amounts.some((text) => text.startsWith(MINUS))).toBe(true);
    expect(amounts.some((text) => !text.startsWith(MINUS))).toBe(true);
  });

  it('shows the entries of each account below a selected parent', async () => {
    await renderPage('#konten/kontenplan/Expenses:Wohnen');
    expect(await screen.findByRole('heading', { name: 'Wohnen', level: 2 })).toBeInTheDocument();
    const below = demo.entries.filter(
      (entry) => entry.type !== 'open' && entry.type !== 'close' && entry.postings.some((posting) => isAccountOrBelow(posting.account, 'Expenses:Wohnen')),
    );
    const rent = below.filter((entry) => entry.postings.some((posting) => posting.account === 'Expenses:Wohnen:Miete'));
    expect(below.length).toBeGreaterThan(rent.length);
    expect(screen.getByText(new RegExp(`von ${below.length.toLocaleString('de-DE')} Einträgen$`))).toBeInTheDocument();
  });

  it('shows positive amounts and "Summe: …" for a category of expenses (F-3)', async () => {
    await renderPage('#konten/kontenplan/Expenses:Lebensmittel');
    expect(await screen.findByRole('heading', { name: 'Lebensmittel', level: 2 })).toBeInTheDocument();
    expect(selectedAmount()).toBe(`Summe: ${formatAmount(findNode(demoTree, 'Expenses:Lebensmittel')!.amount!)}`);
    const amounts = amountsOf().filter((text) => text !== '');
    expect(amounts.length).toBeGreaterThan(0);
    expect(amounts.every((text) => !text.startsWith(MINUS))).toBe(true);
  });

  it('shows no sum for the group "Kategorien"', async () => {
    await renderPage('#konten/kontenplan/Kategorien');
    expect(await screen.findByRole('heading', { name: 'Kategorien', level: 2 })).toBeInTheDocument();
    expect(selectedAmount()).toBeUndefined();
  });

  it('shows a closed account without a balance only with the filter, with the badge "Geschlossen" (Q10)', async () => {
    const user = userEvent.setup();
    await renderPage();
    expect(within(tree()).queryByText('Sparbuch')).toBeNull();
    const filter = screen.getByRole('switch', { name: 'Geschlossene Konten anzeigen' });
    expect(filter).toHaveAttribute('aria-checked', 'false');
    await user.click(filter);
    expect(within(treeRow('Sparbuch')).getByText('Geschlossen')).toBeInTheDocument();
    await user.click(filter);
    expect(within(tree()).queryByText('Sparbuch')).toBeNull();
  });

  it('shows a closed account that the hash selects', async () => {
    await renderPage('#konten/kontenplan/Assets:Bank:Sparbuch');
    expect(await screen.findByRole('heading', { name: 'Sparbuch', level: 2 })).toBeInTheDocument();
    expect(treeRow('Sparbuch')).toHaveAttribute('aria-current', 'true');
  });

  it('shows "Seite nicht gefunden" with one action for an unknown account (PG-15)', async () => {
    await renderPage('#konten/kontenplan/unknown');
    expect(screen.getByRole('heading', { name: 'Seite nicht gefunden', level: 2 })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Kontenplan öffnen' })).toHaveAttribute('href', KONTENPLAN_HASH);
  });

  it('shows the empty state with /beancount:init for a book without accounts (ST-2, L-22)', async () => {
    await renderPage(KONTENPLAN_HASH, { books: [{ ...demoHousehold(), accounts: [] }], isDemo: false });
    expect(screen.getByRole('heading', { name: 'Noch keine Konten', level: 2 })).toBeInTheDocument();
    const command = screen.getByText('/beancount:init');
    expect(command.closest('code')).not.toBeNull();
    expect(command.closest('p')!.textContent).toBe('Ein Konto legst du im Chat mit /beancount:init an.');
    expect(screen.queryByRole('treegrid')).toBeNull();
  });

  it('shows the empty state of the entries for an account without entries', async () => {
    const book = demoHousehold();
    const empty = { ...book, accounts: [...book.accounts, { account: 'Assets:Bargeld', type: 'assets' as const, open: '2026-01-01', close: null, balance: 0, units: [] }] };
    await renderPage('#konten/kontenplan/Assets:Bargeld', { books: [empty], isDemo: true });
    expect(await screen.findByRole('heading', { name: 'Bargeld', level: 2 })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Noch keine Einträge' })).toBeInTheDocument();
    expect(screen.getByText(/im Chat/)).toBeInTheDocument();
  });

  it('shows "Keine Einträge gefunden" when the search finds no entry', async () => {
    await renderPage('#konten/kontenplan/Assets:Bank:Giro?q=xyzxyz');
    expect(await screen.findByRole('heading', { name: 'Keine Einträge gefunden' })).toBeInTheDocument();
  });

  it('opens an entry in the details', async () => {
    await renderPage('#konten/kontenplan/Assets:Bank:Giro');
    const [first] = entryRows();
    fireEvent.click(first.querySelector('a, button')!);
    await waitFor(() => expect(document.querySelector('.euiFlyout')).not.toBeNull());
  });

  it('shows the tree above the entries below the breakpoint `l`, and next to them from `l` (Q15, PG-6)', async () => {
    const treeBeforeEntries = () =>
      Boolean(tree().compareDocumentPosition(entryTable()) & Node.DOCUMENT_POSITION_FOLLOWING);
    const direction = () => tree().closest('.euiFlexItem')!.parentElement!.className;
    window.innerWidth = 420;
    try {
      const view = await renderPage();
      expect(treeBeforeEntries()).toBe(true);
      expect(direction()).toMatch(/column/);
      view.unmount();
    } finally {
      window.innerWidth = 1024;
    }
    await renderPage();
    expect(direction()).toMatch(/row/);
    expect(direction()).not.toMatch(/column/);
  });

  it('tells how to show the closed accounts when the book has only closed accounts (ST-1)', async () => {
    const book = demoHousehold();
    const closed = { ...book, accounts: [{ account: 'Assets:Alt', type: 'assets' as const, open: '2025-01-01', close: '2025-12-31', balance: 0, units: [] }] };
    await renderPage(KONTENPLAN_HASH, { books: [closed], isDemo: true });
    expect(screen.getByRole('heading', { name: 'Keine offenen Konten' })).toBeInTheDocument();
    expect(screen.getByText('Schalte „Geschlossene Konten anzeigen“ ein. Dann siehst du die geschlossenen Konten.')).toBeInTheDocument();
  });

  it('shows a skeleton with a label for the tree and for the entries while the data load (ST-4)', async () => {
    await renderPage(KONTENPLAN_HASH, 'pending');
    expect(screen.getByRole('heading', { name: 'Kontenplan', level: 1 })).toBeInTheDocument();
    expect(screen.getByLabelText('Konten werden geladen')).toBeInTheDocument();
    expect(screen.getByLabelText('Einträge werden geladen')).toBeInTheDocument();
  });
});
