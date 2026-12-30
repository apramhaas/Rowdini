import { formatNumber, tr } from '../i18n';
import { strToU8, zipSync } from 'fflate';
import { useState } from 'react';
import type { Generated, TemplateProblem } from '../core/generate';
import type { Validation } from '../core/rules';
import { Dialog } from './Dialogs';
import { existingFiles, isAbort, pickFolder, writeFiles, type SaveFile } from './platform';

interface Props {
  projectName: string;
  validation: Validation;
  templates: TemplateProblem[];
  result: Generated;
  save: SaveFile | null;
  onShowProblems: () => void;
  onClose: () => void;
}

const LISTED = 8;
const PREVIEW_LENGTH = 100_000;

function Messages({ items, kind }: { items: string[]; kind: 'error' | 'warning' }) {
  return (
    <>
      {items.slice(0, LISTED).map((item, i) => <li key={i} className={`is-${kind}`}>{item}</li>)}
      {items.length > LISTED && <li className={`is-${kind}`}>{tr('und {n} weitere', { n: items.length - LISTED })}</li>}
    </>
  );
}

export function OutputDialog({ projectName, validation, templates, result, save, onShowProblems, onClose }: Props) {
  const { files, warnings } = result;
  // Broken templates cause follow-up errors that would only distract.
  const outputErrors = templates.length ? [] : result.errors;
  const errors = validation.errors + templates.length + validation.ruleErrors.size + outputErrors.length;
  const [confirmed, setConfirmed] = useState(!errors && !validation.warnings && !warnings.length);
  const [shown, setShown] = useState(0);
  const [note, setNote] = useState('');
  const [overwrite, setOverwrite] = useState<{ folder: FileSystemDirectoryHandle; names: string[] } | null>(null);

  if (errors || !confirmed) {
    const inTable = validation.errors + validation.warnings + templates.length > 0;
    return (
      <Dialog title={errors ? tr('Ausgabe gesperrt') : tr('Es gibt Warnungen')} onClose={onClose}>
        <p>
          {errors
            ? [tr('Behebe zuerst die Fehler.'), validation.errors > 0 && tr('Wenn eine Prüfregel zu streng ist, stelle sie auf „Warnung“.')].filter(Boolean).join(' ')
            : tr('Du kannst die Dateien trotzdem erzeugen oder die Stellen vorher ansehen.')}
        </p>
        <ul className="summary">
          {validation.errors > 0 && <li className="is-error"><b>{validation.errors}</b> {tr('Fehler in der Tabelle')}</li>}
          {validation.ruleErrors.size > 0 && <li className="is-error"><b>{validation.ruleErrors.size}</b> {tr('Regeln mit ungültigen Einstellungen')}</li>}
          {templates.length > 0 && <li className="is-error"><b>{templates.length}</b> {tr('Fehler in den Vorlagen')}</li>}
          <Messages items={outputErrors} kind="error" />
          {validation.warnings > 0 && <li className="is-warning"><b>{validation.warnings}</b> {tr('Warnungen in der Tabelle')}</li>}
          <Messages items={warnings} kind="warning" />
        </ul>
        <div className="actions">
          {inTable && <button type="button" onClick={onShowProblems}>{tr('Probleme ansehen')}</button>}
          {!errors && <button type="button" className="primary" onClick={() => setConfirmed(true)}>{tr('Trotzdem erzeugen')}</button>}
        </div>
      </Dialog>
    );
  }

  const file = files[shown];
  if (!file) {
    return (
      <Dialog title={tr('Keine Ausgabe')} onClose={onClose}>
        <p>{tr('Es gibt nichts zu erzeugen. Lege eine Ausgabedatei an oder fülle die Tabelle.')}</p>
      </Dialog>
    );
  }

  const run = async (action: () => Promise<string>) => {
    try {
      setNote(await action());
    } catch (error) {
      if (!isAbort(error)) setNote(tr('Das hat nicht geklappt. Versuche es noch einmal oder kopiere den Text.'));
    }
  };
  const saved = files.length === 1 ? tr('Gespeichert') : tr('{n} Dateien gespeichert', { n: files.length });
  const saveAll = async () => {
    if (files.length === 1) await save!(file.fileName, new Blob([file.bytes]));
    else {
      const zip = zipSync(Object.fromEntries(files.map((f) => [f.fileName, f.bytes.length ? f.bytes : strToU8('')])));
      await save!(`${projectName.replace(/[\\/:*?"<>|]+/g, '_')}.zip`, new Blob([zip as Uint8Array<ArrayBuffer>]));
    }
    return saved;
  };
  const toFolder = async () => {
    const folder = await pickFolder!();
    const names = await existingFiles(folder, files.map((f) => f.fileName));
    if (names.length) {
      setOverwrite({ folder, names });
      return '';
    }
    await writeFiles(folder, files);
    return saved;
  };

  return (
    <Dialog title={files.length === 1 ? tr('Datei erzeugt') : tr('{n} Dateien erzeugt', { n: files.length })} onClose={onClose} wide>
      <div className="output-files">
        {files.length > 1 && (
          <div className="file-list" role="listbox" aria-label={tr('Dateien')}>
            {files.map((f, i) => (
              <button key={i} type="button" role="option" aria-selected={i === shown} onClick={() => setShown(i)}>{f.fileName}</button>
            ))}
          </div>
        )}
        <pre className="output" tabIndex={0} aria-label={file.fileName}>
          {file.text.length > PREVIEW_LENGTH ? `${file.text.slice(0, PREVIEW_LENGTH)}\n${tr('… gekürzte Ansicht')}` : file.text}
        </pre>
      </div>
      {overwrite ? (
        <div className="actions">
          <span role="status">
            {overwrite.names.length === 1
              ? tr('„{name}“ gibt es dort schon. Überschreiben?', { name: overwrite.names[0] })
              : tr('{n} Dateien gibt es dort schon. Überschreiben?', { n: overwrite.names.length })}
          </span>
          <button type="button" onClick={() => setOverwrite(null)}>{tr('Abbrechen')}</button>
          <button type="button" className="primary" onClick={() => { const { folder } = overwrite; setOverwrite(null); run(async () => { await writeFiles(folder, files); return saved; }); }}>{tr('Überschreiben')}</button>
        </div>
      ) : (
        <div className="actions">
          <span role="status">{note || tr('{n} Zeilen', { n: formatNumber(file.text.split('\n').length - 1) })}</span>
          <button type="button" onClick={() => run(async () => { await navigator.clipboard.writeText(file.text); return tr('Kopiert'); })}>{tr('Kopieren')}</button>
          {pickFolder && <button type="button" onClick={() => run(toFolder)}>{tr('In Ordner speichern …')}</button>}
          {save && <button type="button" className="primary" onClick={() => run(saveAll)}>{files.length === 1 ? tr('Datei speichern') : tr('Alle als ZIP speichern')}</button>}
        </div>
      )}
    </Dialog>
  );
}
