/**
 * Everything that depends on the name of the program. `package.json`, `README.md` and the
 * examples name it as well.
 */
export const APP_NAME = 'Rowdini';
/** Prefix of the file formats and of everything stored in the browser. */
export const APP_ID = 'rowdini';
export const EXTENSIONS = {
  project: '.rowdini.json',
  snippets: '.rowdini-snippets.json',
  ruleSets: '.rowdini-rules.json',
};
/** As in the LICENSE file. */
export const APP_AUTHOR = 'A. Pramhaas';
export const REPO_URL = 'https://github.com/apramhaas/Rowdini';
/** Help pages by language. GitHub shows the Markdown files of the main branch. */
export const HELP_URL = {
  de: `${REPO_URL}/blob/main/docs/de/Hilfe.md`,
  en: `${REPO_URL}/blob/main/docs/en/Help.md`,
};
/** Element of the built page with the licenses of the bundled libraries, filled in by `vite.config.ts`. */
export const THIRD_PARTY_ID = 'third-party-licenses';
