// Chat with Claude in a page (PT-14, ADR 0013): the panel "Chat mit Claude", the list of the
// messages with the state of the task, a handle, and an area for the input below it.
// EUI has no chat component (REF-E10). This component maps the parts of a chat to EUI components.
// EUI pages (read December 2026, CR-15, IM-1): components/display/comment-list/ (a message is a
// regular comment with `children`; a state is an update comment without `children`; `username`,
// `timestamp`, `event`, `eventColor`, `timelineAvatar`, `timelineAvatarAriaLabel`; the list has
// an `aria-label`), components/containers/resizable-container/ (`direction="vertical"` needs a
// fixed height; the render function gives the panel and the button; `initialSize` in percent and
// `minSize` for each panel; `scrollable`, `color`, `paddingSize`, `tabIndex` of a panel;
// `accountForScrollbars` of the button), components/display/avatar/ (`name` is the accessible
// name; `iconType`, `color="subdued"`), components/display/loading/ ("use loading indicators
// sparingly": one spinner, only while Claude works), components/display/badge/ (named colors,
// `iconType`), components/containers/panel/ (`hasBorder`, `color`, `paddingSize`),
// components/display/title/, components/display/text/.
// Rules: B-3 (the chat is at the top of the page, in a panel), PG-11, CR-4 and A-10 (each state
// is a badge with a text, and a text in the list), HS-11 and HS-9 (a workflow state has the
// level HS-0 or HS-2 and the named badge color of the level), ST-4 and L-8 (a spinner in a small
// area and a text with an ellipsis while the user waits), D-3 and spec #134, Q35 (a whole
// message shows when it is stored: no stream and no animation), V-1 (the names "Du" and
// "Claude"), V-16 (a question shows its answers as a numbered list), V-18 (a message of Claude
// names its author), F-8 and F-16 (date and time from format.ts), PG-12 (the keyboard reaches
// the list and the handle; the arrow keys move the handle), AP-15 and PG-14 (tokens of the
// theme; the height of the chat is the one fixed size, see CHAT_HEIGHT; the focus ring uses
// the tokens `euiTheme.focus`).
import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react';
import {
  EuiAvatar,
  EuiBadge,
  EuiCommentList,
  EuiLoadingSpinner,
  EuiPanel,
  EuiResizableContainer,
  EuiText,
  EuiTitle,
  useEuiTheme,
  type EuiCommentProps,
} from '@elastic/eui';
import { css } from '@emotion/css';
import { formatDateTime } from '../format';
import { SEVERITY_BADGE_COLOR } from '../list/columns';
import type { Severity } from '../list/types';

/** The title of the panel (PT-14). */
export const CHAT_TITLE = 'Chat mit Claude';

/** The names of the two authors (V-1, V-18). */
export const CHAT_NAMES = { du: 'Du', claude: 'Claude' } as const;

/**
 * The height of the messages, the handle and the input together, in px. The chat does not grow
 * with its messages: the list scrolls (spec #134, Q31). No token of the theme fits this size
 * (PT-14): the design run recorded the value in its plan, section 14.
 */
export const CHAT_HEIGHT = 520;

/** One message of the chat. The fields are the fields of a message of a draft (`PlanMessage`). */
export interface ChatMessage {
  author: 'du' | 'claude';
  /** When the message was stored: an ISO date with a time and a time zone. */
  time: string;
  text: string;
  /** Only a question of Claude: its answers, the recommended one first (V-16). */
  answers?: string[] | null;
}

/**
 * Where the task of the end user is (PT-14).
 * - `waiting`: the message is stored. Claude did not take it yet.
 * - `answering`: Claude works on the message.
 * - `question`: Claude asked a question.
 * - `result`: Claude stored a result.
 */
export type ChatState = 'waiting' | 'answering' | 'question' | 'result';

/**
 * The text of each state and its level (HS-11): HS-0 while the task waits or is in work, HS-2
 * when a result is ready. `inChat` is the text of the update comment after the name "Claude".
 */
export const CHAT_STATES: Record<ChatState, { label: string; severity: Severity; inChat?: string }> = {
  waiting: { label: 'Wartet auf Claude', severity: 'unknown', inChat: 'hat noch nicht geantwortet' },
  answering: { label: 'Claude antwortet', severity: 'unknown', inChat: 'antwortet…' },
  question: { label: 'Claude fragt', severity: 'unknown' },
  result: { label: 'Vorschlag liegt vor', severity: 'neutral' },
};

/** The status badge of a state, for example in the page header (PG-11, HS-11). */
export function ChatStateBadge({ state }: { state: ChatState }) {
  const { label, severity } = CHAT_STATES[state];
  return (
    <EuiBadge color={SEVERITY_BADGE_COLOR[severity]} iconType={state === 'waiting' ? 'clock' : undefined}>
      {label}
    </EuiBadge>
  );
}

/** The text of a message: one paragraph for each line, then the numbered answers of a question. */
function MessageText({ message }: { message: ChatMessage }) {
  const lines = message.text.split('\n').filter((line) => line.trim() !== '');
  return (
    <EuiText size="s">
      {lines.map((line, index) => (
        <p key={index}>{line}</p>
      ))}
      {message.answers && message.answers.length > 0 && (
        <ol>
          {message.answers.map((answer, index) => (
            <li key={index}>{answer}</li>
          ))}
        </ol>
      )}
    </EuiText>
  );
}

function messageComment(message: ChatMessage): EuiCommentProps {
  const name = CHAT_NAMES[message.author];
  return {
    username: name,
    timestamp: formatDateTime(message.time),
    timelineAvatar:
      message.author === 'du' ? (
        <EuiAvatar name={name} size="m" />
      ) : (
        <EuiAvatar name={name} size="m" iconType="sparkles" color="subdued" />
      ),
    eventColor: 'subdued',
    children: <MessageText message={message} />,
  };
}

/** The update comment at the end of the list while the end user waits for Claude. */
function stateComment(state: ChatState): EuiCommentProps | null {
  const { label, inChat } = CHAT_STATES[state];
  if (!inChat) return null;
  return {
    username: CHAT_NAMES.claude,
    event: inChat,
    timelineAvatar: state === 'answering' ? <EuiLoadingSpinner size="l" aria-label={label} /> : 'clock',
    timelineAvatarAriaLabel: label,
  };
}

/** The style of the subdued area at the lower edge of the panel: a line at its upper edge. */
function useInputAreaStyle(): CSSProperties {
  const { euiTheme } = useEuiTheme();
  return { borderBlockStart: euiTheme.border.thin };
}

// The panel cuts its content at its round corners. Without this, the subdued area covers the
// border of the panel at the lower corners, most visible in the high contrast mode (PG-14).
const PANEL_STYLE: CSSProperties = { overflow: 'hidden' };

export interface ChatPanelProps {
  children: ReactNode;
}

/**
 * The panel "Chat mit Claude" (PT-14). Its content is `Chat`, or in the start state
 * `ChatPanel.Intro` and `ChatPanel.Input`.
 */
export function ChatPanel({ children }: ChatPanelProps) {
  return (
    <EuiPanel hasBorder paddingSize="none" style={PANEL_STYLE}>
      <EuiPanel paddingSize="m" color="transparent" hasBorder={false} hasShadow={false}>
        <EuiTitle size="xs">
          <h2>{CHAT_TITLE}</h2>
        </EuiTitle>
      </EuiPanel>
      {children}
    </EuiPanel>
  );
}

/** The text of the start state: what the end user does in the chat. */
ChatPanel.Intro = function ChatIntro({ children }: { children: ReactNode }) {
  return (
    <EuiPanel paddingSize="m" color="transparent" hasBorder={false} hasShadow={false}>
      <EuiText size="s">{children}</EuiText>
    </EuiPanel>
  );
};

/** The input area of the start state: subdued, with a line at its upper edge. */
ChatPanel.Input = function ChatStartInput({ children }: { children: ReactNode }) {
  const style = useInputAreaStyle();
  return (
    <EuiPanel color="subdued" paddingSize="m" borderRadius="none" hasShadow={false} style={style}>
      {children}
    </EuiPanel>
  );
};

export interface ChatProps {
  /** The accessible name of the list of messages: "Chat zum Entwurf (Name)". */
  label: string;
  /** The accessible name of the area below the handle, for example "Antwort an Claude". */
  inputLabel: string;
  /** The messages, the oldest first. */
  messages: ChatMessage[];
  state: ChatState;
  /** The content of the area below the handle: the field and the send action, or a text. */
  children: ReactNode;
}

/**
 * The messages of a chat above a handle, and the input area below it. The two parts have a fixed
 * height together. The list scrolls inside its part and shows its end after each new message.
 * Put it into `ChatPanel`.
 */
export function Chat({ label, inputLabel, messages, state, children }: ChatProps) {
  const { euiTheme } = useEuiTheme();
  const inputStyle = useInputAreaStyle();
  // The panel of the list cuts what is outside it: the focus ring of the list is inside (PG-12).
  const { width, color } = euiTheme.focus;
  // The class eui-yScroll removes the outline of a focused element: two "&" win over it.
  const focusRing = css`
    &&:focus-visible {
      outline: ${width} solid ${color};
      outline-offset: calc(-1 * ${width});
    }
  `;
  const scrollRef = useRef<HTMLDivElement>(null);
  const count = messages.length;
  // The newest message is at the lower edge: show the end after each message and each state.
  useEffect(() => {
    const list = scrollRef.current;
    if (list) list.scrollTop = list.scrollHeight;
  }, [count, state]);

  const last = stateComment(state);
  const comments = [...messages.map(messageComment), ...(last ? [last] : [])];

  return (
    <EuiResizableContainer direction="vertical" style={{ blockSize: CHAT_HEIGHT }}>
      {(EuiResizablePanel, EuiResizableButton) => (
        <>
          <EuiResizablePanel initialSize={62} minSize="25%" paddingSize="none" scrollable={false}>
            {/* role="log": a screen reader tells a new message. The keyboard scrolls the list. */}
            <div
              ref={scrollRef}
              className={`eui-yScroll ${focusRing}`}
              style={{ blockSize: '100%', padding: euiTheme.size.m }}
              tabIndex={0}
              role="log"
              aria-label={label}
            >
              <EuiCommentList aria-label="Nachrichten" comments={comments} gutterSize="m" />
            </div>
          </EuiResizablePanel>
          <EuiResizableButton accountForScrollbars="both" />
          <EuiResizablePanel
            initialSize={38}
            minSize="20%"
            paddingSize="m"
            color="subdued"
            tabIndex={0}
            aria-label={inputLabel}
            style={inputStyle}
          >
            {children}
          </EuiResizablePanel>
        </>
      )}
    </EuiResizableContainer>
  );
}
