import { formatNumber, tr } from '../i18n';
import { useEffect, useMemo, useState } from 'react';
import { decode, detectEncoding, type InputEncoding } from '../core/encoding';
import { detectSeparator, importTable, type ImportedTable } from '../core/table';
import { Dialog } from './Dialogs';

const SEPARATORS: [string, string][] = [[';', 'Semikolon'], [',', 'Komma'], ['\t', 'Tabulator'], ['|', 'Pipe'], [' ', 'Leerzeichen']];
const INPUT_ENCODINGS: [InputEncoding, string][] = [['utf-8', 'UTF-8'], ['windows-1252', 'Windows-1252 (ANSI)'], ['utf-16le', 'UTF-16 LE'], ['utf-16be', 'UTF-16 BE']];

const lines = (numbers: number[]) => {
  const first = numbers.slice(0, 5).join(', ');
  return numbers.length > 5 ? tr('{lines} und {n} weitere', { lines: first, n: numbers.length - 5 }) : first;
};

interface Props {
  /** A file that is read at once, for example because it was dropped on the page. */
  file?: File;
  /** Without rows there is nothing to replace: all columns and their rules stay. */
  hasRows: boolean;
  onImport: (table: ImportedTable, replace: boolean) => void;
  onClose: () => void;
}

export function ImportDialog({ file, hasRows, onImport, onClose }: Props) {
  const [bytes, setBytes] = useState<Uint8Array | null>(null);
  const [pasted, setPasted] = useState('');
  const [encoding, setEncoding] = useState<InputEncoding>('utf-8');
  const [separator, setSeparator] = useState(';');
  const [header, setHeader] = useState(true);
  const [skipComments, setSkipComments] = useState(false);
  const [replace, setReplace] = useState(hasRows);
  const [error, setError] = useState('');

  const text = useMemo(() => (bytes ? decode(bytes, encoding) : pasted), [bytes, encoding, pasted]);
  const table = useMemo(
    () => (text && separator ? importTable(text, { separator, header, skipComments }) : null),
    [text, separator, header, skipComments],
  );
  const load = async (file: File | undefined) => {
    if (!file) return;
    try {
      const data = new Uint8Array(await file.arrayBuffer());
      const found = detectEncoding(data);
      setBytes(data);
      setEncoding(found);
      setSeparator(detectSeparator(decode(data, found)));
      setError('');
    } catch {
      setError(tr('Die Datei lässt sich nicht lesen.'));
    }
  };
  useEffect(() => void load(file), []);
  const known = SEPARATORS.some(([value]) => value === separator);

  return (
    <Dialog title={tr('Tabelle importieren')} onClose={onClose} wide>
      <div className="import">
        <label className="field">
          {tr('CSV- oder Textdatei')}{file && `: ${file.name}`}
          <input id="import-file" type="file" accept=".csv,.txt,.tsv,text/*" onChange={(e) => load(e.target.files?.[0])} />
        </label>
        {!bytes && (
          <label className="field">
            {tr('Oder Text hier einfügen')}
            <textarea
              id="import-text" rows={3} value={pasted}
              onChange={(e) => {
                if (!pasted) setSeparator(detectSeparator(e.target.value));
                setPasted(e.target.value);
              }}
            />
          </label>
        )}
        {error && <p className="rule-error">{error}</p>}
        <div className="pair">
          <label className="field">
            {tr('Trennzeichen')}
            <select id="import-separator" value={known ? separator : 'custom'} onChange={(e) => setSeparator(e.target.value === 'custom' ? '' : e.target.value)}>
              {SEPARATORS.map(([value, label]) => <option key={value} value={value}>{tr(label)}</option>)}
              <option value="custom">{tr('Eigenes Zeichen')}</option>
            </select>
            {!known && <input id="import-custom" aria-label={tr('Eigenes Trennzeichen')} maxLength={1} value={separator} onChange={(e) => setSeparator(e.target.value)} />}
          </label>
          <label className="field">
            {tr('Kodierung')}
            <select id="import-encoding" value={encoding} disabled={!bytes} onChange={(e) => setEncoding(e.target.value as InputEncoding)}>
              {INPUT_ENCODINGS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
        </div>
        <div className="checks">
          <label className="check"><input id="import-header" type="checkbox" checked={header} onChange={(e) => setHeader(e.target.checked)} />{tr('Erste Zeile enthält Spaltennamen')}</label>
          <label className="check"><input id="import-comments" type="checkbox" checked={skipComments} onChange={(e) => setSkipComments(e.target.checked)} />{tr('Zeilen mit # überspringen')}</label>
          <label className="check"><input id="import-replace" type="checkbox" checked={replace} disabled={!hasRows} onChange={(e) => setReplace(e.target.checked)} />{tr('Bisherige Zeilen ersetzen')}</label>
        </div>
        {table && (
          <>
            <div className="import-preview">
              <table>
                <thead><tr>{table.headings.map((h, i) => <th key={i}>{h || tr('Spalte {n}', { n: i + 1 })}</th>)}</tr></thead>
                <tbody>{table.rows.slice(0, 6).map((row, y) => <tr key={y}>{row.map((cell, x) => <td key={x}>{cell}</td>)}</tr>)}</tbody>
              </table>
            </div>
            {table.short.length > 0 && <p className="is-warning">{tr('Zu kurz und mit leeren Werten aufgefüllt: Zeile {lines}', { lines: lines(table.short) })}</p>}
            {table.long.length > 0 && <p className="is-warning">{tr('Zu lang, zusätzliche Spalten angelegt: Zeile {lines}', { lines: lines(table.long) })}</p>}
          </>
        )}
      </div>
      <div className="actions">
        <span role="status">{table ? tr('{n} Zeilen, {columns} Spalten', { n: formatNumber(table.rows.length), columns: table.headings.length }) : ''}</span>
        <button type="button" onClick={onClose}>{tr('Abbrechen')}</button>
        <button type="button" className="primary" disabled={!table?.headings.length} onClick={() => { onImport(table!, replace); onClose(); }}>{tr('Importieren')}</button>
      </div>
    </Dialog>
  );
}
