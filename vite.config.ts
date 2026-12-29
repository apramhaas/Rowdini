import { execSync } from 'node:child_process';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';
import packageJson from './package.json' with { type: 'json' };
import { APP_NAME } from './src/app.ts';

/** The commit this build was made from, or nothing outside a Git checkout. */
function commit(): string {
  try {
    return execSync("git describe --always --dirty --exclude '*'", { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  } catch {
    return '';
  }
}

export default defineConfig({
  plugins: [
    react(),
    viteSingleFile(),
    { name: 'app-name', transformIndexHtml: (html) => html.replaceAll('%APP_NAME%', APP_NAME) },
  ],
  define: {
    __APP_VERSION__: JSON.stringify(packageJson.version),
    __APP_COMMIT__: JSON.stringify(commit()),
  },
  build: { target: 'es2022', license: { fileName: 'THIRD-PARTY-LICENSES.md' } },
});
