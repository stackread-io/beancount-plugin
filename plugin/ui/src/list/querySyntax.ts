// The search syntax "feld:wert" of ListTable (pattern PT-10, ADR 0009, spec #81).
// No EUI component: pure functions around EuiSearchBar.Query.
// EUI page (read December 2026, CR-15, IM-1): components/forms/search-and-filter/search-bar/
// (the query syntax, Query.parse with a strict schema, Query.execute with defaultFields, date values
// in single quotes).
// Rules: CR-1 and E-12 to E-14 (German messages with the problem and the repair), V-1 ("du"), L-11
// (a period at the end), P-2 (a word without a field searches as before), P-6 (any case, the form
// with and without umlauts, German and ISO values), P-8, F-1 and F-8 (the messages show the German
// format of an amount and a date), F-3 (the sign of the column), FL-9 (a filter button is a clause
// of the text), V-11 and H-28 to H-34 (field names from the column titles).
//
// The steps of a search:
//   1. scanQuery reads the text of the end user into tokens and finds the first error.
//   2. parseQuery writes the tokens in the grammar of EuiSearchBar and calls Query.parse.
//   3. executeQuery calls Query.execute on one record for each item.
//
// The grammar of EuiSearchBar does not read a field name with an umlaut, the keyword "ODER", a
// date without single quotes, a word with a sign such as "&", a space next to a parenthesis, or a
// number directly before ")". It reads "true" and "01" as a boolean and a number. So step 2 writes
// each field name as a key ("f0"), each text value as a phrase in quotes and each date in single
// quotes. The text in the search field stays as the end user typed it.
//
// The grammar also does not read a German amount ("1.234,56", "12,50 €", "−50") or a German date
// ("01.11.2026", "11.2026"). Step 2 writes each number with a decimal point (numberValue) and each
// date in the ISO form of its period: a day "2026-11-01", a month "2026-11", a year "2026"
// (dateValue). The date values of EuiSearchBar have a granularity: ":" finds each day of the
// month or the year, "<" and ">=" compare with its first day, ">" and "<=" with its last day.
import { EuiSearchBar } from '@elastic/eui';
import type { SearchSchema } from './types';

const { Query } = EuiSearchBar;

/** A query that Query.parse accepted. */
export type ParsedQuery = ReturnType<typeof Query.parse>;

/** The type of the values of a field. It sets the operators and the check of a value. */
export type FieldKind = 'string' | 'number' | 'date';

/** One field of the search syntax. */
export interface QueryField<T> {
  /** The name that the end user types: the column title in lowercase, for example "empfänger". */
  name: string;
  /** The key of the field in the schema and in the records of Query.execute. */
  key: string;
  kind: FieldKind;
  /** The field of the item. */
  field: keyof T & string;
  /** The value of an item that the query reads: the text of a status, an ISO date, a number. */
  valueOf: (item: T) => unknown;
}

export type QueryOperator = ':' | '=' | '>' | '>=' | '<' | '<=';

/** One part of the text of the end user. `start` and `end` are positions in the text. */
export type QueryToken<T> =
  | { type: 'open' | 'close'; start: number; end: number; negated: boolean }
  | { type: 'or'; start: number; end: number }
  | { type: 'term'; start: number; end: number; negated: boolean; value: string }
  | {
      type: 'clause';
      start: number;
      end: number;
      negated: boolean;
      /** 0 for a clause outside of parentheses. */
      depth: number;
      /** The field name as the end user typed it. */
      name: string;
      field: QueryField<T> | undefined;
      operator: QueryOperator;
      /** One value, or the values of the form `feld:(a ODER b)`. */
      values: string[];
      isGroup: boolean;
    };

export type QueryResult<T> =
  | { ok: true; query: ParsedQuery; tokens: Array<QueryToken<T>> }
  | { ok: false; message: string; tokens: Array<QueryToken<T>> };

const OR_KEYWORDS = ['ODER', 'OR'];
const CLAUSE = /^([\p{L}_][\p{L}\p{N}_]*)(>=|<=|:|=|>|<)(.*)$/su;

// A no-break space and a narrow no-break space: "1.234,56 €" has one before the "€" (F-1, F-7).
const NO_BREAK_SPACES = /[\u00a0\u202f]/g;
// The parts of an amount after its first digits: groups of three digits after a no-break space
// ("1 234,56"), and a "€" after spaces ("12,50 €"). The next sign is the end of the word.
const AMOUNT_REST = /^(?:[\u00a0\u202f]\d{3})*(?:,\d+)?(?:[ \u00a0\u202f]+€)?(?=$|[\s()"])/;
// The "€" at the end of an amount, with or without spaces before it.
const EURO = /[ \u00a0\u202f]*€$/;
// "1 234,56": a no-break space between groups of three digits.
const SPACED_NUMBER = /^-?[1-9]\d{0,2}([\u00a0\u202f]\d{3})+(,\d+)?$/;
// "1.234,56", "1.234": a period between groups of three digits, a comma before the decimals (F-1).
// "0.500" is no such number: it has a decimal point.
const GROUPED_NUMBER = /^-?[1-9]\d{0,2}(\.\d{3})+(,\d+)?$/;
// "12,50", "1234,5": a comma before the decimals.
const COMMA_NUMBER = /^-?\d+,\d+$/;
// "12.5", "1234.56": a decimal point.
const POINT_NUMBER = /^-?\d+(\.\d+)?$/;
const GERMAN_DAY = /^(\d{1,2})\.(\d{1,2})\.(\d{4})$/;
const GERMAN_MONTH = /^(\d{1,2})\.(\d{4})$/;
const ISO_DAY = /^(\d{4})-(\d{2})-(\d{2})$/;
const ISO_MONTH = /^(\d{4})-(\d{2})$/;
const YEAR = /^\d{4}$/;

const lower = (text: string) => text.toLocaleLowerCase('de');

/** "Empfänger" and "empfaenger" give "empfaenger": the form without umlauts of a field name (Q3). */
function asciiName(name: string): string {
  return lower(name).replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss');
}

/** The field name of a column title: lowercase, only letters, digits and "_". */
function fieldName(title: string): string {
  return lower(title).replace(/[^\p{L}\p{N}_]/gu, '');
}

/**
 * The fields of the search syntax of a table. Each column with text, a status, tags, a number, an
 * amount (also a whole or a signed amount), a date or a month is a field. Its name is the
 * `searchName` of the column, else the column title (H-28). A filter without a column is a field
 * with the name of its label. A table needs no other configuration (spec #81, spec #247 Q11).
 */
export function queryFields<T>(config: SearchSchema<T>): Array<QueryField<T>> {
  const fields: Array<QueryField<T>> = [];
  const names = new Set<string>();
  const add = (title: string, field: keyof T & string, kind: FieldKind) => {
    const name = fieldName(title);
    if (name === '' || names.has(asciiName(name))) return;
    names.add(asciiName(name));
    const status = config.status?.field === field ? config.status : undefined;
    fields.push({
      name,
      key: `f${fields.length}`,
      kind,
      field,
      // The end user sees the text of a status, not its value in the data (V-11).
      valueOf: status ? (item) => status.values[String(item[field])]?.label ?? item[field] : (item) => item[field],
    });
  };
  config.columns.forEach((column) => {
    const title = column.searchName ?? column.name;
    switch (column.type) {
      case 'text':
      case 'status':
      case 'tags':
        add(title, column.field, 'string');
        break;
      case 'amount':
      case 'wholeAmount':
      case 'signedAmount':
      case 'number':
        add(title, column.field, 'number');
        break;
      case 'date':
      case 'month': // The value "2026-11" is the ISO form of a month.
        add(title, column.field, 'date');
        break;
      default:
        break; // A sparkline and a change are no values that the end user types.
    }
  });
  (config.filters ?? []).forEach((filter) => {
    if (!fields.some((field) => field.field === filter.field)) add(filter.label, filter.field, 'string');
  });
  return fields;
}

/** The field with this name. Any case, with or without umlauts (Q3, P-6). */
export function findField<T>(fields: Array<QueryField<T>>, name: string): QueryField<T> | undefined {
  const wanted = asciiName(name);
  return fields.find((field) => asciiName(field.name) === wanted);
}

// ---- Messages (plan section 4 of the design run; CR-1, E-12 to E-14, V-1, L-11) ----

const quote = (text: string) => `„${text}“`;

const messages = {
  unknownField: <T>(name: string, fields: Array<QueryField<T>>) =>
    `${quote(name)} ist kein Feld dieser Liste. Verwende eines dieser Felder: ${fields.map((field) => field.name).join(', ')}.`,
  // The examples show the German format of an amount and a date (P-8, F-1, F-8).
  notANumber: (value: string, field: string) => `${quote(value)} ist keine Zahl. Gib eine Zahl ein, zum Beispiel ${field}>12,50.`,
  notADate: (value: string, field: string) =>
    `${quote(value)} ist kein Datum. Gib ein Datum ein, zum Beispiel ${field}>=01.01.2026.`,
  openQuote: () => 'Ein Anführungszeichen ist nicht geschlossen. Setz am Ende des Textes ein zweites Anführungszeichen.',
  openParenthesis: () => 'Eine Klammer ist nicht geschlossen. Ergänze die fehlende Klammer.',
  // The example always shows the German keyword (H-29).
  orOutside: (keyword: string) => `${quote(keyword)} steht nur in einer Klammer. Schreib zum Beispiel ( … ODER … ).`,
  orMissing: () => 'In einer Klammer steht ODER zwischen den Bedingungen. Schreib zum Beispiel ( … ODER … ).',
  missingValue: (typed: string) => `Nach ${quote(typed)} fehlt ein Wert. Gib einen Wert ein oder lösch ${quote(typed)}.`,
  unexpected: (sign: string) => `${quote(sign)} passt an dieser Stelle nicht. Sieh in der Suchsyntax nach.`,
  other: () => 'Die Suche passt nicht zur Suchsyntax. Sieh in der Suchsyntax nach.',
};

// ---- German values (spec #81 Q4; P-6: clean the input before the check) ----

/**
 * The number of a typed value with a decimal point, or null if the value is no number.
 * "12,50", "1.234,56", "12.5", "−50" (U+2212), "12,50€" and "1.234,56 €" with a space or a no-break
 * space are numbers. A period before exactly three digits is a period between groups (F-1): "1.234" is 1234.
 */
export function numberValue(typed: string): string | null {
  let value = typed.replace(EURO, '').replace(/^\u2212/, '-');
  if (SPACED_NUMBER.test(value)) value = value.replace(NO_BREAK_SPACES, '');
  if (GROUPED_NUMBER.test(value)) return value.replace(/\./g, '').replace(',', '.');
  if (COMMA_NUMBER.test(value)) return value.replace(',', '.');
  return POINT_NUMBER.test(value) ? value : null;
}

const pad = (digits: string) => digits.padStart(2, '0');

function isDay(year: number, month: number, day: number): boolean {
  const date = new Date(0);
  date.setUTCFullYear(year, month - 1, day); // Date.UTC reads a year below 100 as 19xx.
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

const isMonth = (month: string) => Number(month) >= 1 && Number(month) <= 12;

/**
 * The period of a typed date in the ISO form, or null if the value is no date: a day
 * ("01.11.2026", "1.11.2026", "2026-11-01") gives "2026-11-01", a month ("11.2026", "2026-11")
 * gives "2026-11", a year gives "2026".
 */
export function dateValue(typed: string): string | null {
  const day = GERMAN_DAY.exec(typed);
  const isoDay = ISO_DAY.exec(typed);
  const [year, month, dayOfMonth] = day ? [day[3], day[2], day[1]] : isoDay ? isoDay.slice(1) : [];
  if (year !== undefined) {
    return isDay(Number(year), Number(month), Number(dayOfMonth)) ? `${year}-${pad(month)}-${pad(dayOfMonth)}` : null;
  }
  const germanMonth = GERMAN_MONTH.exec(typed);
  if (germanMonth) return isMonth(germanMonth[1]) ? `${germanMonth[2]}-${pad(germanMonth[1])}` : null;
  const isoMonth = ISO_MONTH.exec(typed);
  if (isoMonth) return isMonth(isoMonth[2]) ? typed : null;
  return YEAR.test(typed) ? typed : null;
}

/** The message for a clause that the grammar cannot read, or null. */
function clauseError<T>(clause: Extract<QueryToken<T>, { type: 'clause' }>, fields: Array<QueryField<T>>): string | null {
  const { field, operator, values } = clause;
  if (!field) return messages.unknownField(clause.name, fields);
  if (field.kind === 'string' && operator !== ':' && operator !== '=') return messages.unexpected(operator);
  for (const value of values) {
    if (field.kind === 'number' && numberValue(value) === null) return messages.notANumber(value, field.name);
    if (field.kind === 'date' && dateValue(value) === null) return messages.notADate(value, field.name);
  }
  return null;
}

/**
 * Reads the text of the end user into tokens. It does not stop at an error: the tokens before and
 * after it stay, so that a filter button finds its clause also in a text with an error.
 */
export function scanQuery<T>(text: string, fields: Array<QueryField<T>>): { tokens: Array<QueryToken<T>>; error: string | null } {
  const tokens: Array<QueryToken<T>> = [];
  let error: string | null = null;
  const fail = (message: string) => {
    error ??= message;
  };
  const isSpace = (index: number) => /\s/.test(text[index] ?? '');
  let depth = 0;
  let i = 0;

  /** Reads a phrase from the quote at `i`. A backslash keeps the next sign. */
  const readPhrase = (): string => {
    let value = '';
    i += 1;
    while (i < text.length && text[i] !== '"') {
      if (text[i] === '\\' && i + 1 < text.length) i += 1;
      value += text[i];
      i += 1;
    }
    if (i >= text.length) fail(messages.openQuote());
    else i += 1;
    return value;
  };
  /** Reads a word from `i` to the next space, parenthesis or quote. */
  const readWord = (): string => {
    const from = i;
    while (i < text.length && !isSpace(i) && !'()"'.includes(text[i])) i += 1;
    return text.slice(from, i);
  };
  /**
   * Reads the parts of an amount that follow a space at `i`: "1.234,56 €" is one value.
   * Only for a number field: in other text, a space separates two words as before.
   */
  const readAmountRest = (): string => {
    const rest = AMOUNT_REST.exec(text.slice(i))?.[0] ?? '';
    i += rest.length;
    return rest;
  };
  /** Reads the values of `feld:(a ODER b)` from the parenthesis at `i`. */
  const readValueGroup = (isNumber: boolean): string[] => {
    const values: string[] = [];
    // True after a value: the next word must be "ODER".
    let afterValue = false;
    const addValue = (value: string) => {
      if (afterValue) fail(messages.orMissing());
      values.push(value);
      afterValue = true;
    };
    i += 1;
    for (;;) {
      while (isSpace(i)) i += 1;
      if (i >= text.length) {
        fail(messages.openParenthesis());
        return values;
      }
      if (text[i] === ')') {
        i += 1;
        return values;
      }
      if (text[i] === '(') {
        fail(messages.unexpected('('));
        i += 1;
      } else if (text[i] === '"') {
        addValue(readPhrase());
      } else {
        const word = readWord();
        if (OR_KEYWORDS.includes(word)) afterValue = false;
        else addValue(isNumber ? word + readAmountRest() : word);
      }
    }
  };

  while (i < text.length) {
    if (isSpace(i)) {
      i += 1;
      continue;
    }
    const start = i;
    // A minus directly before a clause, a word, a phrase or a parenthesis is "not".
    const negated = text[i] === '-' && i + 1 < text.length && !isSpace(i + 1) && text[i + 1] !== ')';
    if (negated) i += 1;

    if (text[i] === '(') {
      i += 1;
      // Query.execute cannot read a parenthesis inside a parenthesis.
      if (depth > 0) fail(messages.unexpected('('));
      depth += 1;
      tokens.push({ type: 'open', start, end: i, negated });
    } else if (text[i] === ')') {
      i += 1;
      if (depth === 0) fail(messages.unexpected(')'));
      else depth -= 1;
      tokens.push({ type: 'close', start, end: i, negated: false });
    } else if (text[i] === '"') {
      const value = readPhrase();
      tokens.push({ type: 'term', start, end: i, negated, value });
    } else {
      const word = readWord();
      const clause = CLAUSE.exec(word);
      if (!negated && OR_KEYWORDS.includes(word)) {
        if (depth === 0) fail(messages.orOutside(word));
        tokens.push({ type: 'or', start, end: i });
      } else if (clause) {
        const [, name, operator, rest] = clause;
        const field = findField(fields, name);
        const isNumber = field?.kind === 'number';
        let values: string[] = [];
        let isGroup = false;
        if (rest !== '') {
          values = [isNumber ? rest + readAmountRest() : rest];
        } else if (text[i] === '"') {
          values = [readPhrase()];
        } else if (text[i] === '(' && (operator === ':' || operator === '=')) {
          isGroup = true;
          values = readValueGroup(isNumber);
          if (values.length === 0) fail(messages.missingValue(`${name}${operator}`));
        } else {
          fail(messages.missingValue(`${name}${operator}`));
        }
        const token: Extract<QueryToken<T>, { type: 'clause' }> = {
          type: 'clause',
          start,
          end: i,
          negated,
          depth,
          name,
          field,
          operator: operator as QueryOperator,
          values,
          isGroup,
        };
        const message = clauseError(token, fields);
        if (message) fail(message);
        // "Not one of these numbers" has no form inside a group of the grammar.
        else if (isGroup && negated && depth > 0 && token.field?.kind !== 'string') fail(messages.unexpected('('));
        tokens.push(token);
      } else if (/^[:=<>]/.test(word)) {
        fail(messages.unexpected(word[0]));
        tokens.push({ type: 'term', start, end: i, negated, value: word });
      } else {
        tokens.push({ type: 'term', start, end: i, negated, value: word });
      }
    }
  }
  if (depth > 0) fail(messages.openParenthesis());
  // The grammar reads only "ODER" between the conditions of a group.
  let inGroup = false;
  tokens.forEach((token, index) => {
    if (token.type === 'open') inGroup = true;
    else if (token.type === 'close') inGroup = false;
    else if (inGroup && token.type !== 'or' && ['term', 'clause'].includes(tokens[index - 1].type)) fail(messages.orMissing());
  });
  return { tokens, error };
}

const phrase = (value: string) => `"${value.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;

/**
 * A clause that matches no item. The grammar of EuiSearchBar does not read a number directly
 * before ")": "(betrag>5)" is an error. With this clause as the last alternative of the group,
 * the number has a space after it and the result is the same.
 */
const NO_ITEM = ' OR -""';

/** The tokens in the grammar of EuiSearchBar. */
function toEuiSyntax<T>(tokens: Array<QueryToken<T>>): string {
  let out = '';
  tokens.forEach((token, index) => {
    const previous = tokens[index - 1];
    if (token.type === 'close' && previous?.type === 'clause' && previous.field?.kind === 'number') out += NO_ITEM;
    // The grammar accepts no space after "(" and before ")".
    if (index > 0 && previous.type !== 'open' && token.type !== 'close') out += ' ';
    const minus = 'negated' in token && token.negated ? '-' : '';
    switch (token.type) {
      case 'open':
        out += `${minus}(`;
        break;
      case 'close':
        out += ')';
        break;
      case 'or':
        out += 'OR';
        break;
      case 'term':
        out += `${minus}${phrase(token.value)}`;
        break;
      case 'clause': {
        const kind = token.field?.kind ?? 'string';
        const key = token.field?.key ?? token.name;
        // scanQuery found each value that is no number or no date: the "??" is for the types.
        const values = token.values.map((value) =>
          kind === 'number' ? (numberValue(value) ?? value) : kind === 'date' ? `'${dateValue(value) ?? value}'` : phrase(value),
        );
        if (!token.isGroup) out += `${minus}${key}${token.operator}${values[0]}`;
        else if (kind === 'string') out += `${minus}${key}${token.operator}(${values.join(' OR ')})`;
        // The grammar reads the form "feld:(a OR b)" only for text. For a number or a date: one
        // clause for each value, in an own group or as alternatives of the group around it.
        else {
          const clauses = values.map((value) => `${key}${token.operator}${value}`).join(' OR ');
          out += token.depth > 0 ? clauses : `${minus}(${clauses}${kind === 'number' ? NO_ITEM : ''})`;
        }
        break;
      }
    }
  });
  return out;
}

/** The German message for an error of Query.parse that scanQuery did not find (E-8, E-14). */
function grammarError(message: string): string {
  const found = /but "(.)" found/.exec(message);
  return found && '()<>=:-'.includes(found[1]) ? messages.unexpected(found[1]) : messages.other();
}

/**
 * Parses the text of the end user. An error gives a German message with the problem and the
 * repair (CR-1, CR-5, E-12 to E-14). The tokens are also there for a text with an error.
 */
export function parseQuery<T>(text: string, fields: Array<QueryField<T>>): QueryResult<T> {
  const { tokens, error } = scanQuery(text, fields);
  if (error) return { ok: false, message: error, tokens };
  const schema = { strict: true, fields: Object.fromEntries(fields.map((field) => [field.key, { type: field.kind }])) };
  try {
    const query = Query.parse(toEuiSyntax(tokens), { schema });
    // Query.parse accepts a group inside a group, but Query.execute throws for it.
    const hasNestedGroup = query.ast.clauses.some(
      (clause) => clause.type === 'group' && clause.value.some((inner) => inner.type === 'group'),
    );
    if (hasNestedGroup) return { ok: false, message: messages.other(), tokens };
    return { ok: true, query, tokens };
  } catch (caught) {
    return { ok: false, message: grammarError(caught instanceof Error ? caught.message : String(caught)), tokens };
  }
}

/**
 * The items that match the query, in the order of `items`. A word without a field searches the
 * `searchFields` of the list (P-2).
 */
export function executeQuery<T>(
  query: ParsedQuery,
  items: T[],
  fields: Array<QueryField<T>>,
  searchFields: Array<keyof T & string>,
): T[] {
  const searchKeys = searchFields.map((_, index) => `s${index}`);
  const records = items.map((item, index) => {
    const record: Record<string, unknown> = { index };
    fields.forEach((field) => {
      record[field.key] = field.valueOf(item);
    });
    searchFields.forEach((field, searchIndex) => {
      record[searchKeys[searchIndex]] = item[field];
    });
    return record;
  });
  const matched = Query.execute(query, records, { defaultFields: searchKeys }) as Array<{ index: number }>;
  return matched.map((record) => items[record.index]);
}

// ---- Filter buttons: a button reads and writes the clause of its field (FL-9, spec #81 P2) ----

/**
 * The clauses that a filter button owns: `feld:wert` and `feld=wert` outside of parentheses,
 * without a minus.
 */
function filterClauses<T>(tokens: Array<QueryToken<T>>, field: QueryField<T>) {
  return tokens.filter(
    (token): token is Extract<QueryToken<T>, { type: 'clause' }> =>
      token.type === 'clause' &&
      token.field === field &&
      (token.operator === ':' || token.operator === '=') &&
      !token.negated &&
      token.depth === 0,
  );
}

/**
 * True if the clauses of a filter button find an item with this text of the option. The answer is
 * the answer of the search: `feld:wert` finds a text that contains the value, `feld=wert` the
 * exact text. So the marked options are the options that the table shows.
 */
export function fieldMatches<T>(text: string, fields: Array<QueryField<T>>, field: QueryField<T>, option: string): boolean {
  const { tokens } = scanQuery(text, fields);
  return filterClauses(tokens, field).some((clause) => clause.values.some((value) => valueFinds(clause.operator, value, option)));
}

/** True if a value of a filter clause finds the text of the option: ":" contains, "=" is exactly. */
function valueFinds(operator: QueryOperator, value: string, option: string): boolean {
  return operator === '=' ? lower(option) === lower(value) : lower(option).includes(lower(value));
}

/**
 * The options that the clauses of a filter button select alone: a value of a clause finds the
 * option and no other option of `options`. A toggle button is pressed only for such an option, so
 * that a pressed toggle means the filter of the toggle: `status:budget` finds "Im Budget" and
 * "Über Budget" and presses no toggle (spec #132, review T6).
 */
export function selectedOptions<T>(text: string, fields: Array<QueryField<T>>, field: QueryField<T>, options: string[]): string[] {
  const { tokens } = scanQuery(text, fields);
  const clauses = filterClauses(tokens, field);
  return options.filter((option) =>
    clauses.some((clause) =>
      clause.values.some(
        (value) =>
          valueFinds(clause.operator, value, option) &&
          options.every((other) => other === option || !valueFinds(clause.operator, value, other)),
      ),
    ),
  );
}

/** A value as the filter button writes it: lowercase, in quotes if it has a space or a sign of the syntax. */
export function writeValue(value: string): string {
  const text = lower(value);
  return /[\s()"\\]/.test(text) || text === '' || OR_KEYWORDS.includes(value) ? phrase(text) : text;
}

/**
 * Changes only the clause of one field in the text: `status:offen`, `status:(offen ODER neu)`, or
 * no clause for no value. The other text stays as the end user typed it (spec #81, review R3).
 * `options` are the texts of all options of the filter. If a value is a part of a different
 * option ("Auto" and "Autoversicherung"), the clause uses "=", so that it finds only the value.
 */
export function setFieldValues<T>(
  text: string,
  fields: Array<QueryField<T>>,
  field: QueryField<T>,
  values: string[],
  options: string[] = values,
): string {
  const { tokens } = scanQuery(text, fields);
  const clauses = filterClauses(tokens, field);
  const name = clauses[0]?.name ?? field.name;
  const written = values.map(writeValue);
  const isPartOfOther = values.some((value) => options.some((option) => lower(option) !== lower(value) && lower(option).includes(lower(value))));
  const operator = isPartOfOther ? '=' : ':';
  const clause =
    written.length === 0 ? '' : written.length === 1 ? `${name}${operator}${written[0]}` : `${name}${operator}(${written.join(' ODER ')})`;
  if (clauses.length === 0) {
    const before = text.trimEnd();
    return clause === '' ? text : before === '' ? clause : `${before} ${clause}`;
  }
  // From the last clause to the first, so that the positions stay correct.
  let result = text;
  [...clauses].reverse().forEach((token, index) => {
    const isFirst = index === clauses.length - 1;
    const replacement = isFirst ? clause : '';
    let { start, end } = token;
    if (replacement === '') {
      // Remove the clause with one side of its spaces.
      while (end < result.length && /\s/.test(result[end])) end += 1;
      if (end === result.length) while (start > 0 && /\s/.test(result[start - 1])) start -= 1;
    }
    result = result.slice(0, start) + replacement + result.slice(end);
  });
  return result;
}
