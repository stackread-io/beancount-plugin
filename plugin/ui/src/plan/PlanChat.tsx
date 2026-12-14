// The chat of the pages of "Plan" with its input (spec #134, ADR 0013, PT-14): the field for a
// goal on "Neuer Plan", and for each state of a draft the way to Claude, the field for an answer
// or a message, or one sentence. A message of the end user is a task for Claude: the tool
// `request_claude_task` stores it, and the end user starts it in the Claude desktop app.
// EUI pages (read December 2026, CR-15, IM-1): components/forms/selection/combo-box/ ("Single
// selection": `singleSelection={{ asPlainText: true }}`, `options`, `selectedOptions`,
// `onChange`; without `onCreateOption` the end user cannot create an option; `isDisabled`),
// components/forms/text/ (`EuiTextArea` for a text of more than one line; a label that tells
// what the field is; hint text outside the field, short; a placeholder only if it adds value), components/forms/layouts/row/ (`EuiFormRow`
// gives the field its `label` and `helpText`; `fullWidth` on the row and on the control),
// components/navigation/buttons/button/ (a filled `EuiButton` for the primary action, a regular
// one for a secondary action, `EuiButtonEmpty` for a complementary action; a button with `href`
// renders a link; `isLoading`, `isDisabled`), components/display/callout/ (`title` and `text`;
// always a title; the danger color with the warning icon for an error; `size="s"` for a callout
// with a permanent place; `announceOnMount` for a callout that shows after an action of the
// user), components/display/code/ (`EuiCode` for inline code), components/layout/flex/.
// Rules: P-2 and spec #134, Q23 (the start shows only the chat), Q30 and H-18 (examples in a
// combo box above the text area; a selected example goes into the text area), P-3 and H-20b
// (each field has a visible label, "(optional)" and no asterisk, no placeholder), V-18 and H-16
// (the limit of the plan is the hint text of the field for the goal), CR-2, V-10, W-3 and S-9
// (each action has a verb and a noun; one primary button for each group, at the right end; the
// send button has no fill while the page has the primary action of a proposal), CR-8 and BU-4,
// V-17 (the buttons of the answers), E-12 to E-14 and E-16 (a write that fails: an error banner
// above the chat with the problem, the cause and what to do; the field keeps its text; a server
// that does not answer shows the banner of the app), L-22 (a slash command in code format),
// A-13 (the link to the Claude desktop app has `rel="noreferrer"`; it opens an app, not a page,
// so it opens no new tab), HS-10 (the chat shows the stored message without a reload by hand),
// V-1 ("du"), V-11 (one word for one thing: "Nachricht", "Antwort", "Ziel").
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  copyToClipboard,
  EuiButton,
  EuiButtonEmpty,
  EuiCallOut,
  EuiCode,
  EuiComboBox,
  EuiFlexGroup,
  EuiFlexItem,
  EuiFormRow,
  EuiSpacer,
  EuiText,
  EuiTextArea,
  type EuiComboBoxOptionOption,
} from '@elastic/eui';
import { ERROR_ICON } from '../app/bundledIcons';
import { Chat, ChatPanel, type ChatState } from '../chat/Chat';
import { claudeChatLink, openClaudeChat } from '../chat/claudeLink';
import { useBookWrite, useWorkingData, type ToolErrorKind } from '../data/BookData';
import type { ClaudeTask, DataSource, PlanDraft } from '../data/DataSource';

/** The action that creates a plan: the first message, and each link to "Neuer Plan" (spec #134, Q28). */
export const CREATE_PLAN = 'Plan erstellen';

/** The example goals of "Neuer Plan". The plugin has a skill for the first one (spec #134, Q15). */
export const GOAL_EXAMPLES = [
  'Ich will in 2 Jahren schuldenfrei sein.',
  'Ich will bis Juli 2027 für einen Urlaub 2.400 € sparen.',
  'Ich will pro Monat 200 € weniger ausgeben.',
] as const;

/** The limit of a plan that Claude writes (V-18). */
export const PLAN_LIMIT =
  'Der Plan rechnet mit den Zahlen deines Haushaltsbuchs. Er ist keine Finanzberatung. Prüf die Beträge vor der Freigabe.';

const INTRO =
  'Beschreib dein Ziel in eigenen Worten: Claude stellt dir Fragen und rechnet dann einen Plan aus den Zahlen deines Haushaltsbuchs.';

/** The texts of the input area while a message waits for Claude (spec #134, "UI text"). */
export const WAITING = {
  title: 'Claude antwortet in der Claude-App',
  text: 'Diese Seite kann Claude nicht selbst starten. Öffne den Chat der Claude-App und sende dort die vorbereitete Nachricht. Die Antwort erscheint dann hier.',
  open: 'Chat öffnen',
  copy: 'Nachricht kopieren',
  copied: 'Nachricht kopiert',
} as const;

const ANSWERING = 'Die Antwort von Claude erscheint hier, sobald sie fertig ist.';

/** The key of the open tasks in the provider. */
export const TASKS_KEY = 'claudeTasks';
export const loadTasks = (source: DataSource): Promise<ClaudeTask[]> => source.claudeTasks().then((answer) => answer.tasks);

/** A write that failed with an answer of the server. Without an answer, the app shows its banner. */
type WriteErrorKind = Exclude<ToolErrorKind, 'noAnswer'>;

export const WRITE_ERROR_TITLE = 'Die Nachricht ist nicht gespeichert';

/** The error banner of a message that the book did not store (E-16): problem, cause, what to do. */
function WriteError({ kind }: { kind: WriteErrorKind | null }) {
  if (kind === null) return null;
  return (
    <>
      <EuiCallOut
        color="danger"
        iconType={ERROR_ICON}
        title={WRITE_ERROR_TITLE}
        announceOnMount
        text={
          kind === 'refused' ? (
            <p>
              Diese Seite hat keinen Zugang mehr zum Buch. Kopier deinen Text und öffne die Seite im Chat mit{' '}
              <EuiCode>/beancount:report</EuiCode> neu.
            </p>
          ) : (
            <p>
              Das Buch hat die Nachricht nicht angenommen. Sende sie noch einmal. Wenn der Fehler bleibt, prüfe das Buch im Chat mit{' '}
              <EuiCode>/beancount:status</EuiCode>.
            </p>
          )
        }
      />
      <EuiSpacer size="m" />
    </>
  );
}

/**
 * Send a message of the end user as a task for Claude: on the draft `draftId`, or on a new
 * draft. `send` gives the stored task, or null when the write failed. `error` is the kind of the
 * last error that the page shows.
 */
function useSend(draftId?: string) {
  const write = useBookWrite();
  const [isSending, setSending] = useState(false);
  const [error, setError] = useState<WriteErrorKind | null>(null);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  const send = useCallback(
    async (text: string): Promise<ClaudeTask | null> => {
      setSending(true);
      setError(null);
      const result = await write((source) => source.sendMessage(text, draftId));
      if (mounted.current) {
        setSending(false);
        if (!result.ok && result.kind !== 'noAnswer') setError(result.kind);
      }
      return result.ok ? result.value : null;
    },
    [write, draftId],
  );
  return { send, isSending, error };
}

/** The row of the send action: one primary button at the right end (S-9). */
function SendButton({ label, fill, isDisabled, isLoading, onClick }: { label: string; fill: boolean; isDisabled: boolean; isLoading: boolean; onClick: () => void }) {
  return (
    <EuiFlexGroup justifyContent="flexEnd" responsive={false}>
      <EuiFlexItem grow={false}>
        <EuiButton fill={fill} isDisabled={isDisabled} isLoading={isLoading} onClick={onClick}>
          {label}
        </EuiButton>
      </EuiFlexItem>
    </EuiFlexGroup>
  );
}

/**
 * The task of the draft that the end user just created on "Neuer Plan". The page of the draft
 * puts the focus on "Chat öffnen" and has the prompt also before the list of tasks has it.
 */
let createdTask: ClaudeTask | null = null;

export interface NewPlanChatProps {
  /** The drafts of the book. The page of a new draft opens when the list has it. */
  drafts: ReadonlyArray<Pick<PlanDraft, 'id'>>;
  /** Open the page of the draft with this `id`. */
  onOpenDraft: (id: string) => void;
}

/**
 * The panel "Chat mit Claude" of "Neuer Plan": one sentence, the examples, the field for the goal
 * and "Plan erstellen". The button stores the goal as a task on a new draft, opens the Claude
 * desktop app with the prompt of the task and then opens the page of the draft.
 */
export function NewPlanChat({ drafts, onOpenDraft }: NewPlanChatProps) {
  const { send, isSending, error } = useSend();
  const goalRef = useRef<HTMLTextAreaElement | null>(null);
  const [example, setExample] = useState<Array<EuiComboBoxOptionOption<string>>>([]);
  const [goal, setGoal] = useState('');
  const [created, setCreated] = useState<ClaudeTask | null>(null);
  const isBusy = isSending || created !== null;

  // The page of the draft opens when the page has the draft. It gets the prompt from
  // `createdTask`: Claude can end the task before the page loads the list of the open tasks.
  const hasDraft = created !== null && drafts.some((draft) => draft.id === created.draft_id);
  useEffect(() => {
    if (created === null || !hasDraft) return;
    createdTask = created;
    onOpenDraft(created.draft_id);
  }, [created, hasDraft, onOpenDraft]);

  const create = async () => {
    const task = await send(goal.trim());
    if (task === null) {
      // The button was not available during the write: the focus goes back to the field.
      goalRef.current?.focus();
      return;
    }
    // At once after the answer: a browser opens an app only a short time after a click.
    openClaudeChat(task.prompt);
    setCreated(task);
  };

  return (
    <>
      <WriteError kind={error} />
      <ChatPanel>
        <ChatPanel.Intro>
          <p>{INTRO}</p>
        </ChatPanel.Intro>
        <ChatPanel.Input label="Ziel für Claude">
          <EuiFormRow label="Beispiel (optional)" fullWidth>
            <EuiComboBox
              fullWidth
              singleSelection={{ asPlainText: true }}
              options={GOAL_EXAMPLES.map((label) => ({ label }))}
              selectedOptions={example}
              isDisabled={isBusy}
              onChange={(selected) => {
                setExample(selected);
                // The example is the start of the goal: the end user changes it in the text area.
                if (selected[0]) setGoal(selected[0].label);
              }}
            />
          </EuiFormRow>
          <EuiFormRow label="Ziel" helpText={PLAN_LIMIT} fullWidth>
            <EuiTextArea
              fullWidth
              rows={3}
              resize="vertical"
              value={goal}
              readOnly={isBusy}
              inputRef={(element) => {
                goalRef.current = element;
              }}
              onChange={(event) => setGoal(event.target.value)}
            />
          </EuiFormRow>
          <EuiSpacer size="m" />
          <SendButton label={CREATE_PLAN} fill isDisabled={goal.trim() === ''} isLoading={isBusy} onClick={() => void create()} />
        </ChatPanel.Input>
      </ChatPanel>
    </>
  );
}

/** The way to Claude while a message waits: the reason, "Chat öffnen" and "Nachricht kopieren". */
function Waiting({ prompt, focusOpen }: { prompt: string | null; focusOpen: boolean }) {
  const [copied, setCopied] = useState<string | null>(null);
  const openRef = useRef<HTMLAnchorElement & HTMLButtonElement>(null);
  const hasPrompt = prompt !== null;
  useEffect(() => {
    // The end user just sent the message: the next step is this button.
    if (focusOpen && hasPrompt) openRef.current?.focus();
  }, [focusOpen, hasPrompt]);
  const isCopied = hasPrompt && copied === prompt;
  return (
    <>
      <EuiCallOut size="s" iconType="clock" heading="h3" title={WAITING.title} text={<p>{WAITING.text}</p>} />
      <EuiSpacer size="m" />
      <EuiFlexGroup justifyContent="flexEnd" gutterSize="s" responsive={false} wrap>
        <EuiFlexItem grow={false}>
          <EuiButtonEmpty
            iconType={isCopied ? 'check' : 'copy'}
            isDisabled={!hasPrompt}
            onClick={() => {
              if (hasPrompt && copyToClipboard(prompt)) setCopied(prompt);
            }}
          >
            {/* A screen reader tells the new label of the button that has the focus. */}
            <span aria-live="polite">{isCopied ? WAITING.copied : WAITING.copy}</span>
          </EuiButtonEmpty>
        </EuiFlexItem>
        <EuiFlexItem grow={false}>
          {hasPrompt ? (
            <EuiButton fill href={claudeChatLink(prompt)} rel="noreferrer" buttonRef={openRef}>
              {WAITING.open}
            </EuiButton>
          ) : (
            <EuiButton fill isDisabled>
              {WAITING.open}
            </EuiButton>
          )}
        </EuiFlexItem>
      </EuiFlexGroup>
    </>
  );
}

/** The field for an answer or a message, and its send button. */
function MessageForm({
  label,
  action,
  fill,
  text,
  isBusy,
  onChange,
  onSend,
}: {
  label: string;
  action: string;
  fill: boolean;
  text: string;
  isBusy: boolean;
  onChange: (text: string) => void;
  /** Gives true when the message is stored. */
  onSend: () => Promise<boolean>;
}) {
  const fieldRef = useRef<HTMLTextAreaElement | null>(null);
  const sendAndKeepFocus = async () => {
    // The button was not available during the write: after an error the focus goes to the field.
    if (!(await onSend())) fieldRef.current?.focus();
  };
  return (
    <>
      <EuiFormRow label={label} fullWidth>
        <EuiTextArea
          fullWidth
          rows={2}
          resize="vertical"
          value={text}
          readOnly={isBusy}
          inputRef={(element) => {
            fieldRef.current = element;
          }}
          onChange={(event) => onChange(event.target.value)}
        />
      </EuiFormRow>
      <EuiSpacer size="m" />
      <SendButton label={action} fill={fill} isDisabled={text.trim() === ''} isLoading={isBusy} onClick={() => void sendAndKeepFocus()} />
    </>
  );
}

/** The accessible name of the input area for each state of the chat. */
const INPUT_LABELS: Record<ChatState, string> = {
  waiting: 'Nächster Schritt',
  answering: 'Nächster Schritt',
  question: 'Antwort an Claude',
  result: 'Nachricht an Claude',
};

export interface DraftChatProps {
  draft: PlanDraft;
  /** The state of the chat for the state of the draft. */
  state: ChatState;
  /**
   * True: the page has the primary action of the proposal, "Plan freigeben". Then the send
   * button has no fill (S-9).
   */
  hasPrimaryAction: boolean;
}

/**
 * The panel "Chat mit Claude" of a draft: the messages, and the input for the state of the draft.
 * - `waiting`: "Claude antwortet in der Claude-App" with "Chat öffnen" and "Nachricht kopieren".
 * - `answering`: one sentence, no field.
 * - `question`: one button for each answer of the question, the field "Antwort" and "Antwort senden".
 * - `result`: the field "Nachricht" and "Nachricht senden".
 */
export function DraftChat({ draft, state, hasPrimaryAction }: DraftChatProps) {
  const tasks = useWorkingData(TASKS_KEY, loadTasks);
  const { send, isSending, error } = useSend(draft.id);
  const [text, setText] = useState('');
  // The task of the last message that this page sent, and the number of messages before it.
  const [sent, setSent] = useState<{ task: ClaudeTask; before: number } | null>(null);
  // The task of the goal when the end user just created this draft on "Neuer Plan".
  const [created] = useState(() => (createdTask?.draft_id === draft.id ? createdTask : null));
  // The end user sent a message on this page, or just created the draft.
  const [focusOpen, setFocusOpen] = useState(created !== null);
  useEffect(() => {
    if (createdTask?.draft_id === draft.id) createdTask = null;
  }, [draft.id]);

  const count = draft.messages.length;
  // Until the chat shows the stored message, a second click must not send it again.
  const isBusy = isSending || sent?.before === count;

  const sendMessage = async (value: string): Promise<boolean> => {
    const task = await send(value);
    if (task === null) return false;
    setText('');
    setSent({ task, before: count });
    setFocusOpen(true);
    return true;
  };

  // The prompt of the newest open task of the draft. The list of the tasks can be older than the
  // draft for a moment: then the task that this page sent, or the task of the new draft, has the
  // prompt. The prompt names the draft, not the message: each task of a draft has the same one.
  const open = tasks.status === 'ready' ? tasks.data.filter((task) => task.draft_id === draft.id) : [];
  const prompt = open[open.length - 1]?.prompt ?? sent?.task.prompt ?? created?.prompt ?? null;
  // A stopped write can leave a message without a task: the end user sends a message again.
  const hasNoTask = state === 'waiting' && tasks.status === 'ready' && prompt === null;

  const form = (label: string, action: string, fill: boolean) => (
    <MessageForm label={label} action={action} fill={fill} text={text} isBusy={isBusy} onChange={setText} onSend={() => sendMessage(text.trim())} />
  );

  return (
    <>
      <WriteError kind={error} />
      <ChatPanel>
        <Chat
          label={`Chat zum Entwurf ${draft.name}`}
          inputLabel={hasNoTask ? INPUT_LABELS.result : INPUT_LABELS[state]}
          messages={draft.messages}
          state={state}
          onAnswer={(answer) => void sendMessage(answer)}
          isAnswerDisabled={isBusy}
        >
          {state === 'answering' ? (
            <EuiText size="s">
              <p>{ANSWERING}</p>
            </EuiText>
          ) : state === 'question' ? (
            form('Antwort', 'Antwort senden', true)
          ) : state === 'result' || hasNoTask ? (
            form('Nachricht', 'Nachricht senden', !hasPrimaryAction)
          ) : (
            <Waiting prompt={prompt} focusOpen={focusOpen} />
          )}
        </Chat>
      </ChatPanel>
    </>
  );
}
