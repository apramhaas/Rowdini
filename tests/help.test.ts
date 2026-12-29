import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { afterEach, expect, test } from 'vitest';
import { APP_NAME, HELP_URL } from '../src/app';
import { RULE_TYPES } from '../src/core/rules';
import { analyse, render } from '../src/core/template';
import { EN } from '../src/en';
import { setLanguage, tr, type Language } from '../src/i18n';

afterEach(() => setLanguage('de'));

const LANGUAGES: Language[] = ['de', 'en'];
const path = (lang: Language) => decodeURI(HELP_URL[lang].split('/blob/main/')[1]);
const read = (lang: Language) => readFileSync(path(lang), 'utf8');

test.each(LANGUAGES)('links and pictures of the help page (%s) exist', (lang) => {
  const text = read(lang);
  const anchors = [...text.matchAll(/^#+ (.+)$/gm)]
    .map((m) => `#${m[1].toLowerCase().replace(/[^\p{L}\p{N} -]/gu, '').replaceAll(' ', '-')}`);
  const targets = [...text.matchAll(/\]\(([^)]+)\)/g)].map((m) => m[1]).filter((t) => !t.startsWith('https:'));
  expect(targets.length).toBeGreaterThan(15);
  expect(targets.filter((t) => (t.startsWith('#') ? !anchors.includes(t) : !existsSync(join(dirname(path(lang)), t))))).toEqual([]);
});

test.each(LANGUAGES)('the help page (%s) describes every rule type', (lang) => {
  setLanguage(lang);
  const text = read(lang);
  expect(Object.values(RULE_TYPES).map((type) => tr(type.label)).filter((label) => !text.includes(`| **${label}** |`))).toEqual([]);
});

test.each(LANGUAGES)('menu paths and labels with an ellipsis in the help page (%s) match the program', (lang) => {
  const source = readdirSync('src/ui').map((f) => readFileSync(`src/ui/${f}`, 'utf8')).join('\n');
  const labels = Object.keys(EN).filter((de) => source.includes(`'${de}'`))
    .map((de) => (lang === 'de' ? de : EN[de]).replace(/ \((Strg|Ctrl)\+\w\)$/, '').replace('{name}', APP_NAME));
  const used = [...read(lang).matchAll(/\*\*([^*]+)\*\*/g)].map((m) => m[1])
    .filter((label) => label.includes(' → ') || label.endsWith(' …')).flatMap((label) => label.split(' → '));
  expect(used.length).toBeGreaterThan(20);
  expect([...new Set(used)].filter((label) => !labels.includes(label))).toEqual([]);
});

test.each(LANGUAGES)('the examples of the help page (%s) give the results shown', (lang) => {
  const text = read(lang);
  const examples = [...text.matchAll(/<!-- example: (.+) -->\s+```text\n([^`]+)\n```[^`]+```text\n([^`]+)\n```/g)];
  expect(examples).toHaveLength(3);
  for (const [, row, template, result] of examples) {
    const values = Object.fromEntries(row.split(' ').map((pair) => pair.split('=')));
    expect(analyse(template, Object.keys(values)).problems).toEqual([]);
    expect(render(template, values)).toBe(result);
  }
  const slices = [...text.matchAll(/^\| `(%\w+\[.+\]%)` \| `(\d+)` \|/gm)];
  expect(slices).toHaveLength(4);
  for (const [, template, result] of slices)
    expect(render(template, { [template.slice(1, template.indexOf('['))]: '492214710100' })).toBe(result);
});
