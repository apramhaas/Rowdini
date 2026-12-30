import type { Row } from './model';

export interface SearchOptions {
  matchCase: boolean;
  /** Finds only cells whose whole text is the search text. */
  wholeCell: boolean;
}

/** Position among the given rows and columns. */
export interface Found {
  row: number;
  column: number;
}

export interface Search {
  test: (value: string) => boolean;
  replace: (value: string, replacement: string) => string;
}

/** Searches for plain text. Returns null if there is nothing to search for. */
export function createSearch(query: string, { matchCase, wholeCell }: SearchOptions): Search | null {
  if (!query) return null;
  const text = query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const pattern = new RegExp(wholeCell ? `^${text}$` : text, matchCase ? 'gu' : 'giu');
  return {
    // `search` ignores the position a global pattern remembers.
    test: (value) => value.search(pattern) >= 0,
    // As a function, because `$` has a special meaning in replacement texts.
    replace: (value, replacement) => value.replace(pattern, () => replacement),
  };
}

/** All cells that contain the text, row by row. `only` limits the search to one column. */
export function findCells(rows: Row[], columnIds: string[], search: Search, only?: string): Found[] {
  const found: Found[] = [];
  rows.forEach(({ cells }, row) => {
    columnIds.forEach((id, column) => {
      if ((!only || only === id) && search.test(cells[id] ?? '')) found.push({ row, column });
    });
  });
  return found;
}

const compare = (a: Found, b: Found) => a.row - b.row || a.column - b.column;

/** Index of the next or previous cell seen from `from`. After the last one it starts again with the first. */
export function stepTo(found: Found[], from: Found, backwards = false): number {
  if (!found.length) return -1;
  if (!backwards) return Math.max(0, found.findIndex((f) => compare(f, from) > 0));
  const before = found.findLastIndex((f) => compare(f, from) < 0);
  return before < 0 ? found.length - 1 : before;
}
