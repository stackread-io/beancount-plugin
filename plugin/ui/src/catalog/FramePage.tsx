// Catalog page "Rahmen": shows AppFrame (PT-11) around a short description of its parts.
// EUI pages (CR-15, IM-1): components/templates/page-template/ and its guidelines tab,
// components/layout/page-header/, components/display/text/.
import { EuiPageTemplate, EuiText } from '@elastic/eui';

export function FramePage() {
  return (
    <>
      <EuiPageTemplate.Header
        pageTitle="Rahmen"
        description="Der Rahmen jeder Seite: Kopfzeilen, Seitenpfad und Seitenmenü."
      />
      <EuiPageTemplate.Section>
        <EuiText>
          <ul>
            <li>Kopfzeile 1: Logo und Suche nach Seiten.</li>
            <li>Kopfzeile 2: Seitenpfad und ein Seitenlink.</li>
            <li>Seitenmenü: Gruppen mit Links. Der aktuelle Link ist fett und unterstrichen.</li>
            <li>Auf kleinen Bildschirmen öffnet die Schaltfläche „Menü öffnen“ das Seitenmenü.</li>
          </ul>
        </EuiText>
      </EuiPageTemplate.Section>
    </>
  );
}
