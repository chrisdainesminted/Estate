// Builds dist/: the game playable alone with no server, for a private preview.
// Same files as public/, plus a stand-in for the server that runs in the page.
import { cpSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
const at = (f) => new URL(`../${f}`, import.meta.url);
rmSync(at('dist'), { recursive: true, force: true });
cpSync(at('public'), at('dist'), { recursive: true });
writeFileSync(at('dist/solo.js'), readFileSync(at('src/solo.js'), 'utf8').replace('../public/zone.js', './zone.js'));
writeFileSync(at('dist/index.html'), readFileSync(at('public/index.html'), 'utf8')
  .replace('<script type="module" src="./client.js">', '<script type="module">import "./solo.js"; import "./client.js";')
  .replace('right thumb looks.', 'right thumb looks. This is a solo preview: the other villagers are computer-controlled.'));
