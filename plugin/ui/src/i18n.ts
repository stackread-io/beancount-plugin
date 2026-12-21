// German (Austria) texts for the EUI tokens that the components of plugin/ui render (CR-1, L-1).
// EUI page (CR-15, IM-1): utilities/i18n/ (EuiContext with i18n.mapping).
// EUI gives English defaults; without this mapping, accessible names and messages are English.
// Add the token of each new EUI component to this mapping. The tokens are in
// node_modules/@elastic/eui/i18ntokens.json.
import type { EuiContextProps } from '@elastic/eui';
import { formatCount } from './format';

type Mapping = NonNullable<NonNullable<EuiContextProps['i18n']>['mapping']>;

export const euiI18nMapping: Mapping = {
  // Handle between the messages and the input of a chat (Chat)
  'euiResizableButton.verticalResizerAriaLabel': 'Höhe der Bereiche mit den Pfeiltasten ändern',
  // Side menu (AppFrame)
  'euiSideNav.mobileToggleAriaLabel': 'Menü öffnen oder schließen',
  // A link of the user menu that opens a new tab (AppFrame, A-13)
  'euiExternalLinkIcon.newTarget.screenReaderOnlyText': '(öffnet einen neuen Tab)',
  // Search field (ListTable) and the list of books (AppFrame)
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
  // Table (ListTable)
  'euiBasicTable.caption.emptyState': '(leer)',
  'euiBasicTable.caption.itemCountPart.withTotalItemCount': '{itemCount} von {totalItemCount} Zeilen werden angezeigt.',
  'euiBasicTable.caption.paginationPart.withPageCount': 'Seite {page} von {pageCount}.',
  'euiBasicTable.caption.tableName': 'Tabelle',
  'euiBasicTable.deselectRows': 'Auswahl der Zeilen aufheben',
  'euiBasicTable.noItemsMessage': 'Keine Einträge gefunden',
  'euiBasicTable.selectAllRows': 'Alle Zeilen dieser Seite auswählen',
  'euiBasicTable.selectThisRow': 'Zeile {index} auswählen',
  'euiBasicTable.tablePagination': 'Seiten der Tabelle: {tableCaption}',
  'euiCollapsedItemActions.allActions': 'Weitere Aktionen, Zeile {index}',
  'euiCollapsedItemActions.allActionsDisabled':
    'Die Aktionen einer Zeile sind gesperrt, solange Zeilen ausgewählt sind.',
  'euiCollapsedItemActions.allActionsTooltip': 'Weitere Aktionen',
  'euiTableHeaderCell.titleTextWithDesc': '{innerText}; {description}',
  'euiTableSortMobile.sorting': 'Sortierung',
  // Pagination (ListTable, TB-9)
  'euiTablePagination.allRows': 'Alle Zeilen werden angezeigt',
  'euiTablePagination.rowsPerPage': 'Zeilen pro Seite',
  'euiTablePagination.rowsPerPageOption': '{rowsPerPage} Zeilen',
  'euiTablePagination.rowsPerPageOptionShowAllRows': 'Alle Zeilen anzeigen',
  'euiPagination.collection': 'Seiten',
  'euiPagination.firstRangeAriaLabel': 'Seiten 2 bis {lastPage} ausgelassen',
  'euiPagination.fromEndLabel': 'vom Ende',
  'euiPagination.last': 'Letzte',
  'euiPagination.lastRangeAriaLabel': 'Seiten {firstPage} bis {lastPage} ausgelassen',
  'euiPagination.of': 'von',
  'euiPagination.page': 'Seite',
  'euiPagination.pageOfTotalCompressed': '{page} von {total}',
  'euiPaginationButton.longPageString': 'Seite {page} von {totalPages}',
  'euiPaginationButton.shortPageString': 'Seite {page}',
  'euiPaginationButtonArrow.firstPage': 'Erste Seite',
  'euiPaginationButtonArrow.lastPage': 'Letzte Seite',
  'euiPaginationButtonArrow.nextPage': 'Nächste Seite',
  'euiPaginationButtonArrow.previousPage': 'Vorherige Seite',
  // Filter buttons (ListTable, FL-9)
  'euiFilterButton.filterBadgeActiveAriaLabel': '{count} aktive Filter',
  'euiFilterButton.filterBadgeAvailableAriaLabel': '{count} Filter verfügbar',
  // Popovers, dialogs and toasts (ListTable, ListPage)
  'euiPopover.screenReaderAnnouncement': 'Du bist in einem Dialog. Escape schließt ihn.',
  'euiModal.closeModal': 'Dialog schließen',
  'euiModal.screenReaderModalDialog': 'Du bist in einem Dialog. Escape schließt ihn.',
  'euiContextMenuPanelTitle.ariaLabel': 'Aktuelles Menü schließen:',
  'euiGlobalToastList.clearAllToastsButtonAriaLabel': 'Alle Meldungen schließen',
  'euiGlobalToastList.clearAllToastsButtonDisplayText': 'Alle schließen',
  'euiToast.dismissToast': 'Meldung schließen',
  'euiToast.newNotification': 'Eine neue Meldung wird angezeigt',
  // The accessible name of an EuiIconTip that gives no name of its own. The question-mark icon of
  // a column help has the name "Erklärung zu <Spaltentitel>" (src/list/columns.tsx, H-4).
  'euiIconTip.defaultAriaLabel': 'Erklärung',
  // Skeleton (ListTable, ST-4). contentAriaLabel is the plural of the data type: "Buchungen".
  'euiSkeletonLoading.loadedAriaText': '{contentAriaLabel} geladen',
  'euiSkeletonLoading.loadingAriaText': '{contentAriaLabel} werden geladen',
  // Flyout (DetailFlyout, PT-8). DetailFlyout gives the close button its own name "Details schließen".
  'euiFlyoutCloseButton.ariaLabel': 'Dialog schließen',
  'euiFlyout.screenReaderModalDialog':
    'Du bist in einem Dialog. Escape oder ein Klick auf den abgedunkelten Bereich schließt ihn.',
  'euiFlyout.screenReaderNoOverlayMaskDialog': 'Du bist in einem Dialog. Escape schließt ihn.',
  'euiFlyout.screenReaderFocusTrapShards': 'Mit der Tabulatortaste erreichst du auch die anderen Bereiche der Seite.',
  // The resize handle of a flyout (SyntaxHelp, spec #132 V31)
  'euiResizableButton.horizontalResizerAriaLabel': 'Mit den Pfeiltasten nach links und rechts änderst du die Breite',
  // Collapsible sections (DetailFlyout)
  'euiAccordionChildrenLoading.message': 'Wird geladen',
  // Metric row (ListPage)
  'euiStat.loadingText': 'Kennzahl wird geladen',
};
