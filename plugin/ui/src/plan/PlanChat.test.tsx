import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { App } from '../app/App';
import { CONNECTION_LOST_TITLE } from '../app/ConnectionBanner';
import { claudeChatLink, CLAUDE_LINK_LIMIT, openClaudeChat } from '../chat/claudeLink';
import { BookDataProvider } from '../data/BookData';
import type { ClaudeTask, PlanDraft } from '../data/DataSource';
import { stubChartSize } from '../test/chartSize';
import { FakeSource, planDraft } from '../test/fakeSource';
import { renderWithEui } from '../test/renderWithEui';
import { stubTextMeasure } from '../test/textMeasure';
import { DraftChat, GOAL_EXAMPLES, PLAN_LIMIT, WAITING, WRITE_ERROR_TITLE } from './PlanChat';

// The page hands the link to the browser. jsdom cannot open an app.
vi.mock('../chat/claudeLink', async (original) => ({
  ...(await original<typeof import('../chat/claudeLink')>()),
  openClaudeChat: vi.fn(),
}));

stubChartSize();
stubTextMeasure();

const PROMPT = 'Bearbeite im Haushaltsbuch die offene Nachricht zum Entwurf „Schuldenfrei & mehr“ mit `/beancount:inbox`.';

function task(draft: PlanDraft, changes: Partial<ClaudeTask> = {}): ClaudeTask {
  return {
    id: `t-${draft.id}`,
    kind: 'plan',
    draft_id: draft.id,
    text: draft.messages[draft.messages.length - 1].text,
    message_index: draft.messages.length - 1,
    state: 'wartet',
    time: new Date(2026, 11, 13, 9, 0).toISOString(),
    prompt: PROMPT,
    ...changes,
  };
}

/** A source with these drafts. Each draft that waits has its open task. */
function sourceWith(drafts: PlanDraft[]): FakeSource {
  const source = new FakeSource();
  source.draftsAnswer = { drafts };
  source.tasksAnswer = { tasks: drafts.filter((draft) => draft.state === 'wartet').map((draft) => task(draft)) };
  return source;
}

function renderApp(hash: string, source: FakeSource) {
  window.location.hash = hash;
  return renderWithEui(<App source={source} onNewBuild={() => undefined} />);
}

const QUESTION = {
  author: 'claude' as const,
  time: new Date(2026, 11, 13, 10, 5).toISOString(),
  text: 'Welche Schulden meinst du?',
  answers: ['Alle Schulden (empfohlen)', 'Nur den Autokredit', 'Nur die Kreditkarte'],
};

function questionDraft(): PlanDraft {
  const draft = planDraft();
  return { ...draft, state: 'frage', messages: [...draft.messages, QUESTION] };
}

const main = () => within(screen.getByRole('main'));
const title = (name: string | RegExp) => screen.findByRole('heading', { name, level: 1 });
const field = (name: string) => screen.getByRole('textbox', { name }) as HTMLTextAreaElement;
const button = (name: string) => screen.getByRole('button', { name });
const isFilled = (element: HTMLElement) => /fill/i.test(element.className);
const type = (element: HTMLElement, value: string) => fireEvent.change(element, { target: { value } });

beforeEach(() => {
  vi.mocked(openClaudeChat).mockClear();
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('the link to the Claude desktop app (REF-M3)', () => {
  it('has the prompt, URL-encoded, and is shorter than 14,000 characters', () => {
    const link = claudeChatLink(PROMPT);
    expect(link).toBe(`claude://claude.ai/new?q=${encodeURIComponent(PROMPT)}`);
    expect(link).not.toMatch(/[ „“`&]/);
    expect(decodeURIComponent(link.split('?q=')[1])).toBe(PROMPT);
    expect(link.length).toBeLessThan(CLAUDE_LINK_LIMIT);
    expect(CLAUDE_LINK_LIMIT).toBe(14000);
  });
});

describe('"Neuer Plan": the field for a goal (spec #134, Q30)', () => {
  it('shows each field with a visible label, without a placeholder and without an asterisk (H-18, H-20b, P-3)', async () => {
    renderApp('#plan/neu', new FakeSource());
    await title('Neuer Plan');
    const input = within(screen.getByRole('group', { name: 'Ziel für Claude' }));
    expect(input.getByRole('combobox', { name: 'Beispiel (optional)' })).toBeInTheDocument();
    expect(input.getByRole('textbox', { name: 'Ziel' }).tagName).toBe('TEXTAREA');
    expect([...screen.getByRole('main').querySelectorAll('label')].map((label) => label.textContent)).toEqual(['Beispiel (optional)', 'Ziel']);
    for (const control of screen.getByRole('main').querySelectorAll('input, textarea')) {
      expect(control.getAttribute('placeholder') ?? '').toBe('');
    }
    expect(screen.getByRole('main').textContent).not.toContain('*');
    // The limit of the plan is the hint text of the field (V-18).
    expect(field('Ziel')).toHaveAccessibleDescription(PLAN_LIMIT);
    expect(main().queryByRole('table')).toBeNull();
  });

  it('does not offer "Plan erstellen" without a goal', async () => {
    renderApp('#plan/neu', new FakeSource());
    await title('Neuer Plan');
    expect(button('Plan erstellen')).toBeDisabled();
    type(field('Ziel'), '   ');
    expect(button('Plan erstellen')).toBeDisabled();
    type(field('Ziel'), 'Ich will sparen.');
    expect(button('Plan erstellen')).toBeEnabled();
    expect(isFilled(button('Plan erstellen'))).toBe(true);
  });

  it('puts a selected example into the text area, stores the changed text as a new draft that waits, opens the Claude app and the page of the draft', async () => {
    const source = sourceWith([planDraft()]);
    renderApp('#plan/neu', source);
    await title('Neuer Plan');
    fireEvent.click(screen.getByRole('combobox', { name: 'Beispiel (optional)' }));
    const options = await screen.findAllByRole('option');
    expect(options.map((option) => option.textContent)).toEqual([...GOAL_EXAMPLES]);
    fireEvent.click(options[1]);
    expect(field('Ziel').value).toBe(GOAL_EXAMPLES[1]);

    const goal = 'Ich will bis Juli 2027 für einen Urlaub 3.000 € sparen.';
    type(field('Ziel'), `  ${goal} `);
    fireEvent.click(button('Plan erstellen'));

    // The book has a new draft with this text and the state "wartet".
    await waitFor(() => expect(window.location.hash).toBe('#plan/entwurf/neu-1'));
    expect(source.sent).toEqual([{ text: goal, draftId: undefined }]);
    const stored = (source.draftsAnswer as { drafts: PlanDraft[] }).drafts.find((draft) => draft.id === 'neu-1');
    expect(stored?.state).toBe('wartet');
    expect(stored?.messages.map((message) => [message.author, message.text])).toEqual([['du', goal]]);
    // The Claude desktop app opens with the prompt that the tool returned.
    const prompt = (source.tasksAnswer as { tasks: ClaudeTask[] }).tasks.at(-1)!.prompt;
    expect(vi.mocked(openClaudeChat).mock.calls).toEqual([[prompt]]);

    // The page of the draft shows the message, the state and the way to Claude.
    const heading = await title(/^Ich will bis Juli 2027/);
    expect(within(heading).getByText('Wartet auf Claude')).toBeInTheDocument();
    expect(within(screen.getByRole('log', { name: /^Chat zum Entwurf/ })).getByText(goal)).toBeInTheDocument();
    const open = screen.getByRole('link', { name: 'Chat öffnen' });
    expect(open).toHaveAttribute('href', claudeChatLink(prompt));
    await waitFor(() => expect(open).toHaveFocus());
    expect(within(screen.getByRole('navigation', { name: 'Navigation' })).getByRole('link', { name: /^Ich will bis Juli 2027/ })).toBeInTheDocument();
  });

  it.each([
    ['tool', /Das Buch hat die Nachricht nicht angenommen\. Sende sie noch einmal\./, '/beancount:status'],
    ['refused', /Diese Seite hat keinen Zugang mehr zum Buch\./, '/beancount:report'],
  ] as const)('shows the error banner of a write that fails with "%s" and keeps the text (E-12 to E-14, E-16)', async (kind, text, command) => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const source = new FakeSource();
    source.sendError = kind;
    renderApp('#plan/neu', source);
    await title('Neuer Plan');
    type(field('Ziel'), 'Ich will sparen.');
    fireEvent.click(button('Plan erstellen'));
    const banner = (await screen.findByText(WRITE_ERROR_TITLE)).closest('.euiCallOut') as HTMLElement;
    expect(banner.className).toContain('danger');
    expect(banner).toHaveTextContent(text);
    expect(within(banner).getByText(command).tagName).toBe('CODE');
    // The banner is above the chat, and the page keeps the text and the place.
    const chat = screen.getByRole('heading', { name: 'Chat mit Claude' });
    expect(banner.compareDocumentPosition(chat) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(field('Ziel').value).toBe('Ich will sparen.');
    expect(button('Plan erstellen')).toBeEnabled();
    expect(window.location.hash).toBe('#plan/neu');
    expect(openClaudeChat).not.toHaveBeenCalled();
    // The next write that works removes the banner.
    source.sendError = null;
    fireEvent.click(button('Plan erstellen'));
    await waitFor(() => expect(window.location.hash).toBe('#plan/entwurf/neu-2'));
    expect(screen.queryByText(WRITE_ERROR_TITLE)).toBeNull();
  });

  it('opens the page of the new draft with "Chat öffnen" also when the list of the open tasks does not have the task', async () => {
    const source = new FakeSource();
    const send = source.sendMessage.bind(source);
    // Claude ended the task before the page loaded the list, or the list fails.
    source.sendMessage = async (text, draftId) => {
      const stored = await send(text, draftId);
      source.tasksAnswer = 'tool';
      return stored;
    };
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    renderApp('#plan/neu', source);
    await title('Neuer Plan');
    type(field('Ziel'), 'Ich will sparen.');
    fireEvent.click(button('Plan erstellen'));
    await waitFor(() => expect(window.location.hash).toBe('#plan/entwurf/neu-1'));
    const open = await screen.findByRole('link', { name: 'Chat öffnen' });
    expect(open).toHaveAttribute('href', expect.stringContaining('claude://claude.ai/new?q='));
    await waitFor(() => expect(open).toHaveFocus());
  });

  it('puts the focus back on the field after a write that fails', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const source = sourceWith([questionDraft()]);
    source.sendError = 'tool';
    renderApp('#plan/entwurf/e1', source);
    await title(/^Schuldenfrei/);
    type(field('Antwort'), 'Nur der Autokredit');
    fireEvent.click(button('Antwort senden'));
    expect(await screen.findByText(WRITE_ERROR_TITLE)).toBeInTheDocument();
    await waitFor(() => expect(field('Antwort')).toHaveFocus());
  });

  it('shows the error banner of the app when the server does not answer, and keeps the text (E-16)', async () => {
    const source = new FakeSource();
    source.sendError = 'noAnswer';
    renderApp('#plan/neu', source);
    await title('Neuer Plan');
    type(field('Ziel'), 'Ich will sparen.');
    fireEvent.click(button('Plan erstellen'));
    expect(await screen.findByText(CONNECTION_LOST_TITLE)).toBeInTheDocument();
    expect(screen.queryByText(WRITE_ERROR_TITLE)).toBeNull();
    expect(field('Ziel').value).toBe('Ich will sparen.');
    await waitFor(() => expect(button('Plan erstellen')).toBeEnabled());
    expect(window.location.hash).toBe('#plan/neu');
  });
});

describe('a draft that waits for Claude (PT-14)', () => {
  it('shows "Claude antwortet in der Claude-App" with the 2 actions and no field', async () => {
    renderApp('#plan/entwurf/e1', sourceWith([planDraft()]));
    await title(/^Schuldenfrei/);
    const open = await screen.findByRole('link', { name: WAITING.open });
    const step = within(screen.getByRole('group', { name: 'Nächster Schritt' }));
    expect(step.getByRole('heading', { name: 'Claude antwortet in der Claude-App', level: 3 })).toBeInTheDocument();
    expect(step.getByText(WAITING.text)).toBeInTheDocument();
    expect(WAITING.text).toBe(
      'Diese Seite kann Claude nicht selbst starten. Öffne den Chat der Claude-App und sende dort die vorbereitete Nachricht. Die Antwort erscheint dann hier.',
    );
    // "Chat öffnen" is the primary action at the right end, with the prompt of the task (S-9, A-13).
    expect(open).toHaveAttribute('href', claudeChatLink(PROMPT));
    expect(open).toHaveAttribute('rel', expect.stringContaining('noreferrer'));
    expect(open).not.toHaveAttribute('target');
    expect(isFilled(open)).toBe(true);
    const copy = step.getByRole('button', { name: 'Nachricht kopieren' });
    expect(copy.className).toContain('euiButtonEmpty');
    expect(copy.compareDocumentPosition(open) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(step.queryByRole('textbox')).toBeNull();
  });

  it('copies the prompt and then shows "Nachricht kopiert"', async () => {
    const copied: string[] = [];
    document.execCommand = vi.fn(() => {
      copied.push(document.activeElement instanceof HTMLTextAreaElement ? document.activeElement.value : (window.getSelection()?.toString() ?? ''));
      return true;
    });
    renderApp('#plan/entwurf/e1', sourceWith([planDraft()]));
    fireEvent.click(await screen.findByRole('button', { name: 'Nachricht kopieren' }));
    expect(await screen.findByRole('button', { name: 'Nachricht kopiert' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Nachricht kopieren' })).toBeNull();
    expect(document.execCommand).toHaveBeenCalledWith('copy');
  });

  it('offers the field "Nachricht" when the message has no task: the end user sends a message again', async () => {
    const source = sourceWith([planDraft()]);
    source.tasksAnswer = { tasks: [] };
    renderApp('#plan/entwurf/e1', source);
    await title(/^Schuldenfrei/);
    expect(await screen.findByRole('textbox', { name: 'Nachricht' })).toBeInTheDocument();
    expect(screen.queryByText(WAITING.title)).toBeNull();
  });
});

describe('a draft with a question of Claude (V-16, V-17)', () => {
  it('shows one button for each answer, the field "Antwort" and "Antwort senden"', async () => {
    renderApp('#plan/entwurf/e1', sourceWith([questionDraft()]));
    await title(/^Schuldenfrei/);
    const question = [...screen.getByRole('log', { name: /^Chat zum Entwurf/ }).querySelectorAll('.euiComment')].at(-1) as HTMLElement;
    const answers = within(question).getAllByRole('button');
    expect(answers.map((item) => item.textContent)).toEqual(['Antwort 1 senden', 'Antwort 2 senden', 'Antwort 3 senden']);
    // No button of an answer is a primary button: the end user decides (V-17).
    expect(answers.map(isFilled)).toEqual([false, false, false]);
    const input = within(screen.getByRole('group', { name: 'Antwort an Claude' }));
    expect(input.getByRole('textbox', { name: 'Antwort' })).toBeInTheDocument();
    expect(isFilled(input.getByRole('button', { name: 'Antwort senden' }))).toBe(true);
    expect(input.getByRole('button', { name: 'Antwort senden' })).toBeDisabled();
  });

  it.each([
    [1, 'Alle Schulden'],
    [2, 'Nur den Autokredit'],
  ])('sends the answer %i as a message of the end user, without "(empfohlen)"', async (number, text) => {
    const source = sourceWith([questionDraft()]);
    renderApp('#plan/entwurf/e1', source);
    await title(/^Schuldenfrei/);
    fireEvent.click(button(`Antwort ${number} senden`));
    await waitFor(() => expect(screen.getByText('Wartet auf Claude')).toBeInTheDocument());
    expect(source.sent).toEqual([{ text, draftId: 'e1' }]);
    const [draft] = (source.draftsAnswer as { drafts: PlanDraft[] }).drafts;
    expect(draft.messages.at(-1)).toMatchObject({ author: 'du', text });
    expect(draft.state).toBe('wartet');
    // The chat shows the answer, and the way to Claude has the focus.
    const comments = [...screen.getByRole('log', { name: /^Chat zum Entwurf/ }).querySelectorAll('.euiComment')];
    expect(comments.at(-2)).toHaveTextContent(text);
    expect(screen.queryByRole('button', { name: /^Antwort \d senden$/ })).toBeNull();
    await waitFor(() => expect(screen.getByRole('link', { name: 'Chat öffnen' })).toHaveFocus());
    expect(openClaudeChat).not.toHaveBeenCalled();
  });

  it('sends an own answer from the field and empties the field', async () => {
    const source = sourceWith([questionDraft()]);
    renderApp('#plan/entwurf/e1', source);
    await title(/^Schuldenfrei/);
    type(field('Antwort'), ' Den Autokredit und die Kreditkarte ');
    fireEvent.click(button('Antwort senden'));
    await waitFor(() => expect(source.sent).toEqual([{ text: 'Den Autokredit und die Kreditkarte', draftId: 'e1' }]));
    await waitFor(() => expect(screen.getByRole('link', { name: 'Chat öffnen' })).toBeInTheDocument());
    expect(screen.queryByRole('textbox')).toBeNull();
  });

  it('keeps the answer in the field when the write fails, and does not send a message 2 times', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const source = sourceWith([questionDraft()]);
    source.sendError = 'tool';
    renderApp('#plan/entwurf/e1', source);
    await title(/^Schuldenfrei/);
    type(field('Antwort'), 'Nur der Autokredit');
    fireEvent.click(button('Antwort senden'));
    fireEvent.click(button('Antwort senden'));
    expect(await screen.findByText(WRITE_ERROR_TITLE)).toBeInTheDocument();
    expect(source.sent).toHaveLength(1);
    expect(field('Antwort').value).toBe('Nur der Autokredit');
    expect(screen.getByText('Claude fragt')).toBeInTheDocument();
  });

  it('shows no button for a message of Claude without answers', async () => {
    const draft = questionDraft();
    draft.messages[1] = { ...QUESTION, answers: null };
    renderApp('#plan/entwurf/e1', sourceWith([draft]));
    await title(/^Schuldenfrei/);
    expect(screen.queryByRole('button', { name: /^Antwort \d senden$/ })).toBeNull();
    expect(field('Antwort')).toBeInTheDocument();
  });
});

describe('a draft in the other states', () => {
  function renderChat(draft: PlanDraft, state: 'answering' | 'result', hasPrimaryAction: boolean, source = sourceWith([draft])) {
    renderWithEui(
      <BookDataProvider source={source} onNewBuild={() => undefined}>
        <DraftChat draft={draft} state={state} hasPrimaryAction={hasPrimaryAction} />
      </BookDataProvider>,
    );
    return source;
  }
  const ANSWER = { author: 'claude' as const, time: QUESTION.time, text: 'Der Vorschlag zahlt zuerst den Autokredit.', answers: null };

  it('shows one sentence and no field while Claude works ("rechnet")', async () => {
    renderChat({ ...planDraft(), state: 'rechnet' }, 'answering', false);
    const input = within(screen.getByRole('group', { name: 'Nächster Schritt' }));
    expect(input.getByText('Die Antwort von Claude erscheint hier, sobald sie fertig ist.')).toBeInTheDocument();
    expect(input.queryByRole('textbox')).toBeNull();
    expect(input.queryByRole('button')).toBeNull();
    expect(input.queryByRole('link')).toBeNull();
    await act(async () => undefined);
  });

  it('shows the field "Nachricht" and "Nachricht senden" for a proposal, without fill while the page has "Plan freigeben" (S-9)', async () => {
    const draft: PlanDraft = { ...planDraft(), state: 'vorschlag', messages: [...planDraft().messages, ANSWER] };
    const source = renderChat(draft, 'result', true);
    const input = within(screen.getByRole('group', { name: 'Nachricht an Claude' }));
    type(input.getByRole('textbox', { name: 'Nachricht' }), 'Geht es auch in 18 Monaten?');
    const send = input.getByRole('button', { name: 'Nachricht senden' });
    expect(isFilled(send)).toBe(false);
    fireEvent.click(send);
    await waitFor(() => expect(source.sent).toEqual([{ text: 'Geht es auch in 18 Monaten?', draftId: 'e1' }]));
    await act(async () => undefined);
  });

  it('fills "Nachricht senden" when the page has no other primary action', async () => {
    const draft: PlanDraft = { ...planDraft(), state: 'vorschlag', messages: [...planDraft().messages, ANSWER] };
    renderChat(draft, 'result', false);
    expect(isFilled(button('Nachricht senden'))).toBe(true);
    await act(async () => undefined);
  });
});
