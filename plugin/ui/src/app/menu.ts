// Side menu of the app "Haushaltsbuch" (PT-11, spec #131, Q7). No EUI component: a typed
// configuration for AppFrame, with the titles of the pages "Übersicht", "Forecast", "Kennzahlen" and "Jahresbericht". The words are the words of the target group "Private" (glossary,
// V-11): "Budget" is the amounts of a period, "Plan" is the way to a goal.
import type { MenuConfig } from '../frame/menu';
import { FORECAST_HASH, FORECAST_TITLE, OVERVIEW_HASH, OVERVIEW_TITLE } from '../budget/overview';
import { KENNZAHLEN_HASH, KENNZAHLEN_TITLE } from '../kennzahlen/keyFigures';
import { JOURNAL_HASH, JOURNAL_TITLE } from '../konten/JournalPage';
import { REPORT_HOME, REPORT_TITLE } from '../report/ReportPage';

/**
 * The start page of the app: the page "Budget > Übersicht" (Q12 and Q19 of ADR 0014). The logo
 * link and an address without a hash open it.
 */
export const APP_HOME = OVERVIEW_HASH;

export const appMenu: MenuConfig = {
  groups: [
    {
      title: 'Budget',
      icon: 'payment',
      links: [
        { label: OVERVIEW_TITLE, hash: OVERVIEW_HASH },
        { label: FORECAST_TITLE, hash: FORECAST_HASH },
      ],
    },
    {
      title: 'Konten',
      icon: 'tableOfContents',
      links: [
        // PROTOTYPE of spec #459: the two pages after the split.
        { label: 'IST (Prototyp)', hash: '#konten/ist-prototyp' },
        { label: 'Kontenplan (Prototyp)', hash: '#konten/kontenplan-prototyp' },
        { label: 'Kontenplan', hash: '#konten/kontenplan' },
        { label: JOURNAL_TITLE, hash: JOURNAL_HASH },
        { label: 'Ereignisse', hash: '#konten/ereignisse' },
      ],
    },
    {
      title: 'Plan',
      icon: 'flag',
      links: [
        { label: 'Neuer Plan', hash: '#plan/neu' },
        { label: 'Aktiver Plan', hash: '#plan/aktiv' },
      ],
    },
    {
      title: 'Berichte',
      icon: 'visBarVertical',
      // Spec #135, Q2: "Kennzahlen" first, then "Jahresbericht".
      links: [
        { label: KENNZAHLEN_TITLE, hash: KENNZAHLEN_HASH },
        { label: REPORT_TITLE, hash: REPORT_HOME },
      ],
    },
    {
      title: 'Einstellungen',
      icon: 'gear',
      links: [
        { label: 'Allgemein', hash: '#einstellungen/allgemein' },
        { label: 'Regeln', hash: '#regeln' },
        { label: 'Daueraufträge', hash: '#einstellungen/dauerauftraege' },
      ],
    },
  ],
};
