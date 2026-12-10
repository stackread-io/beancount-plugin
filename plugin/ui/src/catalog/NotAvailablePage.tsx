// Catalog page for a hash without a component.
// EUI pages (CR-15, IM-1): components/templates/page-template/ and its guidelines tab
// (a fully empty page uses EuiPageTemplate.EmptyPrompt without a page header),
// components/display/empty-prompt/, components/navigation/buttons/button/.
// Rules: ST-1 (empty state with title, description and action), CR-2 (verb and noun),
// V-13 (tell the real cause).
import { EuiButton, EuiPageTemplate } from '@elastic/eui';

const TEXTS = {
  // A link of the menu for a component that a later ticket of spec #41 adds.
  planned: {
    title: 'Komponente noch nicht verfügbar',
    body: 'Ein späteres Ticket fügt diese Komponente dem Katalog hinzu.',
  },
  // A hash that the menu does not have.
  unknown: {
    title: 'Seite nicht gefunden',
    body: 'Der Katalog hat keine Seite mit dieser Adresse.',
  },
} as const;

export function NotAvailablePage({
  homeHash,
  reason,
}: {
  homeHash: string;
  reason: keyof typeof TEXTS;
}) {
  const text = TEXTS[reason];
  return (
    <EuiPageTemplate.EmptyPrompt
      title={<h2>{text.title}</h2>}
      body={<p>{text.body}</p>}
      actions={
        <EuiButton fill href={homeHash}>
          Rahmen öffnen
        </EuiButton>
      }
    />
  );
}
