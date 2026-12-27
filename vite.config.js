import { defineConfig } from 'vite';
import { fileURLToPath } from 'node:url';
const fake = fileURLToPath(new URL('./test/fake/firebase.js', import.meta.url));
/* `vite --mode fake` runs the whole app without Firebase, against test/fake */
export default defineConfig(({ mode }) => ({
  base: './',
  oxc: { jsx: { runtime: 'automatic', importSource: 'preact' } },
  build: { chunkSizeWarningLimit: 900 },
  resolve: { alias: mode === 'fake' ? [{ find: /^firebase\/(app|auth|firestore)$/, replacement: fake }] : [] },
}));
