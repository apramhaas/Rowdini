import { useEffect, useRef, useState } from 'react';

const hasFiles = (event: DragEvent) => !!event.dataTransfer?.types.includes('Files');
/** File fields take files by themselves. */
const isFileField = (event: DragEvent) => !!(event.target as Element | null)?.closest?.('input[type="file"]');

/**
 * Takes files that are dropped anywhere on the page. Without this the browser would leave the program and
 * show the file. Returns whether files are being dragged over the page.
 */
export function useFileDrop(onDrop: (files: File[]) => void): boolean {
  const [dragging, setDragging] = useState(false);
  const latest = useRef(onDrop);
  latest.current = onDrop;
  useEffect(() => {
    const over = (event: DragEvent) => {
      if (!hasFiles(event) || isFileField(event)) return;
      event.preventDefault();
      event.dataTransfer!.dropEffect = 'copy';
      setDragging(true);
    };
    const leave = (event: DragEvent) => {
      if (!event.relatedTarget) setDragging(false);
    };
    const drop = (event: DragEvent) => {
      setDragging(false);
      if (!hasFiles(event) || isFileField(event)) return;
      event.preventDefault();
      // The template editor would insert the content of the file.
      event.stopPropagation();
      latest.current([...event.dataTransfer!.files]);
    };
    const listeners = { dragover: over, dragleave: leave, drop } as const;
    for (const [type, listener] of Object.entries(listeners)) window.addEventListener(type, listener as EventListener, true);
    return () => {
      for (const [type, listener] of Object.entries(listeners)) window.removeEventListener(type, listener as EventListener, true);
    };
  }, []);
  return dragging;
}
