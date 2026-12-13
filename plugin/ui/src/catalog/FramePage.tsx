// Catalog page "Rahmen": shows AppFrame (PT-11) around a short description of its parts.
// EUI pages (CR-15, IM-1): components/templates/page-template/ and its guidelines tab,
// components/layout/page-header/, components/display/text/.
// Rules: A-6 (the text names the order of the parts, not a direction), PG-1 (title and a description of one sentence), L-11 (a list item that is a full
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
            <li>Die Kopfzeile beginnt mit dem Logo und der Schaltfläche mit dem Namen des Haushaltsbuchs.</li>
            <li>Die Schaltfläche öffnet die Liste der Haushaltsbücher. Im Katalog heißt sie „Katalog“.</li>
            <li>Zwei Schaltflächen der Kopfzeile schalten die dunkle Ansicht und den hohen Kontrast ein und aus.</li>
            <li>Die Schaltfläche „Sprache wählen“ zeigt die Sprache der App: Deutsch (Österreich).</li>
            <li>Die Links „Änderungen ansehen“ und „Dokumentation öffnen“ öffnen einen neuen Tab.</li>
            <li>Die Kopfzeile endet mit dem Benutzermenü. Es hat den Eintrag „Einstellungen öffnen“.</li>
            <li>Das Seitenmenü zeigt Bereiche mit einem Symbol und ihre Links. Ein Bereich ist kein Link.</li>
            <li>Der aktuelle Link ist hervorgehoben. Der Rahmen hat keinen Seitenpfad und keine Suche.</li>
            <li>Eine Unterseite hat vor ihrem Titel den Link „Zurück zu (Seite)“.</li>
            <li>Auf kleinen Bildschirmen öffnet die Schaltfläche „Menü öffnen“ das Seitenmenü.</li>
            <li>Auf kleinen Bildschirmen zeigt das Benutzermenü auch die Ansichten, die Sprache und die zwei Links.</li>
          </ul>
        </EuiText>
      </EuiPageTemplate.Section>
    </>
  );
}
