import { readdirSync, readFileSync } from 'node:fs';
import { afterEach, expect, test } from 'vitest';
import { EN } from '../src/en';
import { ENCODINGS } from '../src/core/encoding';
import { RULE_TYPES } from '../src/core/rules';
import { setLanguage, tr } from '../src/i18n';

afterEach(() => setLanguage('de'));

const sources = ['src/core', 'src/ui'].flatMap((folder) =>
  readdirSync(folder).filter((f) => /\.tsx?$/.test(f)).map((f) => readFileSync(`${folder}/${f}`, 'utf8')));
const all = sources.join('\n').replaceAll('\\\\', '\\');

test('every text has an English translation', () => {
  const direct = [...all.matchAll(/\btr\('([^']*)'/g)].map((m) => m[1]);
  const labels = [...Object.values(RULE_TYPES).map((t) => t.label), ...Object.values(ENCODINGS).filter((l) => l.includes('mit'))];
  expect(direct.length).toBeGreaterThan(200);
  expect([...new Set([...direct, ...labels])].filter((text) => !(text in EN))).toEqual([]);
});

test('no translation is left over and all keep their placeholders', () => {
  expect(Object.keys(EN).filter((text) => !all.includes(`'${text}'`))).toEqual([]);
  const names = (text: string) => [...text.matchAll(/\{\w+\}/g)].map(String).sort();
  expect(Object.entries(EN).filter(([de, en]) => names(de).join() !== names(en).join())).toEqual([]);
});

test('values are inserted once and unchanged', () => {
  setLanguage('en');
  expect(tr('Die Spalte „{name}“ gibt es nicht.', { name: '{name} $1' })).toBe('The column “{name} $1” does not exist.');
});
