// Demo data and list configuration "Regeln" (PT-10, PT-5) for the catalog page.
// No EUI component: a typed configuration for ListPage. No real book data (AGENTS.md).
// A rule is a `custom "rule"` entry in the book. Each change of the book is a git commit, so
// "Regel löschen" deletes at once and gives a toast with "Rückgängig machen" (FL-1, ST-6, spec
// #41 Q12b). Primary goal of the page: find and maintain rules. No metric answers it, so the page
// has no metric row (B-1, spec #41 Q7).
import { formatCount } from '../format';
import type { ActionResult, ListConfig } from '../list/types';
import { addItem, removeItems, type DemoStore } from './store';

export interface Regel {
  id: string;
  /** The text that the payee or the memo of a transaction contains. */
  pattern: string;
  /** Short name of the target account (F-12). */
  category: string;
  /** Count of transactions that the rule categorized. */
  matches: number;
  status: 'aktiv' | 'pausiert';
}

/** 12 demo rules. The same data on each load. */
export function demoRegeln(): Regel[] {
  const rows: Array<[string, string, number, Regel['status']]> = [
    ['Supermarkt', 'Lebensmittel', 214, 'aktiv'],
    ['Bäckerei', 'Lebensmittel', 96, 'aktiv'],
    ['Stadtwerke', 'Energie', 24, 'aktiv'],
    ['Mobilfunk', 'Telefon', 24, 'aktiv'],
    ['Tankstelle', 'Auto', 51, 'aktiv'],
    ['Apotheke', 'Gesundheit', 17, 'aktiv'],
    ['Buchhandlung', 'Freizeit', 9, 'pausiert'],
    ['Hausverwaltung', 'Miete', 24, 'aktiv'],
    ['Arbeitgeber', 'Gehalt', 24, 'aktiv'],
    ['Versicherung', 'Versicherung', 12, 'aktiv'],
    ['Kino', 'Freizeit', 0, 'pausiert'],
    ['Parkgarage', 'Auto', 1043, 'aktiv'],
  ];
  return rows.map(([pattern, category, matches, status], index) => ({
    id: `r-${index + 1}`,
    pattern,
    category,
    matches,
    status,
  }));
}

// Counter for the ids of new demo items. It stays the same when the configuration is built again.
let next = 1;

const idOf = (item: Regel) => item.id;

/** Add a new paused demo rule. The toast can undo it. */
function createRule(store: DemoStore<Regel>): ActionResult {
  return {
    message: 'Regel angelegt',
    undo: addItem(store, idOf, {
      id: `r-neu-${next++}`,
      pattern: 'Neuer Suchtext',
      category: 'Ohne Kategorie',
      matches: 0,
      status: 'pausiert',
    }),
  };
}

/** The configuration of the list "Regeln". The actions change the demo store. */
export function regelnConfig(store: DemoStore<Regel>): ListConfig<Regel> {
  return {
    title: 'Regeln',
    description: 'Regeln ordnen neue Buchungen einer Kategorie zu.',
    itemId: 'id',
    texts: {
      singular: 'Regel',
      plural: 'Regeln',
      searchPlaceholder: 'Regeln durchsuchen',
      firstUse: {
        title: 'Noch keine Regeln',
        body: 'Eine Regel ordnet neue Buchungen mit einem Suchtext einer Kategorie zu.',
        action: { label: 'Regel anlegen', iconType: 'plusCircle', onClick: () => createRule(store) },
      },
      noResults: {
        title: 'Keine Regeln gefunden',
        body: 'Keine Regel passt zur Suche oder zum Filter.',
      },
    },
    columns: [
      { field: 'pattern', name: 'Suchtext', type: 'text', widthEm: 12 },
      { field: 'category', name: 'Kategorie', type: 'text', widthEm: 10 },
      { field: 'status', name: 'Status', type: 'status' },
      { field: 'matches', name: 'Treffer', type: 'number' },
    ],
    searchFields: ['pattern', 'category'],
    filters: [
      { field: 'status', label: 'Status' },
      { field: 'category', label: 'Kategorie' },
    ],
    status: {
      field: 'status',
      display: 'badge',
      values: {
        aktiv: { label: 'Aktiv', severity: 'good' },
        pausiert: { label: 'Pausiert', severity: 'neutral' },
      },
    },
    defaultSort: { field: 'pattern', direction: 'asc' },
    rowActions: [
      {
        label: 'Regel duplizieren',
        icon: 'copy',
        onClick: (item) => ({
          message: 'Regel dupliziert',
          undo: addItem(store, idOf, { ...item, id: `${item.id}-kopie-${next++}`, matches: 0 }),
        }),
      },
      {
        label: 'Regel löschen',
        icon: 'trash',
        isDanger: true,
        onClick: (item) => ({ message: 'Regel gelöscht', undo: removeItems(store, idOf, [item.id]) }),
      },
    ],
    bulkActions: [
      {
        label: 'Regeln löschen',
        onClick: (items) => ({
          message: `${formatCount(items.length)} ${items.length === 1 ? 'Regel' : 'Regeln'} gelöscht`,
          undo: removeItems(store, idOf, items.map(idOf)),
        }),
      },
    ],
    headerActions: {
      primary: {
        label: 'Regel anlegen',
        iconType: 'plusCircle',
        onClick: () => createRule(store),
      },
    },
  };
}
