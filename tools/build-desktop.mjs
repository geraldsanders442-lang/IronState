// Monta dist-desktop/: os arquivos que vão dentro do app Tauri (site gerado + dados).
import { cpSync, mkdirSync, rmSync, copyFileSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

await import('./build-site.mjs');
const root = new URL('../', import.meta.url), out = new URL('dist-desktop/', root);
const p = u => fileURLToPath(u);
rmSync(p(out), { recursive: true, force: true });
mkdirSync(p(out), { recursive: true });
for (const dir of ['assets', 'css', 'data']) cpSync(p(new URL(dir, root)), p(new URL(dir, out)), { recursive: true });
copyFileSync(p(new URL('index.html', root)), p(new URL('index.html', out)));
// Créditos das imagens do Wikimedia precisam acompanhar o programa.
mkdirSync(p(new URL('creditos/', out)), { recursive: true });
for (const f of ['emblem-sources.md', 'flag-sources.md']) {
  try { writeFileSync(p(new URL('creditos/' + f, out)), readFileSync(p(new URL('docs/' + f, root)))); } catch { console.warn('sem docs/' + f); }
}
console.log('dist-desktop/ pronto');
