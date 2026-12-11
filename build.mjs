/**
 * Build the static site into `public/`.
 *
 * The three engines (javascript-obfuscator, the Python lexer/obfuscator and
 * the shell encoder) are bundled together with their dependencies into one
 * self-contained Web Worker file, so Cloudflare Pages only has to serve
 * static files — no build step on the platform and no functions at all.
 *
 *   npm run build      # or: node build.mjs [--watch]
 */
import { build } from 'esbuild';
import { statSync } from 'node:fs';

const watch = process.argv.includes('--watch');

const result = await build({
  entryPoints: ['src/browser/worker.js'],
  outfile: 'public/js/obfuscator-worker.js',
  bundle: true,
  format: 'iife',
  platform: 'browser',
  target: ['es2020'],
  minify: true,
  legalComments: 'none',
  charset: 'utf8',
  logLevel: watch ? 'info' : 'warning',
  metafile: true,
});

const size = statSync('public/js/obfuscator-worker.js').size;
console.log(`public/js/obfuscator-worker.js  ${(size / 1024).toFixed(0)} KB`);
for (const [file, meta] of Object.entries(result.metafile.outputs)) {
  if (file.endsWith('obfuscator-worker.js')) {
    console.log(`  inputs: ${Object.keys(meta.inputs).length} modules bundled`);
  }
}
