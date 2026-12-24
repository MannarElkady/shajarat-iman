/** Bundles the app's own tree code (src/features/rewards/living) for the design page: node tools/tree-mock/build.mjs */
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '../..');
const alias = {
  name: 'alias',
  setup(b) {
    b.onResolve({ filter: /^@\/ui\/theme$/ }, () => ({ path: path.join(here, 'theme-stub.ts') }));
    b.onResolve({ filter: /^@\// }, (a) => b.resolve(`./src/${a.path.slice(2)}`, { resolveDir: root, kind: 'import-statement' }));
  },
};
await build({ entryPoints: [path.join(here, 'engine.ts')], outfile: path.join(here, 'dist/engine.js'), bundle: true, format: 'iife', globalName: 'Tree', charset: 'utf8', plugins: [alias] });
