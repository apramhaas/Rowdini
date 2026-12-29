import { tr } from '../i18n';
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';

export function Dialog({ title, children, onClose, wide }: { title: string; children: ReactNode; onClose: () => void; wide?: boolean }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => dialog.current?.showModal(), []);
  return (
    <dialog ref={dialog} className={wide ? 'wide' : undefined} aria-label={title} onClose={onClose}>
      <header>
        <h2>{title}</h2>
        <button type="button" className="icon" aria-label={tr('Schließen')} onClick={onClose}>×</button>
      </header>
      {children}
    </dialog>
  );
}

/**
 * A form that also works in sandboxed previews, where browsers silently block submitting.
 * Pressing Enter in a field clicks the submit button as well, so the click is all that is needed.
 */
export function Form({ className, onSubmit, children }: { className?: string; onSubmit: () => void; children: ReactNode }) {
  return (
    <form
      className={className}
      onClick={(event) => {
        if (!(event.target as Element).closest('button[type="submit"]')) return;
        event.preventDefault();
        if (event.currentTarget.reportValidity()) onSubmit();
      }}
    >
      {children}
    </form>
  );
}

export function NameDialog({ title, value, onSave, onClose }: { title: string; value: string; onSave: (name: string) => void; onClose: () => void }) {
  const [name, setName] = useState(value);
  const input = useRef<HTMLInputElement>(null);
  // Opening the dialog puts the focus on its first button. Enter would then cancel.
  useEffect(() => input.current?.focus(), []);
  return (
    <Dialog title={title} onClose={onClose}>
      <Form onSubmit={() => { if (name.trim()) onSave(name.trim()); onClose(); }}>
        <input ref={input} id="new-name" value={name} onChange={(e) => setName(e.target.value)} onFocus={(e) => e.target.select()} aria-label={tr('Name')} />
        <div className="actions">
          <button type="button" onClick={onClose}>{tr('Abbrechen')}</button>
          <button type="submit" className="primary">{tr('Übernehmen')}</button>
        </div>
      </Form>
    </Dialog>
  );
}

export type MenuItem = { label: string; run: () => void; disabled?: boolean } | '-';

export function Menu({ x, y, items, onClose }: { x: number; y: number; items: MenuItem[]; onClose: () => void }) {
  const menu = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const element = menu.current!;
    const { width, height } = element.getBoundingClientRect();
    element.style.left = `${Math.max(4, Math.min(x, innerWidth - width - 4))}px`;
    element.style.top = `${Math.max(4, Math.min(y, innerHeight - height - 4))}px`;
    element.querySelector('button')?.focus();
  }, [x, y]);
  useEffect(() => {
    const close = (event: Event) => {
      if (!menu.current?.contains(event.target as Node)) onClose();
    };
    // On the document, because the grid may take the focus back after a right click.
    const onKey = (event: KeyboardEvent) => {
      const step = event.key === 'ArrowDown' ? 1 : event.key === 'ArrowUp' ? -1 : 0;
      if (event.key !== 'Escape' && !step) return;
      event.preventDefault();
      event.stopPropagation();
      if (!step) {
        onClose();
        return;
      }
      const buttons = [...menu.current!.querySelectorAll<HTMLButtonElement>('button:not(:disabled)')];
      const at = buttons.indexOf(document.activeElement as HTMLButtonElement);
      buttons[at < 0 ? 0 : (at + step + buttons.length) % buttons.length]?.focus();
    };
    document.addEventListener('pointerdown', close, true);
    document.addEventListener('mousedown', close, true);
    document.addEventListener('keydown', onKey, true);
    return () => {
      document.removeEventListener('pointerdown', close, true);
      document.removeEventListener('mousedown', close, true);
      document.removeEventListener('keydown', onKey, true);
    };
  }, [onClose]);
  return (
    <div ref={menu} className="menu" role="menu">
      {items.map((item, i) =>
        item === '-' ? <hr key={i} /> : (
          <button key={i} type="button" role="menuitem" disabled={item.disabled} onClick={() => { onClose(); item.run(); }}>{item.label}</button>
        ))}
    </div>
  );
}
