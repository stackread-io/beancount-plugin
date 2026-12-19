import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { App } from '../app/App';
import { POLL_MS } from '../data/BookData';
import { DEMO_NOT_REACHABLE_ID, DEMO_PROPOSAL_ID, demoDrafts } from '../demo/plan';
import { stubChartSize } from '../test/chartSize';
import { FakeSource, planDraft } from '../test/fakeSource';
import { renderWithEui } from '../test/renderWithEui';
import { stubTextMeasure } from '../test/textMeasure';
import type { DataSource, PlanDraft } from '../data/DataSource';
import { draftHash, draftViewHash, isPlanPath, menuWithDrafts, parseDraftView } from './PlanPages';
import { appMenu } from '../app/menu';

stubChartSize();
stubTextMeasure();

function renderApp(hash: string, source?: DataSource) {
  window.location.hash = hash;
  return renderWithEui(<App source={source} onNewBuild={() => undefined} />);
}

function sourceWith(drafts: PlanDraft[]): FakeSource {
  const source = new FakeSource();
  source.draftsAnswer = { drafts };
  return source;
}

const nav = () => screen.getByRole('navigation', { name: 'Navigation' });
const planLinks = () =>
  within(nav())
    .getAllByRole('link')
    .filter((link) => link.getAttribute('href')?.startsWith('#plan/'))
    .map((link) => [link.textContent, link.getAttribute('href')]);
const currentLinks = () => [...nav().querySelectorAll('[aria-current="page"]')].map((link) => link.textContent);
const main = () => within(screen.getByRole('main'));
const title = (name: string | RegExp) => screen.findByRole('heading', { name, level: 1 });

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('addresses of the section "Plan"', () => {
  it('knows "neu", "aktiv" and "entwurf/<id>", also with a query (PG-15)', () => {
    expect(['neu', 'neu?x=1', 'aktiv', 'aktiv?ansicht=monate', 'entwurf/e1', 'entwurf/e1?x=1'].map(isPlanPath)).toEqual(
      Array(6).fill(true),
    );
    expect([undefined, '', 'xyz', 'aktiv/x', 'entwurf', 'entwurf/', 'entwurf/e1/x', 'neu/x'].map(isPlanPath)).toEqual(
      Array(8).fill(false),
    );
    expect(draftHash('e 1')).toBe('#plan/entwurf/e%201');
  });

  it('puts the links of the drafts between "Neuer Plan" and "Aktiver Plan" (spec #134, Q18)', () => {
    const menu = menuWithDrafts(appMenu, [
      { id: 'a', name: 'Erster' },
      { id: 'b', name: 'Zweiter' },
    ]);
    const plan = menu.groups.find((group) => group.title === 'Plan');
    expect(plan?.links.map((link) => link.hash)).toEqual(['#plan/neu', '#plan/entwurf/a', '#plan/entwurf/b', '#plan/aktiv']);
    expect(menuWithDrafts(appMenu, [])).toBe(appMenu);
  });
});

describe('page "Neuer Plan" (#plan/neu)', () => {
  it('shows the page header with one sentence and the panel "Chat mit Claude", and nothing below it (PG-1, spec #134, Q23)', async () => {
    renderApp('#plan/neu');
    expect(await title('Neuer Plan')).toBeInTheDocument();
    expect(main().getByText('Ein Plan zeigt, wie du ein Ziel erreichst, und ist nach der Freigabe dein Budget.')).toBeInTheDocument();
    expect(main().getAllByRole('heading').map((heading) => [heading.tagName, heading.textContent])).toEqual([
      ['H1', 'Neuer Plan'],
      ['H2', 'Chat mit Claude'],
    ]);
    // One sentence tells what to do (spec #134, Q23).
    expect(main().getByText(/^Beschreib dein Ziel in eigenen Worten: Claude stellt dir Fragen/)).toBeInTheDocument();
    expect(main().queryByRole('table')).toBeNull();
    expect(screen.queryByText('Neuer Plan ist noch nicht verfügbar')).toBeNull();
    await waitFor(() => expect(currentLinks()).toEqual(['Neuer Plan']));
  });

  it('shows "Noch kein Buch" without a book', async () => {
    const source = new FakeSource();
    source.version = { has_book: false, version: '', build: 'b1' };
    source.working = { has_book: false, version: '' };
    renderApp('#plan/neu', source);
    expect(await screen.findByRole('heading', { name: 'Noch kein Buch' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Neuer Plan', level: 1 })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Chat mit Claude' })).toBeNull();
  });
});

describe('side menu with drafts (spec #134, Q18)', () => {
  it('shows the 4 drafts of the demo source between "Neuer Plan" and "Aktiver Plan", and marks the open draft', async () => {
    const drafts = demoDrafts();
    const open = drafts[3];
    renderApp(draftHash(open.id));
    expect(await title(new RegExp(`^${open.name}`))).toBeInTheDocument();
    expect(drafts).toHaveLength(4);
    expect(planLinks()).toEqual([
      ['Neuer Plan', '#plan/neu'],
      ...drafts.map((draft) => [draft.name, draftHash(draft.id)]),
      ['Aktiver Plan', '#plan/aktiv'],
    ]);
    expect(currentLinks()).toEqual([open.name]);
  });

  it('shows the links of the drafts on each page of the app', async () => {
    renderApp('#regeln', sourceWith([planDraft()]));
    expect(await within(nav()).findByRole('link', { name: 'Schuldenfrei in 2 Jahren' })).toHaveAttribute('href', '#plan/entwurf/e1');
    expect(currentLinks()).toEqual(['Regeln']);
  });

  it('adds the link of a new draft after a change of the working state, without a reload (HS-10)', async () => {
    vi.useFakeTimers();
    const source = sourceWith([planDraft()]);
    renderApp('#plan/neu', source);
    await act(async () => vi.advanceTimersByTimeAsync(0));
    expect(planLinks()).toHaveLength(3);
    source.setDrafts([planDraft(), planDraft({ id: 'e2', name: 'Urlaub' })], 'w2');
    await act(async () => vi.advanceTimersByTimeAsync(POLL_MS));
    expect(planLinks().map(([label]) => label)).toEqual(['Neuer Plan', 'Schuldenfrei in 2 Jahren', 'Urlaub', 'Aktiver Plan']);
  });
});

describe('page of a draft (#plan/entwurf/<id>)', () => {
  it('shows the name, the badge of the state and one sentence in the page header (PG-1, PG-11)', async () => {
    renderApp('#plan/entwurf/e1', sourceWith([planDraft()]));
    const heading = await title(/^Schuldenfrei in 2 Jahren/);
    expect(within(heading).getByText('Wartet auf Claude').closest('.euiBadge')).not.toBeNull();
    expect(main().getByText('Dieser Entwurf ändert dein Budget erst nach der Freigabe.')).toBeInTheDocument();
    expect(document.querySelector('.euiBreadcrumbs')).toBeNull();
  });

  it.each([
    // The fake source has no task for the draft: the page offers the field for a message.
    ['wartet', 'Wartet auf Claude', 'hat noch nicht geantwortet', 'Nachricht an Claude'],
    ['rechnet', 'Claude antwortet', 'antwortet…', 'Nächster Schritt'],
    ['frage', 'Claude fragt', null, 'Antwort an Claude'],
    ['vorschlag', 'Vorschlag liegt vor', null, 'Nachricht an Claude'],
  ] as const)('shows the state "%s" as the badge "%s" and as a text in the chat (CR-4)', async (state, label, inChat, inputLabel) => {
    renderApp('#plan/entwurf/e1', sourceWith([planDraft({ state })]));
    const heading = await title(/^Schuldenfrei in 2 Jahren/);
    expect(within(heading).getByText(label)).toBeInTheDocument();
    const log = screen.getByRole('log', { name: 'Chat zum Entwurf Schuldenfrei in 2 Jahren' });
    const items = [...log.querySelectorAll('.euiComment')];
    if (inChat) expect(items.at(-1)?.querySelector('.euiCommentEvent__headerEvent')).toHaveTextContent(inChat);
    else expect(items).toHaveLength(1);
    expect(log.querySelectorAll('.euiLoadingSpinner')).toHaveLength(state === 'rechnet' ? 1 : 0);
    // In the state "wartet" the input comes after the tasks for Claude load: wait for it.
    expect(await screen.findByRole('group', { name: inputLabel }, { timeout: 10_000 })).toBeInTheDocument();
  });

  it('shows the 6 messages of the demo draft in a list that scrolls inside its panel and shows its end', async () => {
    vi.spyOn(HTMLElement.prototype, 'scrollHeight', 'get').mockReturnValue(1200);
    const draft = demoDrafts().find((item) => item.messages.length === 6)!;
    renderApp(draftHash(draft.id));
    await title(new RegExp(`^${draft.name}`));
    const log = screen.getByRole('log', { name: `Chat zum Entwurf ${draft.name}` });
    const items = [...log.querySelectorAll('.euiComment')];
    expect(items).toHaveLength(6);
    expect(items.map((item) => item.querySelector('.euiCommentEvent__headerUsername')?.textContent)).toEqual([
      'Du', 'Claude', 'Du', 'Claude', 'Du', 'Claude',
    ]);
    // The last message is a question with 3 numbered answers (V-16).
    expect([...items[5].querySelectorAll('ol > li')].map((item) => item.textContent)).toEqual(draft.messages[5].answers);
    expect(log.className).toContain('eui-yScroll');
    expect(log).toHaveAttribute('tabindex', '0');
    expect(log.scrollTop).toBe(1200);
  });

  it('shows the empty state "Noch kein Vorschlag" below the chat of a draft without a proposal (ST-1)', async () => {
    renderApp('#plan/entwurf/e1', sourceWith([planDraft()]));
    await title(/^Schuldenfrei/);
    const empty = screen.getByRole('heading', { name: 'Noch kein Vorschlag', level: 2 });
    const chat = screen.getByRole('heading', { name: 'Chat mit Claude', level: 2 });
    expect(chat.compareDocumentPosition(empty) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(main().getByText('Der Vorschlag mit Diagramm und Tabellen erscheint hier, sobald Claude gerechnet hat.')).toBeInTheDocument();
  });

  it('shows the new message and the new state after a change of the working state (HS-10)', async () => {
    vi.useFakeTimers();
    const first = planDraft();
    const source = sourceWith([first]);
    renderApp('#plan/entwurf/e1', source);
    await act(async () => vi.advanceTimersByTimeAsync(0));
    expect(screen.getByText('Wartet auf Claude')).toBeInTheDocument();
    const question = { author: 'claude' as const, time: new Date(2026, 11, 13, 10, 5).toISOString(), text: 'Welche Schulden meinst du?', answers: ['Alle (empfohlen)', 'Nur den Kredit'] };
    source.setDrafts([{ ...first, state: 'frage', messages: [...first.messages, question] }], 'w2');
    await act(async () => vi.advanceTimersByTimeAsync(POLL_MS));
    expect(screen.getByText('Claude fragt')).toBeInTheDocument();
    expect(screen.getByText('Welche Schulden meinst du?')).toBeInTheDocument();
    expect(screen.queryByText('Wartet auf Claude')).toBeNull();
  });

  it('shows "Entwurf nicht gefunden" with the action "Plan erstellen" for an address without a draft (PG-15)', async () => {
    renderApp('#plan/entwurf/gibt-es-nicht', sourceWith([planDraft()]));
    expect(await screen.findByRole('heading', { name: 'Entwurf nicht gefunden', level: 2 })).toBeInTheDocument();
    expect(main().getAllByRole('heading')).toHaveLength(1);
    const action = main().getByRole('link', { name: 'Plan erstellen' });
    expect(action).toHaveAttribute('href', '#plan/neu');
    expect(action.className).toMatch(/euiButton/);
    expect(currentLinks()).toEqual([]);
    expect(screen.queryByText('Seite nicht gefunden')).toBeNull();
  });

  it('shows "Seite nicht gefunden" for another address of the section', async () => {
    renderApp('#plan/xyz');
    expect(await screen.findByRole('heading', { name: 'Seite nicht gefunden' })).toBeInTheDocument();
  });

  it('shows the error state when the tool gives an error', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const source = new FakeSource();
    source.draftsAnswer = 'tool';
    renderApp('#plan/entwurf/e1', source);
    expect(await screen.findByRole('heading', { name: 'Die Seite kann das Buch nicht lesen' })).toBeInTheDocument();
  });
});

// The tabs load 4 kinds of data: under the load of the full suite this takes more than the
// default wait of 1 second.
const LOAD = { timeout: 10_000 };

describe('proposal of a draft below the chat (spec #134, R6, ticket #191)', () => {
  const proposalHash = (query = '') => `${draftHash(DEMO_PROPOSAL_ID)}${query}`;
  const tab = (name: string) => screen.getByRole('tab', { name });
  const table = (name: RegExp) => screen.getByRole('table', { name });

  it('keeps the tab and the year in the hash, and the defaults out of it (PG-3)', () => {
    expect(draftViewHash('e1')).toBe('#plan/entwurf/e1');
    expect(draftViewHash('e1', 'monate', 2028)).toBe('#plan/entwurf/e1?ansicht=monate&jahr=2028');
    expect(draftViewHash('e1', 'uebersicht', 2028)).toBe('#plan/entwurf/e1?jahr=2028');
    expect(parseDraftView('entwurf/e1?ansicht=monate&jahr=2028')).toEqual({ tab: 'monate', year: 2028 });
    expect(parseDraftView('entwurf/e1?ansicht=xyz&jahr=abc')).toEqual({ tab: 'uebersicht', year: undefined });
    expect(parseDraftView('entwurf/e1')).toEqual({ tab: 'uebersicht', year: undefined });
  });

  it('shows the facts, the chart and the 3 tabs below the chat, in this order (B-3, BU-5, BU-6)', async () => {
    renderApp(proposalHash());
    await title(/^Schuldenfrei in 24 Monaten/);
    const facts = await screen.findByRole('heading', { name: 'Vorschlag', level: 2 }, LOAD);
    const chat = screen.getByRole('heading', { name: 'Chat mit Claude', level: 2 });
    const chart = screen.getByRole('heading', { name: 'Schulden in € am Monatsende, Dezember 2026–Dezember 2028, nach Konto', level: 2 });
    const tabs = screen.getByRole('tablist', { name: 'Zahlen des Vorschlags' });
    const inOrder = (a: Element, b: Element) => Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);
    expect([inOrder(chat, facts), inOrder(facts, chart), inOrder(chart, tabs)]).toEqual([true, true, true]);
    const list = facts.closest('.euiPanel')!.querySelector('dl')!;
    expect([...list.querySelectorAll('dt')].map((item) => item.textContent)).toEqual([
      'Ziel erreicht', 'Gilt ab', 'Für Schulden pro Monat', 'Zinsen bis zum Ziel',
    ]);
    expect(list.querySelector('dd')!.textContent).toBe('Dezember 2028');
    expect(within(tabs).getAllByRole('tab').map((item) => item.textContent)).toEqual([
      'Übersicht', 'Kategorien und Monate', 'Konten und Schulden',
    ]);
    expect(screen.queryByText('Noch kein Vorschlag')).toBeNull();
    // No warning for a goal that the plan reaches.
    expect(main().queryByText(/nicht erreichbar/)).toBeNull();
  });

  it('names each debt and its plan values in the legend of the chart (D-37)', async () => {
    renderApp(proposalHash());
    const legend = await screen.findByRole('list', { name: 'Legende' }, LOAD);
    expect(within(legend).getAllByRole('listitem').map((item) => item.textContent)).toEqual([
      'Kreditkarte', 'Kreditkarte laut Plan', 'Kredit', 'Kredit laut Plan',
    ]);
  });

  it('shows the warning callout as the first element under the page header, with both months (E-20)', async () => {
    renderApp(draftHash(DEMO_NOT_REACHABLE_ID));
    await title(/^Schuldenfrei in 3 Monaten/);
    const callout = main().getByText('Ziel bis März 2027 nicht erreichbar').closest('.euiCallOut')!;
    expect(callout.className).toContain('warning');
    expect(callout.textContent).toContain('Damit bist du im September 2027 schuldenfrei.');
    // Each other element of the content comes after the callout.
    const chat = screen.getByRole('heading', { name: 'Chat mit Claude', level: 2 });
    expect(callout.compareDocumentPosition(chat) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(callout.parentElement!.contains(chat)).toBe(true);
    expect(main().getAllByRole('heading', { level: 2 })[0]).toBe(chat);
    expect(callout.previousElementSibling).toBeNull();
    expect(await screen.findByText('Frühestes Datum', undefined, LOAD)).toBeInTheDocument();
  });

  it('shows 2 tables in the tab "Übersicht", one for the income and one for the expenses (F-3)', async () => {
    renderApp(proposalHash());
    await screen.findByRole('heading', { name: 'Einnahmen und Ausgaben pro Monat', level: 2 }, LOAD);
    expect(tab('Übersicht')).toHaveAttribute('aria-selected', 'true');
    const income = table(/^Einnahmen pro Monat/);
    const expenses = table(/^Ausgaben pro Monat/);
    expect(within(income).getByRole('rowheader', { name: 'Gehalt Vollzeit' })).toBeInTheDocument();
    expect(within(income).queryByRole('rowheader', { name: 'Miete' })).toBeNull();
    expect(within(expenses).getByRole('rowheader', { name: 'Miete' })).toBeInTheDocument();
    expect(within(expenses).queryByRole('rowheader', { name: 'Gehalt Vollzeit' })).toBeNull();
    for (const item of [income, expenses]) {
      expect(within(item).getAllByRole('columnheader').map((cell) => cell.textContent)).toEqual([
        'Kategorie', 'Durchschnitt', 'Budget', 'Vorschlag', 'Änderung',
      ]);
      expect(within(item).getByText('Summe')).toBeInTheDocument();
    }
    expect(expenses.querySelectorAll('[data-test-subj="overviewGroupRow"]')).toHaveLength(3);
    expect(main().getByText('3 Kategorien')).toBeInTheDocument();
    expect(main().getByText('13 Kategorien')).toBeInTheDocument();
    expect(main().getByText(/^Nicht jeden Monat gebucht und nicht in der Summe: Sonderzahlungen/)).toBeInTheDocument();
    // "Einnahmen minus Ausgaben" has a sign (F-4).
    const balance = main().getByText('Einnahmen minus Ausgaben, Vorschlag').closest('dl')!;
    expect([...balance.querySelectorAll('dd')].map((item) => item.textContent)).toEqual(['+778\u00a0€', '+728\u00a0€']);
  });

  it('shows the tab and the year of the hash after a reload (PG-3)', async () => {
    const first = renderApp(proposalHash('?ansicht=monate&jahr=2028'));
    expect(await screen.findByRole('table', { name: 'Ausgaben des Plans in €, 2028, nach Kategorie und Monat' }, LOAD)).toBeInTheDocument();
    expect(tab('Kategorien und Monate')).toHaveAttribute('aria-selected', 'true');
    first.unmount();
    // The reload: a new page with the same address.
    renderApp(window.location.hash);
    expect(await screen.findByRole('table', { name: 'Ausgaben des Plans in €, 2028, nach Kategorie und Monat' }, LOAD)).toBeInTheDocument();
    expect(tab('Kategorien und Monate')).toHaveAttribute('aria-selected', 'true');
    const years = within(screen.getByRole('group', { name: 'Jahr des Plans' })).getAllByRole('button');
    expect(years.map((button) => [button.textContent, button.getAttribute('aria-pressed')])).toEqual([
      ['2027', 'false'],
      ['2028', 'true'],
    ]);
    // Each tab keeps the year in its address.
    expect(tab('Übersicht')).toHaveAttribute('href', '#plan/entwurf/schulden-24?jahr=2028');
    expect(tab('Konten und Schulden')).toHaveAttribute('href', '#plan/entwurf/schulden-24?ansicht=konten&jahr=2028');
  });

  it('puts the selected year into the hash, and shows the first year for an unknown year', async () => {
    renderApp(proposalHash('?ansicht=monate&jahr=1999'));
    expect(await screen.findByRole('table', { name: 'Ausgaben des Plans in €, 2027, nach Kategorie und Monat' }, LOAD)).toBeInTheDocument();
    const group = screen.getByRole('group', { name: 'Jahr des Plans' });
    await act(async () => within(group).getByRole('button', { name: '2028' }).click());
    expect(window.location.hash).toBe('#plan/entwurf/schulden-24?ansicht=monate&jahr=2028');
    expect(await screen.findByRole('table', { name: 'Ausgaben des Plans in €, 2028, nach Kategorie und Monat' }, LOAD)).toBeInTheDocument();
    await act(async () => within(screen.getByRole('group', { name: 'Jahr des Plans' })).getByRole('button', { name: '2027' }).click());
    expect(window.location.hash).toBe('#plan/entwurf/schulden-24?ansicht=monate');
  });

  it('selects a year with the keyboard and puts it into the hash (PG-3)', async () => {
    renderApp(proposalHash('?ansicht=monate'));
    expect(await screen.findByRole('table', { name: 'Ausgaben des Plans in €, 2027, nach Kategorie und Monat' }, LOAD)).toBeInTheDocument();
    within(screen.getByRole('group', { name: 'Jahr des Plans' })).getByRole('button', { name: '2028' }).focus();
    await userEvent.keyboard('{Enter}');
    expect(window.location.hash).toBe('#plan/entwurf/schulden-24?ansicht=monate&jahr=2028');
    expect(await screen.findByRole('table', { name: 'Ausgaben des Plans in €, 2028, nach Kategorie und Monat' }, LOAD)).toBeInTheDocument();
  });

  it('shows no button group for a plan of one year', async () => {
    renderApp(`${draftHash(DEMO_NOT_REACHABLE_ID)}?ansicht=monate`);
    expect(await screen.findByRole('table', { name: 'Ausgaben des Plans in €, 2027, nach Kategorie und Monat' }, LOAD)).toBeInTheDocument();
    expect(screen.queryByRole('group', { name: 'Jahr des Plans' })).toBeNull();
  });

  it('shows the accounts and the debts of the plan in the tab "Konten und Schulden", each with a count line (TB-2, PG-8)', async () => {
    renderApp(proposalHash('?ansicht=konten'));
    const accounts = await screen.findByRole('table', { name: /^Konten mit Saldo/ }, LOAD);
    expect(main().getByText('4 Konten')).toBeInTheDocument();
    expect(main().getByText('2 Schulden')).toBeInTheDocument();
    expect(main().getByText('Stand 7. Dezember 2026.')).toBeInTheDocument();
    // F-3: a debt has a minus sign next to the assets. F-5: whole euros, as in the chart.
    // getByText compares with the normalized text: a no-break space is a space.
    expect(within(accounts).getByText('−7.400 €')).toBeInTheDocument();
    expect(within(accounts).getByText('12,9 %')).toBeInTheDocument();
    expect(within(accounts).queryByText('Summe')).toBeNull();
    const debts = table(/^Schulden im Plan/);
    // EuiBasicTable adds a hidden mark for a copy to each cell: the title is in the cell content.
    expect(within(debts).getAllByRole('columnheader').map((cell) => cell.querySelector('.euiTableCellContent')?.textContent)).toEqual([
      'Konto', 'Schuld heute', 'Zinssatz', 'Zinsen im Plan', 'Letzte Zahlung',
    ]);
    expect(within(debts).getByText('Summe')).toBeInTheDocument();
    expect(within(debts).getByText('10.000 €')).toBeInTheDocument();
    expect(within(debts).getByText('Dezember 2028')).toBeInTheDocument();
  });

  it('asks the usual month with the saving accounts of the proposal', async () => {
    const source = sourceWith(demoDrafts());
    renderApp(proposalHash(), source);
    await screen.findByRole('heading', { name: 'Einnahmen und Ausgaben pro Monat', level: 2 }, LOAD);
    expect(source.savingAccounts).toEqual(['Assets:Sparkonto']);
    expect(source.calls).toMatchObject({ usualMonth: 1, debts: 1, accountBalances: 1, reportBook: 1 });
  });

  it('keeps the facts and the chart and shows an error banner in the tab when the numbers of today do not load (E-16)', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const source = sourceWith(demoDrafts());
    source.debtsAnswer = 'tool';
    renderApp(proposalHash(), source);
    const banner = (await screen.findByText('Die Seite kann die Zahlen des Haushaltsbuchs nicht lesen', undefined, LOAD)).closest('.euiCallOut')!;
    expect(banner.className).toContain('danger');
    expect(banner.textContent).toContain('Prüfe das Buch im Chat mit /beancount:status.');
    // The slash command is in code format (L-22).
    expect(banner.querySelector('code')).toHaveTextContent('/beancount:status');
    expect(screen.getByRole('heading', { name: 'Vorschlag', level: 2 })).toBeInTheDocument();
    expect(screen.getByRole('list', { name: 'Legende' })).toBeInTheDocument();
    expect(screen.queryByRole('table')).toBeNull();
  });

  it('shows a proposal without the data of a debt plan: no chart, and the tabs', async () => {
    const [draft] = demoDrafts().filter((item) => item.id === DEMO_PROPOSAL_ID);
    const proposal = { ...draft.proposal!, goal_kind: 'sparen', payment: null, interest_total: null, debts: null };
    renderApp(proposalHash('?ansicht=konten'), sourceWith([{ ...draft, proposal }]));
    await screen.findByRole('table', { name: /^Konten mit Saldo/ }, LOAD);
    expect(screen.queryByRole('list', { name: 'Legende' })).toBeNull();
    expect(screen.queryByRole('table', { name: /^Schulden im Plan/ })).toBeNull();
    expect(main().queryByText('Für Schulden pro Monat')).toBeNull();
  });
});
