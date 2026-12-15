import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, within } from '@testing-library/react';
import { formatDateTime } from '../format';
import { renderWithEui } from '../test/renderWithEui';
import { answerLabel, answerText, Chat, CHAT_HEIGHT, CHAT_STATES, ChatPanel, ChatStateBadge, type ChatMessage, type ChatState } from './Chat';

const at = (minute: number) => new Date(2026, 11, 13, 9, minute).toISOString();

const GOAL: ChatMessage = { author: 'du', time: at(15), text: 'Ich will bis Juli 2027 für einen Urlaub sparen.' };
const QUESTION: ChatMessage = {
  author: 'claude',
  time: at(16),
  text: 'Zählt das Geld auf dem Sparkonto für den Urlaub?',
  answers: ['Nein, der Plan spart neu an (empfohlen)', 'Ja, der Urlaub kommt vom Sparkonto'],
};
const ANSWER: ChatMessage = { author: 'du', time: at(18), text: 'Nein, der Plan spart neu an' };

function renderChat(messages: ChatMessage[], state: ChatState) {
  return renderWithEui(
    <ChatPanel>
      <Chat label="Chat zum Entwurf Urlaub" inputLabel="Eingabe" messages={messages} state={state}>
        <p>Feld der Seite</p>
      </Chat>
    </ChatPanel>,
  );
}

const log = () => screen.getByRole('log', { name: 'Chat zum Entwurf Urlaub' });
const comments = () => within(within(log()).getByRole('list', { name: 'Nachrichten' })).getAllByRole('listitem').filter((item) => item.matches('.euiComment'));

afterEach(() => vi.restoreAllMocks());

describe('Chat (PT-14)', () => {
  it('shows the panel title, the messages in their order, the names and the date with the time (V-1, F-8, F-16)', () => {
    renderChat([GOAL, QUESTION, ANSWER], 'waiting');
    expect(screen.getByRole('heading', { name: 'Chat mit Claude', level: 2 })).toBeInTheDocument();
    const items = comments();
    // 3 messages and the state at the end.
    expect(items).toHaveLength(4);
    expect(items[0]).toHaveTextContent(`Du${formatDateTime(GOAL.time)}`);
    expect(items[0]).toHaveTextContent('13.12.2026, 09:15');
    expect(items[0]).toHaveTextContent(GOAL.text);
    expect(items[1]).toHaveTextContent('Claude13.12.2026, 09:16');
    expect(items[1]).toHaveTextContent(QUESTION.text);
    expect(items[2]).toHaveTextContent(ANSWER.text);
  });

  it('shows a question of Claude with its answers as a numbered list (V-16)', () => {
    renderChat([GOAL, QUESTION], 'question');
    const question = comments()[1];
    const list = question.querySelector('ol') as HTMLElement;
    expect(within(list).getAllByRole('listitem').map((item) => item.textContent)).toEqual(QUESTION.answers);
    // A message without answers has no list.
    expect(comments()[0].querySelector('ol')).toBeNull();
    // The question is the last comment: no state comment after it.
    expect(comments()).toHaveLength(2);
  });

  it('shows "hat noch nicht geantwortet" with a clock while the message waits (CR-4)', () => {
    renderChat([GOAL], 'waiting');
    const last = comments()[1];
    // The name and the event are two elements with a gap between them.
    expect(last.querySelector('.euiCommentEvent__headerUsername')).toHaveTextContent('Claude');
    expect(last.querySelector('.euiCommentEvent__headerEvent')).toHaveTextContent('hat noch nicht geantwortet');
    expect(within(last).getByLabelText('Wartet auf Claude')).toBeInTheDocument();
    expect(last.querySelector('.euiLoadingSpinner')).toBeNull();
  });

  it('shows a spinner and "Claude antwortet…" while Claude works (ST-4, L-8)', () => {
    renderChat([GOAL], 'answering');
    const last = comments()[1];
    expect(last.querySelector('.euiCommentEvent__headerUsername')).toHaveTextContent('Claude');
    expect(last.querySelector('.euiCommentEvent__headerEvent')).toHaveTextContent('antwortet…');
    const spinner = last.querySelector('.euiLoadingSpinner') as HTMLElement;
    expect(spinner).toHaveAttribute('aria-label', 'Claude antwortet');
  });

  it('shows no state comment after a result', () => {
    const result: ChatMessage = { author: 'claude', time: at(20), text: 'Der Vorschlag spart 6 Monate.\nIm Juli ist das Geld da.' };
    renderChat([GOAL, result], 'result');
    expect(comments()).toHaveLength(2);
    // One paragraph for each line of the text.
    expect([...comments()[1].querySelectorAll('p')].map((p) => p.textContent)).toEqual([
      'Der Vorschlag spart 6 Monate.',
      'Im Juli ist das Geld da.',
    ]);
  });

  it('gives each state a badge with a text, at the level of HS-11 (PG-11, HS-9)', () => {
    const expected: Record<ChatState, [string, string]> = {
      waiting: ['Wartet auf Claude', 'default'],
      answering: ['Claude antwortet', 'default'],
      question: ['Claude fragt', 'default'],
      result: ['Vorschlag liegt vor', 'neutral'],
    };
    for (const state of Object.keys(expected) as ChatState[]) {
      const { unmount } = renderWithEui(<ChatStateBadge state={state} />);
      const [label, color] = expected[state];
      const badge = screen.getByText(label).closest('.euiBadge') as HTMLElement;
      expect(badge.className).toContain(`euiBadge-${color}`);
      expect(CHAT_STATES[state].severity).toBe(color === 'default' ? 'unknown' : 'neutral');
      unmount();
    }
  });

  it('scrolls the list to its end after the first render and after each new message', () => {
    vi.spyOn(HTMLElement.prototype, 'scrollHeight', 'get').mockReturnValue(900);
    const { rerender } = renderChat([GOAL], 'waiting');
    expect(log().scrollTop).toBe(900);
    log().scrollTop = 0;
    rerender(
      <ChatPanel>
        <Chat label="Chat zum Entwurf Urlaub" inputLabel="Eingabe" messages={[GOAL, QUESTION]} state="question">
          <p>Feld der Seite</p>
        </Chat>
      </ChatPanel>,
    );
    expect(log().scrollTop).toBe(900);
  });

  it('has a fixed height, a list that scrolls inside it, and an input area below a handle (PG-12)', () => {
    renderChat([GOAL], 'waiting');
    const container = document.querySelector('.euiResizableContainer') as HTMLElement;
    expect(container.style.blockSize).toBe(`${CHAT_HEIGHT}px`);
    // The keyboard reaches the list, the handle and the input area.
    expect(log()).toHaveAttribute('tabindex', '0');
    expect(log().className).toContain('eui-yScroll');
    // The handle is a button with a German name: the arrow keys move it.
    const handle = screen.getByRole('button', { name: 'Höhe der Bereiche mit den Pfeiltasten ändern' });
    expect(log().compareDocumentPosition(handle) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    const input = screen.getByLabelText('Eingabe');
    expect(input).toHaveTextContent('Feld der Seite');
    expect(handle.compareDocumentPosition(input) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('gives the last question one button for each answer and sends the answer without "(empfohlen)" (V-17)', () => {
    const sent: string[] = [];
    const chat = (state: ChatState, messages: ChatMessage[], isAnswerDisabled = false) => (
      <ChatPanel>
        <Chat label="Chat zum Entwurf Urlaub" inputLabel="Eingabe" messages={messages} state={state} onAnswer={(text) => sent.push(text)} isAnswerDisabled={isAnswerDisabled}>
          <p>Feld der Seite</p>
        </Chat>
      </ChatPanel>
    );
    const older: ChatMessage = { ...QUESTION, time: at(10), text: 'Ab wann sparst du?', answers: ['Ab Jänner 2027 (empfohlen)', 'Ab Februar 2027'] };
    const { rerender } = renderWithEui(chat('question', [GOAL, older, ANSWER, QUESTION]));
    const buttons = () => within(log()).queryAllByRole('button');
    // Only the last question has buttons: the older one has its answer in the chat.
    expect(buttons().map((item) => item.textContent)).toEqual(['Antwort 1 senden', 'Antwort 2 senden']);
    expect(comments()[3]).toContainElement(buttons()[0]);
    // The numbered list keeps the text of each answer, and the label does not repeat it.
    expect([...comments()[3].querySelectorAll('ol > li')].map((item) => item.textContent)).toEqual(QUESTION.answers);
    fireEvent.click(buttons()[0]);
    fireEvent.click(buttons()[1]);
    expect(sent).toEqual(['Nein, der Plan spart neu an', 'Ja, der Urlaub kommt vom Sparkonto']);
    // While a message is sent, the buttons are not available.
    rerender(chat('question', [GOAL, older, ANSWER, QUESTION], true));
    expect(buttons().map((item) => (item as HTMLButtonElement).disabled)).toEqual([true, true]);
    // No button after the end user answered, and none without `onAnswer`.
    rerender(chat('waiting', [GOAL, older, ANSWER, QUESTION, ANSWER]));
    expect(buttons()).toEqual([]);
  });

  it('shows no button of an answer without `onAnswer`', () => {
    renderChat([GOAL, QUESTION], 'question');
    expect(within(log()).queryAllByRole('button')).toEqual([]);
  });

  it('gives the text and the label of an answer', () => {
    expect(answerText('Freizeit (empfohlen)')).toBe('Freizeit');
    expect(answerText('Freizeit  (empfohlen) ')).toBe('Freizeit');
    expect(answerText('Nicht (empfohlen) von mir')).toBe('Nicht (empfohlen) von mir');
    expect(answerText('Lebensmittel')).toBe('Lebensmittel');
    expect([0, 1, 2].map(answerLabel)).toEqual(['Antwort 1 senden', 'Antwort 2 senden', 'Antwort 3 senden']);
  });

  it('shows the input area of the start state below the text, with its name (ChatPanel.Input)', () => {
    renderWithEui(
      <ChatPanel>
        <ChatPanel.Intro>
          <p>Ein Satz.</p>
        </ChatPanel.Intro>
        <ChatPanel.Input label="Ziel für Claude">
          <p>Feld der Seite</p>
        </ChatPanel.Input>
      </ChatPanel>,
    );
    const input = screen.getByRole('group', { name: 'Ziel für Claude' });
    expect(input).toHaveTextContent('Feld der Seite');
    expect(screen.getByText('Ein Satz.').compareDocumentPosition(input) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    // The same subdued area as the input area of `Chat`, without a handle.
    expect(input.closest('.euiPanel')?.className).toContain('subdued');
    expect(document.querySelector('.euiResizableContainer')).toBeNull();
  });
});
