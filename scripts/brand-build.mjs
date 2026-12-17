// Runs at the start of `npm run build`. Cloudflare builds several Workers from
// this one repository and says which in WRANGLER_CI_OVERRIDE_NAME. When that
// Worker has a brand here (brands/<worker>/brand.json, with its "host"), put the
// brand on first, so a pull request's preview shows the right site even when the
// build command is a plain `npm run build`.
//
// Does nothing on your own computer, for the main site, or when the build
// command has already run scripts/rebrand.mjs.

import { existsSync, readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const worker = process.env.WRANGLER_CI_OVERRIDE_NAME || '';
const brandFile = join(root, 'brands', worker, 'brand.json');

if (/^[a-z0-9-]+$/.test(worker) && existsSync(brandFile)) {
  const { name, host } = JSON.parse(readFileSync(brandFile, 'utf8'));
  const current = /"name":\s*"([^"]*)"/.exec(readFileSync(join(root, 'wrangler.jsonc'), 'utf8'))?.[1];
  if (current === worker) console.log(`Brand: already ${name}.`);
  else if (!host) throw new Error(`brands/${worker}/brand.json needs a "host".`);
  else {
    console.log(`Brand: building ${worker} as ${name}.`);
    execFileSync(process.execPath, [join(root, 'scripts', 'rebrand.mjs'), '--name', name, '--slug', worker, '--host', host, '--force'], { stdio: 'inherit' });
  }
} else {
  console.log(`Brand: the main site${worker ? ` (${worker})` : ''}.`);
}
