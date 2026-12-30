import { APP_ID, EXTENSIONS } from '../app';
import { useRef, useState, type ReactNode } from 'react';
import { mergeByName, parseRuleSets, parseSnippets, serializeRuleSets, serializeSnippets, type Snippet } from '../core/library';
import type { Column, Rule, RuleSet } from '../core/model';
import { ProjectFileError } from '../core/projectFile';
import { tr } from '../i18n';
import { Form } from './Dialogs';
import { FloatingWindow, type Size } from './FloatingWindow';
import { RuleList } from './RuleList';

function load<T>(key: string, parse: (source: string) => T[]): T[] {
  try {
    const stored = localStorage.getItem(key);
    return stored ? parse(stored) : [];
  } catch {
    return [];
  }
}

function store(key: string, source: string): boolean {
  try {
    localStorage.setItem(key, source);
    return true;
  } catch {
    return false;
  }
}

const SNIPPETS_KEY = `${APP_ID}-snippets`;
const RULE_SETS_KEY = `${APP_ID}-rule-sets`;

export const loadSnippets = (): Snippet[] => load(SNIPPETS_KEY, parseSnippets);
export const storeSnippets = (snippets: Snippet[]) => store(SNIPPETS_KEY, serializeSnippets(snippets));
export const loadRuleSets = (): RuleSet[] => load(RULE_SETS_KEY, parseRuleSets);
export const storeRuleSets = (sets: RuleSet[]) => store(RULE_SETS_KEY, serializeRuleSets(sets));

interface ListWindowProps<T> {
  id: string;
  label: string;
  title: string;
  size: Size;
  entries: T[];
  empty: string;
  details: (entry: T) => ReactNode;
  action: string;
  onAction: (entry: T) => void;
  onDelete: (entry: T) => void;
  onImport: (entries: T[]) => void;
  /** Shown instead of the list. */
  children?: ReactNode;
  /** Button that starts a new entry. Without it, the form saves something existing under a name. */
  create?: ReactNode;
  nameLabel?: string;
  saveLabel?: string;
  /** Missing while there is nothing to save. */
  onSave?: (name: string) => void;
  fileName: string;
  parse: (source: string) => T[];
  serialize: (entries: T[]) => string;
  saveFile: (fileName: string, text: string) => void;
  onClose: () => void;
}

/** A window with named entries that can be used, added, deleted, imported and exported. */
function ListWindow<T extends { id: string; name: string }>(props: ListWindowProps<T>) {
  const { id, label, entries, onSave } = props;
  const [name, setName] = useState('');
  const [note, setNote] = useState('');
  const opener = useRef<HTMLInputElement>(null);

  const open = async (file: File | undefined) => {
    if (!file) return;
    try {
      const added = props.parse(await file.text());
      props.onImport(added);
      setNote(tr('{n} importiert', { n: added.length }));
    } catch (error) {
      setNote(error instanceof ProjectFileError ? error.message : tr('Die Datei lässt sich nicht lesen.'));
    }
  };

  return (
    <FloatingWindow
      label={label} storageKey={`${APP_ID}-${id}-window`} size={props.size}
      title={<strong className="window-title">{props.title}</strong>} onClose={props.onClose}
    >
      {props.children ?? <><div className="library">
        {entries.map((entry) => (
          <div key={entry.id} className="library-item">
            <div><b>{entry.name}</b>{props.details(entry)}</div>
            <button type="button" onClick={() => props.onAction(entry)}>{props.action}</button>
            <button type="button" className="icon" aria-label={tr('{name} löschen', { name: entry.name })} onClick={() => props.onDelete(entry)}>×</button>
          </div>
        ))}
        {!entries.length && <p className="library-item">{props.empty}</p>}
      </div>
      {props.create ? <div className="library-new">{props.create}</div> : <Form
        className="library-new"
        onSubmit={() => {
          if (!name.trim() || !onSave) return;
          onSave(name.trim());
          setName('');
        }}
      >
        <input id={`${id}-name`} aria-label={props.nameLabel} placeholder={props.nameLabel} value={name} onChange={(e) => setName(e.target.value)} />
        <button type="submit" disabled={!name.trim() || !onSave}>{props.saveLabel}</button>
      </Form>}
      <footer>
        <span role="status">{note}</span>
        <input ref={opener} id={`${id}-file`} type="file" accept=".json" hidden onChange={(e) => { open(e.target.files?.[0]); e.target.value = ''; }} />
        <button type="button" onClick={() => opener.current?.click()}>{tr('Importieren …')}</button>
        <button type="button" disabled={!entries.length} onClick={() => props.saveFile(props.fileName, props.serialize(entries))}>{tr('Exportieren')}</button>
      </footer></>}
    </FloatingWindow>
  );
}

interface SnippetsProps {
  snippets: Snippet[];
  /** Name of the output file that receives the snippet. */
  target?: string;
  onChange: (snippets: Snippet[]) => void;
  onInsert: (snippet: Snippet) => void;
  onSave?: (name: string) => void;
  saveFile: (fileName: string, text: string) => void;
  onClose: () => void;
}

export function SnippetsWindow({ snippets, target, onInsert, onChange, ...rest }: SnippetsProps) {
  return (
    <ListWindow
      {...rest} id="snippets" size={{ width: 440, height: 400 }} label={tr('Bausteine')} entries={snippets}
      title={target ? tr('Bausteine, Einfügen in {file}', { file: target }) : tr('Bausteine')}
      empty={tr('Noch keine Bausteine.')} action={tr('Einfügen')} onAction={onInsert}
      onDelete={(s) => onChange(snippets.filter((x) => x !== s))} onImport={(added) => onChange(mergeByName(snippets, added))}
      details={(s) => <><small>{{ simple: tr('einmal'), repeated: tr('je Zeile'), serial: tr('je Datei') }[s.type]}</small><code>{s.text}</code></>}
      nameLabel={tr('Name des Bausteins')} saveLabel={tr('Aktuellen Block speichern')}
      fileName={`${tr('Bausteine')}${EXTENSIONS.snippets}`} parse={parseSnippets} serialize={serializeSnippets}
    />
  );
}

interface RuleSetsProps {
  /** Rule sets of the project and of the collection. */
  sets: RuleSet[];
  /** The set to edit. Without one the window lists all sets. */
  openId: string | null;
  onOpen: (id: string | null) => void;
  columns: Column[];
  ruleErrors: Map<string, string>;
  count: (ruleId: string) => number;
  /** Compares a set of the project with the collection. */
  state: (set: RuleSet) => 'same' | 'missing' | 'different';
  onChange: (set: RuleSet, rules: Rule[], tag?: string) => void;
  onRename: (set: RuleSet) => void;
  onBind: (columnId: string, set: RuleSet) => void;
  onUnbind: (columnId: string, set: RuleSet) => void;
  /** Puts the set of the project into the collection. */
  onKeep: (set: RuleSet) => void;
  /** Replaces the set of the project with the one of the collection. */
  onFetch: (set: RuleSet) => void;
  onDelete: (set: RuleSet) => void;
  onImport: (sets: RuleSet[]) => void;
  /** Asks for a name, creates a set and hands over its id. */
  onCreate: (created: (id: string) => void) => void;
  saveFile: (fileName: string, text: string) => void;
  onClose: () => void;
}

export function RuleSetsWindow({ sets, openId, onOpen, columns, ruleErrors, count, state, onChange, onRename, onBind, onUnbind, onKeep, onFetch, onCreate, ...rest }: RuleSetsProps) {
  const open = sets.find((s) => s.id === openId);
  const boundTo = (set: RuleSet) => columns.filter((c) => c.ruleSets.includes(set.id)).map((c) => c.name).join(', ');
  const exportSet = (set: RuleSet) =>
    rest.saveFile(`${set.name.replace(/[\\/:*?"<>|]+/g, '_')}${EXTENSIONS.ruleSets}`, serializeRuleSets([set]));
  return (
    <ListWindow
      {...rest} id="rule-set-editor" size={{ width: 680, height: Math.min(720, innerHeight * 0.8) }} label={tr('Regelsätze')} entries={sets}
      title={open ? tr('Regelsatz „{name}“', { name: open.name }) : tr('Regelsätze')}
      empty={tr('Noch keine Regelsätze.')} action={tr('Bearbeiten')} onAction={(s) => onOpen(s.id)}
      details={(s) => (
        <>
          <small>{tr('Regeln: {n}', { n: s.rules.length })}</small>
          <code>{boundTo(s) || tr('an keine Spalte gebunden')}</code>
        </>
      )}
      create={<button type="button" className="primary" onClick={() => onCreate(onOpen)}>{tr('+ Neuer Regelsatz')}</button>}
      fileName={`${tr('Regelsätze')}${EXTENSIONS.ruleSets}`} parse={parseRuleSets} serialize={serializeRuleSets}
    >
      {open && (
        <>
          <div className="rules-list">
            <fieldset className="bindings">
              <legend>{tr('Gebunden an')}</legend>
              {columns.map((c) => (
                <label key={c.id} className="check">
                  <input
                    id={`bind-${c.id}`} type="checkbox" checked={c.ruleSets.includes(open.id)}
                    onChange={(e) => (e.target.checked ? onBind : onUnbind)(c.id, open)}
                  />
                  {c.name}
                </label>
              ))}
            </fieldset>
            {state(open) !== 'same' && (
              <div className="set-state">
                <p>{state(open) === 'missing'
                  ? tr('Dieser Regelsatz steht nur in diesem Projekt.')
                  : tr('In deiner Sammlung steht unter diesem Namen eine andere Fassung.')}</p>
                <button type="button" onClick={() => onKeep(open)}>{tr('In die Sammlung übernehmen')}</button>
                {state(open) === 'different' && <button type="button" onClick={() => onFetch(open)}>{tr('Fassung der Sammlung verwenden')}</button>}
              </div>
            )}
            <RuleList id={open.id} rules={open.rules} ruleErrors={ruleErrors} count={count} onChange={(rules, tag) => onChange(open, rules, tag)} />
          </div>
          <footer>
            <button type="button" onClick={() => onOpen(null)}>{tr('← Alle Regelsätze')}</button>
            <span className="spacer" />
            <button type="button" onClick={() => onRename(open)}>{tr('Umbenennen …')}</button>
            <button type="button" onClick={() => exportSet(open)}>{tr('Exportieren')}</button>
          </footer>
        </>
      )}
    </ListWindow>
  );
}
