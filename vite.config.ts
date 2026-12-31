import { execSync } from 'node:child_process';
import { globSync, readFileSync } from 'node:fs';
import react from '@vitejs/plugin-react';
import type { Plugin } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';
import { defineConfig } from 'vitest/config';
import packageJson from './package.json' with { type: 'json' };
import { APP_NAME, THIRD_PARTY_ID } from './src/app.ts';

/** The commit this build was made from, or nothing outside a Git checkout. */
function commit(): string {
  try {
    return execSync("git describe --always --dirty --exclude '*'", { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  } catch {
    return '';
  }
}

const LICENSES = 'THIRD-PARTY-LICENSES.md';

/** Puts the licenses of the libraries into the page, because the page is passed on as a single file. */
const embedLicenses: Plugin = {
  name: 'embed-licenses',
  enforce: 'post',
  // After Vite has added the licenses.
  generateBundle: {
    order: 'post',
    handler(_, bundle) {
      const page = bundle['index.html'];
      const licenses = bundle[LICENSES];
      if (page?.type !== 'asset' || licenses?.type !== 'asset') throw new Error(`index.html or ${LICENSES} is missing`);
      const text = String(licenses.source);
      if (/<(!--|\/?script)/i.test(text)) throw new Error(`${LICENSES} cannot be embedded in a script element`);
      const at = String(page.source).lastIndexOf('</body>');
      if (at < 0) throw new Error('index.html has no </body>');
      page.source = `${String(page.source).slice(0, at)}<script type="text/plain" id="${THIRD_PARTY_ID}">\n${text}</script>\n${String(page.source).slice(at)}`;
    },
  },
};

/** Publishes the tutorial files next to the program, so that the tutorial can offer them as downloads. */
const tutorialFiles: Plugin = {
  name: 'tutorial-files',
  apply: 'build',
  enforce: 'post',
  generateBundle: {
    // After the plugin that expects only one HTML file.
    order: 'post',
    handler() {
      for (const path of globSync('examples/{download.html,*/*.{csv,json}}'))
        this.emitFile({ type: 'asset', fileName: path.replaceAll('\\', '/'), source: readFileSync(path) });
    },
  },
};

export default defineConfig({
  plugins: [
    react(),
    viteSingleFile(),
    embedLicenses,
    tutorialFiles,
    { name: 'app-name', transformIndexHtml: (html) => html.replaceAll('%APP_NAME%', APP_NAME) },
  ],
  define: {
    __APP_VERSION__: JSON.stringify(packageJson.version),
    __APP_COMMIT__: JSON.stringify(commit()),
  },
  build: { target: 'es2022', license: { fileName: LICENSES } },
  // The tests in `tests/browser` have their own configuration.
  test: { include: ['tests/*.test.ts'] },
});
