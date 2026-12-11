// Demo data and list configuration "Buchungen" (PT-10) for the catalog page.
// No EUI component: a typed configuration for ListPage. No real book data (AGENTS.md); the
// payees are invented. The terms are the terms of the target group "Private" (glossary).
// Primary goal of the page: find and check single transactions. No metric answers it, so the
// page has no metric row (B-1, spec #41 Q7).
import { formatCount } from '../format';
import type { ActionResult, ListConfig } from '../list/types';
import { addItem, removeItems, updateItems, type DemoStore } from './store';

export type BuchungStatus = 'neu' | 'offen' | 'gebucht';

export interface Buchung {
  id: string;
  /** ISO date. */
  date: string;
  payee: string;
  /** Short name of the account (F-12). */
  category: string;
  /** Outflows are negative (F-3). */
  amount: number;
  status: BuchungStatus;
  memo: string;
  tags: string[];
}

const PAYEES: Array<{ payee: string; category: string; amount: number; tags: string[] }> = [
  { payee: 'Supermarkt Nord', category: 'Lebensmittel', amount: -64.37, tags: [] },
  { payee: 'Bäckerei am Platz', category: 'Lebensmittel', amount: -8.9, tags: [] },
  { payee: 'Stadtwerke', category: 'Energie', amount: -112.0, tags: ['Dauerauftrag'] },
  { payee: 'Mobilfunk AG', category: 'Telefon', amount: -24.99, tags: ['Dauerauftrag'] },
  { payee: 'Tankstelle Süd', category: 'Auto', amount: -71.45, tags: [] },
  { payee: 'Apotheke Mitte', category: 'Gesundheit', amount: -18.2, tags: [] },
  { payee: 'Buchhandlung', category: 'Freizeit', amount: -32.5, tags: ['Geschenk'] },
  { payee: 'Hausverwaltung', category: 'Miete', amount: -890.0, tags: ['Dauerauftrag'] },
  { payee: 'Arbeitgeber GmbH', category: 'Gehalt', amount: 2840.0, tags: [] },
  { payee: 'Versicherung Ost', category: 'Versicherung', amount: -46.8, tags: ['Dauerauftrag'] },
];

const STATUSES: BuchungStatus[] = ['gebucht', 'gebucht', 'gebucht', 'offen', 'gebucht', 'neu'];

const pad = (n: number) => String(n).padStart(2, '0');

/** 60 demo transactions from 01.10.2026 to 07.12.2026. The same data on each load. */
export function demoBuchungen(): Buchung[] {
  return Array.from({ length: 60 }, (_, index) => {
    const source = PAYEES[(index * 7) % PAYEES.length];
    const day = new Date(Date.UTC(2026, 9, 1 + Math.floor(index * 1.15)));
    const cents = ((index * 37) % 400) / 100;
    return {
      id: `b-${pad(index + 1)}`,
      date: `${day.getUTCFullYear()}-${pad(day.getUTCMonth() + 1)}-${pad(day.getUTCDate())}`,
      payee: source.payee,
      category: source.category,
      amount: source.tags.includes('Dauerauftrag') || source.amount > 0 ? source.amount : source.amount - cents,
      status: STATUSES[index % STATUSES.length],
      memo: index % 5 === 0 ? 'Kartenzahlung' : '',
      tags: source.tags,
    };
  });
}

// Counter for the ids of new demo items. It stays the same when the configuration is built again.
let next = 1;

const idOf = (item: Buchung) => item.id;
const count = (n: number, singular: string, plural: string) => `${formatCount(n)} ${n === 1 ? singular : plural}`;

/** The configuration of the list "Buchungen". The actions change the demo store. */
export function buchungenConfig(store: DemoStore<Buchung>, onImport: () => ActionResult | void): ListConfig<Buchung> {
  return {
    title: 'Buchungen',
    description: 'Alle Buchungen des Haushaltsbuchs, die neuesten zuerst.',
    itemId: 'id',
    texts: {
      singular: 'Buchung',
      plural: 'Buchungen',
      searchPlaceholder: 'Buchungen durchsuchen',
      firstUse: {
        title: 'Noch keine Buchungen',
        body: 'Nach dem Import eines Kontoauszugs stehen die Buchungen hier.',
        action: {
          label: 'Kontoauszug importieren',
          onClick: onImport,
        },
      },
      noResults: {
        title: 'Keine Buchungen gefunden',
        body: 'Keine Buchung passt zur Suche oder zum Filter.',
      },
    },
    columns: [
      { field: 'date', name: 'Datum', type: 'date' },
      { field: 'payee', name: 'Empfänger', type: 'text', widthEm: 13 },
      { field: 'category', name: 'Kategorie', type: 'text', widthEm: 10 },
      { field: 'memo', name: 'Notiz', type: 'text', widthEm: 10, sortable: false, visible: false },
      { field: 'tags', name: 'Schlagwörter', type: 'tags', widthEm: 10 },
      { field: 'status', name: 'Status', type: 'status' },
      { field: 'amount', name: 'Betrag', type: 'amount' },
    ],
    // The payee is the link that opens the details of the row (PT-8).
    linkField: 'payee',
    searchFields: ['payee', 'category', 'memo'],
    filters: [
      { field: 'status', label: 'Status' },
      { field: 'category', label: 'Kategorie' },
    ],
    status: {
      field: 'status',
      display: 'health',
      values: {
        neu: { label: 'Neu', severity: 'neutral' },
        offen: { label: 'Offen', severity: 'warning' },
        gebucht: { label: 'Gebucht', severity: 'good' },
      },
    },
    defaultSort: { field: 'date', direction: 'desc' },
    rowActions: [
      {
        label: 'Als gebucht markieren',
        icon: 'check',
        onClick: (item) => ({
          message: 'Buchung als gebucht markiert',
          undo: updateItems(store, idOf, [item.id], (old) => ({ ...old, status: 'gebucht' as const })),
        }),
      },
      {
        label: 'Buchung duplizieren',
        icon: 'copy',
        onClick: (item) => ({
          message: 'Buchung dupliziert',
          undo: addItem(store, idOf, { ...item, id: `${item.id}-kopie-${next++}`, status: 'neu' }),
        }),
      },
      {
        label: 'Buchung löschen',
        icon: 'trash',
        isDanger: true,
        onClick: (item) => ({ message: 'Buchung gelöscht', undo: removeItems(store, idOf, [item.id]) }),
      },
    ],
    bulkActions: [
      {
        label: 'Als gebucht markieren',
        onClick: (items) => ({
          message: `${count(items.length, 'Buchung', 'Buchungen')} als gebucht markiert`,
          undo: updateItems(store, idOf, items.map(idOf), (old) => ({ ...old, status: 'gebucht' as const })),
        }),
      },
      {
        label: 'Buchungen löschen',
        onClick: (items) => ({
          message: `${count(items.length, 'Buchung', 'Buchungen')} gelöscht`,
          undo: removeItems(store, idOf, items.map(idOf)),
        }),
      },
    ],
    headerActions: {
      secondary: [{ label: 'Kontoauszug importieren', onClick: onImport }],
      primary: {
        label: 'Buchung anlegen',
        iconType: 'plusCircle',
        onClick: () => ({
          message: 'Buchung angelegt',
          undo: addItem(store, idOf, {
            id: `b-neu-${next++}`,
            date: '2026-12-10',
            payee: 'Neue Buchung',
            category: 'Ohne Kategorie',
            amount: 0,
            status: 'neu',
            memo: '',
            tags: [],
          }),
        }),
      },
    },
  };
}
