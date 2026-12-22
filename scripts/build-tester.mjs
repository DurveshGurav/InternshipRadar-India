// Build the standalone single-file tester from dist/:
// - inlines JS + CSS, inline data: favicon/og:image, strips manifest link
//   so opening the file standalone (file://) produces zero 404s.
// The hosted docs/ build keeps its PWA manifest + icon.svg untouched.
import { readFile, writeFile, readdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = process.argv[2] || join(root, '..', '..', 'your_files', 'internshipradar-tester.html');

let html = await readFile(join(root, 'dist', 'index.html'), 'utf8');
const icon = await readFile(join(root, 'public', 'icon.svg'), 'utf8');
const iconUri = `data:image/svg+xml,${encodeURIComponent(icon)}`;
html = html
  .replace(/<link rel="manifest"[^>]*>/, '')
  .replace(/<link rel="icon"[^>]*>/, `<link rel="icon" type="image/svg+xml" href="${iconUri}" />`)
  .replace(/<meta property="og:image"[^>]*>/, `<meta property="og:image" content="${iconUri}" />`);

const assets = await readdir(join(root, 'dist', 'assets'));
for (const name of assets) {
  const body = await readFile(join(root, 'dist', 'assets', name), 'utf8');
  if (name.endsWith('.css')) {
    html = html.replace(new RegExp(`<link rel="stylesheet"[^>]*href="[^"]*${name}"[^>]*>`),
      () => `<style>${body}</style>`);
  } else if (name.endsWith('.js')) {
    html = html.replace(new RegExp(`<script type="module"[^>]*src="[^"]*${name}"[^>]*></script>`),
      () => `<script type="module">${body.replace(/<\/script/g, '<\\/script')}</script>`);
  }
}
if (/icon\.svg|manifest\.webmanifest|assets\//.test(html)) {
  throw new Error('tester still references external assets');
}
await writeFile(out, html);
console.log(`tester written: ${out} (${Math.round(html.length / 1024)} KB, zero external assets)`);
