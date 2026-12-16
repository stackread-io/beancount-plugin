// The search text of a table in the URL hash (spec #81 Q7, spec #247 Q4, PG-3):
// "#buchungen?q=betrag%3E100", "#bericht/unterschiede?jahr=2025&q=kategorie%3Aauto".
// A reload and a link keep the search. No EUI component.
//
// The hash has two parts: the path of the page ("#buchungen/b-60") and, after "?", the parameters
// of the page. The parameter "q" holds the search text. Other parameters stay as they are, for
// example "jahr=" of the page "Bericht". The router of the catalog reads only the path
// (`splitHashQuery`). The router of the app gives a page the part after "?" in its sub path.

/** "#buchungen/b-60?q=betrag%3E100" → the path "#buchungen/b-60" and the search text "betrag>100". */
export function splitHashQuery(hash: string): { path: string; query: string } {
  const index = hash.indexOf('?');
  if (index < 0) return { path: hash, query: '' };
  return { path: hash.slice(0, index), query: new URLSearchParams(hash.slice(index + 1)).get('q') ?? '' };
}

/**
 * The hash with the search text in "q". Each other parameter stays. An empty or blank text removes
 * "q": "#bericht/unterschiede?jahr=2025" and "kategorie:auto" give
 * "#bericht/unterschiede?jahr=2025&q=kategorie%3Aauto".
 */
export function withHashQuery(hash: string, query: string): string {
  const index = hash.indexOf('?');
  const path = index < 0 ? hash : hash.slice(0, index);
  const params = new URLSearchParams(index < 0 ? '' : hash.slice(index + 1));
  params.delete('q');
  // "q" is last and is encoded with encodeURIComponent: a space is "%20", as before spec #247.
  const parts = [params.toString(), query.trim() === '' ? '' : `q=${encodeURIComponent(query)}`].filter(Boolean);
  return parts.length === 0 ? path : `${path}?${parts.join('&')}`;
}

/** The path with the search text: "#buchungen" and "betrag>100" give "#buchungen?q=betrag%3E100". */
export function joinHashQuery(path: string, query: string): string {
  return withHashQuery(path, query);
}

/** The search text of the current hash, or "" without "q". */
export function readHashQuery(): string {
  return splitHashQuery(window.location.hash).query;
}

/**
 * Replaces the current hash with `hash`. The function uses `history.replaceState`: the browser
 * history gets no entry for each key, and no "hashchange" event fires.
 */
export function replaceHash(hash: string): void {
  // "#" alone is the URL without a hash.
  const next = `${window.location.pathname}${window.location.search}${hash === '#' || hash === '' ? '' : hash}`;
  window.history.replaceState(window.history.state, '', next);
}

/**
 * Writes the search text into the current hash and keeps each other parameter. An empty text
 * removes "q". The function uses `replaceHash`.
 */
export function writeHashQuery(query: string): void {
  replaceHash(withHashQuery(window.location.hash || '#', query));
}

/**
 * A new path with the parameters of the current hash, "q" included. A parameter of `path` replaces
 * the one of the current hash. A page uses it when it changes its path.
 */
export function keepHashQuery(path: string): string {
  const current = window.location.hash;
  const index = current.indexOf('?');
  if (index < 0) return path;
  const params = new URLSearchParams(current.slice(index + 1));
  const pathIndex = path.indexOf('?');
  if (pathIndex >= 0) new URLSearchParams(path.slice(pathIndex + 1)).forEach((value, key) => params.set(key, value));
  const base = pathIndex < 0 ? path : path.slice(0, pathIndex);
  const query = params.get('q') ?? '';
  params.delete('q');
  const text = params.toString();
  return withHashQuery(text === '' ? base : `${base}?${text}`, query);
}
