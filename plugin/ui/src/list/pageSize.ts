// Number of rows of each list (CR-9, TB-7, TB-8, TB-10).
// EUI page (CR-15, IM-1): patterns/tables/table-pagination/.
// A configuration cannot change these values. TB-11 (a setting for the default) is out of scope.

/** The default number of rows (TB-7). */
export const DEFAULT_PAGE_SIZE = 25;
/** The options of "Zeilen pro Seite" (TB-8). */
export const PAGE_SIZE_OPTIONS: readonly number[] = [10, 25, 50, 100];
/** One key for all lists: the selected number applies to the next pages and visits (TB-10). */
export const PAGE_SIZE_STORAGE_KEY = 'beancount-plugin.list.pageSize';

/** The saved number of rows, or 25 if nothing valid is saved or the storage is blocked. */
export function loadPageSize(): number {
  try {
    const saved = Number(window.localStorage.getItem(PAGE_SIZE_STORAGE_KEY));
    return PAGE_SIZE_OPTIONS.includes(saved) ? saved : DEFAULT_PAGE_SIZE;
  } catch {
    return DEFAULT_PAGE_SIZE;
  }
}

/** Save the number of rows that the user selected (TB-10). A blocked storage is not an error. */
export function savePageSize(size: number): void {
  if (!PAGE_SIZE_OPTIONS.includes(size)) return;
  try {
    window.localStorage.setItem(PAGE_SIZE_STORAGE_KEY, String(size));
  } catch {
    // The list still works with the selected number until the page closes.
  }
}
