// PROTOTYPE of spec #450 (branch proto/2026-12-20-eui-help-patterns). Throwaway code: do not copy
// it into `main`. One source for the definition of each term (V-11, H-27), the variant of the
// prototype from the address, and the switch bar of the dev server.
// EUI pages (read 2026-12-20, CR-15): patterns/help-content/, components/display/tooltip/,
// components/containers/popover/, components/layout/bottom-bar/, components/navigation/button/.
import { EuiBottomBar, EuiButton, EuiFlexGroup, EuiFlexItem, EuiText } from '@elastic/eui';

/** One term with its definition. The text of each definition is a draft. */
export interface Term {
  term: string;
  definition: string;
}

const define = (term: string, definition: string): Term => ({ term, definition });

/** The one definition of each term (V-11). A legend and a tooltip read the same text. */
export const TERMS = {
  budget: define('Budget', 'Der Betrag, den du für eine Kategorie in einem Monat geplant hast.'),
  spent: define('Ausgegeben', 'Die Summe der gebuchten Ausgaben der Kategorie in diesem Monat.'),
  difference: define('Unterschied', 'Ausgegeben minus Budget.'),
  balanceAfter: define('Kontostand danach', 'Der erwartete Stand des Girokontos nach dieser Zahlung.'),
  alreadySpent: define('Schon ausgegeben', 'Die gebuchten variablen Ausgaben des Monats bis heute.'),
  inForecast: define(
    'Im Forecast',
    'Das Budget minus die schon gebuchten Ausgaben des Monats. Der Forecast verteilt den Betrag gleichmäßig auf die restlichen Tage.',
  ),
  surplus: define('Überschuss', 'Einnahmen minus Ausgaben.'),
  savingsRate: define('Sparquote', 'Der Anteil des Überschusses an den Einnahmen.'),
  fixedCosts: define('Fixkosten', 'Ausgaben, die sich jeden Monat wiederholen, zum Beispiel die Miete.'),
  netWorth: define('Nettovermögen', 'Vermögen minus Schulden.'),
  debtFree: define('Schuldenfrei in', 'Die Zeit, bis alle Schulden bezahlt sind, wenn jeder Monat wie der übliche Monat verläuft.'),
  lowestBalance: define('Tiefster Kontostand', 'Der niedrigste erwartete Stand des Girokontos bis zum Jahresende.'),
} as const;

/** The one text of the link of a legend of definitions (H-25, V-11). */
export const TERMS_LINK = 'Begriffe anzeigen';

/** The text of a tooltip: it starts with the full term (H-6). */
export function tooltipOf(item: Term): string {
  return `${item.term}: ${item.definition}`;
}

export type ProtoVariant = 'A' | 'B';

/** The variant from the address: "/?variant=B#bericht". The default is A. */
export function protoVariant(): ProtoVariant {
  return new URLSearchParams(window.location.search).get('variant') === 'B' ? 'B' : 'A';
}

const VARIANT_TEXT: Record<ProtoVariant, string> = {
  A: 'Variante A: ein Link „Begriffe anzeigen“ für eine Tabelle mit 2 oder mehr Begriffen, ein Fragezeichen für einen einzelnen Begriff.',
  B: 'Variante B: ein Fragezeichen mit Tooltip an jedem Spaltentitel, kein Link.',
};

/** The switch bar of the prototype. The production build does not show it. */
export function VariantBar() {
  if (!import.meta.env.DEV) return null;
  const variant = protoVariant();
  const other: ProtoVariant = variant === 'A' ? 'B' : 'A';
  return (
    <EuiBottomBar paddingSize="s">
      <EuiFlexGroup alignItems="center" gutterSize="m" responsive={false}>
        <EuiFlexItem>
          <EuiText size="s">
            <p>Prototyp Spec #450. {VARIANT_TEXT[variant]}</p>
          </EuiText>
        </EuiFlexItem>
        <EuiFlexItem grow={false}>
          <EuiButton size="s" color="text" href={`/?variant=${other}${window.location.hash}`}>
            Variante {other} anzeigen
          </EuiButton>
        </EuiFlexItem>
      </EuiFlexGroup>
    </EuiBottomBar>
  );
}
