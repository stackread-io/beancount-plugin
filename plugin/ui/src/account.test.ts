import { describe, expect, it } from 'vitest';
import { accountLabels } from './account';

const labels = (...accounts: string[]) => Object.fromEntries(accountLabels(accounts));

describe('accountLabels (F-12)', () => {
  it('gives the last part of each account', () => {
    expect(labels('Expenses:Wohnen:Miete', 'Expenses:Lebensmittel', 'Income:Gehalt')).toEqual({
      'Expenses:Wohnen:Miete': 'Miete',
      'Expenses:Lebensmittel': 'Lebensmittel',
      'Income:Gehalt': 'Gehalt',
    });
  });

  it('gives two parts to two accounts with the same last part, and one part to the others', () => {
    expect(labels('Expenses:Wohnen:Miete', 'Expenses:Büro:Miete', 'Expenses:Auto')).toEqual({
      'Expenses:Wohnen:Miete': 'Wohnen:Miete',
      'Expenses:Büro:Miete': 'Büro:Miete',
      'Expenses:Auto': 'Auto',
    });
  });

  it('adds parts until the labels differ, up to the full account', () => {
    expect(labels('Expenses:Haus:Auto:Steuer', 'Expenses:Firma:Auto:Steuer', 'Auto:Steuer')).toEqual({
      'Expenses:Haus:Auto:Steuer': 'Haus:Auto:Steuer',
      'Expenses:Firma:Auto:Steuer': 'Firma:Auto:Steuer',
      'Auto:Steuer': 'Auto:Steuer',
    });
  });

  it('counts an account that the list has two times as one account', () => {
    expect(labels('Expenses:Miete', 'Expenses:Miete')).toEqual({ 'Expenses:Miete': 'Miete' });
  });

  it('gives an empty list an empty map', () => {
    expect(accountLabels([]).size).toBe(0);
  });
});
