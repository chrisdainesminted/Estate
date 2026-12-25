// Builds dist/index.html: the whole game in one file, playable alone, no server.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
const read = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const code = ['public/world.js', 'public/zone.js', 'src/solo.js', 'public/art.js', 'public/client.js']
  .map((f) => `// ${f}\n${read(f).replace(/^import .*\n/gm, '').replace(/^export /gm, '')}`).join('\n');
const html = read('public/index.html')
  .replace('<script type="module" src="./client.js"></script>', () => `<script type="module">\n${code}</script>`)
  .replace('Press Enter to chat.', 'Press Enter to chat. This is a solo preview: the villagers are computer-controlled.');
mkdirSync(new URL('../dist/', import.meta.url), { recursive: true });
writeFileSync(new URL('../dist/index.html', import.meta.url), html);
