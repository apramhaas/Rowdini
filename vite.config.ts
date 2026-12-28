import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';
import { APP_NAME } from './src/app.ts';

export default defineConfig({
  plugins: [
    react(),
    viteSingleFile(),
    { name: 'app-name', transformIndexHtml: (html) => html.replaceAll('%APP_NAME%', APP_NAME) },
  ],
  build: { target: 'es2022', license: { fileName: 'THIRD-PARTY-LICENSES.md' } },
});
