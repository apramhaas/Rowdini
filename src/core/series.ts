/** Cells from the first to the last row and column, both included. */
export interface Area {
  top: number;
  bottom: number;
  left: number;
  right: number;
}

interface Counter {
  kind: 'number' | 'text' | 'ipv4';
  before: string;
  number: bigint;
  after: string;
  /** Digits to fill up with zeros. */
  width: number;
}

const IPV4 = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})((?:[/:]\d+)?)$/;
const MAC = /^[\da-f]{2}([:-])[\da-f]{2}(\1[\da-f]{2}){4}$/i;
const LAST_IPV4 = 2n ** 32n - 1n;

function counter(text: string): Counter | null {
  const address = IPV4.exec(text);
  if (address) {
    const parts = address.slice(1, 5).map(BigInt);
    if (parts.every((part) => part <= 255n))
      return { kind: 'ipv4', before: '', number: parts.reduce((sum, part) => sum * 256n + part), after: address[5], width: 0 };
  }
  // Counting the last digits as a decimal number would give wrong addresses.
  if (MAC.test(text)) return null;
  if (/^-\d+$/.test(text)) return { kind: 'number', before: '', number: BigInt(text), after: '', width: 0 };
  const match = /^(.*?)(\d+)$/s.exec(text);
  if (!match) return null;
  const [, before, digits] = match;
  const padded = digits.length > 1 && digits.startsWith('0');
  return { kind: before || padded ? 'text' : 'number', before, number: BigInt(digits), after: '', width: padded ? digits.length : 0 };
}

function format({ kind, before, after, width }: Counter, number: bigint): string {
  if (kind === 'number') return String(number);
  const positive = number < 0n ? 0n : number;
  if (kind === 'text') return before + String(positive).padStart(width, '0');
  const address = positive > LAST_IPV4 ? LAST_IPV4 : positive;
  return [24n, 16n, 8n, 0n].map((shift) => (address >> shift) & 255n).join('.') + after;
}

/**
 * Continues cells by `count` more. A single cell counts up its last number, several cells keep their distance.
 * Anything else is repeated. With `backwards` the new cells lie before the given ones, nearest first.
 */
export function continueCells(cells: string[], count: number, backwards = false, copy = false): string[] {
  const source = backwards ? [...cells].reverse() : cells;
  const repeat = () => Array.from({ length: count }, (_, i) => source[i % source.length]);
  if (copy) return repeat();
  const found = source.map(counter);
  const first = found[0];
  if (!first) return repeat();
  const counters: Counter[] = [];
  for (const c of found) {
    if (!c || c.before !== first.before || c.after !== first.after || (c.kind === 'ipv4') !== (first.kind === 'ipv4')) return repeat();
    counters.push(c);
  }
  const step = counters.length > 1 ? counters[1].number - first.number : backwards ? -1n : 1n;
  if (counters.some((c, i) => i > 0 && c.number - counters[i - 1].number !== step)) return repeat();
  const last = counters[counters.length - 1];
  const pattern = counters.reduce((a, b) => (b.width > a.width ? b : a));
  return Array.from({ length: count }, (_, i) => format(pattern, last.number + step * BigInt(i + 1)));
}

/** The new cells when `from` is dragged to the larger area `to`: first up or down, then to the sides. */
export function fillArea(read: (row: number, column: number) => string, from: Area, to: Area, copy = false) {
  const filled: { row: number; column: number; value: string }[] = [];
  const range = (start: number, end: number) => Array.from({ length: Math.max(0, end - start + 1) }, (_, i) => start + i);
  const rows = range(from.top, from.bottom);
  const columns = range(from.left, from.right);
  for (const column of columns) {
    const cells = rows.map((row) => read(row, column));
    continueCells(cells, to.bottom - from.bottom, false, copy).forEach((value, i) => filled.push({ row: from.bottom + 1 + i, column, value }));
    continueCells(cells, from.top - to.top, true, copy).forEach((value, i) => filled.push({ row: from.top - 1 - i, column, value }));
  }
  const below = new Map(filled.map(({ row, column, value }) => [`${row},${column}`, value]));
  for (const row of range(to.top, to.bottom)) {
    const cells = columns.map((column) => below.get(`${row},${column}`) ?? read(row, column));
    continueCells(cells, to.right - from.right, false, copy).forEach((value, i) => filled.push({ row, column: from.right + 1 + i, value }));
    continueCells(cells, from.left - to.left, true, copy).forEach((value, i) => filled.push({ row, column: from.left - 1 - i, value }));
  }
  return filled;
}
