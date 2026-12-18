// Catalog page "Chat": the component Chat (PT-14) in each of its 4 states, with the demo draft
// that has 6 messages. A button group selects the state.
// EUI pages (read December 2026, CR-15, IM-1): components/templates/page-template/,
// components/navigation/buttons/group/ (children API of EUI 124.0.0: `variant="selection"`,
// `type="single"`, `legend`, one EuiButton child with an id that is unique on the page for each
// state, `idSelected`, `onChange(id)`; no deprecated `options`, `color` or `name`),
// components/display/text/; see src/chat/Chat.tsx for the chat.
// Rules: PG-1 (title and a description of one sentence), PG-3 (the selected state is in the
// hash, so a reload shows the same state), PG-11 (the badge of the state with a text). No real
// book data (AGENTS.md).
import { useMemo } from 'react';
import { EuiButton, EuiButtonGroup, EuiFlexGroup, EuiFlexItem, EuiPageTemplate, EuiSpacer, EuiText } from '@elastic/eui';
import { Chat, ChatPanel, ChatStateBadge, CHAT_STATES, type ChatMessage, type ChatState } from '../chat/Chat';
import { demoDrafts } from '../demo/plan';

export const CHAT_HASH = '#chat';

// The sub path of each state: "#chat/frage".
const STATE_PATHS: Record<ChatState, string> = { waiting: 'wartet', answering: 'antwortet', question: 'frage', result: 'vorschlag' };
const STATES = Object.keys(STATE_PATHS) as ChatState[];
const ID_PREFIX = 'chat-state-';

/** The messages of each state: the demo chat up to the message that gives the state. */
function messagesOf(state: ChatState, all: ChatMessage[]): ChatMessage[] {
  if (state === 'question') return all;
  // The end user answered the last question, and Claude did not answer yet.
  const answered: ChatMessage[] = [...all, { author: 'du', time: '2026-12-13T09:24:00+01:00', text: 'Freizeit' }];
  if (state !== 'result') return answered;
  return [
    ...answered,
    {
      author: 'claude',
      time: '2026-12-13T09:26:00+01:00',
      text: 'Der Vorschlag spart von Jänner bis Juni 2027 jeden Monat bei der Freizeit. Im Juli 2027 ist das Geld für den Urlaub da.',
    },
  ];
}

export function ChatPage({ subPath }: { subPath?: string }) {
  const all = useMemo(() => demoDrafts().find((draft) => draft.messages.length >= 6)?.messages ?? [], []);
  const state = STATES.find((item) => STATE_PATHS[item] === subPath) ?? 'question';
  return (
    <>
      <EuiPageTemplate.Header
        pageTitle="Chat"
        description="Nachrichten von dir und von Claude mit dem Zustand der Aufgabe, darunter ein Bereich für die Eingabe, mit Testdaten."
      />
      <EuiPageTemplate.Section>
        <EuiFlexGroup alignItems="center" gutterSize="m" responsive={false} wrap>
          <EuiFlexItem grow={false}>
            <EuiButtonGroup
              legend="Zustand der Aufgabe"
              variant="selection"
              type="single"
              idSelected={`${ID_PREFIX}${state}`}
              onChange={(id) => {
                window.location.hash = `${CHAT_HASH}/${STATE_PATHS[id.slice(ID_PREFIX.length) as ChatState]}`;
              }}
            >
              {STATES.map((item) => (
                <EuiButton key={item} id={`${ID_PREFIX}${item}`}>
                  {CHAT_STATES[item].label}
                </EuiButton>
              ))}
            </EuiButtonGroup>
          </EuiFlexItem>
          <EuiFlexItem grow={false}>
            <ChatStateBadge state={state} />
          </EuiFlexItem>
        </EuiFlexGroup>
        <EuiSpacer size="l" />
        <ChatPanel>
          <Chat label="Chat zum Entwurf Urlaub im Sommer 2027" inputLabel="Eingabe" messages={messagesOf(state, all)} state={state}>
            <EuiText size="s">
              <p>Dieser Bereich zeigt das Feld und die Aktion der Seite, die den Chat verwendet.</p>
            </EuiText>
          </Chat>
        </ChatPanel>
      </EuiPageTemplate.Section>
    </>
  );
}
