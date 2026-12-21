import { describe, expect, it } from 'vitest';
import { TERMS, tooltipText, type Term } from './terms';

// The text of each source file of src/ outside src/help/, by its path. Vite reads the files.
const OTHER_SOURCES = import.meta.glob<string>(
  ['../**/*.ts', '../**/*.tsx', '!../**/*.test.ts', '!../**/*.test.tsx', '!../help/**'],
  { query: '?raw', import: 'default', eager: true },
);

const entries = Object.entries(TERMS) as Array<[string, Term]>;

describe('TERMS: the definitions of the special terms (spec #450)', () => {
  it.each(entries)('%s has fewer than 40 words, a period at the end and no line break (H-5, H-6)', (_key, entry) => {
    const text = tooltipText(entry);
    expect(text.split(/\s+/).length).toBeLessThan(40);
    expect(entry.definition.endsWith('.')).toBe(true);
    expect(entry.definition).not.toMatch(/[\n\r]/);
    expect(entry.term).not.toMatch(/[\n\r]/);
    // The legend form starts with an uppercase letter, without a space at the start or the end.
    expect(entry.definition).toMatch(/^\p{Lu}/u);
    expect(entry.definition).toBe(entry.definition.trim());
  });

  it('has one entry for each meaning: two entries with the same term have different definitions (Q12c)', () => {
    const texts = entries.map(([, entry]) => tooltipText(entry));
    expect(new Set(texts).size).toBe(texts.length);
    expect(TERMS.budgetOfCategory.term).toBe(TERMS.budgetOfVariableExpenses.term);
  });

  it('keeps the text of each definition only in src/help/ (Q5)', () => {
    const files = Object.entries(OTHER_SOURCES);
    expect(files.length).toBeGreaterThan(50);
    const findings = files.flatMap(([path, text]) =>
      entries
        .filter(([, entry]) => text.includes(entry.definition) || text.includes(tooltipText(entry)))
        .map(([key]) => `${path} repeats the definition "${key}". Read it from src/help/terms.ts.`),
    );
    expect(findings).toEqual([]);
  });
});

describe('tooltipText', () => {
  it('starts with the term and writes an article in lowercase after the colon (H-6)', () => {
    expect(tooltipText(TERMS.budgetOfCategory)).toBe(
      'Budget: der Betrag, den du für eine Kategorie in einem Monat geplant hast.',
    );
    expect(tooltipText(TERMS.spentInMonth)).toBe('Ausgegeben: die Summe der gebuchten Ausgaben der Kategorie in diesem Monat.');
    expect(tooltipText({ term: 'Rest', definition: 'Ein Betrag ohne Budget.' })).toBe('Rest: ein Betrag ohne Budget.');
  });

  it('keeps a first word that is not an article: a word of the page stays as the page shows it (V-11)', () => {
    expect(tooltipText(TERMS.differenceToBudget)).toBe(
      'Unterschied: Ausgegeben minus Budget. Ein Betrag mit „+“ liegt über dem Budget.',
    );
    expect(tooltipText({ term: 'Rest', definition: 'Einnahmen minus Ausgaben.' })).toBe('Rest: Einnahmen minus Ausgaben.');
  });
});
