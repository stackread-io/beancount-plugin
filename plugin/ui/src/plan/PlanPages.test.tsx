import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, screen, waitFor, within } from '@testing-library/react';
import { App } from '../app/App';
import { POLL_MS } from '../data/BookData';
import { demoDrafts } from '../demo/plan';
import { stubChartSize } from '../test/chartSize';
import { FakeSource, planDraft } from '../test/fakeSource';
import { renderWithEui } from '../test/renderWithEui';
import type { DataSource, PlanDraft } from '../data/DataSource';
import { draftHash, isPlanPath, menuWithDrafts } from './PlanPages';
import { appMenu } from '../app/menu';

stubChartSize();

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
  it('knows "neu" and "entwurf/<id>", also with a query (PG-15)', () => {
    expect(['neu', 'neu?x=1', 'entwurf/e1', 'entwurf/e1?x=1'].map(isPlanPath)).toEqual([true, true, true, true]);
    expect([undefined, '', 'xyz', 'aktiv', 'entwurf', 'entwurf/', 'entwurf/e1/x', 'neu/x'].map(isPlanPath)).toEqual(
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
    // Until the page can send a goal, the panel tells what to do in the chat (ST-2): no button.
    expect(main().getByText(/Beschreib dein Ziel im Chat der Claude-App/)).toBeInTheDocument();
    expect(main().queryAllByRole('button')).toEqual([]);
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
  it('shows the 2 drafts of the demo source between "Neuer Plan" and "Aktiver Plan", and marks the open draft', async () => {
    const [first, second] = demoDrafts();
    renderApp(draftHash(second.id));
    expect(await title(new RegExp(`^${second.name}`))).toBeInTheDocument();
    expect(planLinks()).toEqual([
      ['Neuer Plan', '#plan/neu'],
      [first.name, draftHash(first.id)],
      [second.name, draftHash(second.id)],
      ['Aktiver Plan', '#plan/aktiv'],
    ]);
    expect(currentLinks()).toEqual([second.name]);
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
    ['wartet', 'Wartet auf Claude', 'hat noch nicht geantwortet', /sende dort \/beancount:inbox\./],
    ['rechnet', 'Claude antwortet', 'antwortet…', /Claude arbeitet an der Antwort\./],
    ['frage', 'Claude fragt', null, /Beantworte die Frage im Chat der Claude-App\./],
    ['vorschlag', 'Vorschlag liegt vor', null, /Für eine Änderung am Vorschlag schreib Claude/],
  ] as const)('shows the state "%s" as the badge "%s" and as a text in the chat (CR-4)', async (state, label, inChat, nextStep) => {
    renderApp('#plan/entwurf/e1', sourceWith([planDraft({ state })]));
    const heading = await title(/^Schuldenfrei in 2 Jahren/);
    expect(within(heading).getByText(label)).toBeInTheDocument();
    const log = screen.getByRole('log', { name: 'Chat zum Entwurf Schuldenfrei in 2 Jahren' });
    const items = [...log.querySelectorAll('.euiComment')];
    if (inChat) expect(items.at(-1)?.querySelector('.euiCommentEvent__headerEvent')).toHaveTextContent(inChat);
    else expect(items).toHaveLength(1);
    expect(log.querySelectorAll('.euiLoadingSpinner')).toHaveLength(state === 'rechnet' ? 1 : 0);
    expect(screen.getByLabelText('Nächster Schritt')).toHaveTextContent(nextStep);
  });

  it('names the command of the chat in code format while the draft waits (L-22, ST-2)', async () => {
    renderApp('#plan/entwurf/e1', sourceWith([planDraft()]));
    await title(/^Schuldenfrei/);
    const step = within(screen.getByLabelText('Nächster Schritt'));
    expect(step.getByRole('heading', { name: 'Claude antwortet in der Claude-App', level: 3 })).toBeInTheDocument();
    expect(step.getByText('/beancount:inbox').tagName).toBe('CODE');
    // The only button is the handle of the chat: the page has no send action yet.
    expect(main().getAllByRole('button').map((button) => button.getAttribute('aria-label'))).toEqual([
      'Höhe der Bereiche mit den Pfeiltasten ändern',
    ]);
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
