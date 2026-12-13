// Side menu of the app "Haushaltsbuch" (PT-11, spec #131, Q7). No EUI component: a typed
// configuration for AppFrame, with the title of the page "Jahresbericht". The words are the words of the target group "Private" (glossary,
// V-11): "Budget" is the amounts of a period, "Plan" is the way to a goal.
import type { MenuConfig } from '../frame/menu';
import { REPORT_TITLE } from '../report/ReportPage';

/** The start page of the app: the page "Jahresbericht" with its first tab. */
export const APP_HOME = '#bericht/ausgaben';

export const appMenu: MenuConfig = {
  groups: [
    {
      title: 'Budget',
      icon: 'payment',
      links: [
        { label: 'Übersicht', hash: '#budget/uebersicht' },
        { label: 'Prognose', hash: '#budget/prognose' },
      ],
    },
    {
      title: 'Konten',
      icon: 'tableOfContents',
      links: [
        { label: 'Kontenplan', hash: '#konten/kontenplan' },
        // The list of transactions keeps its hash until spec #133 (spec #131, Q5).
        { label: 'Journal', hash: '#buchungen' },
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
    { title: 'Berichte', icon: 'visBarVertical', links: [{ label: REPORT_TITLE, hash: APP_HOME }] },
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
