// Demo menu of the catalog page. No EUI component: a typed configuration for AppFrame (PT-11).
// Links for components of later tickets of spec #41 open a "not available" page.
import type { MenuConfig } from '../frame/menu';

export const CATALOG_HOME = '#rahmen';

export const catalogMenu: MenuConfig = {
  heading: 'Katalog',
  groups: [
    {
      title: 'Komponenten',
      links: [
        { label: 'Rahmen', hash: '#rahmen' },
        { label: 'Buchungen', hash: '#buchungen' },
        { label: 'Regeln', hash: '#regeln' },
        { label: 'Details', hash: '#details' },
        { label: 'Verlauf nach Gruppe', hash: '#trend' },
        { label: 'Ereignis', hash: '#ereignis' },
        { label: 'Zeitverlauf', hash: '#zeitverlauf' },
        { label: 'Monatsraster', hash: '#monatsraster' },
      ],
    },
  ],
};
