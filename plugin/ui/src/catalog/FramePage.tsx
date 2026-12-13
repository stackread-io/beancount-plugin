// Catalog page "Rahmen": shows AppFrame (PT-11) around a short description of its parts.
// EUI pages (CR-15, IM-1): components/templates/page-template/ and its guidelines tab,
// components/layout/page-header/, components/display/text/.
// Rules: PG-1 (title and a description of one sentence), L-11 (a list item that is a full
// sentence ends with a period), V-11 and the glossary ("Haushaltsbuch").
import { EuiPageTemplate, EuiText } from '@elastic/eui';

export function FramePage() {
  return (
    <>
      <EuiPageTemplate.Header
        pageTitle="Rahmen"
        description="Der Rahmen jeder Seite: eine Kopfzeile und das Seitenmenü."
      />
      <EuiPageTemplate.Section>
        <EuiText>
          <ul>
            <li>Die Kopfzeile zeigt links das Logo und die Schaltfläche mit dem Namen des Haushaltsbuchs.</li>
            <li>Die Schaltfläche öffnet die Liste der Haushaltsbücher. Im Katalog heißt sie „Katalog“.</li>
            <li>Die Kopfzeile zeigt rechts die Links „Änderungen ansehen“ und „Dokumentation öffnen“.</li>
            <li>Das Seitenmenü zeigt Bereiche mit einem Symbol und ihre Links. Ein Bereich ist kein Link.</li>
            <li>Der aktuelle Link ist hervorgehoben. Der Rahmen hat keinen Seitenpfad und keine Suche.</li>
            <li>Eine Unterseite hat über ihrem Titel den Link „Zurück zu (Seite)“.</li>
            <li>Auf kleinen Bildschirmen öffnet die Schaltfläche „Menü öffnen“ das Seitenmenü.</li>
          </ul>
        </EuiText>
      </EuiPageTemplate.Section>
    </>
  );
}
