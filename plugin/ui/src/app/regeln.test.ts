import { describe, expect, it } from 'vitest';
import { demoRules } from '../data/demoSource';
import { ruleList } from '../test/fakeSource';
import { REASON_TOOLTIPS, regelnConfig, ruleRows } from './regeln';

describe('ruleRows (spec #71 Q8)', () => {
  it('gives one row for each rule of the book, with the kind as a term of the glossary', () => {
    const list = ruleList([]);
    list.rules = [
      { kind: 'iban', pattern: 'AT611904300234573201', account: 'Expenses:Wohnen:Energie', date: '2026-01-01', where: 'r:1' },
      { kind: 'payee', pattern: 'BILLA|HOFER', account: 'Expenses:Lebensmittel', date: '2026-01-01', where: 'r:2' },
      { kind: 'text', pattern: 'PAYPAL.*Steam', account: 'Expenses:Freizeit:Spiele', date: '2026-01-01', where: 'r:3' },
    ];
    expect(ruleRows(list)).toEqual([
      { id: 'r:1', pattern: 'AT611904300234573201', kind: 'IBAN', category: 'Energie', account: 'Expenses:Wohnen:Energie', status: 'aktiv' },
      { id: 'r:2', pattern: 'BILLA|HOFER', kind: 'Empfänger', category: 'Lebensmittel', account: 'Expenses:Lebensmittel', status: 'aktiv' },
      { id: 'r:3', pattern: 'PAYPAL.*Steam', kind: 'Notiz', category: 'Spiele', account: 'Expenses:Freizeit:Spiele', status: 'aktiv' },
    ]);
  });

  it('gives a rule that the book skips as a row with the status "fehler" and its reason', () => {
    const list = ruleList(['BILLA'], [
      { where: 'r:7', kind: 'payee', pattern: 'X', account: 'Expenses:Unopened', reason: 'account_not_open' },
      { where: 'r:8', kind: 'colour', pattern: 'red', account: '', reason: 'unknown_kind' },
    ]);
    expect(ruleRows(list).slice(1)).toEqual([
      { id: 'r:7', pattern: 'X', kind: 'Empfänger', category: 'Unopened', account: 'Expenses:Unopened', status: 'fehler', reason: 'account_not_open' },
      { id: 'r:8', pattern: 'red', kind: 'colour', category: '', account: '', status: 'fehler', reason: 'unknown_kind' },
    ]);
  });

  it('gives two parts to the accounts of the list with the same last part (F-12)', () => {
    const rows = ruleRows(demoRules());
    expect(rows.find((row) => row.account === 'Expenses:Auto:Versicherung')?.category).toBe('Auto:Versicherung');
    expect(rows.find((row) => row.account === 'Expenses:Wohnen:Versicherung')?.category).toBe('Wohnen:Versicherung');
    expect(rows.find((row) => row.account === 'Expenses:Wohnen:Miete')?.category).toBe('Miete');
  });
});

describe('regelnConfig (spec #71 Q7, Q8)', () => {
  it('has the columns "Muster", "Art", "Kategorie" and "Status" and no action', () => {
    expect(regelnConfig.columns.map((column) => column.name)).toEqual(['Muster', 'Art', 'Kategorie', 'Status']);
    expect(regelnConfig.headerActions).toBeUndefined();
    expect(regelnConfig.rowActions).toBeUndefined();
    expect(regelnConfig.bulkActions).toBeUndefined();
    expect(regelnConfig.texts.firstUse.action).toBeUndefined();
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
