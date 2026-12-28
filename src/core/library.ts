import { APP_ID } from '../app';
import { tr } from '../i18n';
import { currentFormat } from '../legacy';
import { newId, type Block, type Column, type Rule } from './model';
import { list, object, ProjectFileError, readRule, text, type Json } from './projectFile';

export interface Snippet {
  id: string;
  name: string;
  type: Block['type'];
  text: string;
}

export interface RuleSet {
  id: string;
  name: string;
  columns: { name: string; rules: Rule[] }[];
}

/** Snippets and rule sets belong to the user rather than to a project. Each kind has its own file. */
interface Kind<T> {
  format: string;
  /** Name of the list inside the file. */
  key: string;
  write: (entry: T) => object;
  read: (value: unknown) => T;
}

const SNIPPETS: Kind<Snippet> = {
  format: `${APP_ID}-snippets`,
  key: 'snippets',
  write: ({ name, type, text }) => ({ name, type, text }),
  read: (value) => {
    const { name, type, text: content } = object(value, 'snippets');
    return {
      id: newId('s'),
      name: text(name, 'snippets.name'),
      type: type === 'simple' || type === 'serial' ? type : 'repeated',
      text: text(content, 'snippets.text'),
    };
  },
};

const RULE_SETS: Kind<RuleSet> = {
  format: `${APP_ID}-rule-sets`,
  key: 'ruleSets',
  write: ({ name, columns }) => ({
    name,
    columns: columns.map((c) => ({ name: c.name, rules: c.rules.map(({ id: _id, ...rule }) => rule) })),
  }),
  read: (value) => {
    const set = object(value, 'ruleSets');
    return {
      id: newId('s'),
      name: text(set.name, 'ruleSets.name'),
      columns: list(set.columns, 'ruleSets.columns').map((c) => {
        const column = object(c, 'ruleSets.columns');
        return {
          name: text(column.name, 'ruleSets.columns.name'),
          rules: list(column.rules, 'ruleSets.columns.rules').map((r) => readRule(r, 'ruleSets.columns.rules')),
        };
      }),
    };
  },
};

const VERSION = 1;

const serialize = <T>(kind: Kind<T>, entries: T[]) =>
  `${JSON.stringify({ format: kind.format, version: VERSION, [kind.key]: entries.map(kind.write) }, null, 2)}\n`;

function parse<T>(kind: Kind<T>, source: string): T[] {
  let root: Json;
  try {
    root = JSON.parse(source.replace(/^\uFEFF/, '')) as Json;
  } catch {
    throw new ProjectFileError(tr('Das ist keine gültige JSON-Datei.'));
  }
  const format = currentFormat(root?.format);
  if (format !== kind.format) {
    if (format === RULE_SETS.format) throw new ProjectFileError(tr('Diese Datei enthält Regelsätze. Importiere sie im Fenster „Regelsätze“.'));
    if (format === SNIPPETS.format) throw new ProjectFileError(tr('Diese Datei enthält Bausteine. Importiere sie im Fenster „Bausteine“.'));
    throw new ProjectFileError(
      kind.key === 'snippets' ? tr('Diese Datei enthält keine Bausteine.') : tr('Diese Datei enthält keine Regelsätze.'));
  }
  if (typeof root.version !== 'number' || root.version > VERSION)
    throw new ProjectFileError(tr('Die Datei stammt aus einer neueren Programmversion.'));
  return list(root[kind.key] ?? [], kind.key).map(kind.read);
}

export const serializeSnippets = (snippets: Snippet[]) => serialize(SNIPPETS, snippets);
export const parseSnippets = (source: string) => parse(SNIPPETS, source);
export const serializeRuleSets = (sets: RuleSet[]) => serialize(RULE_SETS, sets);
export const parseRuleSets = (source: string) => parse(RULE_SETS, source);

/** Adds the entries of `added`. Entries of the same name are replaced. */
export function mergeByName<T extends { name: string }>(current: T[], added: T[]): T[] {
  const names = new Set(added.map((entry) => entry.name));
  return [...current.filter((entry) => !names.has(entry.name)), ...added];
}

export const ruleSetOf = (name: string, columns: Column[]): RuleSet => ({
  id: newId('s'),
  name,
  columns: columns.filter((c) => c.rules.length).map(({ name: column, rules }) => ({ name: column, rules })),
});

/** Replaces the rules of all columns that the set names. */
export function applyRuleSet(columns: Column[], set: RuleSet): { columns: Column[]; applied: number } {
  const byName = new Map(set.columns.map((c) => [c.name, c.rules]));
  let applied = 0;
  const next = columns.map((column) => {
    const rules = byName.get(column.name);
    if (!rules) return column;
    applied++;
    return { ...column, rules: rules.map((rule) => ({ ...rule, id: newId('r') })) };
  });
  return { columns: applied ? next : columns, applied };
}
