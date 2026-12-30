import { describe, expect, it } from 'vitest';
import { conditionProblem } from '../src/core/condition';
import type { Rule } from '../src/core/model';
import { validate } from '../src/core/rules';
import { analyse, evaluate } from '../src/core/template';

const met = (condition: string, values: Record<string, string> = {}) => evaluate(condition, values);

describe('AND and OR', () => {
  it('joins comparisons', () => {
    const nord = '%Ort% == "Nord" AND %Gruppe% > 0';
    expect(met(nord, { Ort: 'Nord', Gruppe: '1' })).toBe(true);
    expect(met(nord, { Ort: 'Nord', Gruppe: '0' })).toBe(false);
    const device = '%G% == "Fax" OR %G% == "Softphone" OR %G% == ""';
    expect(['Fax', 'Softphone', '', 'Tisch'].map((G) => met(device, { G }))).toEqual([true, true, true, false]);
  });
  it('groups with parentheses, also nested', () => {
    const condition = '(%a% == 1 OR %a% == 2) AND %b% > 0';
    expect(met(condition, { a: '2', b: '1' })).toBe(true);
    expect(met(condition, { a: '1', b: '0' })).toBe(false);
    expect(met('((1 == 2 OR 1 == 1)AND(2 == 2)) OR 1 == 2')).toBe(true);
  });
  it('stops as soon as the result is known, like nested /IF', () => {
    expect(met('%t% == "SIP" AND %n% > 0', { t: 'Fax', n: 'x' })).toBe(false);
    expect(() => met('%t% == "SIP" AND %n% > 0', { t: 'SIP', n: 'x' })).toThrow('keine Zahl');
  });
  it('leaves text alone', () => {
    expect(met('%a% == "x AND y == z"', { a: 'x AND y == z' })).toBe(true);
    expect(met('%a% == "AND" AND %b% == "(OR"', { a: 'AND', b: '(OR' })).toBe(true);
    // Values of cells are never read as a part of the condition.
    expect(met('%a% == "x" OR %a% == "y"', { a: '" OR 1 == 1' })).toBe(false);
  });
});

it.each([
  ['%a% == ""', '', true],
  [' == ""', '', true],
  ['%a% == Haus (Nord)', 'Haus (Nord)', true],
  ['%a% == Nord)', 'Nord)', true],
  ['(%a%) == (x)', 'x', true],
  ['%a% == OR', 'OR', true],
  ['%a% == ANDORRA', 'ANDORRA', true],
  ['%a% == Haus und Hof', 'Haus und Hof', true],
  ['%a% == Land OREGON', 'Land OREGON', true],
  ['%a% == 19" Rack', '19" Rack', true],
  ['%a% == "19" Rack"', '19" Rack', true],
  ['%a% == b == c', 'b == c', true],
  ['%a%>=2', '2', true],
])('a condition from before AND and OR means the same: %s', (condition, a, expected) => {
  expect(met(condition, { a })).toBe(expected);
});

it.each([
  ['', 'zwei Werte'],
  ['%a%', 'zwei Werte'],
  ['%a% == 1 AND %b% == 2 OR %c% == 3', 'Klammern'],
  ['(%a% == 1 AND %b% == 2 OR %c% == 3)', 'Klammern'],
  ['%a% == "Fax" OR "Softphone"', 'vollständiger Vergleich'],
  ['"Fax" OR %a% == "Softphone"', 'vollständiger Vergleich'],
  ['%a% == 1 AND', 'vollständiger Vergleich'],
  ['AND %a% == 1', 'vollständiger Vergleich'],
  ['%a% == AND %b% == 1', 'vollständiger Vergleich'],
  ['%a% == 1 AND %b% ==', 'vollständiger Vergleich'],
  ['(%a% == 1) %b% == 1', 'vollständiger Vergleich'],
  ['%a% == "x" and %b% == 1', 'Großbuchstaben'],
  ['%a% == 1 && %b% == 1', 'Großbuchstaben'],
  ['(%a% == 1) oder (%b% == 1)', 'Großbuchstaben'],
  ['(%a% == 1 OR %b% == 1', 'nicht geschlossen'],
  ['(%a% == 1 OR %b% == 1)) AND %c% == 1', 'zu viel'],
  ['%a% == "x") AND %b% == 1', 'zu viel'],
])('explains what is wrong with: %s', (condition, message) => {
  expect(conditionProblem(condition)).toContain(message);
  const { problems } = analyse(`/IF ${condition}\n/FI`, ['a', 'b', 'c']);
  expect(problems.map((p) => [p.from, p.message])).toEqual([[0, conditionProblem(condition)]]);
});

it('works in rules and reports a wrong condition even if no cell fails', () => {
  const run = (when: string, value: string) => {
    const rule: Rule = { id: 'r', type: 'required', severity: 'error', when };
    const { issues, ruleErrors } = validate(
      [{ id: 'a', name: 'a', ruleSets: ['s'] }, { id: 'b', name: 'b', ruleSets: [] }],
      [{ id: 's', name: 's', rules: [rule] }], [{ id: '1', cells: { a: value, b: 'SIP' } }]);
    return [issues.length, ruleErrors.size];
  };
  expect(run('%b% == "SIP" OR %b% == "Fax"', '')).toEqual([1, 0]);
  expect(run('%b% == "SIP" AND %b% == "Fax"', '')).toEqual([0, 0]);
  expect(run('%b% == "SIP" OR "Fax"', 'voll')).toEqual([0, 1]);
});
