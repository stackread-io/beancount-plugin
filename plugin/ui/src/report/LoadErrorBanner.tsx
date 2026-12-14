// Error banner of the page "Bericht" (E-16): the file local.json of a local book cannot be read.
// EUI page (read December 2026, CR-15, IM-1): components/display/callout/ (the danger color for
// an error, always a title, title and text, callouts in the order error, warning, info;
// announceOnMount only for a callout that shows after a user action).
// Only the demo source gives this error (src/data/demoSource.ts): `npm run dev` with a local.json.
// Rules: CR-5, E-2 (the page can show: it shows the demo household), E-11 and L-15 (active voice),
// E-12 (the title is the problem), E-13 (the cause: the line or the entry), E-14 (the recommendation), E-16 and
// implementation.md (danger color with the warning icon), ST-2 (error while loading), E-8 (no
// "ungültig"), F-13 (the line number through format.ts). The export is a command outside the app,
// so the banner has no button.
import { EuiCallOut, EuiSpacer } from '@elastic/eui';
import { formatCount } from '../format';
import type { LoadError } from './types';

/** The cause of the error in one sentence (E-13). */
function cause({ line, entry }: LoadError): string {
  if (line !== null) return `Die Datei local.json hat einen Fehler in Zeile ${formatCount(line)}.`;
  if (entry) return `In der Datei local.json fehlt der Eintrag „${entry}“, oder er hat eine andere Form.`;
  return 'Die Datei local.json hat einen Fehler.';
}

export interface LoadErrorBannerProps {
  error: LoadError;
  /** The subject of the last sentence: what shows the demo household (V-11). Default: the report. */
  shownBy?: string;
}

export function LoadErrorBanner({ error, shownBy = 'der Bericht' }: LoadErrorBannerProps) {
  return (
    <>
      <EuiCallOut
        color="danger"
        iconType="warning"
        title="Das Buch kann nicht gelesen werden"
        text={`${cause(error)} Exportiere das Buch erneut. Bis dahin zeigt ${shownBy} das Testbuch.`}
      />
      <EuiSpacer size="l" />
    </>
  );
}
