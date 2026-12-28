import { APP_ID } from './app';

/**
 * Takes over files and browser data from the test versions, which had another name.
 * Can be deleted once nobody uses them any more.
 */
const OLD_ID = 'script-builder';

export const currentFormat = (format: unknown): unknown =>
  typeof format === 'string' && format.startsWith(`${OLD_ID}-`) ? APP_ID + format.slice(OLD_ID.length) : format;

/** Copies stored entries to their new keys. Existing new entries win. */
export function migrateStorage(storage: Storage) {
  const put = (key: string, value: string) => {
    if (storage.getItem(key) === null) storage.setItem(key, value);
  };
  for (const key of Array.from({ length: storage.length }, (_, i) => storage.key(i)!)) {
    if (!key.startsWith(`${OLD_ID}-`)) continue;
    const value = storage.getItem(key)!;
    const name = key.slice(OLD_ID.length + 1);
    if (name !== 'library') {
      put(`${APP_ID}-${name === 'prototype-3' ? 'project' : name}`, value);
      continue;
    }
    // Snippets and rule sets were stored together at first.
    const { version, snippets, ruleSets } = JSON.parse(value);
    if (storage.getItem(`${OLD_ID}-snippets`) === null)
      put(`${APP_ID}-snippets`, JSON.stringify({ format: `${APP_ID}-snippets`, version, snippets }));
    if (storage.getItem(`${OLD_ID}-rule-sets`) === null)
      put(`${APP_ID}-rule-sets`, JSON.stringify({ format: `${APP_ID}-rule-sets`, version, ruleSets }));
  }
}
