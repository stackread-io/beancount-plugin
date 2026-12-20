// PROTOTYPE of spec #458 (branch proto/2026-12-20-search-suggestions). Throwaway code: phase B
// writes it again. The suggestions for the search text at the cursor: the fields of the table,
// then the operators of the kind of the field, then the values of the field in the rows.
// Rules: H-28 (field names), H-29 (operators), H-30 (values as the view shows them), H-34 (a
// selection changes only the part at the cursor).
import { findField, writeValue, type QueryField, type QueryOperator } from './querySyntax';

/** One row of the list of suggestions. */
export interface Suggestion {
  /** The id of the row in the DOM. */
  id: string;
  /** The text that the row shows and that a selection writes. */
  text: string;
  /** A short description at the right of the row. */
  description: string;
  /** The text that replaces the part from `from` to `to`. Without it, the row is only a hint. */
  insert?: string;
}

/** The suggestions for one position of the cursor. */
export interface Suggestions {
  /** The title of the group: "Felder", "Vergleich" or "Werte". */
  title: string;
  /** The part of the text that a selection replaces. */
  from: number;
  to: number;
  /** The end user typed a part of a word: the first row is active, so Enter selects it. */
  typed: boolean;
  rows: Suggestion[];
}

const MAX_VALUES = 8;

const OPERATOR_TEXT: Record<QueryOperator, string> = {
  ':': 'enthält',
  '=': 'ist genau',
  '>': 'größer als',
  '>=': 'mindestens',
  '<': 'kleiner als',
  '<=': 'höchstens',
};
const STRING_OPERATORS: QueryOperator[] = [':', '='];
const ALL_OPERATORS: QueryOperator[] = [':', '=', '>', '>=', '<', '<='];
const KIND_TEXT = { string: 'Text', number: 'Betrag oder Zahl', date: 'Datum' } as const;

const lower = (text: string) => text.toLocaleLowerCase('de');
const ascii = (text: string) =>
  lower(text).replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss');

// The word at the cursor: the text after the last space or parenthesis, outside of quotes.
function wordStart(before: string): number {
  let start = 0;
  let inQuotes = false;
  for (let index = 0; index < before.length; index += 1) {
    const sign = before[index];
    if (sign === '\\' && inQuotes) index += 1;
    else if (sign === '"') inQuotes = !inQuotes;
    else if (!inQuotes && (/\s/.test(sign) || sign === '(' || sign === ')')) start = index + 1;
  }
  return start;
}

const CLAUSE_START = /^([\p{L}_][\p{L}\p{N}_]*)(>=|<=|:|=|>|<)(.*)$/su;
const NAME_PART = /^[\p{L}_][\p{L}\p{N}_]*$/u;

/** The values of a text field in the rows, the most frequent first. */
function fieldValues<T>(field: QueryField<T>, items: T[]): string[] {
  const counts = new Map<string, number>();
  items.forEach((item) => {
    const raw = field.valueOf(item);
    const values = Array.isArray(raw) ? raw : [raw];
    values.forEach((value) => {
      const text = value === null || value === undefined ? '' : String(value);
      if (text !== '') counts.set(text, (counts.get(text) ?? 0) + 1);
    });
  });
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'de'))
    .map(([value]) => value);
}

/**
 * The suggestions for the text at the cursor, or `null` when the list has no row.
 * `text` is the full search text, `cursor` the position of the cursor in it.
 */
export function suggest<T>(text: string, cursor: number, fields: Array<QueryField<T>>, items: T[]): Suggestions | null {
  const before = text.slice(0, cursor);
  let from = wordStart(before);
  if (before[from] === '-') from += 1; // "-" before a condition is "not" (H-29).
  const word = before.slice(from);
  // The end of the word after the cursor: a selection replaces the full word.
  const rest = text.slice(cursor).match(/^[^\s()"]*/)?.[0] ?? '';
  const to = cursor + rest.length;

  const clause = word.match(CLAUSE_START);
  const clauseField = clause ? findField(fields, clause[1]) : undefined;
  if (clause && clauseField) {
    // After an operator: the values of the field.
    const valueFrom = from + clause[1].length + clause[2].length;
    const typed = clause[3].replace(/^"/, '');
    if (clauseField.kind !== 'string') {
      const hint =
        clauseField.kind === 'number'
          ? { text: '12,50', description: 'Betrag, zum Beispiel 12,50' }
          : { text: '07.12.2026', description: 'Datum, Monat 11.2026 oder Jahr 2026' };
      if (typed !== '') return null;
      return { title: 'Werte', from: valueFrom, to, typed: false, rows: [{ id: 'hint', ...hint }] };
    }
    const wanted = lower(typed);
    const rows = fieldValues(clauseField, items)
      .filter((value) => lower(value).includes(wanted) && lower(value) !== wanted)
      .slice(0, MAX_VALUES)
      .map((value, index) => ({
        id: `value-${index}`,
        text: value,
        description: '',
        insert: `${writeValue(value)} `,
      }));
    return rows.length === 0 ? null : { title: 'Werte', from: valueFrom, to, typed: typed !== '', rows };
  }
  if (clause) return null; // An unknown field: the error line tells it.

  if (word !== '' && !NAME_PART.test(word)) return null; // A number or a phrase: free text.
  const exact = word === '' ? undefined : findField(fields, word);
  if (exact) {
    // After a full field name: the operators of the kind of the field.
    const operators = exact.kind === 'string' ? STRING_OPERATORS : ALL_OPERATORS;
    return {
      title: 'Vergleich',
      from,
      to,
      typed: true,
      rows: operators.map((operator) => ({
        id: `operator-${operator}`,
        text: `${exact.name}${operator}`,
        description: OPERATOR_TEXT[operator],
        insert: `${exact.name}${operator}`,
      })),
    };
  }
  const wanted = ascii(word);
  const starts = fields.filter((field) => ascii(field.name).startsWith(wanted));
  const contains = fields.filter((field) => !starts.includes(field) && ascii(field.name).includes(wanted));
  const rows = [...starts, ...contains].map((field) => ({
    id: `field-${field.key}`,
    text: field.name,
    description: KIND_TEXT[field.kind],
    // A text field gets ":" at once: it is the operator of most searches. The end user can change it.
    insert: field.kind === 'string' ? `${field.name}:` : field.name,
  }));
  return rows.length === 0 ? null : { title: 'Felder', from, to, typed: word !== '', rows };
}

/** The text and the cursor after the selection of a row. */
export function applySuggestion(text: string, suggestions: Suggestions, row: Suggestion): { text: string; cursor: number } | null {
  if (row.insert === undefined) return null;
  const next = text.slice(0, suggestions.from) + row.insert + text.slice(suggestions.to);
  return { text: next, cursor: suggestions.from + row.insert.length };
}
