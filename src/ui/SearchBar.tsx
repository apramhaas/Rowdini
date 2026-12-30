import { useEffect, useRef } from 'react';
import type { Column } from '../core/model';
import type { SearchOptions } from '../core/search';
import { formatNumber, tr } from '../i18n';

export interface SearchSettings extends SearchOptions {
  query: string;
  replacement: string;
  /** Searches only this column. */
  columnId: string;
}

export const EMPTY_SEARCH: SearchSettings = { query: '', replacement: '', columnId: '', matchCase: false, wholeCell: false };

interface Props {
  settings: SearchSettings;
  columns: Column[];
  /** Number of cells found. */
  count: number;
  /** Index of the selected cell among them, or -1. */
  index: number;
  /** The field to put the cursor in whenever the object changes. */
  focus: { field: 'query' | 'replacement' };
  onChange: (settings: SearchSettings) => void;
  onStep: (backwards: boolean) => void;
  onReplace: () => void;
  onReplaceAll: () => void;
  onClose: () => void;
}

/** Searches the table. It lies above the table, so that it never covers a cell. */
export function SearchBar({ settings, columns, count, index, focus, onChange, onStep, onReplace, onReplaceAll, onClose }: Props) {
  const query = useRef<HTMLInputElement>(null);
  const replacement = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const input = (focus.field === 'query' ? query : replacement).current!;
    input.focus();
    input.select();
  }, [focus]);
  const set = (patch: Partial<SearchSettings>) => onChange({ ...settings, ...patch });
  const status = !settings.query ? ''
    : !count ? tr('Nichts gefunden')
    : index < 0 ? tr('{n} gefunden', { n: formatNumber(count) })
    : tr('{i} von {n}', { i: formatNumber(index + 1), n: formatNumber(count) });

  return (
    <div
      className="search" role="search" aria-label={tr('Suchen und ersetzen')}
      onKeyDown={(event) => {
        if (event.key !== 'Escape' || event.nativeEvent.isComposing) return;
        event.preventDefault();
        onClose();
      }}
    >
      <input
        ref={query} id="search-query" value={settings.query} placeholder={tr('Suchen')} aria-label={tr('Suchen')} autoComplete="off" spellCheck={false}
        onChange={(e) => set({ query: e.target.value })}
        onKeyDown={(e) => {
          if (e.key !== 'Enter' || e.ctrlKey || e.metaKey || e.nativeEvent.isComposing) return;
          e.preventDefault();
          onStep(e.shiftKey);
        }}
      />
      <button type="button" className="icon" disabled={!count} aria-label={tr('Voriger Treffer')} title={tr('Voriger Treffer (Umschalt+Enter)')} onClick={() => onStep(true)}>↑</button>
      <button type="button" className="icon" disabled={!count} aria-label={tr('Nächster Treffer')} title={tr('Nächster Treffer (Enter)')} onClick={() => onStep(false)}>↓</button>
      <span role="status" className="search-status">{status}</span>
      <input
        ref={replacement} id="search-replacement" value={settings.replacement} placeholder={tr('Ersetzen durch')} aria-label={tr('Ersetzen durch')} autoComplete="off" spellCheck={false}
        onChange={(e) => set({ replacement: e.target.value })}
        onKeyDown={(e) => {
          if (e.key !== 'Enter' || e.ctrlKey || e.metaKey || e.nativeEvent.isComposing) return;
          e.preventDefault();
          onReplace();
        }}
      />
      <button type="button" disabled={!count} onClick={onReplace}>{tr('Ersetzen')}</button>
      <button type="button" disabled={!count} onClick={onReplaceAll}>{tr('Alle ersetzen')}</button>
      <select id="search-column" aria-label={tr('Suchen in')} value={settings.columnId} onChange={(e) => set({ columnId: e.target.value })}>
        <option value="">{tr('Alle Spalten')}</option>
        {columns.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
      </select>
      <label className="check"><input id="search-case" type="checkbox" checked={settings.matchCase} onChange={(e) => set({ matchCase: e.target.checked })} />{tr('Groß-/Kleinschreibung')}</label>
      <label className="check"><input id="search-whole" type="checkbox" checked={settings.wholeCell} onChange={(e) => set({ wholeCell: e.target.checked })} />{tr('Ganze Zelle')}</label>
      <button type="button" className="icon search-close" aria-label={tr('Suche schließen')} title={tr('Suche schließen (Esc)')} onClick={onClose}>×</button>
    </div>
  );
}
