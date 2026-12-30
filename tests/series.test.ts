import { expect, it } from 'vitest';
import { continueCells, fillArea } from '../src/core/series';

it.each<[string, string[], string[]]>([
  ['a number at the end', ['Port01'], ['Port02', 'Port03']],
  ['more digits when needed', ['Port09'], ['Port10', 'Port11']],
  ['no padding without a leading zero', ['Port9'], ['Port10', 'Port11']],
  ['phone numbers', ['492214710199'], ['492214710200', '492214710201']],
  ['a leading plus', ['+4922199'], ['+4922200', '+4922201']],
  ['numbers beyond the precision of floating point', ['12345678901234567899'], ['12345678901234567900', '12345678901234567901']],
  ['slot and port', ['1/9'], ['1/10', '1/11']],
  ['IP addresses with a carry', ['10.0.0.254'], ['10.0.0.255', '10.0.1.0']],
  ['IP addresses with a prefix length', ['10.0.0.9/24'], ['10.0.0.10/24', '10.0.0.11/24']],
  ['the distance of two cells', ['10', '20'], ['30', '40']],
  ['a falling distance', ['2', '1'], ['0', '-1']],
  ['equal cells', ['1', '1'], ['1', '1']],
  ['text', ['Nord'], ['Nord', 'Nord']],
  ['a pattern', ['Nord', 'Port1'], ['Nord', 'Port1']],
  ['uneven distances', ['1', '2', '4'], ['1', '2']],
  ['MAC addresses', ['00:1A:2B:3C:4D:99'], ['00:1A:2B:3C:4D:99', '00:1A:2B:3C:4D:99']],
  ['empty cells', [''], ['', '']],
])('continues %s', (_name, cells, expected) => {
  expect(continueCells(cells, 2)).toEqual(expected);
});

it('counts down when dragged upwards and stops names at zero', () => {
  expect(continueCells(['Port02'], 3, true)).toEqual(['Port01', 'Port00', 'Port00']);
  expect(continueCells(['10', '20'], 2, true)).toEqual(['0', '-10']);
});

it('copies on request', () => {
  expect(continueCells(['Port01', 'Port02'], 3, false, true)).toEqual(['Port01', 'Port02', 'Port01']);
});

it('fills down and to the side at once', () => {
  const cells = [['1', '']];
  const filled = fillArea((r, c) => cells[r]?.[c] ?? '', { top: 0, bottom: 0, left: 0, right: 0 }, { top: 0, bottom: 1, left: 0, right: 1 });
  expect(filled).toEqual([{ row: 1, column: 0, value: '2' }, { row: 0, column: 1, value: '2' }, { row: 1, column: 1, value: '3' }]);
});
