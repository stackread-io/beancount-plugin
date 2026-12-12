import { describe, expect, it } from 'vitest';
import { NBSP } from '../format';
import type { Difference } from './differences';
import { NOTE_MISSING } from './differences';
import { detailTitle, differenceSentence, eventTitle, noteSentence, sideOf, statusOf } from './differenceText';

const plain = (text: string) => text.replaceAll(NBSP, ' ');

function difference(change: Partial<Difference> = {}): Difference {
  const base = { budget: 400, spent: 812, ...change };
  const value = base.spent - base.budget;
  return {
    id: 'Expenses:Lebensmittel-10',
    account: 'Expenses:Lebensmittel',
    label: 'Lebensmittel',
    month: 10,
    monthKey: '2026-10',
    difference: value,
    size: Math.abs(value),
    note: null,
    noteStatus: NOTE_MISSING,
    ...base,
  };
}

describe('texts of a difference', () => {
  it('writes the titles and the sentence for a month over the budget (F-5, F-10)', () => {
    const item = difference();
    expect(detailTitle(item)).toBe('Lebensmittel im Oktober 2026');
    expect(plain(eventTitle(item))).toBe('Lebensmittel: 412 € über Budget im Oktober 2026');
    expect(plain(differenceSentence(item))).toBe(
      'Die Ausgaben für Lebensmittel liegen im Oktober 2026 412 € über dem Budget.',
    );
  });

  it('writes "unter" for a month under the budget and "genau im Budget" for no difference', () => {
    expect(plain(eventTitle(difference({ spent: 300 })))).toBe('Lebensmittel: 100 € unter Budget im Oktober 2026');
    expect(plain(differenceSentence(difference({ spent: 300 })))).toBe(
      'Die Ausgaben für Lebensmittel liegen im Oktober 2026 100 € unter dem Budget.',
    );
    expect(sideOf(difference({ spent: 400.4 }))).toBe('equal');
    expect(eventTitle(difference({ spent: 400.4 }))).toBe('Lebensmittel: genau im Budget im Oktober 2026');
    expect(differenceSentence(difference({ spent: 400.4 }))).toBe(
      'Die Ausgaben für Lebensmittel liegen im Oktober 2026 genau im Budget.',
    );
  });

  it('does not write "über dem Budget" for a month without a budget', () => {
    const item = difference({ budget: 0, spent: 120 });
    expect(plain(eventTitle(item))).toBe('Lebensmittel: 120 € ohne Budget im Oktober 2026');
    expect(plain(differenceSentence(item))).toBe(
      'Die Ausgaben für Lebensmittel liegen im Oktober 2026 bei 120 €. Der Monat hat kein Budget.',
    );
  });

  it('gives the status and the sentence of the note (HS-3)', () => {
    expect(statusOf(difference())).toEqual({
      label: 'Notiz fehlt',
      severity: 'warning',
      tooltip: 'Schreib die Notiz im Chat.',
    });
    expect(noteSentence(difference())).toBe('Die Notiz fehlt. Schreib die Notiz im Chat.');
    const withNote = difference({ note: 'Familienfeier', noteStatus: 'Familienfeier' });
    expect(statusOf(withNote)).toEqual({ label: 'Mit Notiz', severity: 'neutral' });
    expect(noteSentence(withNote)).toBe('Notiz: „Familienfeier“');
  });
});
