import { describe, expect, it } from 'vitest';
import { demoHousehold } from '../demo/haushalt';
import { MINUS, NBSP } from '../format';
import type { Entry, Posting } from '../report/types';
import {
  ENTRY_TYPE_LABEL,
  SEVERAL_ACCOUNTS,
  entryListConfig,
  entryRow,
  entryRows,
  isCategoryAccount,
  rowAccount,
  transactionAmount,
} from './entryList';

const euro = (account: string, amount: number): Posting => ({ account, amount, currency: 'EUR' });
const entry = (overrides: Partial<Entry>): Entry => ({
  id: 'e-1',
  date: '2026-11-18',
  type: 'transaction',
  flag: '*',
  payee: '',
  text: '',
  postings: [],
  ...overrides,
});

describe('entry types (glossary, V-11)', () => {
  it('has the term of the glossary for each type; a `note` is "Kontonotiz"', () => {
    expect(ENTRY_TYPE_LABEL).toEqual({
      transaction: 'Buchung',
      balance: 'Saldoprüfung',
      note: 'Kontonotiz',
      document: 'Dokument',
      open: 'Konto eröffnet',
      close: 'Konto geschlossen',
    });
  });
});

describe('transactionAmount (F-3, F-6)', () => {
  it('shows an expense as a negative and an income as a positive amount', () => {
    expect(transactionAmount([euro('Expenses:Essen', 64.37), euro('Assets:Bank:Giro', -64.37)])).toBe(-64.37);
    expect(transactionAmount([euro('Income:Gehalt', -2840), euro('Assets:Bank:Giro', 2840)])).toBe(2840);
  });

  it('adds up the categories of a transaction with more postings', () => {
    const postings = [euro('Expenses:Essen', 40), euro('Expenses:Haushalt', 10.5), euro('Assets:Bank:Giro', -50.5)];
    expect(transactionAmount(postings)).toBe(-50.5);
  });

  it('gives the amount that moves, without a sign, for a transaction without a category', () => {
    expect(transactionAmount([euro('Assets:Bank:Giro', -400), euro('Assets:Bank:Sparbuch', 400)])).toBe(400);
    const purchase = [euro('Assets:Bank:Giro', -1482.6), { account: 'Assets:Depot', amount: 12, currency: 'FONDS' }];
    expect(transactionAmount(purchase)).toBe(1482.6);
  });

  it('uses the change of the accounts in euro when the category has a different currency', () => {
    const postings = [{ account: 'Expenses:Reise', amount: 450, currency: 'USD' }, euro('Assets:Bank:Giro', -410)];
    expect(transactionAmount(postings)).toBe(-410);
  });

  it('gives no amount for a transaction without a posting in euro: the UI does not convert', () => {
    const postings = [
      { account: 'Expenses:Reise', amount: 450, currency: 'USD' },
      { account: 'Assets:Bank:Dollar', amount: -450, currency: 'USD' },
    ];
    expect(transactionAmount(postings)).toBeNull();
  });
});

describe('rowAccount (F-12)', () => {
  const categories = demoHousehold().categories;

  it('shows the short name of the category of a transaction with 2 postings', () => {
    expect(rowAccount([euro('Expenses:Wohnen:Miete', 900), euro('Assets:Bank:Giro', -900)], categories)).toBe('Miete');
    expect(rowAccount([euro('Assets:Bank:Giro', 2840), euro('Income:Gehalt', -2840)])).toBe('Gehalt');
  });

  it('shows the account that gets the amount of a transfer', () => {
    expect(rowAccount([euro('Assets:Bank:Giro', -400), euro('Assets:Bank:Sparbuch', 400)])).toBe('Sparbuch');
  });

  it('shows "Mehrere Konten" for more than 2 postings, and the account of a single posting', () => {
    expect(rowAccount([euro('Expenses:A', 1), euro('Expenses:B', 1), euro('Assets:Giro', -2)])).toBe(SEVERAL_ACCOUNTS);
    expect(SEVERAL_ACCOUNTS).toBe('Mehrere Konten');
    expect(rowAccount([{ account: 'Assets:Bank:Giro' }])).toBe('Giro');
  });

  it('knows the accounts of the categories', () => {
    expect(['Expenses:Essen', 'Income:Gehalt', 'Income'].map(isCategoryAccount)).toEqual([true, true, true]);
    expect(['Assets:Bank', 'Liabilities:Karte', 'Equity:Opening', 'Incomes:X'].map(isCategoryAccount)).toEqual([
      false,
      false,
      false,
      false,
    ]);
  });
});

describe('entryRow', () => {
  it('gives a transaction its payee, its status and its amount', () => {
    const open = entryRow(
      entry({ flag: '!', payee: 'Supermarkt Nord', text: 'Lebensmittel', postings: [euro('Expenses:Essen', 20), euro('Assets:Giro', -20)] }),
    );
    expect(open).toMatchObject({
      type: 'Buchung',
      description: 'Supermarkt Nord',
      text: 'Lebensmittel',
      account: 'Essen',
      status: 'offen',
      amount: -20,
    });
    expect(entryRow(entry({ flag: '*', text: 'Übertrag' }))).toMatchObject({ description: 'Übertrag', status: 'gebucht' });
  });

  it('gives a balance check no status and no amount (PG-23); the description tells the balance', () => {
    const row = entryRow(entry({ type: 'balance', flag: undefined, postings: [euro('Assets:Bank:Giro', -1234.5)] }));
    expect(row).toMatchObject({ type: 'Saldoprüfung', status: '', amount: null, account: 'Giro' });
    expect(row.description).toBe(`Saldo ${MINUS}1.234,50${NBSP}€`);
  });

  it('gives a note, a document, an opened and a closed account no status and no amount', () => {
    const single = (type: Entry['type'], text = '') =>
      entryRow(entry({ type, flag: undefined, text, postings: [{ account: 'Expenses:Wohnen:Energie' }] }));
    expect(single('note', 'Abrechnung kommt')).toMatchObject({ type: 'Kontonotiz', description: 'Abrechnung kommt', status: '', amount: null });
    expect(single('document', 'Vertrag.pdf')).toMatchObject({ type: 'Dokument', description: 'Vertrag.pdf', amount: null });
    // An entry without a text gets its type as the description: each row has a link.
    expect(single('open')).toMatchObject({ type: 'Konto eröffnet', description: 'Konto eröffnet', account: 'Energie' });
    expect(single('close')).toMatchObject({ type: 'Konto geschlossen', description: 'Konto geschlossen' });
  });
});

describe('entryRows (PG-9)', () => {
  it('gives one row for each entry of the demo household, the newest first', () => {
    const book = demoHousehold();
    const rows = entryRows(book.entries, book.categories);
    expect(rows).toHaveLength(book.entries.length);
    expect(rows[0].date >= rows[rows.length - 1].date).toBe(true);
    expect(new Set(rows.map((row) => row.id)).size).toBe(rows.length);
    expect(rows.every((row) => row.description !== '')).toBe(true);
    // On one day, the balance check is after the transactions: it tells the balance at the start of the day.
    const day = rows.filter((row) => row.date === '2026-12-01').map((row) => row.type);
    expect(day[day.length - 1]).toBe('Saldoprüfung');
    expect(day.slice(0, -1).every((type) => type === 'Buchung')).toBe(true);
  });
});

describe('entryListConfig (PT-10)', () => {
  const config = entryListConfig({ title: 'Journal', description: 'Alle Einträge.' });

  it('has the columns of the ticket, the 2 filters and the newest first', () => {
    expect(config.columns.map((column) => [column.name, column.type])).toEqual([
      ['Datum', 'date'],
      ['Art', 'text'],
      ['Beschreibung', 'text'],
      ['Konto', 'text'],
      ['Status', 'status'],
      ['Betrag', 'amount'],
    ]);
    expect(config.filters?.map((filter) => filter.label)).toEqual(['Art', 'Status']);
    expect(config.filters?.[0].hiddenValues).toEqual(['Konto eröffnet', 'Konto geschlossen']);
    expect(config.defaultSort).toEqual({ field: 'date', direction: 'desc' });
    expect(config.linkField).toBe('description');
  });

  it('has the status texts "Offen" and "Gebucht"; the warning tells where to repair (HS-3)', () => {
    expect(config.status?.values.offen).toMatchObject({ label: 'Offen', severity: 'warning' });
    expect(config.status?.values.offen.tooltip).toContain('im Chat');
    expect(config.status?.values.gebucht).toEqual({ label: 'Gebucht', severity: 'good' });
  });

  it('has no action: the UI only reads; the first use tells what to do in the chat (ST-2)', () => {
    expect([config.rowActions, config.bulkActions, config.headerActions, config.metrics]).toEqual([
      undefined,
      undefined,
      undefined,
      undefined,
    ]);
    expect(config.texts.firstUse.action).toBeUndefined();
    expect(config.texts.firstUse.body).toContain('Importiere im Chat einen Kontoauszug.');
  });
});
