import { useCallback, useState } from 'react';

interface History<T> {
  past: T[];
  present: T;
  future: T[];
  tag?: string;
  at: number;
}

const LIMIT = 200;

/** State with undo. Changes with the same tag in quick succession count as one step. */
export function useHistory<T>(initial: () => T) {
  const [history, setHistory] = useState<History<T>>(() => ({ past: [], present: initial(), future: [], at: 0 }));

  const change = useCallback((update: (value: T) => T, tag?: string) => {
    const at = Date.now();
    setHistory((h) => {
      const present = update(h.present);
      if (present === h.present) return h;
      const merge = tag !== undefined && tag === h.tag && at - h.at < 1000;
      return { past: merge ? h.past : [...h.past, h.present].slice(-LIMIT), present, future: [], tag, at };
    });
  }, []);
  const undo = useCallback(() => setHistory((h) =>
    h.past.length ? { past: h.past.slice(0, -1), present: h.past[h.past.length - 1], future: [h.present, ...h.future], at: 0 } : h), []);
  const redo = useCallback(() => setHistory((h) =>
    h.future.length ? { past: [...h.past, h.present], present: h.future[0], future: h.future.slice(1), at: 0 } : h), []);

  return { value: history.present, change, undo, redo, canUndo: history.past.length > 0, canRedo: history.future.length > 0 };
}
