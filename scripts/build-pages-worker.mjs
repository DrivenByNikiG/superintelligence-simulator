// Bundles worker/og-worker.ts (plus the pure-TS engine) into out/_worker.js
// for Cloudflare Pages advanced mode. Run after the static build.
import { build } from 'esbuild'
import { writeFileSync, existsSync, statSync } from 'node:fs'

if (!existsSync('out/index.html')) throw new Error('Run the static build first (out/index.html missing)')
await build({
  entryPoints: ['worker/og-worker.ts'],
  outfile: 'out/_worker.js',
  bundle: true,
  format: 'esm',
  platform: 'neutral',
  target: 'es2022',
  minify: true,
  legalComments: 'none',
})
writeFileSync('out/_routes.json', JSON.stringify({ version: 1, include: ['/', '/index.html'], exclude: [] }) + '\n')
console.log('out/_worker.js', statSync('out/_worker.js').size, 'bytes; out/_routes.json written')
