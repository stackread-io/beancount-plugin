// The error banner of the app "Haushaltsbuch" (E-16): the server of the book gives no answer, and
// the page shows its last data. AppFrame shows it at the top of the page, above the page header.
// EUI pages (read December 2026, CR-15, IM-1): components/display/callout/ (danger color for an
// error, always a title, `title` and `text`, few callouts; `text` accepts inline elements),
// components/templates/page-template/ (a section holds content of the page), components/display/icons/
// (src/app/bundledIcons.ts), components/display/code/ (EuiCode for inline code within text).
// Rules: E-16 and HS-10 (one banner, only while the page shows data), E-11 and L-15 (active
// voice), E-12 (the title is the problem), E-13 (the cause), E-14 (the recommendation), ST-2 (the
// action is in the chat: no button), L-22 (the slash command in code format), V-13.
import { EuiCallOut, EuiPageTemplate } from '@elastic/eui';
import { useConnectionLost } from '../data/BookData';
import { ERROR_ICON } from './bundledIcons';
import { CommandTextView, ERROR_STATES, type CommandText } from './PageState';

export const CONNECTION_LOST_TITLE = 'Die Verbindung zum Buch ist unterbrochen';
export const CONNECTION_LOST_TEXT: CommandText = {
  ...ERROR_STATES.noAnswer.body,
  before: `Die Seite zeigt den letzten Stand. ${ERROR_STATES.noAnswer.body.before}`,
};

/** The banner, or nothing while the connection works or the page shows no data. */
export function ConnectionBanner() {
  if (!useConnectionLost()) return null;
  return (
    <EuiPageTemplate.Section grow={false} paddingSize="m" bottomBorder>
      <EuiCallOut color="danger" iconType={ERROR_ICON} title={CONNECTION_LOST_TITLE} text={<CommandTextView text={CONNECTION_LOST_TEXT} />} />
    </EuiPageTemplate.Section>
  );
}
