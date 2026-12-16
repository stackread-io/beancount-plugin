// Demo menu of the catalog page. No EUI component: a typed configuration for AppFrame (PT-11).
// A link without a page in src/catalog/Catalog.tsx opens a "not available" page.
import type { MenuConfig } from '../frame/menu';

export const CATALOG_HOME = '#rahmen';

/** The book button of the frame shows this name in the catalog. */
export const CATALOG_NAME = 'Katalog';

export const catalogMenu: MenuConfig = {
  groups: [
    {
      title: 'Komponenten',
      icon: 'package',
      links: [
        { label: 'Rahmen', hash: '#rahmen' },
        { label: 'Buchungen', hash: '#buchungen' },
        { label: 'Regeln', hash: '#regeln' },
        { label: 'Details', hash: '#details' },
        { label: 'Verlauf nach Gruppe', hash: '#trend' },
        { label: 'Ereignis', hash: '#ereignis' },
        { label: 'Zeitverlauf', hash: '#zeitverlauf' },
        { label: 'Monatsraster', hash: '#monatsraster' },
        { label: 'Baumtabelle', hash: '#baumtabelle' },
        { label: 'Zeitraumtabelle', hash: '#zeitraumtabelle' },
        { label: 'Chat', hash: '#chat' },
      ],
    },
  ],
};
