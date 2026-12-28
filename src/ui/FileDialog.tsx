import { tr } from '../i18n';
import { useState } from 'react';
import { ENCODINGS } from '../core/encoding';
import type { Column, Encoding, OutputFile } from '../core/model';
import { Dialog } from './Dialogs';

interface Props {
  file: OutputFile;
  columns: Column[];
  marker: string;
  onSave: (patch: Partial<OutputFile>) => void;
  onClose: () => void;
}

export function FileDialog({ file, columns, marker, onSave, onClose }: Props) {
  const [draft, setDraft] = useState(file);
  const set = (patch: Partial<OutputFile>) => setDraft((d) => ({ ...d, ...patch }));
  const group = columns.find((c) => c.id === draft.groupBy);
  return (
    <Dialog title={tr('Eigenschaften der Ausgabedatei')} onClose={onClose}>
      <form
        className="import"
        onSubmit={(e) => {
          e.preventDefault();
          const { fileName, encoding, lineEnding, groupBy } = draft;
          onSave({ fileName: fileName.trim(), encoding, lineEnding, groupBy });
          onClose();
        }}
      >
        <label className="field">
          {tr('Dateiname')}
          <input id="file-name" required value={draft.fileName} onChange={(e) => set({ fileName: e.target.value })} />
        </label>
        <label className="field">
          {tr('Aufteilen')}
          <select id="file-group" value={draft.groupBy ?? ''} onChange={(e) => set({ groupBy: e.target.value || undefined })}>
            <option value="">{tr('Nein, eine einzige Datei')}</option>
            {draft.groupBy && !group && <option value={draft.groupBy}>{tr('Gelöschte Spalte')}</option>}
            {columns.map((c) => <option key={c.id} value={c.id}>{tr('Eine Datei je Wert in „{name}“', { name: c.name })}</option>)}
          </select>
        </label>
        {group && !draft.fileName.includes(marker) && (
          <p className="hint-line">
            {tr('Die Dateien werden durchnummeriert.')}{' '}
            <button type="button" className="link" onClick={() => set({ fileName: draft.fileName.replace(/^(.*?)(\.[^.]*)?$/, `$1-${marker}${group.name}${marker}$2`) })}>
              {tr('Wert in den Namen aufnehmen')}
            </button>
          </p>
        )}
        <div className="pair">
          <label className="field">
            {tr('Kodierung')}
            <select id="file-encoding" value={draft.encoding} onChange={(e) => set({ encoding: e.target.value as Encoding })}>
              {Object.entries(ENCODINGS).map(([value, label]) => <option key={value} value={value}>{tr(label)}</option>)}
            </select>
          </label>
          <label className="field">
            {tr('Zeilenende')}
            <select id="file-line-ending" value={draft.lineEnding} onChange={(e) => set({ lineEnding: e.target.value as OutputFile['lineEnding'] })}>
              <option value="lf">LF (Linux)</option>
              <option value="crlf">CRLF (Windows)</option>
            </select>
          </label>
        </div>
        <div className="actions">
          <button type="button" onClick={onClose}>{tr('Abbrechen')}</button>
          <button type="submit" className="primary">{tr('Übernehmen')}</button>
        </div>
      </form>
    </Dialog>
  );
}
