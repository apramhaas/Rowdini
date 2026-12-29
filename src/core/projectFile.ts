import { APP_ID } from '../app';
import { tr } from '../i18n';
import { currentFormat } from '../legacy';
import { columnName, newId, type Block, type Encoding, type OutputFile, type Project, type Rule, type RuleSet } from './model';
import { distinctSets, setsOfColumns } from './ruleSets';
import { ENCODINGS } from './encoding';

const FORMAT = `${APP_ID}-project`;
/** Up to version 1 the rules belonged to the columns. */
const VERSION = 2;

export class ProjectFileError extends Error {}

export function serializeProject(project: Project, withRows = true): string {
  const names = new Map(project.columns.map((c) => [c.id, c.name]));
  const setNames = new Map(project.ruleSets.map((s) => [s.id, s.name]));
  const file = {
    format: FORMAT,
    version: VERSION,
    name: project.name,
    marker: project.marker,
    ruleSets: project.ruleSets.map(writeRuleSet),
    table: {
      columns: project.columns.map(({ name, ruleSets }) => ({ name, ruleSets: ruleSets.flatMap((id) => setNames.get(id) ?? []) })),
      rows: withRows ? project.rows.map((row) => project.columns.map((c) => row.cells[c.id] ?? '')) : [],
    },
    outputs: project.outputs.map((output) => ({
      type: output.groupBy ? 'serial' : 'file',
      fileName: output.fileName,
      ...(output.groupBy ? { groupBy: names.get(output.groupBy) ?? '' } : {}),
      encoding: output.encoding,
      lineEnding: output.lineEnding,
      blocks: output.blocks.map(({ type, name, text }) => ({ type, name, text })),
    })),
  };
  return `${JSON.stringify(file, null, 2)}\n`;
}

/** Building blocks for reading other JSON files of the program. */
export type Json = Record<string, unknown>;

function fail(where: string): never {
  throw new ProjectFileError(tr('Die Datei ist beschädigt: {where} fehlt oder hat die falsche Form.', { where }));
}
export const object = (value: unknown, where: string): Json =>
  value !== null && typeof value === 'object' && !Array.isArray(value) ? (value as Json) : fail(where);
export const list = (value: unknown, where: string): unknown[] => (Array.isArray(value) ? value : fail(where));
export const text = (value: unknown, where: string): string => (typeof value === 'string' ? value : fail(where));

const RULE_FIELDS: { [K in keyof Rule]?: (value: unknown) => boolean } = {
  message: (v) => typeof v === 'string',
  when: (v) => typeof v === 'string',
  allow: (v) => Array.isArray(v) && v.every((x) => x === 'digits' || x === 'letters'),
  extra: (v) => typeof v === 'string',
  asciiOnly: (v) => typeof v === 'boolean',
  chars: (v) => typeof v === 'string',
  umlauts: (v) => typeof v === 'boolean',
  min: (v) => typeof v === 'number',
  max: (v) => typeof v === 'number',
  values: (v) => Array.isArray(v) && v.every((x) => typeof x === 'string'),
  format: (v) => v === 'e164' || v === 'ipv4' || v === 'hostname' || v === 'mac',
  plus: (v) => v === 'forbidden' || v === 'optional' || v === 'required',
  pattern: (v) => typeof v === 'string',
};

export function readRule(value: unknown, where: string): Rule {
  const source = object(value, where);
  const rule: Json = {
    id: newId('r'),
    type: text(source.type, where),
    severity: source.severity === 'error' ? 'error' : 'warning',
  };
  for (const [key, valid] of Object.entries(RULE_FIELDS)) {
    if (source[key] === undefined) continue;
    if (!valid(source[key])) fail(`${where} (${key})`);
    rule[key] = source[key];
  }
  return rule as unknown as Rule;
}

export const writeRuleSet = ({ name, rules }: RuleSet) => ({ name, rules: rules.map(({ id: _id, ...rule }) => rule) });

export function readRuleSet(value: unknown): RuleSet {
  const set = object(value, 'ruleSets');
  const name = text(set.name, 'ruleSets.name');
  return {
    id: newId('s'),
    name,
    rules: list(set.rules, tr('Regeln von „{name}“', { name })).map((r) => readRule(r, tr('eine Regel von „{name}“', { name }))),
  };
}

export function parseProject(source: string): Project {
  let json: unknown;
  try {
    json = JSON.parse(source.replace(/^\uFEFF/, ''));
  } catch {
    throw new ProjectFileError(tr('Das ist keine gültige Projektdatei.'));
  }
  const root = object(json, tr('der Inhalt'));
  if (currentFormat(root.format) !== FORMAT) throw new ProjectFileError(tr('Das ist keine gültige Projektdatei.'));
  if (typeof root.version !== 'number') fail('version');
  if ((root.version as number) > VERSION)
    throw new ProjectFileError(tr('Das Projekt stammt aus einer neueren Programmversion.'));

  const table = object(root.table, 'table');
  const taken: string[] = [];
  const old = root.version === 1;
  const ruleSets = old ? [] : distinctSets(list(root.ruleSets ?? [], 'ruleSets').map(readRuleSet));
  const read = list(table.columns, 'table.columns').map((value, i) => {
    const column = object(value, tr('Spalte {n}', { n: i + 1 }));
    const name = columnName(text(column.name, tr('Name von Spalte {n}', { n: i + 1 })), taken);
    taken.push(name);
    return {
      id: newId('c'),
      name,
      rules: old ? readRuleSet({ name, rules: column.rules ?? [] }).rules : [],
      ruleSets: old ? [] : list(column.ruleSets ?? [], name).map((bound) =>
        (ruleSets.find((s) => s.name === bound) ?? fail(tr('ein Regelsatz von „{name}“', { name }))).id),
    };
  });
  const rules = old ? setsOfColumns(read) : { ruleSets, columns: read.map(({ rules: _rules, ...column }) => column) };
  const { columns } = rules;
  const rows = list(table.rows ?? [], 'table.rows').map((value, i) => {
    const where = tr('Tabellenzeile {n}', { n: i + 1 });
    const cells = list(value, where);
    return {
      id: newId('z'),
      cells: Object.fromEntries(columns.map((c, x) => [c.id, text(cells[x] ?? '', where)])),
    };
  });
  const outputs = list(root.outputs, 'outputs').map((value, i): OutputFile => {
    const where = tr('Ausgabedatei {n}', { n: i + 1 });
    const output = object(value, where);
    const serial = output.type === 'serial';
    const group = serial ? columns.find((c) => c.name === output.groupBy) : undefined;
    const encoding = text(output.encoding ?? 'utf-8', where);
    if (!Object.hasOwn(ENCODINGS, encoding)) fail(`${where} (encoding)`);
    return {
      id: newId('f'),
      fileName: text(output.fileName, where),
      encoding: encoding as Encoding,
      lineEnding: output.lineEnding === 'crlf' ? 'crlf' : 'lf',
      // A project may be saved while its series column is missing. The check then reports it.
      ...(serial ? { groupBy: group?.id ?? 'missing' } : {}),
      blocks: list(output.blocks, where).map((b): Block => {
        const block = object(b, tr('ein Block in {where}', { where }));
        const type = block.type;
        if (type !== 'simple' && type !== 'repeated' && type !== 'serial') fail(`${tr('ein Block in {where}', { where })} (type)`);
        return { id: newId('b'), type: type as Block['type'], name: text(block.name, where), text: text(block.text, where) };
      }),
    };
  });
  const marker = text(root.marker ?? '%', 'marker');
  if ([...marker].length !== 1 || /[\p{L}\p{N}\s_-]/u.test(marker)) fail('marker');
  return { name: text(root.name ?? 'Projekt', 'name'), marker, ruleSets: rules.ruleSets, columns, rows, outputs };
}
