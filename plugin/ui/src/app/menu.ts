// Side menu of the app "Haushaltsbuch" (PT-11, plan of spec #73, section 3). No EUI component: a
// typed configuration for AppFrame. The words are the words of the target group "Private"
// (glossary, V-11).
import type { MenuConfig } from '../frame/menu';

/** The start page of the app: the page "Bericht" with its first tab. */
export const APP_HOME = '#bericht/ausgaben';

export const appMenu: MenuConfig = {
  heading: 'Haushaltsbuch',
  groups: [
    { title: 'Übersicht', links: [{ label: 'Bericht', hash: APP_HOME }] },
    {
      title: 'Daten',
      links: [
        { label: 'Buchungen', hash: '#buchungen' },
        { label: 'Regeln', hash: '#regeln' },
      ],
    },
  ],
};
