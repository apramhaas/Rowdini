import { APP_ID, EXTENSIONS } from '../app';
import { useRef, useState, type ReactNode } from 'react';
import { mergeByName, parseRuleSets, parseSnippets, serializeRuleSets, serializeSnippets, type RuleSet, type Snippet } from '../core/library';
import { ProjectFileError } from '../core/projectFile';
import { tr } from '../i18n';
import { FloatingWindow } from './FloatingWindow';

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
  start: { x: number; y: number };
  entries: T[];
  empty: string;
  details: (entry: T) => ReactNode;
  action: string;
  onAction: (entry: T) => void;
  onChange: (entries: T[]) => void;
  nameLabel: string;
  saveLabel: string;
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
  const { id, label, entries, onChange, onSave } = props;
  const [name, setName] = useState('');
  const [note, setNote] = useState('');
  const opener = useRef<HTMLInputElement>(null);

  const open = async (file: File | undefined) => {
    if (!file) return;
    try {
      const added = props.parse(await file.text());
      onChange(mergeByName(entries, added));
      setNote(tr('{n} importiert', { n: added.length }));
    } catch (error) {
      setNote(error instanceof ProjectFileError ? error.message : tr('Die Datei lässt sich nicht lesen.'));
    }
  };

  return (
    <FloatingWindow
      label={label} storageKey={`${APP_ID}-${id}-window`} start={{ ...props.start, width: 440, height: 320 }}
      title={<strong className="window-title">{props.title}</strong>} onClose={props.onClose}
    >
      <div className="library">
        {entries.map((entry) => (
          <div key={entry.id} className="library-item">
            <div><b>{entry.name}</b>{props.details(entry)}</div>
            <button type="button" onClick={() => props.onAction(entry)}>{props.action}</button>
            <button type="button" className="icon" aria-label={tr('{name} löschen', { name: entry.name })} onClick={() => onChange(entries.filter((x) => x !== entry))}>×</button>
          </div>
        ))}
        {!entries.length && <p className="library-item">{props.empty}</p>}
      </div>
      <form
        className="library-new"
        onSubmit={(e) => {
          e.preventDefault();
          if (!name.trim() || !onSave) return;
          onSave(name.trim());
          setName('');
        }}
      >
        <input id={`${id}-name`} aria-label={props.nameLabel} placeholder={props.nameLabel} value={name} onChange={(e) => setName(e.target.value)} />
        <button type="submit" disabled={!name.trim() || !onSave}>{props.saveLabel}</button>
      </form>
      <footer>
        <span role="status">{note}</span>
        <input ref={opener} id={`${id}-file`} type="file" accept=".json" hidden onChange={(e) => { open(e.target.files?.[0]); e.target.value = ''; }} />
        <button type="button" onClick={() => opener.current?.click()}>{tr('Importieren …')}</button>
        <button type="button" disabled={!entries.length} onClick={() => props.saveFile(props.fileName, props.serialize(entries))}>{tr('Exportieren')}</button>
      </footer>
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

export function SnippetsWindow({ snippets, target, onInsert, ...rest }: SnippetsProps) {
  return (
    <ListWindow
      {...rest} id="snippets" label={tr('Bausteine')} entries={snippets}
      title={target ? tr('Bausteine, Einfügen in {file}', { file: target }) : tr('Bausteine')}
      // Over the preview, so that the template stays visible.
      start={{ x: innerWidth - 460, y: innerHeight - 370 }}
      empty={tr('Noch keine Bausteine.')} action={tr('Einfügen')} onAction={onInsert}
      details={(s) => <><small>{{ simple: tr('einmal'), repeated: tr('je Zeile'), serial: tr('je Datei') }[s.type]}</small><code>{s.text}</code></>}
      nameLabel={tr('Name des Bausteins')} saveLabel={tr('Aktuellen Block speichern')}
      fileName={`${tr('Bausteine')}${EXTENSIONS.snippets}`} parse={parseSnippets} serialize={serializeSnippets}
    />
  );
}

interface RuleSetsProps {
  ruleSets: RuleSet[];
  onChange: (sets: RuleSet[]) => void;
  onApply: (set: RuleSet) => void;
  onSave?: (name: string) => void;
  saveFile: (fileName: string, text: string) => void;
  onClose: () => void;
}

export function RuleSetsWindow({ ruleSets, onApply, ...rest }: RuleSetsProps) {
  return (
    <ListWindow
      {...rest} id="rule-sets" label={tr('Regelsätze')} title={tr('Regelsätze')} entries={ruleSets}
      // Left of the rules window.
      start={{ x: innerWidth - 840, y: 92 }}
      empty={tr('Noch keine Regelsätze.')} action={tr('Anwenden')} onAction={onApply}
      details={(s) => <code>{s.columns.map((c) => c.name).join(', ')}</code>}
      nameLabel={tr('Name des Regelsatzes')} saveLabel={tr('Aktuelle Regeln speichern')}
      fileName={`${tr('Regelsätze')}${EXTENSIONS.ruleSets}`} parse={parseRuleSets} serialize={serializeRuleSets}
    />
  );
}
