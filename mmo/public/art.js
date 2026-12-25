// All the pictures, drawn in code: no image files yet. Real sprite sheets can
// replace these functions one at a time later.
import { TILE, W, H, MAP, HOUSES, FOUNTAIN, noise, tileAt } from './world.js';

const sheet = (w, h, draw) => {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  draw((col, x, y, ww = 1, hh = 1) => { g.fillStyle = col; g.fillRect(x, y, ww, hh); }, g);
  return c;
};

const LOOKS = [
  { hair: '#6b3f22', skin: '#f1c39b', top: '#c8443c', legs: '#3c3f58' },
  { hair: '#e0b64a', skin: '#f6d3b0', top: '#3f78c4', legs: '#5a4632' },
  { hair: '#23202c', skin: '#a86b43', top: '#e0a030', legs: '#3b4a3c' },
  { hair: '#b5502c', skin: '#f3cba6', top: '#6a4c9c', legs: '#2f3348' },
  { hair: '#1f1b22', skin: '#70442b', top: '#e8e4d4', legs: '#7a3b3b' },
  { hair: '#cfd6dc', skin: '#dba67c', top: '#2f8f83', legs: '#443a55' },
];

// frame 0 stands, 1 and 2 are the two steps of the walk.
function person(look, f, frame) {
  const c = LOOKS[look], O = '#1d1a26';
  return sheet(16, 20, (r) => {
    const side = f === 'l' || f === 'r', a = frame === 1 ? 1 : 0, b = frame === 2 ? 1 : 0;
    r(O, 4, 15, 8, 4); // legs
    r(c.legs, 5, 15, 2, 3 - a); r(c.legs, 9, 15, 2, 3 - b);
    if (side && frame) { r(O, 3, 16, 3, 3); r(O, 10, 16, 3, 3); r(c.legs, 4, 15, 2, 3); r(c.legs, 10, 15, 2, 3); }
    r(O, 3, 9, 10, 7); // body
    r(c.top, 4, 9, 8, 6); r('#0002', 4, 13, 8, 2); r('#0003', 4, 14, 8, 1);
    if (side) r(c.skin, 7, 12 - a, 2, 2);
    else { r(c.skin, 3, 12 - a, 1, 2); r(c.skin, 12, 12 - b, 1, 2); }
    r(O, 3, 1, 10, 9); r(O, 4, 0, 8, 1); // head
    r(c.hair, 4, 1, 8, 8);
    if (f === 'd') { r(c.skin, 5, 4, 6, 5); r(c.hair, 5, 4, 2, 1); r(O, 6, 6, 1, 2); r(O, 9, 6, 1, 2); }
    if (f === 'r') { r(c.skin, 7, 4, 5, 5); r(O, 10, 6, 1, 2); }
    if (f === 'l') { r(c.skin, 4, 4, 5, 5); r(O, 5, 6, 1, 2); }
    r('#fff3', 5, 1, 4, 1);
  });
}
const people = new Map();
export function personSprite(look, f, frame) {
  const k = `${look}${f}${frame}`;
  if (!people.has(k)) people.set(k, person(look, f, frame));
  return people.get(k);
}
export const LOOK_COUNT = LOOKS.length;

const treeSprite = (v) => sheet(28, 36, (r, g) => {
  const [dark, mid, light] = [['#1c4a35', '#2c6b42', '#4a8f4c'], ['#1f4f2e', '#37753a', '#619a45']][v];
  r('#3c2a20', 11, 24, 6, 11); r('#6b4a30', 12, 24, 3, 10);
  const blob = (col, x, y, s) => { g.fillStyle = col; for (let i = -s; i <= s; i++) { const w = Math.round(Math.sqrt(s * s - i * i)); g.fillRect(x - w, y + i, w * 2, 1); } };
  blob('#12332a', 14, 15, 14); blob(dark, 14, 14, 13); blob(mid, 13, 12, 10); blob(light, 11, 9, 5);
  for (let i = 0; i < 16; i++) r(i % 2 ? light : dark, 4 + Math.floor(noise(i, v) * 19), 4 + Math.floor(noise(v, i) * 19), 2, 1);
});

const houseSprite = (h) => sheet(h.w * TILE, (h.h + 1) * TILE, (r) => {
  const w = h.w * TILE, bottom = (h.h + 1) * TILE, eaves = bottom - 36;
  r('#3b2c2a', 3, eaves, w - 6, 36); r('#dccfb0', 5, eaves, w - 10, 34); r('#b9a987', 5, eaves, w - 10, 5);
  for (let x = 5; x < w - 6; x += 22) r('#7a5638', x, eaves, 3, 34);
  r('#7a5638', w - 8, eaves, 3, 34); r('#8a8378', 5, bottom - 5, w - 10, 4);
  for (let y = 0; y < eaves; y++) { // roof, in rows of shingles
    const inset = Math.max(0, Math.round((14 - y) / 1.6));
    r(h.roof, inset, y, w - inset * 2);
    if (y % 6 === 5) r('#0003', inset, y, w - inset * 2);
    else for (let x = inset + ((y / 6 | 0) % 2) * 5; x < w - inset; x += 10) r('#0002', x, y);
  }
  r('#fff3', 9, 0, w - 18, 2); r('#2b1f22', 0, eaves - 2, w, 3);
  r('#8b8580', w - 24, 2, 10, 13); r('#5d5856', w - 24, 2, 10, 3);
  const door = (h.w >> 1) * TILE;
  r('#3b2618', door + 1, bottom - 23, 14, 22); r('#8a5a2f', door + 3, bottom - 21, 10, 20); r('#ffd15c', door + 10, bottom - 11, 2, 2);
  for (const x of [door - 23, door + 25]) {
    r('#3b2618', x, bottom - 24, 14, 13); r('#ffe9a0', x + 2, bottom - 22, 10, 9); r('#3b2618', x + 6, bottom - 22, 2, 9);
  }
});

const fountainSprite = sheet(36, 38, (r) => {
  r('#5f6b73', 1, 14, 34, 22); r('#93a0a6', 2, 12, 32, 20); r('#c3ccce', 2, 12, 32, 2);
  r('#3a8fb7', 5, 16, 26, 12); r('#7cc6dd', 7, 18, 9, 1); r('#7cc6dd', 19, 24, 9, 1);
  r('#5f6b73', 14, 5, 8, 17); r('#b4bec1', 15, 5, 4, 16); r('#93a0a6', 10, 3, 16, 5); r('#8fd6ea', 12, 2, 12, 2);
  r('#c9f0f8', 10, 8, 2, 11); r('#c9f0f8', 24, 8, 2, 11);
});

// Grass, paths and water, painted once.
export const ground = sheet(W * TILE, H * TILE, (r) => {
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const t = MAP[y][x], X = x * TILE, Y = y * TILE;
    const dot = (i, m = 14) => [X + Math.floor(noise(x * 31 + i, y * 17) * m), Y + Math.floor(noise(y * 13, x * 29 + i) * m)];
    const plaza = (i, j) => i >= FOUNTAIN.x && i < FOUNTAIN.x + FOUNTAIN.w && j >= FOUNTAIN.y && j < FOUNTAIN.y + FOUNTAIN.h;
    if (t === ',' || plaza(x, y)) {
      r('#cfae76', X, Y, 16, 16);
      for (let i = 0; i < 5; i++) r(i % 2 ? '#e0c48e' : '#b3925d', ...dot(i, 13), 3, 2);
      const lawn = (i, j) => !',#='.includes(tileAt(i, j));
      if (lawn(x, y - 1)) r('#94753f', X, Y, 16, 2);
      if (lawn(x, y + 1)) r('#94753f', X, Y + 15, 16, 1);
      if (lawn(x - 1, y)) r('#94753f', X, Y, 1, 16);
      if (lawn(x + 1, y)) r('#94753f', X + 15, Y, 1, 16);
    } else if (t === '~') {
      r('#2f7fa6', X, Y, 16, 16);
      for (let i = 0; i < 3; i++) r(i ? '#276c92' : '#6fbdd6', ...dot(i, 11), 5, 1);
      if (tileAt(x - 1, y) !== '~' && tileAt(x - 1, y) !== '=') r('#d9c48c', X, Y, 2, 16);
      if (tileAt(x + 1, y) !== '~' && tileAt(x + 1, y) !== '=') r('#d9c48c', X + 14, Y, 2, 16);
    } else if (t === '=') {
      r('#8a5f38', X, Y, 16, 16);
      for (let i = 0; i < 16; i += 4) { r('#a87a4a', X + i, Y, 3, 16); }
      if (tileAt(x, y - 1) !== '=') r('#5b3c24', X, Y, 16, 3);
      if (tileAt(x, y + 1) !== '=') r('#5b3c24', X, Y + 13, 16, 3);
    } else {
      r(noise(x >> 2, y >> 2) > 0.5 ? '#65a84c' : '#60a249', X, Y, 16, 16);
      for (let i = 0; i < 4; i++) { const [a, b] = dot(i); r(i % 2 ? '#7cbc58' : '#4e8f42', a, b, 1, 2); r(i % 2 ? '#7cbc58' : '#4e8f42', a + 1, b + 1); }
      if (t === '*') for (let i = 0; i < 3; i++) {
        const [a, b] = dot(i + 9, 12);
        r(['#ffe27a', '#f3a2b8', '#fff7ea'][Math.floor(noise(x, y + i) * 3)], a, b, 3, 3); r('#d98c2b', a + 1, b + 1);
      }
    }
  }
});

// Things that stand up. `foot` decides what is drawn in front of what.
export const props = [];
const trees = [treeSprite(0), treeSprite(1)];
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  if (MAP[y][x] === 'T') props.push({ img: trees[noise(x, y * 3) > 0.5 ? 1 : 0], x: x * TILE - 6, y: y * TILE - 20, foot: y * TILE + 14, shade: 11 });
}
for (const h of HOUSES) props.push({ img: houseSprite(h), x: h.x * TILE, y: (h.y - 1) * TILE, foot: (h.y + h.h) * TILE - 1 });
props.push({ img: fountainSprite, x: FOUNTAIN.x * TILE - 2, y: FOUNTAIN.y * TILE - 5, foot: (FOUNTAIN.y + FOUNTAIN.h) * TILE - 1 });
