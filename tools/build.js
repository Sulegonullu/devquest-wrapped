// Builds the deployable static site into dist/ — only the files the browser needs.
// Server code, tests, tools, docs, git data and preview images never reach the host.
//   npm run build            → dist/
// Zero dependencies; the output is a plain copy (no bundling, no minification).

import { cpSync, mkdirSync, readdirSync, rmSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');

/** Everything that is published, relative to the project root. Directories are copied with a file filter. */
export const PUBLISH = Object.freeze([
  { path: 'index.html' },
  { path: '_headers' }, // security headers for Cloudflare Pages / Netlify
  { path: 'css', ext: ['.css'] },
  { path: 'js', ext: ['.js'] },
  { path: 'assets/fonts', ext: ['.woff2', '.txt'] }, // .txt = SIL OFL licences, required when redistributing the fonts
  { path: 'assets/logo', ext: ['.svg'] },
]);

function listFiles(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const full = join(dir, e.name);
    if (e.name.startsWith('.')) return []; // never publish dotfiles
    if (e.isDirectory()) return listFiles(full);
    return e.isFile() ? [full] : []; // symlinks and other special files are skipped
  });
}

/** Copies the publishable files into outDir (wiped first). Returns the list of published paths. */
export function build(outDir = join(ROOT, 'dist')) {
  const out = resolve(outDir);
  if (out === ROOT || ROOT.startsWith(out + sep)) throw new Error('Refusing to build into the project root');
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });

  const published = [];
  for (const item of PUBLISH) {
    const src = join(ROOT, item.path);
    const files = statSync(src).isDirectory()
      ? listFiles(src).filter((f) => item.ext.some((x) => f.toLowerCase().endsWith(x)))
      : [src];
    for (const file of files) {
      const rel = relative(ROOT, file);
      mkdirSync(dirname(join(out, rel)), { recursive: true });
      cpSync(file, join(out, rel));
      published.push(rel.split(sep).join('/'));
    }
  }
  return published.sort();
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const files = build();
  console.log(`dist/ hazır: ${files.length} dosya`);
  for (const f of files) console.log(`  ${f}`);
}
