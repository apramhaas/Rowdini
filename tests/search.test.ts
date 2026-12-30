import { expect, it } from 'vitest';
import type { Row } from '../src/core/model';
import { createSearch, findCells, stepTo } from '../src/core/search';

const options = { matchCase: false, wholeCell: false };

it('searches for plain text, not for a pattern', () => {
  const search = createSearch('1.1', options)!;
  expect([search.test('10.1.1.1'), search.test('121')]).toEqual([true, false]);
  expect(createSearch('a|b)', options)!.test('A|B)')).toBe(true);
  expect(createSearch('', options)).toBeNull();
});

it('respects case and whole cells', () => {
  expect(createSearch('nord', { ...options, matchCase: true })!.test('Nord')).toBe(false);
  expect(createSearch('nord', { ...options, wholeCell: true })!.test('Nord')).toBe(true);
  expect(createSearch('nord', { ...options, wholeCell: true })!.test('Nordost')).toBe(false);
});

it('replaces every place in a cell and takes the new text literally', () => {
  expect(createSearch('a', options)!.replace('Anna', '$&-')).toBe('$&-nn$&-');
  expect(createSearch(' ', options)!.replace(' 0221 47 ', '')).toBe('022147');
  expect(createSearch('1', { ...options, wholeCell: true })!.replace('11', '2')).toBe('11');
});

it('finds cells row by row and steps through them in a circle', () => {
  const rows: Row[] = [{ id: '1', cells: { a: 'x', b: 'x' } }, { id: '2', cells: { a: 'y' } }, { id: '3', cells: { b: 'X' } }];
  const search = createSearch('x', options)!;
  const found = findCells(rows, ['a', 'b'], search);
  expect(found).toEqual([{ row: 0, column: 0 }, { row: 0, column: 1 }, { row: 2, column: 1 }]);
  expect(findCells(rows, ['a', 'b'], search, 'a')).toEqual([{ row: 0, column: 0 }]);
  expect([stepTo(found, { row: 0, column: 0 }), stepTo(found, { row: 1, column: 0 }), stepTo(found, { row: 2, column: 1 })]).toEqual([1, 2, 0]);
  expect([stepTo(found, { row: 0, column: 0 }, true), stepTo(found, { row: 1, column: 0 }, true)]).toEqual([2, 1]);
  expect(stepTo([], { row: 0, column: 0 })).toBe(-1);
});
