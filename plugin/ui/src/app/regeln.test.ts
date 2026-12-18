import { describe, expect, it } from 'vitest';
import { demoRules } from '../data/demoSource';
import { ruleList } from '../test/fakeSource';
import { sortItems } from '../list/ListTable';
import { ORDER_HELP, REASON_TOOLTIPS, regelnConfig, ruleRows } from './regeln';

describe('ruleRows (spec #71 Q8)', () => {
  it('gives one row for each rule of the book, with the kind as a term of the glossary', () => {
    const list = ruleList([]);
    list.rules = [
      { kind: 'iban', pattern: 'AT611904300234573201', account: 'Expenses:Wohnen:Energie', date: '2026-01-01', where: 'r:1' },
      { kind: 'payee', pattern: 'BILLA|HOFER', account: 'Expenses:Lebensmittel', date: '2026-01-01', where: 'r:2' },
      { kind: 'text', pattern: 'PAYPAL.*Steam', account: 'Expenses:Freizeit:Spiele', date: '2026-01-01', where: 'r:3' },
    ];
    expect(ruleRows(list)).toEqual([
      { id: 'r:1', order: 1, pattern: 'AT611904300234573201', kind: 'IBAN', category: 'Energie', account: 'Expenses:Wohnen:Energie', status: 'aktiv' },
      { id: 'r:2', order: 2, pattern: 'BILLA|HOFER', kind: 'Empfänger', category: 'Lebensmittel', account: 'Expenses:Lebensmittel', status: 'aktiv' },
      { id: 'r:3', order: 3, pattern: 'PAYPAL.*Steam', kind: 'Notiz', category: 'Spiele', account: 'Expenses:Freizeit:Spiele', status: 'aktiv' },
    ]);
  });

  it('gives a rule that the book skips as a row with the status "fehler" and its reason', () => {
    const list = ruleList(['BILLA'], [
      { where: 'r:7', kind: 'payee', pattern: 'X', account: 'Expenses:Unopened', reason: 'account_not_open' },
      { where: 'r:8', kind: 'colour', pattern: 'red', account: '', reason: 'unknown_kind' },
    ]);
    expect(ruleRows(list).slice(1)).toEqual([
      { id: 'r:7', order: null, pattern: 'X', kind: 'Empfänger', category: 'Unopened', account: 'Expenses:Unopened', status: 'fehler', reason: 'account_not_open' },
      { id: 'r:8', order: null, pattern: 'red', kind: 'colour', category: '', account: '', status: 'fehler', reason: 'unknown_kind' },
    ]);
  });

  it('gives each rule its place in the order of list_rules and a skipped rule no place (spec #136 R4, F1)', () => {
    const rows = ruleRows(demoRules());
    expect(rows.map((row) => row.order)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, null, null]);
    expect(rows.slice(11).map((row) => row.status)).toEqual(['fehler', 'fehler']);
  });

  it('keeps the skipped rules at the end in each sort direction of "Reihenfolge" (spec #136 F1)', () => {
    const order = (direction: 'asc' | 'desc') =>
      sortItems(ruleRows(demoRules()).reverse(), 'order', direction).map((row) => row.order);
    expect(order('asc')).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, null, null]);
    expect(order('desc')).toEqual([11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1, null, null]);
  });

  it('gives two parts to the accounts of the list with the same last part (F-12)', () => {
    const rows = ruleRows(demoRules());
    expect(rows.find((row) => row.account === 'Expenses:Auto:Versicherung')?.category).toBe('Auto:Versicherung');
    expect(rows.find((row) => row.account === 'Expenses:Wohnen:Versicherung')?.category).toBe('Wohnen:Versicherung');
    expect(rows.find((row) => row.account === 'Expenses:Wohnen:Miete')?.category).toBe('Miete');
  });
});

describe('regelnConfig (spec #71 Q7, Q8)', () => {
  it('has the columns "Reihenfolge", "Muster", "Art", "Kategorie" and "Status" and no action', () => {
    expect(regelnConfig.columns.map((column) => column.name)).toEqual(['Reihenfolge', 'Muster', 'Art', 'Kategorie', 'Status']);
    expect(regelnConfig.headerActions).toBeUndefined();
    expect(regelnConfig.rowActions).toBeUndefined();
    expect(regelnConfig.bulkActions).toBeUndefined();
    expect(regelnConfig.texts.firstUse.action).toBeUndefined();
  });

  it('opens in the order of the book; "Reihenfolge" is a number with a help text of fewer than 40 words (PG-9, H-5)', () => {
    expect(regelnConfig.defaultSort).toEqual({ field: 'order', direction: 'asc' });
    const column = regelnConfig.columns[0];
    expect(column).toMatchObject({ field: 'order', type: 'number', help: ORDER_HELP });
    expect(ORDER_HELP.split(' ').length).toBeLessThan(40);
  });

  it('has a tooltip for each reason code that tells to change the rule in the chat (HS-3, H-5)', () => {
    const tooltips = Object.values(REASON_TOOLTIPS);
    expect(tooltips).toHaveLength(6);
    expect(new Set(tooltips).size).toBe(6);
    for (const tooltip of tooltips) {
      expect(tooltip).toMatch(/ Ändere die Regel im Chat\.$/);
      expect(tooltip.split(' ').length).toBeLessThan(40);
    }
  });
});

describe('demoRules (spec #136 F2)', () => {
  // The order of force of rules.py: text before iban before payee, in one kind the newer date first,
  // then the later place in the file.
  const RANK: Record<string, number> = { text: 0, iban: 1, payee: 2 };
  const line = (where: string) => Number(where.split(':')[1]);

  it('gives the rules in the order of list_rules', () => {
    const { rules } = demoRules();
    const forced = [...rules].sort(
      (a, b) => RANK[a.kind] - RANK[b.kind] || b.date.localeCompare(a.date) || line(b.where) - line(a.where),
    );
    expect(rules).toEqual(forced);
    expect(rules.map((rule) => rule.kind)).toEqual([
      'text', 'text', 'iban', 'iban', 'iban', 'payee', 'payee', 'payee', 'payee', 'payee', 'payee',
    ]);
  });
});
