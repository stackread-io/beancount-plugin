// The states of a page of the app "Haushaltsbuch" that has no data: no book, or a failed load.
// Each page that reads the book with `useBookData` shows them under its page header.
// EUI pages (read December 2026, CR-15, IM-1): components/templates/page-template/ and its
// guidelines tab ("Empty page content that still needs the page header": the empty prompt of the
// page template next to the page header; "Error and loading states": do not remove the page
// header of the loading state on an error; one empty prompt for each page),
// components/display/empty-prompt/ (`color="danger"` and an icon for an error, `title` as an h2,
// `body`, `actions`), components/navigation/buttons/button/, components/display/icons/,
// components/display/code/ (EuiCode for inline code within a body of text).
// Rules: ST-1 to ST-3 (empty state of the type "action only in the chat": no button, the body
// tells what to do in the chat; centered), E-15 with its variant (the error state keeps the frame
// and the page header; one button only when it can help), E-8 and E-11 to E-14 (the problem, the
// cause, the recommendation; active voice), CR-2 (verb and noun), CR-5 (one text for each kind of
// error), L-15, L-22 (a slash command in code format inside the sentence), V-13.
import { EuiButton, EuiCode, EuiPageTemplate } from '@elastic/eui';
import type { BookData, ToolErrorKind } from '../data/BookData';
import { ERROR_ICON } from './bundledIcons';

/** A text with one slash command: the text before, the command, the text after (L-22). */
export interface CommandText {
  before: string;
  command: string;
  after: string;
}

/** The text as one string, for example for a test or a label. */
export function commandTextString(text: CommandText): string {
  return `${text.before}${text.command}${text.after}`;
}

/** The text with the command in code format inside the sentence (L-22). */
export function CommandTextView({ text }: { text: CommandText }) {
  return (
    <>
      {text.before}
      <EuiCode>{text.command}</EuiCode>
      {text.after}
    </>
  );
}

/** The empty state of each page when the book directory has no book (ST-2). */
export const NO_BOOK: { title: string; body: CommandText } = {
  title: 'Noch kein Buch',
  body: { before: 'Lege ein Buch im Chat mit ', command: '/beancount:onboarding', after: ' an.' },
};

export const RELOAD_LABEL = 'Seite neu laden';

/** The recommendation of an error that only a new page can repair (E-14). */
const OPEN_AGAIN: CommandText = { before: 'Öffne die Seite im Chat mit ', command: '/beancount:report', after: ' neu.' };

/**
 * The texts of the error state for each kind of error. Only an error of the tool has the button
 * "Seite neu laden": a reload cannot help when the server gives no answer or refuses the page.
 */
export const ERROR_STATES: Record<ToolErrorKind, { title: string; body: CommandText; canReload: boolean }> = {
  noAnswer: {
    title: 'Die Seite erreicht das Buch nicht',
    body: {
      ...OPEN_AGAIN,
      before: `Die Claude-App ist geschlossen, oder sie hat das Plugin neu gestartet. ${OPEN_AGAIN.before}`,
    },
    canReload: false,
  },
  refused: {
    title: 'Diese Seite hat keinen Zugang mehr zum Buch',
    body: OPEN_AGAIN,
    canReload: false,
  },
  tool: {
    title: 'Die Seite kann das Buch nicht lesen',
    body: { before: 'Prüfe das Buch im Chat mit ', command: '/beancount:status', after: '.' },
    canReload: true,
  },
};

/** A state of `useBookData` without data. */
export type StateWithoutData = Extract<BookData<unknown>, { status: 'noBook' | 'error' }>;

export function hasNoData<T>(data: BookData<T>): data is StateWithoutData {
  return data.status === 'noBook' || data.status === 'error';
}

export interface PageStateProps {
  state: StateWithoutData;
  /** The action of "Seite neu laden". The default loads the page again. */
  onReload?: () => void;
}

/** The section of a page without data. Put it under the page header of the page. */
export function PageState({ state, onReload = () => window.location.reload() }: PageStateProps) {
  if (state.status === 'noBook') {
    return (
      <EuiPageTemplate.EmptyPrompt
        title={<h2>{NO_BOOK.title}</h2>}
        body={
          <p>
            <CommandTextView text={NO_BOOK.body} />
          </p>
        }
      />
    );
  }
  const text = ERROR_STATES[state.kind];
  return (
    <EuiPageTemplate.EmptyPrompt
      color="danger"
      iconType={ERROR_ICON}
      title={<h2>{text.title}</h2>}
      body={
        <p>
          <CommandTextView text={text.body} />
        </p>
      }
      actions={
        text.canReload ? (
          <EuiButton fill color="danger" onClick={onReload}>
            {RELOAD_LABEL}
          </EuiButton>
        ) : undefined
      }
    />
  );
}
