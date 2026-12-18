// The states of a page of the app "Haushaltsbuch" that has no data: no book, or a failed load.
// Each page that reads the book with `useBookData` shows them under its page header.
// EUI pages (read December 2026, CR-15, IM-1): components/templates/page-template/ and its
// guidelines tab ("Empty page content that still needs the page header": the empty prompt of the
// page template next to the page header; "Error and loading states": do not remove the page
// header of the loading state on an error; one empty prompt for each page),
// components/display/empty-prompt/ (`color="danger"` and an icon for an error, `title` as an h2,
// `body`, `actions`), components/navigation/buttons/button/, components/display/icons/.
// Rules: ST-1 to ST-3 (empty state of the type "action only in the chat": no button, the body
// tells what to do in the chat; centered), E-15 with its variant (the error state keeps the frame
// and the page header; one button only when it can help), E-8 and E-11 to E-14 (the problem, the
// cause, the recommendation; active voice), CR-2 (verb and noun), CR-5 (one text for each kind of
// error), L-15, V-13.
import { EuiButton, EuiPageTemplate } from '@elastic/eui';
import type { BookData, ToolErrorKind } from '../data/BookData';
import { ERROR_ICON } from './bundledIcons';

/** The empty state of each page when the book directory has no book (ST-2). */
export const NO_BOOK = {
  title: 'Noch kein Buch',
  body: 'Lege ein Buch im Chat mit /beancount:onboarding an.',
} as const;

export const RELOAD_LABEL = 'Seite neu laden';

/**
 * The texts of the error state for each kind of error. Only an error of the tool has the button
 * "Seite neu laden": a reload cannot help when the server gives no answer or refuses the page.
 */
export const ERROR_STATES: Record<ToolErrorKind, { title: string; body: string; canReload: boolean }> = {
  noAnswer: {
    title: 'Die Seite erreicht das Buch nicht',
    body: 'Die Claude-App ist geschlossen, oder sie hat das Plugin neu gestartet. Öffne die Seite im Chat mit /beancount:report neu.',
    canReload: false,
  },
  refused: {
    title: 'Diese Seite hat keinen Zugang mehr zum Buch',
    body: 'Öffne die Seite im Chat mit /beancount:report neu.',
    canReload: false,
  },
  tool: {
    title: 'Die Seite kann das Buch nicht lesen',
    body: 'Prüfe das Buch im Chat mit /beancount:status.',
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
    return <EuiPageTemplate.EmptyPrompt title={<h2>{NO_BOOK.title}</h2>} body={<p>{NO_BOOK.body}</p>} />;
  }
  const text = ERROR_STATES[state.kind];
  return (
    <EuiPageTemplate.EmptyPrompt
      color="danger"
      iconType={ERROR_ICON}
      title={<h2>{text.title}</h2>}
      body={<p>{text.body}</p>}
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
