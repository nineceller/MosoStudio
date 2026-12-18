import { build } from 'esbuild';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createMoso } from './src/index.js';
import * as T from 'three';
const loc = (p) => fileURLToPath(new URL(p, import.meta.url)),
  read = (p) => fs.readFileSync(loc(p), 'utf8');
const sdk = await build({
  entryPoints: [loc('src/core.ts')],
  bundle: true,
  format: 'esm',
  platform: 'browser',
  external: ['three'],
  write: false,
});
fs.mkdirSync(loc('dist'), { recursive: true });
fs.writeFileSync(loc('dist/moso-core.js'), sdk.outputFiles[0].text);
const app = await build({
  entryPoints: [loc('studio/main.ts')],
  bundle: true,
  format: 'iife',
  write: false,
  minify: true,
  legalComments: 'inline',
});
const code =
  '/*' +
  read('node_modules/three/LICENSE') +
  '*/\n' +
  app.outputFiles[0].text.replace(/[ \t]+$/gm, '');
new Function(code);
if (/<\/script/i.test(code)) throw Error('Embedded closing tag');
fs.writeFileSync(
  loc('index.html'),
  read('studio/shell.in')
    .replace('/*STYLES*/', () => read('studio/styles.css'))
    .replace('/*APP*/', () => code),
);
const forge = createMoso(T);
for (const id of forge.registry.keys())
  fs.writeFileSync(
    loc('examples/' + id + '.moso.json'),
    JSON.stringify(forge.recipe(id), null, 2) + '\n',
  );
console.log('Three r' + T.REVISION, code.length, forge.registry.size);
