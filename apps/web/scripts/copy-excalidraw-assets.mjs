#!/usr/bin/env node
import { createRequire } from 'node:module';
import { existsSync } from 'node:fs';
import { cp, mkdir, rm } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const web = join(here, '..');
const webManifest = join(web, 'package.json');
const target = join(web, 'static', 'excalidraw-assets', 'fonts');

function resolveFonts() {
  const require = createRequire(webManifest);
  let dir = dirname(require.resolve('@excalidraw/excalidraw'));
  for (let depth = 0; depth < 5; depth += 1) {
    const fonts = join(dir, 'dist', 'prod', 'fonts');
    if (existsSync(fonts)) {
      return fonts;
    }
    dir = dirname(dir);
  }
  throw new Error('the fonts directory is not found inside the package');
}

let source;
try {
  source = resolveFonts();
} catch (error) {
  console.error(`[excalidraw-assets] ${error.message}`);
  console.error('[excalidraw-assets] if the package is not installed, run: pnpm install');
  process.exit(1);
}

await rm(target, { recursive: true, force: true });
await mkdir(dirname(target), { recursive: true });
await cp(source, target, { recursive: true });

console.log(`[excalidraw-assets] the fonts are copied to ${target}`);
