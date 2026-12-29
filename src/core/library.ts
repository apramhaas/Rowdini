import { APP_ID } from '../app';
import { tr } from '../i18n';
import { currentFormat } from '../legacy';
import { newId, type Block, type RuleSet } from './model';
import { list, object, ProjectFileError, readRuleSet, text, writeRuleSet, type Json } from './projectFile';
import { distinctSets } from './ruleSets';

export interface Snippet {
  id: string;
  name: string;
  type: Block['type'];
  text: string;
}

/** This collection of snippets and rule sets belongs to the user rather than to a project. Each kind has its own file. */
interface Kind<T> {
  format: string;
  version: number;
  /** Name of the list inside the file. */
  key: string;
  write: (entry: T) => object;
  read: (value: unknown) => T[];
}

const SNIPPETS: Kind<Snippet> = {
  format: `${APP_ID}-snippets`,
  version: 1,
  key: 'snippets',
  write: ({ name, type, text }) => ({ name, type, text }),
  read: (value) => {
    const { name, type, text: content } = object(value, 'snippets');
    return [{
      id: newId('s'),
      name: text(name, 'snippets.name'),
      type: type === 'simple' || type === 'serial' ? type : 'repeated',
      text: text(content, 'snippets.text'),
    }];
  },
};

const RULE_SETS: Kind<RuleSet> = {
  format: `${APP_ID}-rule-sets`,
  version: 2,
  key: 'ruleSets',
  write: writeRuleSet,
  read: (value) => {
    const { columns } = object(value, 'ruleSets');
    // Up to version 1 a set held the rules of several columns. Each column becomes a set.
    return columns === undefined ? [readRuleSet(value)] : list(columns, 'ruleSets.columns').map(readRuleSet);
  },
};

const serialize = <T>(kind: Kind<T>, entries: T[]) =>
  `${JSON.stringify({ format: kind.format, version: kind.version, [kind.key]: entries.map(kind.write) }, null, 2)}\n`;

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
  if (typeof root.version !== 'number' || root.version > kind.version)
    throw new ProjectFileError(tr('Die Datei stammt aus einer neueren Programmversion.'));
  return list(root[kind.key] ?? [], kind.key).flatMap(kind.read);
}

export const serializeSnippets = (snippets: Snippet[]) => serialize(SNIPPETS, snippets);
export const parseSnippets = (source: string) => parse(SNIPPETS, source);
export const serializeRuleSets = (sets: RuleSet[]) => serialize(RULE_SETS, sets);
export const parseRuleSets = (source: string) => distinctSets(parse(RULE_SETS, source));

/** Adds the entries of `added`. Entries of the same name are replaced. */
export function mergeByName<T extends { name: string }>(current: T[], added: T[]): T[] {
  const names = new Set(added.map((entry) => entry.name));
  return [...current.filter((entry) => !names.has(entry.name)), ...added];
}
