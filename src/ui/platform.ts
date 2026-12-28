import { APP_ID } from '../app';
import { useEffect, useState } from 'react';
import { setLanguage, type Language } from '../i18n';

export type SaveFile = (fileName: string, data: Blob) => Promise<void>;

interface ClaudeHost {
  use: (name: 'downloads') => Promise<{ save: (file: { filename: string; data: Blob }) => Promise<unknown> } | null>;
}

/** Hands files to the user with whatever the page's host offers, or null while nothing is available. */
export function useSaveFile(): SaveFile | null {
  const [save, setSave] = useState<SaveFile | null>(null);
  useEffect(() => {
    const host = (window as { claude?: ClaudeHost }).claude;
    if (!host?.use) {
      setSave(() => async (fileName: string, data: Blob) => {
        const url = URL.createObjectURL(data);
        Object.assign(document.createElement('a'), { href: url, download: fileName }).click();
        setTimeout(() => URL.revokeObjectURL(url), 10_000);
      });
      return;
    }
    host.use('downloads').then((downloads) => {
      if (downloads)
        setSave(() => async (filename: string, data: Blob) => {
          await downloads.save({ filename, data });
        });
    }, () => {});
  }, []);
  return save;
}

type FolderPicker = (options: { mode: 'readwrite' }) => Promise<FileSystemDirectoryHandle>;

/** Only Chromium has it, and only outside of embedded frames. */
export const pickFolder: (() => Promise<FileSystemDirectoryHandle>) | null =
  'showDirectoryPicker' in window && window.self === window.top
    ? () => (window as unknown as { showDirectoryPicker: FolderPicker }).showDirectoryPicker({ mode: 'readwrite' })
    : null;

export async function existingFiles(folder: FileSystemDirectoryHandle, names: string[]): Promise<string[]> {
  const found: string[] = [];
  for (const name of names) {
    try {
      await folder.getFileHandle(name);
      found.push(name);
    } catch (error) {
      if (!(error instanceof DOMException && error.name === 'NotFoundError')) throw error;
    }
  }
  return found;
}

export async function writeFiles(folder: FileSystemDirectoryHandle, files: { fileName: string; bytes: Uint8Array<ArrayBuffer> }[]) {
  for (const { fileName, bytes } of files) {
    const stream = await (await folder.getFileHandle(fileName, { create: true })).createWritable();
    await stream.write(bytes);
    await stream.close();
  }
}

export const isAbort = (error: unknown) => error instanceof DOMException && error.name === 'AbortError';

export function useDarkMode(): boolean {
  const query = window.matchMedia('(prefers-color-scheme: dark)');
  const read = () => {
    const theme = document.documentElement.dataset.theme;
    return theme ? theme === 'dark' : query.matches;
  };
  const [dark, setDark] = useState(read);
  useEffect(() => {
    const update = () => setDark(read());
    const observer = new MutationObserver(update);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    query.addEventListener('change', update);
    return () => {
      observer.disconnect();
      query.removeEventListener('change', update);
    };
  }, []);
  return dark;
}

const LANGUAGE_KEY = `${APP_ID}-language`;

export function applyLanguage(next: Language) {
  setLanguage(next);
  document.documentElement.lang = next;
  try {
    localStorage.setItem(LANGUAGE_KEY, next);
  } catch {
    // Without storage the choice lasts until the page is closed.
  }
}

/** The remembered language, otherwise the one of the browser. */
export function initLanguage() {
  let stored: string | null = null;
  try {
    stored = localStorage.getItem(LANGUAGE_KEY);
  } catch {
    // See above.
  }
  const next = stored === 'de' || stored === 'en' ? stored : navigator.language.startsWith('de') ? 'de' : 'en';
  setLanguage(next);
  document.documentElement.lang = next;
}
