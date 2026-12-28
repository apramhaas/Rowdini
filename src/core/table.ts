import type { Row } from './model';

/** Reads text copied from a spreadsheet: tab separated, quoted cells may hold tabs and breaks. */
export function parseClipboard(text: string): string[][] {
  return parseDelimited(text, '\t');
}

export function parseDelimited(text: string, separator: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  const source = text.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
  for (let i = 0; i < source.length; i++) {
    const c = source[i];
    if (quoted) {
      if (c !== '"') cell += c;
      else if (source[i + 1] === '"') (cell += '"'), i++;
      else quoted = false;
    } else if (c === '"' && cell === '' && source.indexOf('"', i + 1) > 0) quoted = true;
    else if (c === separator) row.push(cell), (cell = '');
    else if (c === '\n') row.push(cell), rows.push(row), (row = []), (cell = '');
    else cell += c;
  }
  if (cell !== '' || row.length) row.push(cell), rows.push(row);
  return rows;
}

export interface SortKey {
  columnId: string;
  direction: 'asc' | 'desc';
}

const INTEGER = /^\d+$/;
const collator = new Intl.Collator('de', { sensitivity: 'base' });

/** Digits sort by numeric value, before text. */
function compareCells(a: string, b: string): number {
  const aNumber = INTEGER.test(a);
  const bNumber = INTEGER.test(b);
  if (aNumber && bNumber) {
    const x = a.replace(/^0+/, '');
    const y = b.replace(/^0+/, '');
    return x.length - y.length || (x < y ? -1 : x > y ? 1 : 0);
  }
  if (aNumber !== bNumber) return aNumber ? -1 : 1;
  return collator.compare(a, b);
}

/** Stable sort by several columns. Empty cells always come last. */
export function sortRows(rows: Row[], keys: SortKey[]): Row[] {
  return [...rows].sort((a, b) => {
    for (const { columnId, direction } of keys) {
      const x = a.cells[columnId] ?? '';
      const y = b.cells[columnId] ?? '';
      if (x === y) continue;
      if (x === '') return 1;
      if (y === '') return -1;
      const order = compareCells(x, y);
      if (order) return direction === 'asc' ? order : -order;
    }
    return 0;
  });
}

/** Picks the separator that splits the first lines into the most columns of equal number. */
export function detectSeparator(text: string): string {
  const sample = text.split(/\r\n?|\n/).filter((line) => line.trim() && !line.startsWith('#')).slice(0, 20).join('\n');
  let best = { separator: ';', score: 0 };
  for (const separator of [';', '\t', ',', '|']) {
    const widths = parseDelimited(sample, separator).map((row) => row.length);
    const width = widths[0] ?? 1;
    const score = width < 2 ? 0 : width * (widths.filter((w) => w === width).length / widths.length) ** 2;
    if (score > best.score) best = { separator, score };
  }
  return best.separator;
}

export interface ImportOptions {
  separator: string;
  header: boolean;
  skipComments: boolean;
}

export interface ImportedTable {
  /** Raw headings, empty where the source has none. */
  headings: string[];
  rows: string[][];
  /** Line numbers among the records of the source, starting at 1. */
  short: number[];
  long: number[];
}

export function importTable(text: string, { separator, header, skipComments }: ImportOptions): ImportedTable {
  const records = parseDelimited(text, separator)
    .map((cells, index) => ({ cells, number: index + 1 }))
    .filter(({ cells }) => cells.some((cell) => cell !== '') && !(skipComments && cells[0].startsWith('#')));
  const headings = header ? (records.shift()?.cells ?? []) : [];
  const expected = header ? headings.length : (records[0]?.cells.length ?? 0);
  const width = records.reduce((max, { cells }) => Math.max(max, cells.length), expected);
  return {
    headings: Array.from({ length: width }, (_, i) => headings[i] ?? ''),
    rows: records.map(({ cells }) => [...cells, ...Array<string>(width - cells.length).fill('')]),
    short: records.filter(({ cells }) => cells.length < expected).map((r) => r.number),
    long: records.filter(({ cells }) => cells.length > expected).map((r) => r.number),
  };
}

export function toCsv(rows: string[][], separator = ';'): string {
  const quote = (cell: string) =>
    cell.includes(separator) || /["\r\n]|^\s|\s$|^#/.test(cell) ? `"${cell.replaceAll('"', '""')}"` : cell;
  return rows.map((row) => row.map(quote).join(separator) + '\r\n').join('');
}
