// The search text of a list page in the URL hash (spec #81, Q7, PG-3): "#buchungen?q=betrag%3E100".
// A reload and a link keep the search. No EUI component.
//
// The hash has two parts: the path of the page ("#buchungen/b-60") and, after "?", the parameter
// "q" with the search text. The router of the catalog reads only the path (`splitHashQuery`).
// The router of the app gives a page the part after "?" in its sub path (the page "Bericht" reads
// "?jahr=" from it); a list page removes it. `writeHashQuery` and `keepHashQuery` keep only "q".

/** "#buchungen/b-60?q=betrag%3E100" → the path "#buchungen/b-60" and the search text "betrag>100". */
export function splitHashQuery(hash: string): { path: string; query: string } {
  const index = hash.indexOf('?');
  if (index < 0) return { path: hash, query: '' };
  return { path: hash.slice(0, index), query: new URLSearchParams(hash.slice(index + 1)).get('q') ?? '' };
}

/** The path with the search text: "#buchungen" and "betrag>100" give "#buchungen?q=betrag%3E100". */
export function joinHashQuery(path: string, query: string): string {
  return query.trim() === '' ? path : `${path}?q=${encodeURIComponent(query)}`;
}

/** The search text of the current hash, or "" without "?q=". */
export function readHashQuery(): string {
  return splitHashQuery(window.location.hash).query;
}

/**
 * Writes the search text into the current hash. An empty text removes "?q=". The function uses
 * `history.replaceState`: the browser history gets no entry for each key, and no "hashchange"
 * event fires.
 */
export function writeHashQuery(query: string): void {
  const { path } = splitHashQuery(window.location.hash);
  const hash = joinHashQuery(path || '#', query);
  // "#" alone is the URL without a hash.
  const next = `${window.location.pathname}${window.location.search}${hash === '#' ? '' : hash}`;
  window.history.replaceState(window.history.state, '', next);
}

/** A new path with the search text of the current hash. A page uses it when it changes its path. */
export function keepHashQuery(path: string): string {
  return joinHashQuery(path, readHashQuery());
}
