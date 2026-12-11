// Changes of the demo data of the catalog page, each with an undo (FL-1).
// No EUI component. The real plugin changes the book with a git commit; the demo changes a list in
// memory.
import type { Dispatch, SetStateAction } from 'react';

export interface DemoStore<T> {
  items: T[];
  setItems: Dispatch<SetStateAction<T[]>>;
}

/** Remove the items with these ids. Returns the undo: it puts each item back at its position. */
export function removeItems<T>(store: DemoStore<T>, idOf: (item: T) => string, ids: string[]): () => void {
  const removed = store.items
    .map((item, index) => ({ item, index }))
    .filter(({ item }) => ids.includes(idOf(item)));
  store.setItems((current) => current.filter((item) => !ids.includes(idOf(item))));
  return () =>
    store.setItems((current) => {
      const next = [...current];
      removed.forEach(({ item, index }) => next.splice(Math.min(index, next.length), 0, item));
      return next;
    });
}

/** Change the items with these ids. Returns the undo: it puts back the old items. */
export function updateItems<T>(
  store: DemoStore<T>,
  idOf: (item: T) => string,
  ids: string[],
  change: (item: T) => T,
): () => void {
  const before = new Map(store.items.filter((item) => ids.includes(idOf(item))).map((item) => [idOf(item), item]));
  store.setItems((current) => current.map((item) => (ids.includes(idOf(item)) ? change(item) : item)));
  return () => store.setItems((current) => current.map((item) => before.get(idOf(item)) ?? item));
}

/** Add an item at the start. Returns the undo: it removes the item again. */
export function addItem<T>(store: DemoStore<T>, idOf: (item: T) => string, item: T): () => void {
  store.setItems((current) => [item, ...current]);
  return () => store.setItems((current) => current.filter((other) => idOf(other) !== idOf(item)));
}
