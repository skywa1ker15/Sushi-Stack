// Bundles the web game into the Android assets folder.
import { build } from 'esbuild';
import { cpSync, mkdirSync, rmSync, copyFileSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'android/app/src/main/assets/www');
rmSync(out, { recursive: true, force: true });
mkdirSync(join(out, 'fonts'), { recursive: true });

await build({
  entryPoints: [join(root, 'web/src/main.js')],
  bundle: true,
  minify: true,
  format: 'iife',
  target: ['chrome80'],
  legalComments: 'none',
  outfile: join(out, 'game.js'),
});

copyFileSync(join(root, 'web/index.html'), join(out, 'index.html'));
copyFileSync(join(root, 'web/style.css'), join(out, 'style.css'));
const fonts = join(root, 'node_modules/@fontsource/fredoka');
for (const w of [500, 600, 700]) {
  const f = `fredoka-latin-${w}-normal.woff2`;
  cpSync(join(fonts, 'files', f), join(out, 'fonts', f));
}
writeFileSync(
  join(out, 'licenses.txt'),
  `three.js\n========\n${readFileSync(join(root, 'node_modules/three/LICENSE'), 'utf8')}\n\nFredoka font\n============\n${readFileSync(join(fonts, 'LICENSE'), 'utf8')}\n`
);
console.log('web build ->', out);
