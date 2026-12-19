import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { demoRules } from '../data/demoSource';
import { FakeSource, ruleList, setTabVisible } from '../test/fakeSource';
import { renderWithEui } from '../test/renderWithEui';
import { stubChartSize } from '../test/chartSize';
import { App } from './App';
import { CONNECTION_LOST_TEXT, CONNECTION_LOST_TITLE } from './ConnectionBanner';
import { ERROR_STATES, commandTextString } from './PageState';
import { expectCommandText } from '../test/commandText';

stubChartSize();

function renderApp(source: FakeSource, hash = '#regeln') {
  window.location.hash = hash;
  const onNewBuild = vi.fn();
  renderWithEui(<App source={source} onNewBuild={onNewBuild} />);
  return { onNewBuild };
}

/** The app calls bookVersion again: the same as the next call after 5 seconds. */
async function poll() {
  await act(async () => {
    document.dispatchEvent(new Event('visibilitychange'));
  });
}

function goTo(hash: string) {
  act(() => {
    window.location.hash = hash;
    window.dispatchEvent(new HashChangeEvent('hashchange'));
  });
}

const pageHeader = () => screen.queryByRole('heading', { name: 'Regeln', level: 1 });
const banner = () => screen.queryByText(CONNECTION_LOST_TITLE);
const patterns = () =>
  screen
    .getAllByRole('row')
    .slice(1)
    .map((row) => within(row).getAllByRole('cell')[1].textContent?.replace(/^Muster|[↦↵]/g, ''));
const places = () =>
  screen
    .getAllByRole('row')
    .slice(1)
    .map((row) => within(row).getAllByRole('cell')[0].textContent?.replace(/^Reihenfolge|[↦↵]/g, ''));
const search = () => screen.getByRole('searchbox', { name: 'Regeln durchsuchen' });

beforeEach(() => {
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
});

afterEach(() => {
  cleanup();
  setTabVisible(true);
  vi.restoreAllMocks();
});

describe('page "Regeln" with the rules of the book (spec #71)', () => {
  it('shows 3 rows for a book with 2 rules and 1 skipped rule; the skipped rule has the status "Fehler" with a tooltip', async () => {
    const source = new FakeSource();
    source.rulesAnswer = ruleList(['BILLA', 'HOFER'], [
      { where: 'rules.beancount:9', kind: 'payee', pattern: 'PARKGARAGE', account: 'Expenses:Auto:Parken', reason: 'account_not_open' },
    ]);
    renderApp(source);
    expect(await screen.findByText('1–3 von 3 Regeln')).toBeInTheDocument();
    expect(patterns()).toEqual(['BILLA', 'HOFER', 'PARKGARAGE']);
    expect(screen.getAllByText('Aktiv')).toHaveLength(2);
    expect(screen.getAllByText('Empfänger')).toHaveLength(3);
    // The status "Fehler": a text, and a tooltip on an element that the keyboard reaches.
    const status = screen.getByText('Fehler').closest('[tabindex="0"]') as HTMLElement;
    expect(status).toBeInTheDocument();
    expect(screen.getAllByText('Aktiv')[0].closest('[tabindex="0"]')).toBeNull();
    fireEvent.mouseOver(status);
    expect(await screen.findByText('Die Kategorie gibt es im Buch nicht. Ändere die Regel im Chat.')).toBeInTheDocument();
    // A skipped rule is a row, not a callout (review R6).
    expect(screen.queryByText(/Regel hat einen Fehler/)).not.toBeInTheDocument();
  });

  it('opens in the order of the book; the skipped rules stand at the end in each direction (spec #136 R4, F1)', async () => {
    const source = new FakeSource();
    source.rulesAnswer = demoRules();
    renderApp(source);
    expect(await screen.findByText('1–13 von 13 Regeln')).toBeInTheDocument();
    const ordered = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11'];
    expect(places()).toEqual([...ordered, '', '']);
    expect(patterns().slice(0, 2)).toEqual(['ONLINEKAUF.*BUCHHANDLUNG', 'ONLINEKAUF.*KINO']);
    expect(patterns().slice(11)).toEqual(['PARKGARAGE', 'FITNESS(']);
    // The second click on the sorted column sorts in the other direction.
    fireEvent.click(screen.getByRole('button', { name: /Reihenfolge/ }));
    await waitFor(() => expect(places()).toEqual([...ordered.reverse(), '', '']));
    // The help text of the column (H-4).
    fireEvent.mouseOver(screen.getByRole('button', { name: /Reihenfolge/ }));
    expect(await screen.findByText(/Die erste Regel, die passt, gilt\./)).toBeInTheDocument();
  });

  it('finds a rule with the search muster:supermarkt', async () => {
    const source = new FakeSource();
    source.rulesAnswer = demoRules();
    renderApp(source);
    await screen.findByText('1–13 von 13 Regeln');
    fireEvent.change(search(), { target: { value: 'muster:supermarkt' } });
    await waitFor(() => expect(patterns()).toEqual(['SUPERMARKT|BÄCKEREI']));
    expect(places()).toEqual(['6']);
  });

  it('shows the short name of the account and the full account in a tooltip (F-12)', async () => {
    renderApp(new FakeSource());
    await screen.findByText('1–2 von 2 Regeln');
    const cell = screen.getAllByText('Lebensmittel')[0];
    expect(screen.queryByText('Expenses:Lebensmittel')).not.toBeInTheDocument();
    fireEvent.mouseOver(cell.closest('[tabindex="0"]') as HTMLElement);
    expect(await screen.findByText('Expenses:Lebensmittel')).toBeInTheDocument();
  });

  it('has no header action and no row action (Q7)', async () => {
    renderApp(new FakeSource());
    await screen.findByText('1–2 von 2 Regeln');
    expect(screen.queryByRole('button', { name: /Regel anlegen|Regel löschen|Regel duplizieren/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
  });

  it('shows a skeleton for the first load, with the page header (ST-4)', async () => {
    const source = new FakeSource();
    // The answer of the source waits until the test gives it.
    let finish: (list: ReturnType<typeof ruleList>) => void = () => undefined;
    const answer = new Promise<ReturnType<typeof ruleList>>((resolve) => (finish = resolve));
    source.rules = () => answer;
    renderApp(source);
    expect(pageHeader()).toBeInTheDocument();
    expect(screen.getByRole('progressbar', { name: 'Regeln werden geladen' })).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
    await act(async () => finish(ruleList(['BILLA'])));
    expect(await screen.findByText('1 von 1 Regel')).toBeInTheDocument();
    expect(screen.queryByRole('progressbar', { name: 'Regeln werden geladen' })).not.toBeInTheDocument();
  });

  it.each(['noAnswer', 'refused', 'tool'] as const)(
    'shows the error state of the kind "%s" under the page header when the first load fails (E-15)',
    async (kind) => {
      const source = new FakeSource();
      source.rulesAnswer = kind;
      renderApp(source);
      const text = ERROR_STATES[kind];
      expect(await screen.findByRole('heading', { name: text.title, level: 2 })).toBeInTheDocument();
      expectCommandText(text.body);
      expect(pageHeader()).toBeInTheDocument();
      expect(screen.getByText('Regeln ordnen neue Buchungen einer Kategorie zu.')).toBeInTheDocument();
      expect(screen.queryByRole('table')).not.toBeInTheDocument();
      expect(banner()).not.toBeInTheDocument();
      // Only an error of the tool has a button. The message of the tool is not on the page.
      expect(screen.queryAllByRole('button', { name: 'Seite neu laden' })).toHaveLength(kind === 'tool' ? 1 : 0);
      expect(screen.queryByText(/fake source/)).not.toBeInTheDocument();
    },
  );

  it('has the texts of the three kinds of error (plan of spec #71, section 4)', () => {
    expect(ERROR_STATES.noAnswer.title).toBe('Die Seite erreicht das Buch nicht');
    expect(commandTextString(ERROR_STATES.noAnswer.body)).toBe(
      'Die Claude-App ist geschlossen, oder sie hat das Plugin neu gestartet. Öffne die Seite im Chat mit /beancount:report neu.',
    );
    expect(ERROR_STATES.refused.title).toBe('Diese Seite hat keinen Zugang mehr zum Buch');
    expect(commandTextString(ERROR_STATES.refused.body)).toBe('Öffne die Seite im Chat mit /beancount:report neu.');
    expect(ERROR_STATES.tool.title).toBe('Die Seite kann das Buch nicht lesen');
    expect(commandTextString(ERROR_STATES.tool.body)).toBe('Prüfe das Buch im Chat mit /beancount:status.');
    expect(commandTextString(CONNECTION_LOST_TEXT)).toBe(
      'Die Seite zeigt den letzten Stand. Die Claude-App ist geschlossen, oder sie hat das Plugin neu gestartet. Öffne die Seite im Chat mit /beancount:report neu.',
    );
  });

  it('shows the error state when the first call of bookVersion gets no answer', async () => {
    const source = new FakeSource();
    source.version = 'noAnswer';
    renderApp(source);
    expect(await screen.findByRole('heading', { name: ERROR_STATES.noAnswer.title })).toBeInTheDocument();
    expect(pageHeader()).toBeInTheDocument();
    expect(banner()).not.toBeInTheDocument();
  });

  it('shows the new rows after a change of the version, without a skeleton and a toast, and keeps the search and the sort (HS-10, ST-7)', async () => {
    const source = new FakeSource();
    renderApp(source);
    await screen.findByText('1–2 von 2 Regeln');
    // Sort by "Muster", Z first: the first click sorts A first, the second Z first.
    fireEvent.click(within(screen.getByRole('main')).getByRole('button', { name: /Muster/ }));
    await waitFor(() => expect(patterns()).toEqual(['BILLA', 'HOFER']));
    fireEvent.click(within(screen.getByRole('main')).getByRole('button', { name: /Muster/ }));
    await waitFor(() => expect(patterns()).toEqual(['HOFER', 'BILLA']));
    fireEvent.change(search(), { target: { value: 'bi' } });
    await waitFor(() => expect(patterns()).toEqual(['BILLA']));

    let finish: (list: ReturnType<typeof ruleList>) => void = () => undefined;
    source.rules = () => new Promise((resolve) => (finish = resolve));
    source.setVersion('v2');
    await poll();
    // The new data loads: the old row stays, and no skeleton shows.
    expect(patterns()).toEqual(['BILLA']);
    expect(screen.queryByRole('progressbar', { name: 'Regeln werden geladen' })).not.toBeInTheDocument();
    await act(async () => finish(ruleList(['BILLA', 'HOFER', 'BIPA'])));
    // The search and the sort stay: Z first.
    await waitFor(() => expect(patterns()).toEqual(['BIPA', 'BILLA']));
    expect(search()).toHaveValue('bi');
    expect(document.querySelector('.euiToast')).toBeNull();
    expect(banner()).not.toBeInTheDocument();
  });

  it('shows the error banner above the page header and keeps the old rows when bookVersion gets no answer (E-16)', async () => {
    const source = new FakeSource();
    renderApp(source);
    await screen.findByText('1–2 von 2 Regeln');
    source.version = 'noAnswer';
    await poll();
    const title = await screen.findByText(CONNECTION_LOST_TITLE);
    expectCommandText(CONNECTION_LOST_TEXT);
    expect(patterns()).toEqual(['BILLA', 'HOFER']);
    // The banner is before the page header in the page.
    expect(title.compareDocumentPosition(pageHeader()!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.queryByRole('heading', { name: ERROR_STATES.noAnswer.title })).not.toBeInTheDocument();
    // The banner has no button: the action is in the chat (ST-2).
    expect(within(title.closest('.euiCallOut') as HTMLElement).queryByRole('button')).toBeNull();
  });

  it('shows the data and the banner on a page with data, also after the end user left the page and came back (review R4)', async () => {
    const source = new FakeSource();
    renderApp(source);
    await screen.findByText('1–2 von 2 Regeln');
    source.version = 'noAnswer';
    source.rulesAnswer = 'noAnswer';
    await poll();
    await screen.findByText(CONNECTION_LOST_TITLE);
    goTo('#konten/journal');
    expect(screen.getByRole('heading', { name: 'Journal', level: 1 })).toBeInTheDocument();
    goTo('#regeln');
    expect(await screen.findByText('1–2 von 2 Regeln')).toBeInTheDocument();
    expect(banner()).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: ERROR_STATES.noAnswer.title })).not.toBeInTheDocument();
  });

  it('shows the error state and no banner on a page without data after a lost connection', async () => {
    const source = new FakeSource();
    renderApp(source, '#konten/journal');
    await waitFor(() => expect(source.calls.bookVersion).toBe(1));
    source.version = 'noAnswer';
    source.rulesAnswer = 'noAnswer';
    await poll();
    goTo('#regeln');
    expect(await screen.findByRole('heading', { name: ERROR_STATES.noAnswer.title })).toBeInTheDocument();
    expect(pageHeader()).toBeInTheDocument();
    expect(banner()).not.toBeInTheDocument();
    expect(source.calls.rules).toBe(0);
  });

  it('loads the page again for a different build', async () => {
    const source = new FakeSource();
    const { onNewBuild } = renderApp(source);
    await screen.findByText('1–2 von 2 Regeln');
    await poll();
    expect(onNewBuild).not.toHaveBeenCalled();
    source.setVersion('v1', 'b2');
    await poll();
    expect(onNewBuild).toHaveBeenCalledTimes(1);
  });

  it('shows the empty state "Noch kein Buch" without a button when the book directory has no book (ST-2)', async () => {
    const source = new FakeSource();
    source.version = { has_book: false, version: '', build: 'b1' };
    renderApp(source);
    const title = await screen.findByRole('heading', { name: 'Noch kein Buch', level: 2 });
    // The words stay; the command is in code format (L-22).
    expectCommandText({ before: 'Lege ein Buch im Chat mit ', command: '/beancount:onboarding', after: ' an.' });
    expect(pageHeader()).toBeInTheDocument();
    expect(within(title.closest('.euiEmptyPrompt') as HTMLElement).queryByRole('button')).toBeNull();
    expect(source.calls.rules).toBe(0);
  });

  it('shows only the empty state "Noch keine Regeln" in the center of the page, without the page header and without a button (ST-1 to ST-3, spec #136 R9)', async () => {
    const source = new FakeSource();
    source.rulesAnswer = ruleList([]);
    renderApp(source);
    const title = await screen.findByRole('heading', { name: 'Noch keine Regeln', level: 2 });
    const prompt = title.closest('.euiEmptyPrompt') as HTMLElement;
    expect(within(prompt).getByText('Lege eine Regel im Chat an, zum Beispiel: „Buche Supermarkt immer auf Lebensmittel.“')).toBeInTheDocument();
    expect(within(prompt).queryByRole('button')).toBeNull();
    // A fully empty page has no page header (PG-1, ST-3).
    expect(pageHeader()).toBeNull();
    expect(screen.queryByText(/Regeln ordnen neue Buchungen/)).toBeNull();
    // The section of the page centers its content vertically and horizontally.
    expect(prompt.closest('section')?.className).toMatch(/euiPageSection-grow.*center/);
  });
});
