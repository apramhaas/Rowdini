import { tr } from '../i18n';

export type Severity = 'warning' | 'error';
export type CharClass = 'digits' | 'letters';

/** Settings of all rule types. Each type only reads the fields it needs. */
export interface Rule {
  id: string;
  type: string;
  severity: Severity;
  /** Replaces the default message. */
  message?: string;
  /** Limits the rule to matching rows, e.g. `%Type% == "SIP"`. */
  when?: string;
  allow?: CharClass[];
  extra?: string;
  asciiOnly?: boolean;
  chars?: string;
  /** Forbids umlauts and ß in addition to `chars`. */
  umlauts?: boolean;
  min?: number;
  max?: number;
  values?: string[];
  format?: 'e164' | 'ipv4' | 'hostname' | 'mac';
  plus?: 'forbidden' | 'optional' | 'required';
  pattern?: string;
}

/** Named rules without a reference to a table. Any number of columns can be bound to a set. */
export interface RuleSet {
  id: string;
  name: string;
  rules: Rule[];
}

export interface Column {
  id: string;
  name: string;
  /** Ids of the bound rule sets of the project. */
  ruleSets: string[];
}

export interface Row {
  id: string;
  /** Cell texts by column id. Missing cells are empty. */
  cells: Record<string, string>;
}

export interface Block {
  id: string;
  /** Written once as it is, once per row, or once per file of a series. */
  type: 'simple' | 'repeated' | 'serial';
  name: string;
  text: string;
}

export type Encoding = 'utf-8' | 'utf-8-bom' | 'utf-16le' | 'windows-1252';

export interface OutputFile {
  id: string;
  fileName: string;
  encoding: Encoding;
  lineEnding: 'lf' | 'crlf';
  /** Id of the column whose values split the table into a series of files. */
  groupBy?: string;
  blocks: Block[];
}

export interface Project {
  name: string;
  marker: string;
  /** Copies, so that the project can be passed on by itself. */
  ruleSets: RuleSet[];
  columns: Column[];
  rows: Row[];
  outputs: OutputFile[];
}

let counter = 0;
export const newId = (prefix = 'x'): string =>
  `${prefix}${Date.now().toString(36)}${(counter++).toString(36)}`;

const INVALID_NAME_CHARS = /[^\p{L}\p{N}_-]+/gu;

/** Turns any text into a valid column name that is not in `taken`. */
export function columnName(raw: string, taken: Iterable<string>): string {
  const used = new Set(taken);
  const base = raw.trim().replace(INVALID_NAME_CHARS, '_') || 'Spalte';
  let name = base;
  for (let n = 2; used.has(name); n++) name = `${base}_${n}`;
  return name;
}

export function rowValues(columns: Column[], row: Row): Record<string, string> {
  const values: Record<string, string> = Object.create(null);
  for (const column of columns) values[column.name] = row.cells[column.id] ?? '';
  return values;
}

export function emptyProject(): Project {
  return {
    name: tr('Neues Projekt'),
    marker: '%',
    ruleSets: [],
    columns: [1, 2, 3].map((n) => ({ id: newId('c'), name: `${tr('Spalte')}${n}`, ruleSets: [] })),
    rows: Array.from({ length: 20 }, () => ({ id: newId('z'), cells: {} })),
    outputs: [{
      id: newId('f'), fileName: `${tr('Ausgabe')}.txt`, encoding: 'utf-8', lineEnding: 'lf',
      blocks: [{ id: newId('b'), type: 'repeated', name: tr('Wiederholt'), text: '' }],
    }],
  };
}
