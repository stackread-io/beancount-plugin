// German (Austria) texts for the EUI tokens that the components of plugin/ui render (CR-1, L-1).
// EUI page (CR-15, IM-1): utilities/i18n/ (EuiContext with i18n.mapping).
// EUI gives English defaults; without this mapping, accessible names and messages are English.
// Add the token of each new EUI component to this mapping. The tokens are in
// node_modules/@elastic/eui/i18ntokens.json.
import type { EuiContextProps } from '@elastic/eui';
import { formatCount } from './format';

type Mapping = NonNullable<NonNullable<EuiContextProps['i18n']>['mapping']>;

export const euiI18nMapping: Mapping = {
  // Breadcrumbs (AppFrame)
  'euiBreadcrumbs.nav.ariaLabel': 'Seitenpfad',
  'euiBreadcrumb.collapsedBadge.ariaLabel': 'Ausgeblendete Einträge des Seitenpfads anzeigen',
  'euiBreadcrumb.popoverAriaLabel': 'Diese Schaltfläche öffnet und schließt die ausgeblendeten Einträge.',
  // Header links (AppFrame)
  'euiHeaderLinks.appNavigation': 'Seitenlinks',
  'euiHeaderLinks.openNavigationMenu': 'Menü öffnen',
  // Side menu (AppFrame)
  'euiSideNav.mobileToggleAriaLabel': 'Menü öffnen oder schließen',
  // Search field and sitewide search (AppFrame)
  'euiFieldSearch.clearSearchButtonLabel': 'Suche leeren',
  'euiSelectable.loadingOptions': 'Optionen werden geladen',
  'euiSelectable.noAvailableOptions': 'Keine Optionen verfügbar',
  'euiSelectable.noMatchingOptions': '{searchValue} passt zu keiner Option',
  'euiSelectable.placeholderName': 'Optionen filtern',
  'euiSelectable.screenReaderInstructions':
    'Mit den Pfeiltasten wechselst du zwischen den Optionen. Die Eingabetaste wählt eine Option aus. Escape schließt die Liste.',
  'euiSelectable.searchResults': (values: object) => {
    const { resultsLength } = values as { resultsLength: number };
    return `${formatCount(resultsLength)} ${resultsLength === 1 ? 'Ergebnis' : 'Ergebnisse'} verfügbar`;
  },
  'euiSelectableListItem.checkOptionInstructions': 'Die Eingabetaste wählt diese Option aus.',
  'euiSelectableListItem.uncheckOptionInstructions': 'Die Eingabetaste hebt die Auswahl dieser Option auf.',
  'euiSelectableTemplateSitewide.loadingResults': 'Ergebnisse werden geladen',
  'euiSelectableTemplateSitewide.noResults': 'Keine Ergebnisse',
  'euiSelectableTemplateSitewide.onFocusBadgeGoTo': 'Öffnen',
  'euiSelectableTemplateSitewide.searchPlaceholder': 'Seiten durchsuchen',
};
