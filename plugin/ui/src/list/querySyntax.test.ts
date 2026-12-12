import { describe, expect, it } from 'vitest';
import { executeQuery, fieldMatches, findField, parseQuery, queryFields, setFieldValues } from './querySyntax';
import type { ListConfig } from './types';

interface Item {
  id: string;
  date: string;
  payee: string;
  category: string;
  amount: number;
  status: 'new' | 'open' | 'done';
  memo: string;
  tags: string[];
  trend: number[];
}

const items: Item[] = [
  { id: '1', date: '2026-11-03', payee: 'Supermarkt Nord', category: 'Lebensmittel', amount: -64.37, status: 'open', memo: 'Karte k&k', tags: [], trend: [] },
  { id: '2', date: '2026-11-20', payee: 'Bäckerei am Platz', category: 'Lebensmittel', amount: -8.9, status: 'done', memo: '', tags: ['Geschenk'], trend: [] },
  { id: '3', date: '2026-12-01', payee: 'Stadtwerke', category: 'Energie', amount: -112, status: 'done', memo: 'true 01', tags: ['Dauerauftrag'], trend: [] },
  { id: '4', date: '2026-12-05', payee: 'Arbeitgeber GmbH', category: 'Gehalt', amount: 2840, status: 'new', memo: 'oder so', tags: [], trend: [] },
  { id: '5', date: '2026-10-01', payee: 'Supermarkt Süd', category: 'Haus und Garten', amount: 12.5, status: 'new', memo: '', tags: ['Geschenk', 'Dauerauftrag'], trend: [] },
];

const config: ListConfig<Item> = {
  title: 'Buchungen',
  itemId: 'id',
  texts: {
    singular: 'Buchung',
    plural: 'Buchungen',
    searchPlaceholder: 'Buchungen durchsuchen',
    firstUse: { title: 'Noch keine Buchungen', body: 'Nach dem Import stehen die Buchungen hier.' },
    noResults: { title: 'Keine Buchungen gefunden', body: 'Keine Buchung passt zur Suche oder zum Filter.' },
  },
  columns: [
    { field: 'date', name: 'Datum', type: 'date' },
    { field: 'payee', name: 'Empfänger', type: 'text' },
    { field: 'tags', name: 'Schlagwörter', type: 'tags' },
    { field: 'status', name: 'Status', type: 'status' },
    { field: 'trend', name: 'Verlauf', type: 'sparkline', ariaLabel: () => '', ariaDescription: () => '' },
    { field: 'amount', name: 'Betrag', type: 'amount' },
  ],
  searchFields: ['payee', 'memo'],
  filters: [
    { field: 'status', label: 'Status' },
    { field: 'category', label: 'Kategorie' },
  ],
  status: {
    field: 'status',
    display: 'health',
    values: {
      new: { label: 'Neu', severity: 'neutral' },
      open: { label: 'Offen', severity: 'warning' },
      done: { label: 'Gebucht', severity: 'good' },
    },
  },
};

const fields = queryFields(config);

/** The ids of the items that match the text. An error fails the test. */
function find(text: string): string[] {
  const result = parseQuery(text, fields);
  if (!result.ok) throw new Error(`"${text}": ${result.message}`);
  return executeQuery(result.query, items, fields, config.searchFields).map((item) => item.id);
}

/** The message of the error of the text. */
function errorOf(text: string): string | null {
  const result = parseQuery(text, fields);
  return result.ok ? null : result.message;
}

describe('queryFields (Q3)', () => {
  it('takes the field names from the column titles in lowercase, and from a filter without a column', () => {
    expect(fields.map((field) => field.name)).toEqual(['datum', 'empfänger', 'schlagwörter', 'status', 'betrag', 'kategorie']);
    expect(fields.map((field) => field.kind)).toEqual(['date', 'string', 'string', 'string', 'number', 'string']);
  });

  it('finds a field in any case, with and without umlauts', () => {
    const payee = fields[1];
    expect(findField(fields, 'empfänger')).toBe(payee);
    expect(findField(fields, 'empfaenger')).toBe(payee);
    expect(findField(fields, 'EMPFÄNGER')).toBe(payee);
    expect(findField(fields, 'Empfaenger')).toBe(payee);
    expect(findField(fields, 'empfanger')).toBeUndefined();
  });

  it('removes spaces and signs from a column title and keeps the first of two equal names', () => {
    const other = queryFields({
      ...config,
      columns: [
        { field: 'payee', name: 'Letzte Änderung', type: 'text' },
        { field: 'memo', name: 'letzte-änderung', type: 'text' },
      ],
      filters: undefined,
    });
    expect(other.map((field) => [field.name, field.field])).toEqual([['letzteänderung', 'payee']]);
  });
});

describe('search with a field (spec #81)', () => {
  it('finds text with ":" in any case', () => {
    expect(find('empfänger:supermarkt')).toEqual(['1', '5']);
    expect(find('empfaenger:SUPERMARKT')).toEqual(['1', '5']);
    expect(find('Empfänger:bäckerei')).toEqual(['2']);
  });

  it('finds the exact text with "="', () => {
    expect(find('empfänger=supermarkt')).toEqual([]);
    expect(find('empfänger="supermarkt nord"')).toEqual(['1']);
    expect(find('empfänger=stadtwerke')).toEqual(['3']);
  });

  it('reads a value in quotes', () => {
    expect(find('empfänger:"am platz"')).toEqual(['2']);
    expect(find('kategorie:"haus und garten"')).toEqual(['5']);
  });

  it('compares numbers with the sign of the column (P3, F-3)', () => {
    expect(find('betrag<-50')).toEqual(['1', '3']);
    expect(find('betrag>12.4')).toEqual(['4', '5']);
    expect(find('betrag>=12.5')).toEqual(['4', '5']);
    expect(find('betrag>12.5')).toEqual(['4']);
    expect(find('betrag<=-112')).toEqual(['3']);
    expect(find('betrag:12.5')).toEqual(['5']);
    expect(find('betrag=-8.9')).toEqual(['2']);
  });

  it('compares ISO dates', () => {
    expect(find('datum>=2026-12-01')).toEqual(['3', '4']);
    expect(find('datum>2026-12-01')).toEqual(['4']);
    expect(find('datum<2026-11-03')).toEqual(['5']);
    expect(find('datum<=2026-11-03')).toEqual(['1', '5']);
    expect(find('datum:2026-11-20')).toEqual(['2']);
    expect(find('datum=2026-11-20')).toEqual(['2']);
  });

  it('searches the text of a status, not its value in the data', () => {
    expect(find('status:offen')).toEqual(['1']);
    expect(find('status:open')).toEqual([]);
  });

  it('searches each tag', () => {
    expect(find('schlagwörter:geschenk')).toEqual(['2', '5']);
    expect(find('schlagwoerter:dauer')).toEqual(['3', '5']);
  });

  it('combines clauses with "and"', () => {
    expect(find('empfänger:supermarkt betrag<-20')).toEqual(['1']);
    expect(find('  status:gebucht   datum>=2026-12-01 ')).toEqual(['3']);
  });

  it('negates a clause, a word and a group with a minus', () => {
    expect(find('-status:gebucht')).toEqual(['1', '4', '5']);
    expect(find('-supermarkt')).toEqual(['2', '3', '4']);
    expect(find('-betrag<0')).toEqual(['4', '5']);
    expect(find('-(status:neu ODER status:offen)')).toEqual(['2', '3']);
    expect(find('-status:(neu ODER offen)')).toEqual(['2', '3']);
  });

  it('reads "ODER" and "OR" inside parentheses', () => {
    expect(find('status:(offen ODER neu)')).toEqual(['1', '4', '5']);
    expect(find('status:(offen OR neu)')).toEqual(['1', '4', '5']);
    expect(find('(status:offen ODER betrag>1000)')).toEqual(['1', '4']);
    expect(find('( empfänger:stadt OR kategorie:gehalt ) betrag<0')).toEqual(['3']);
    expect(find('(supermarkt ODER stadtwerke) datum>=2026-11-01')).toEqual(['1', '3']);
    expect(find('kategorie:("haus und garten" ODER energie)')).toEqual(['3', '5']);
  });

  it('reads a number or a date as the last clause before ")" and in the form feld:(a ODER b)', () => {
    expect(find('(betrag<-100 ODER betrag>1000)')).toEqual(['3', '4']);
    expect(find('(betrag>1000)')).toEqual(['4']);
    expect(find('-(betrag<-100 ODER betrag>1000)')).toEqual(['1', '2', '5']);
    expect(find('betrag:(-112 ODER 12.5)')).toEqual(['3', '5']);
    expect(find('-betrag:(-112 ODER 12.5)')).toEqual(['1', '2', '4']);
    expect(find('datum:(2026-11-03 ODER 2026-12-05)')).toEqual(['1', '4']);
    expect(find('(status:neu ODER datum<2026-11-10)')).toEqual(['1', '4', '5']);
  });

  it('reads the form feld:(a ODER b) of a number or a date also inside parentheses', () => {
    expect(find('(betrag:(-112 ODER 12.5))')).toEqual(['3', '5']);
    expect(find('(status:offen ODER betrag:(-112 ODER 12.5))')).toEqual(['1', '3', '5']);
    expect(find('(datum:(2026-11-03 ODER 2026-12-05) ODER status:gebucht)')).toEqual(['1', '2', '3', '4']);
    expect(find('(status:(offen ODER neu))')).toEqual(['1', '4', '5']);
    expect(errorOf('(status:offen ODER -betrag:(1 ODER 2))')).toBe('„(“ passt an dieser Stelle nicht. Sieh in der Suchsyntax nach.');
  });
});

describe('search without a field (P-2)', () => {
  it('searches a word in the search fields of the list, as before', () => {
    expect(find('supermarkt')).toEqual(['1', '5']);
    expect(find('SÜD')).toEqual(['5']);
    expect(find('karte')).toEqual(['1']);
    expect(find('lebensmittel')).toEqual([]);
    expect(find('')).toEqual(['1', '2', '3', '4', '5']);
    expect(find('   ')).toEqual(['1', '2', '3', '4', '5']);
  });

  it('finds all words and a phrase', () => {
    expect(find('supermarkt nord')).toEqual(['1']);
    expect(find('"markt s"')).toEqual(['5']);
  });

  it('reads a word with a sign, a number, "true" and the word "oder" as text', () => {
    expect(find('k&k')).toEqual(['1']);
    expect(find('01')).toEqual(['3']);
    expect(find('true')).toEqual(['3']);
    expect(find('oder')).toEqual(['4']);
    expect(find('status:oder')).toEqual([]);
  });
});

describe('error messages (CR-1, E-12 to E-14)', () => {
  it('names an unknown field and the fields of the list', () => {
    expect(errorOf('foo:bar')).toBe(
      '„foo“ ist kein Feld dieser Liste. Verwende eines dieser Felder: datum, empfänger, schlagwörter, status, betrag, kategorie.',
    );
    expect(errorOf('supermarkt -Konto>5')).toMatch(/^„Konto“ ist kein Feld dieser Liste\./);
  });

  it('names a wrong number', () => {
    expect(errorOf('betrag>12x')).toBe('„12x“ ist keine Zahl. Gib eine Zahl ein, zum Beispiel betrag>12.5.');
    // Ticket #84 adds German amounts.
    expect(errorOf('betrag>12,50')).toBe('„12,50“ ist keine Zahl. Gib eine Zahl ein, zum Beispiel betrag>12.5.');
    expect(errorOf('betrag:(1 ODER x)')).toMatch(/^„x“ ist keine Zahl\./);
  });

  it('names a wrong date', () => {
    expect(errorOf('datum>=2026-13-45')).toBe('„2026-13-45“ ist kein Datum. Gib ein Datum ein, zum Beispiel datum>=2026-01-01.');
    expect(errorOf('datum:2026-02-30')).toMatch(/^„2026-02-30“ ist kein Datum\./);
    expect(errorOf('datum:gestern')).toMatch(/^„gestern“ ist kein Datum\./);
  });

  it('names an open quote', () => {
    const message = 'Ein Anführungszeichen ist nicht geschlossen. Setz am Ende des Textes ein zweites Anführungszeichen.';
    expect(errorOf('empfänger:"am platz')).toBe(message);
    expect(errorOf('"supermarkt')).toBe(message);
  });

  it('names an open parenthesis', () => {
    const message = 'Eine Klammer ist nicht geschlossen. Ergänze die fehlende Klammer.';
    expect(errorOf('(status:offen ODER status:neu')).toBe(message);
    expect(errorOf('status:(offen ODER neu')).toBe(message);
  });

  it('names "ODER" and "OR" outside of parentheses', () => {
    expect(errorOf('status:offen ODER status:neu')).toBe('„ODER“ steht nur in einer Klammer. Schreib zum Beispiel ( … ODER … ).');
    expect(errorOf('nord OR süd')).toBe('„OR“ steht nur in einer Klammer. Schreib zum Beispiel ( … ODER … ).');
  });

  it('names two conditions in parentheses without "ODER"', () => {
    const message = 'In einer Klammer steht ODER zwischen den Bedingungen. Schreib zum Beispiel ( … ODER … ).';
    expect(errorOf('(nord süd)')).toBe(message);
    expect(errorOf('-(status:offen betrag>100)')).toBe(message);
    expect(errorOf('(nord ODER süd "am platz")')).toBe(message);
    expect(errorOf('status:(offen neu)')).toBe(message);
    expect(errorOf('status:(offen ODER neu "x")')).toBe(message);
  });

  it('names a missing value', () => {
    expect(errorOf('empfänger:nord status:')).toBe('Nach „status:“ fehlt ein Wert. Gib einen Wert ein oder lösch „status:“.');
    expect(errorOf('betrag>= datum:2026-11-20')).toBe('Nach „betrag>=“ fehlt ein Wert. Gib einen Wert ein oder lösch „betrag>=“.');
    expect(errorOf('status:()')).toMatch(/^Nach „status:“ fehlt ein Wert\./);
  });

  it('names a sign at a wrong position, or gives the general message', () => {
    expect(errorOf('>')).toBe('„>“ passt an dieser Stelle nicht. Sieh in der Suchsyntax nach.');
    expect(errorOf('status:offen)')).toBe('„)“ passt an dieser Stelle nicht. Sieh in der Suchsyntax nach.');
    expect(errorOf('empfänger>nord')).toBe('„>“ passt an dieser Stelle nicht. Sieh in der Suchsyntax nach.');
    expect(errorOf('(status:offen ODER (betrag>5))')).toBe('„(“ passt an dieser Stelle nicht. Sieh in der Suchsyntax nach.');
    expect(errorOf('()')).toBe('„)“ passt an dieser Stelle nicht. Sieh in der Suchsyntax nach.');
    expect(errorOf('(nord ODER ODER süd)')).toBe('Die Suche passt nicht zur Suchsyntax. Sieh in der Suchsyntax nach.');
  });

  it('gives no error for a text without an error', () => {
    expect(errorOf('empfänger:supermarkt betrag<-20')).toBeNull();
  });
});

describe('filter buttons read and write their clause (FL-9, P2)', () => {
  const status = fields[3];
  const category = fields[5];

  const marked = (text: string, options = ['Neu', 'Offen', 'Gebucht']) =>
    options.filter((option) => fieldMatches(text, fields, status, option));

  it('marks the options that the clause of the field finds', () => {
    expect(marked('status:offen')).toEqual(['Offen']);
    expect(marked('nord STATUS:(Offen ODER "neu") betrag>5')).toEqual(['Neu', 'Offen']);
    expect(marked('status:e')).toEqual(['Neu', 'Offen', 'Gebucht']);
    expect(marked('nord betrag>5')).toEqual([]);
  });

  it('marks only the exact option for a clause with "="', () => {
    expect(marked('status=offen', ['Offen', 'Nicht offen'])).toEqual(['Offen']);
    expect(marked('status:offen', ['Offen', 'Nicht offen'])).toEqual(['Offen', 'Nicht offen']);
    expect(marked('status=(offen ODER "nicht offen")', ['Offen', 'Nicht offen', 'Neu'])).toEqual(['Offen', 'Nicht offen']);
  });

  it('does not read a negated clause or a clause in parentheses', () => {
    expect(marked('-status:offen')).toEqual([]);
    expect(marked('(status:offen ODER betrag>5)')).toEqual([]);
  });

  it('reads the clause in a text with an error', () => {
    expect(marked('status:offen betrag>12x')).toEqual(['Offen']);
  });

  it('writes "=" if a value is a part of a different option, and then finds only the value', () => {
    const options = ['Energie', 'Haus', 'Haus und Garten'];
    expect(setFieldValues('nord', fields, category, ['Haus'], options)).toBe('nord kategorie=haus');
    expect(setFieldValues('', fields, category, ['Haus', 'Energie'], options)).toBe('kategorie=(haus ODER energie)');
    expect(setFieldValues('', fields, category, ['Energie'], options)).toBe('kategorie:energie');
    expect(setFieldValues('kategorie=haus nord', fields, category, ['Haus und Garten'], options)).toBe('kategorie:"haus und garten" nord');
    expect(find('kategorie=(haus ODER energie)')).toEqual(['3']);
    expect(find('kategorie:haus')).toEqual(['5']);
  });

  it('adds the clause at the end', () => {
    expect(setFieldValues('', fields, status, ['offen'])).toBe('status:offen');
    expect(setFieldValues('Supermarkt  betrag<-20 ', fields, status, ['Offen'])).toBe('Supermarkt  betrag<-20 status:offen');
    expect(setFieldValues('nord', fields, status, ['offen', 'neu'])).toBe('nord status:(offen ODER neu)');
  });

  it('changes only its clause and keeps the other text as typed', () => {
    expect(setFieldValues('Empfaenger:Nord  Status:offen  betrag<-20', fields, status, ['offen', 'neu'])).toBe(
      'Empfaenger:Nord  Status:(offen ODER neu)  betrag<-20',
    );
    expect(setFieldValues('status:(offen ODER neu) nord', fields, status, ['neu'])).toBe('status:neu nord');
  });

  it('removes the clause for no value', () => {
    expect(setFieldValues('nord status:offen betrag<-20', fields, status, [])).toBe('nord betrag<-20');
    expect(setFieldValues('nord status:offen', fields, status, [])).toBe('nord');
    expect(setFieldValues('status:offen', fields, status, [])).toBe('');
    expect(setFieldValues('nord', fields, status, [])).toBe('nord');
  });

  it('puts one clause in place of two clauses of the field', () => {
    expect(setFieldValues('status:offen nord status:neu', fields, status, ['gebucht'])).toBe('status:gebucht nord');
  });

  it('writes a value with a space in quotes, and the result finds the items', () => {
    const text = setFieldValues('', fields, category, ['Haus und Garten', 'Energie']);
    expect(text).toBe('kategorie:("haus und garten" ODER energie)');
    expect(find(text)).toEqual(['3', '5']);
    expect(fieldMatches(text, fields, category, 'Haus und Garten')).toBe(true);
    expect(fieldMatches(text, fields, category, 'Gehalt')).toBe(false);
  });
});
