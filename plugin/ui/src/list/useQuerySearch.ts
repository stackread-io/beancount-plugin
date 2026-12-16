// The state of a search field with the search syntax (pattern PT-10, ADR 0009, spec #81): the
// parsed text, the last query without an error and the error after a pause. ListTable and each
// page with its own table (for example "Budget > Übersicht", spec #132) use it. No EUI component.
// Rules: E-17 (the error shows at the field after a pause, not while the user types a clause),
// E-8 (a message that shows already follows the text at once), FL-9 (the table keeps the result of
// the last valid search, with a note in the count line).
import { useEffect, useMemo, useRef, useState } from 'react';
import { parseQuery, type ParsedQuery, type QueryField, type QueryResult } from './querySyntax';

/** The pause after the last key before an error of the search shows, in milliseconds. */
export const QUERY_ERROR_DELAY_MS = 700;
/** The note in the count line while the search has an error (FL-9). */
export const LAST_VALID_NOTE = 'Ergebnis der letzten gültigen Suche';

export interface QuerySearch<T> {
  parsed: QueryResult<T>;
  /** The query of the last text without an error. `null` before the first valid text. */
  validQuery: ParsedQuery | null;
  /** The message of the error after the pause, or `null`. */
  queryError: string | null;
}

/**
 * The parsed text and the query of the last text without an error. A ref, not a state: the query
 * follows the text in the same render.
 */
export function useLastValidQuery<T>(
  text: string,
  fields: Array<QueryField<T>>,
): { parsed: QueryResult<T>; validQuery: ParsedQuery | null } {
  const parsed = useMemo(() => parseQuery(text, fields), [text, fields]);
  const lastValid = useRef<ParsedQuery | null>(null);
  if (parsed.ok) lastValid.current = parsed.query;
  return { parsed, validQuery: lastValid.current };
}

export function useQuerySearch<T>(search: string, fields: Array<QueryField<T>>): QuerySearch<T> {
  const { parsed, validQuery } = useLastValidQuery(search, fields);
  const [queryError, setQueryError] = useState<string | null>(null);
  const parseError = parsed.ok ? null : parsed.message;
  useEffect(() => {
    if (parseError === null) {
      setQueryError(null);
      return undefined;
    }
    // A message that shows already follows the text at once, so that it names no old text (E-8).
    setQueryError((shown) => (shown === null ? shown : parseError));
    const timer = window.setTimeout(() => setQueryError(parseError), QUERY_ERROR_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [parseError]);
  return { parsed, validQuery, queryError };
}
