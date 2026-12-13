// The empty state of a page that a later spec builds (spec #131, R9).
// EUI pages (read December 2026, CR-15, IM-1): components/templates/page-template/ and its
// guidelines tab (a fully empty page uses only EuiPageTemplate.EmptyPrompt and hides the page
// header; an empty state has a specific call to action), components/display/empty-prompt/ (a
// title in a heading element, a body, the vertical layout for short text),
// components/navigation/buttons/button/ (a primary action is a filled EuiButton),
// components/display/code/ (EuiCode is for inline code within a body of text).
// Rules: ST-1, CR-10 and AP-14 (title, 2 sentences and an action), ST-2 (if only the chat has the
// action, no button: sentence 2 tells what to do in the chat), ST-3 and PG-1 (the whole page is
// empty: no page header, one primary action at maximum), BU-4 and S-9 (one primary button), CR-2
// (the action has a verb and a noun), L-22 (a slash command in code format inside the sentence).
import { Fragment } from 'react';
import { EuiButton, EuiCode, EuiPageTemplate } from '@elastic/eui';
import { REPORT_TITLE } from '../report/ReportPage';
import { APP_HOME } from './menu';
import type { PlannedPageConfig, Sentence } from './planned';

function SentenceText({ sentence }: { sentence: Sentence }) {
  return (
    <>
      {sentence.map((part, index) =>
        typeof part === 'string' ? (
          <Fragment key={index}>{part}</Fragment>
        ) : (
          <EuiCode key={index}>{part.command}</EuiCode>
        ),
      )}
    </>
  );
}

export interface PlannedPageProps {
  /** The name of the page: the label of its link in the side menu (V-11, spec #131, R5). */
  name: string;
  page: PlannedPageConfig;
}

/**
 * The title is the only heading of the page. It is an `h2`, as on the page "Seite nicht
 * gefunden": the empty prompt of EUI has the size of an `h2`, and the page has no page header
 * (ST-3).
 */
export function PlannedPage({ name, page }: PlannedPageProps) {
  const [shows, untilThen] = page.sentences;
  return (
    <EuiPageTemplate.EmptyPrompt
      title={<h2>{name} ist noch nicht verfügbar</h2>}
      body={
        <p>
          <SentenceText sentence={shows} /> <SentenceText sentence={untilThen} />
        </p>
      }
      actions={
        page.reportAction ? (
          <EuiButton fill href={APP_HOME}>
            {REPORT_TITLE} öffnen
          </EuiButton>
        ) : undefined
      }
    />
  );
}
