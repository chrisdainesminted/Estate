// The homestead: a timber house going up, a clay oven, a log pile, a woven fence,
// dry-stone walls and flagstones. Everything is made here from simple shapes.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { HOUSE, OVEN, LOGS, BENCH, BEAMS, STAIRS, BARRELS, FENCE, WALLS, along, height, noise, pathX, smooth } from './world.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0);

// A squared timber from a to b, with the grain running along it.
let cut = 0;
function beam(a, b, w = 0.2, h = w) {
  const len = a.distanceTo(b), g = new THREE.BoxGeometry(w, len, h, 1, Math.max(1, Math.round(len)), 1), p = g.attributes.position, u = g.attributes.uv, n = g.attributes.normal, k = ++cut;
  for (let i = 0; i < p.count; i++) {
    const across = Math.abs(n.getX(i)) > 0.5 ? p.getZ(i) : p.getX(i), end = Math.abs(n.getY(i)) > 0.5;
    u.setXY(i, end ? p.getZ(i) : p.getY(i) / 1.6 + noise(k, 1), across / 1.6 + noise(k, 2));
    p.setX(i, p.getX(i) + (noise(k, Math.round(p.getY(i) * 9)) - 0.5) * w * 0.12); // hand-hewn, not machined
  }
  const dir = b.clone().sub(a).normalize();
  return g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, dir)).translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
}

// A worn stone: a many-sided slab with softened edges.
function slab(k) {
  const pts = [], n = 7;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 6.283, sq = 1 / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a))), r = 0.4 * (0.45 + sq * 0.55) * (0.88 + noise(i, k) * 0.24);
    pts.push(new THREE.Vector2(Math.cos(a) * r, Math.sin(a) * r));
  }
  const g = new THREE.ExtrudeGeometry(new THREE.Shape(pts), { depth: 0.5, bevelEnabled: true, bevelSize: 0.09, bevelThickness: 0.24, bevelSegments: 2, steps: 1 });
  return g.rotateX(-Math.PI / 2).translate(0, -0.5, 0);
}

export function buildHomestead(scene, { rock, planks, bark, dirt }, high) {
  const add = (parts, mat, cast = true) => {
    const m = new THREE.Mesh(Array.isArray(parts) ? mergeGeometries(parts) : parts, mat);
    m.castShadow = cast; m.receiveShadow = true;
    scene.add(m);
    return m;
  };
  const mat = (set, color, more) => new THREE.MeshStandardMaterial({ ...set, color, ...more });
  const oak = mat(planks, '#5f5a50'), pale = mat(planks, '#c9c4b0'), stone = mat(rock, '#a9b0ba');

  // ---- The house: floor on stilts, posts, rails, braces and roof frames ----
  const { x: hx, z: hz, w, d } = HOUSE, y0 = height(hx, hz), fl = y0 + 0.95, wall = 2.5, X = w / 2 - 0.15, Z = d / 2 - 0.15, F = [], rows = [-Z, 0, Z];
  const at = (x, y, z) => V(hx + x, fl + y, hz + z);
  for (const x of [-X, -X / 3, X / 3, X]) for (const z of rows) F.push(beam(V(hx + x, height(hx + x, hz + z) - 0.3, hz + z), at(x, 0, z), 0.24));
  for (const z of rows) F.push(beam(at(-X - 0.2, -0.16, z), at(X + 0.2, -0.16, z), 0.2, 0.24));
  const boards = [];
  for (let i = 0, x = -w / 2; x < w / 2 - 0.05; x += 0.3, i++) { const j = (noise(i, 3) - 0.5) * 0.16; boards.push(beam(at(x + 0.15, 0.02 + noise(i, 4) * 0.015, -d / 2 + j - 0.1), at(x + 0.15, 0.02 + noise(i, 5) * 0.015, d / 2 + j + 0.1), 0.28, 0.07)); }
  for (const z of [-Z, Z]) {
    for (const x of [-X, -X * 0.52, -X * 0.12, X * 0.35, X]) F.push(beam(at(x, 0, z), at(x, wall, z), 0.2));
    F.push(beam(at(-X - 0.25, wall, z), at(X + 0.25, wall, z), 0.2, 0.22), beam(at(X * 0.35, 1.15, z), at(X, 1.15, z), 0.13), beam(at(X * 0.68, 1.15, z), at(X * 0.68, wall, z), 0.13));
    if (z < 0) F.push(beam(at(-X, 1.15, z), at(-X * 0.12, 1.15, z), 0.13), beam(at(-X, 0.1, z), at(-X * 0.55, 1.1, z), 0.12));
  }
  for (const x of [-X, X]) {
    for (const z of [-Z * 0.33, Z * 0.33]) F.push(beam(at(x, 0, z), at(x, wall, z), 0.17));
    F.push(beam(at(x, wall, -Z - 0.2), at(x, wall, Z + 0.2), 0.2, 0.22), beam(at(x, 1.15, -Z), at(x, 1.15, Z), 0.13), beam(at(x, 0.1, Z), at(x, 1.1, Z * 0.36), 0.12));
  }
  const ridge = 2.35; // the roof runs front to back, so its gables face you
  for (const z of [-Z - 0.15, -Z * 0.33, Z * 0.33, Z + 0.15]) {
    for (const s of [-1, 1]) F.push(beam(at(s * (X + 0.45), wall - 0.32, z), at(-s * 0.18, wall + ridge + 0.12, z + s * 0.09), 0.17));
    F.push(beam(at(-X * 0.5, wall + ridge * 0.5, z), at(X * 0.5, wall + ridge * 0.5, z), 0.13));
  }
  F.push(beam(at(0, wall + ridge - 0.1, -Z - 0.5), at(0, wall + ridge - 0.1, Z + 0.5), 0.17));
  // A few rafters boarded over already, on the far side.
  for (let i = 0; i < 6; i++) { const t = 0.04 + i * 0.09, px = X + 0.45 - (X + 0.63) * t, py = wall - 0.32 + (ridge + 0.44) * t + 0.14; F.push(beam(at(px, py, -Z - 0.4), at(px, py, Z * (0.4 - i * 0.12)), 0.3, 0.05)); }
  add(F, oak); add(boards, mat(planks, '#7f7a6c'));
  // Crane mast behind the house
  add([beam(at(X + 1.6, -1.2, -Z), at(X + 1.6, 7, -Z), 0.3), beam(at(X + 0.4, -1.1, -Z), at(X + 1.6, 2.4, -Z), 0.2), beam(at(X + 2.8, -1.1, -Z), at(X + 1.6, 2.4, -Z), 0.2), beam(at(X + 2, 6.8, -Z), at(-X * 0.2, 7.5, -Z), 0.22)], oak);
  // Stairs up to the floor
  const st = [], sz = hz + d / 2, sx = STAIRS.x, rise = fl - height(sx, sz + 1.3);
  for (const s of [-0.78, 0.78]) st.push(beam(V(sx + s, fl - rise - 0.1, sz + 1.4), V(sx + s, fl, sz + 0.02), 0.09, 0.26));
  for (let i = 0; i < 5; i++) { const t = (i + 0.6) / 5; st.push(beam(V(sx - 0.86, fl - rise * (1 - t) + 0.04, sz + 1.4 - t * 1.4), V(sx + 0.86, fl - rise * (1 - t) + 0.04, sz + 1.4 - t * 1.4), 0.07, 0.31)); }
  add(st, pale);

  // ---- Timber: round logs and a stack of squared beams ----
  const round = [], ends = [], ly = height(LOGS.x, LOGS.z), R = 0.3;
  [[-0.62, 0], [0, 0], [0.62, 0], [-0.31, 1], [0.31, 1], [0, 2]].forEach(([z, up], i) => {
    const len = LOGS.w - noise(i, 41) * 0.9, r = R * (0.9 + noise(i, 42) * 0.2), g = new THREE.CylinderGeometry(r, r * 1.08, len, 14, 6, true), p = g.attributes.position, u = g.attributes.uv;
    for (let j = 0; j < p.count; j++) { p.setX(j, p.getX(j) * (1 + (smooth(p.getY(j) * 1.7, i * 3 + u.getX(j) * 0) - 0.5) * 0.12)); u.setXY(j, u.getX(j) * 1.2, p.getY(j) / 1.7); }
    const c = V(LOGS.x + (noise(i, 43) - 0.5) * 0.7, ly + R + up * R * 1.72, LOGS.z + z), lay = (q) => q.rotateZ(Math.PI / 2).translate(c.x, c.y, c.z);
    round.push(lay(g));
    for (const s of [-1, 1]) ends.push(lay(new THREE.CircleGeometry(s > 0 ? r : r * 1.08, 18).rotateX((-s * Math.PI) / 2).translate(0, (s * len) / 2, 0)));
  });
  round.forEach((g) => g.computeVertexNormals());
  add(round, mat(bark, '#c98f5e'));
  const rings = document.createElement('canvas'); rings.width = rings.height = 256;
  const c2 = rings.getContext('2d'); c2.fillStyle = '#c99a62'; c2.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 22; i++) { c2.strokeStyle = i % 2 ? '#8a5f34' : '#a87a48'; c2.lineWidth = 1 + noise(i, 9) * 2; c2.beginPath(); c2.ellipse(128 + noise(i, 1) * 5, 128 + noise(i, 2) * 5, 5 + i * 5.6, 5 + i * 5.4, 0, 0, 7); c2.stroke(); }
  for (let i = 0; i < 9; i++) { const a = noise(i, 11) * 6.28; c2.strokeStyle = '#5d3d20'; c2.lineWidth = 1.5; c2.beginPath(); c2.moveTo(128 + Math.cos(a) * 16, 128 + Math.sin(a) * 16); c2.lineTo(128 + Math.cos(a) * 112, 128 + Math.sin(a) * 112); c2.stroke(); }
  const ringPic = new THREE.CanvasTexture(rings); ringPic.colorSpace = THREE.SRGBColorSpace;
  add(ends, new THREE.MeshStandardMaterial({ map: ringPic, roughness: 0.9 }));
  const stack = [], by = height(BEAMS.x, BEAMS.z);
  for (let r = 0; r < 3; r++) for (let i = 0; i < 4 - r; i++) { const x = BEAMS.x + (i - (3 - r) / 2) * 0.27, y = by + 0.12 + r * 0.25, j = (noise(r, i) - 0.5) * 0.4; stack.push(beam(V(x, y, BEAMS.z - 1.5 + j), V(x, y, BEAMS.z + 1.5 + j), 0.24)); }
  add(stack, mat(planks, '#8f8878'));

  // ---- Clay oven, with fire and smoke ----
  const ox = OVEN.x, oz = OVEN.z, oy = height(ox, oz), clayMat = mat(rock, '#d8cdbd', { roughness: 1 });
  const dome = new THREE.LatheGeometry([[1.12, 0.45], [1.14, 0.7], [1.08, 1.05], [0.9, 1.42], [0.62, 1.7], [0.36, 1.84], [0.3, 1.98], [0.34, 2.06], [0.24, 2.08], [0.2, 1.7]].map(([r, y]) => new THREE.Vector2(r, y)), 36);
  const dp = dome.attributes.position, du = dome.attributes.uv;
  for (let i = 0; i < dp.count; i++) { const a = Math.atan2(dp.getZ(i), dp.getX(i)), q = 1 + (smooth(Math.cos(a) * 2.5 + 7, dp.getY(i) * 2.4 + Math.sin(a) * 2.5) - 0.5) * 0.1; dp.setX(i, dp.getX(i) * q); dp.setZ(i, dp.getZ(i) * q); du.setXY(i, du.getX(i) * 2, dp.getY(i) / 2); }
  dome.computeVertexNormals();
  add(dome.translate(ox, oy, oz), clayMat);
  const slabs = [0, 1, 2, 3].map(slab), blocks = [];
  const block = (k, x, y, z, sx2, sy, sz2, turn = 0) => blocks.push(slabs[k % 4].clone().scale(sx2, sy, sz2).rotateY(turn).translate(x, y, z));
  for (let row = 0; row < 2; row++) for (let i = 0; i < 15; i++) { const a = ((i + row * 0.5) / 15) * 6.283; block(i + row, ox + Math.cos(a) * 1.16, oy + 0.3 + row * 0.27, oz + Math.sin(a) * 1.16, 0.36, 0.28, 0.6, -a); }
  // The mouth faces the yard: two uprights and a lintel around the glow
  for (const s of [-1, 1]) for (let r = 0; r < 2; r++) block(r, ox + s * 0.52, oy + 0.72 + r * 0.24, oz + 1.18, 0.34, 0.27, 0.62);
  block(3, ox, oy + 1.2, oz + 1.18, 1.55, 0.24, 0.72); block(1, ox, oy + 0.52, oz + 1.34, 1.6, 0.2, 0.75);
  add(blocks, stone);
  const glow = new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 1.5, 0.22) }), black = new THREE.MeshStandardMaterial({ color: '#120b08', roughness: 1 });
  add(new THREE.BoxGeometry(0.72, 0.46, 0.3).translate(ox, oy + 0.75, oz + 1.12), black, false);
  const coals = add(new THREE.BoxGeometry(0.62, 0.13, 0.12).translate(ox, oy + 0.58, oz + 1.25), glow, false);
  const fire = new THREE.PointLight('#ff8a3c', 16, 7, 2); fire.position.set(ox, oy + 0.85, oz + 1.65); scene.add(fire);
  const puff = document.createElement('canvas'); puff.width = puff.height = 64;
  const pg = puff.getContext('2d'), gr = pg.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, '#ffff'); gr.addColorStop(0.5, '#fff6'); gr.addColorStop(1, '#fff0'); pg.fillStyle = gr; pg.fillRect(0, 0, 64, 64);
  const puffPic = new THREE.CanvasTexture(puff);
  const sprites = (n, opts) => Array.from({ length: n }, () => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffPic, transparent: true, depthWrite: false, ...opts })); scene.add(s); return s; });
  const smoke = sprites(high ? 16 : 9, { color: '#d9d4cc' }), flames = sprites(8, { color: new THREE.Color(4, 1.3, 0.25), blending: THREE.AdditiveBlending });

  // ---- Workbench, tools and bowls ----
  const wb = [], wy = height(BENCH.x, BENCH.z);
  for (const i of [-1, 0, 1]) wb.push(beam(V(BENCH.x - 0.85, wy + 0.8, BENCH.z + i * 0.28), V(BENCH.x + 0.85, wy + 0.8 + i * 0.01, BENCH.z + i * 0.28), 0.07, 0.27));
  for (const x of [-0.68, 0.68]) for (const z of [-0.3, 0.3]) wb.push(beam(V(BENCH.x + x * 1.05, wy - 0.05, BENCH.z + z * 1.15), V(BENCH.x + x, wy + 0.78, BENCH.z + z), 0.1));
  add(wb, pale);
  add([beam(V(BENCH.x - 0.5, wy + 0.87, BENCH.z - 0.1), V(BENCH.x - 0.05, wy + 0.87, BENCH.z + 0.1), 0.035), new THREE.LatheGeometry([[0, 0], [0.09, 0.01], [0.15, 0.09], [0.14, 0.1], [0.08, 0.03]].map((q) => new THREE.Vector2(...q)), 18).translate(BENCH.x + 0.45, wy + 0.84, BENCH.z)], mat(planks, '#c07a45', { side: THREE.DoubleSide }));
  add(new THREE.BoxGeometry(0.08, 0.07, 0.19).translate(BENCH.x - 0.5, wy + 0.88, BENCH.z - 0.1), new THREE.MeshStandardMaterial({ color: '#767b80', metalness: 0.9, roughness: 0.4 }));

  // ---- Barrels ----
  const staves = [], hoops = [];
  for (const b of BARRELS) {
    const y = height(b.x, b.z), g = new THREE.LatheGeometry([[0, 0.02], [0.31, 0.02], [0.38, 0.25], [0.41, 0.5], [0.38, 0.75], [0.32, 1], [0.29, 1], [0.29, 0.95], [0, 0.95]].map((q) => new THREE.Vector2(...q)), 22), u = g.attributes.uv, p = g.attributes.position;
    for (let i = 0; i < u.count; i++) u.setXY(i, p.getY(i) / 1.4, u.getX(i) * 2);
    staves.push(g.translate(b.x, y, b.z));
    for (const [h, r] of [[0.14, 0.355], [0.34, 0.403], [0.66, 0.403], [0.88, 0.36]]) hoops.push(new THREE.CylinderGeometry(r, r, 0.05, 22, 1, true).translate(b.x, y + h, b.z));
  }
  add(staves, mat(planks, '#7d7566')); add(hoops, new THREE.MeshStandardMaterial({ color: '#4b4a4a', metalness: 0.85, roughness: 0.5, side: THREE.DoubleSide }));

  // ---- Woven fence: rods passing in front of and behind each post ----
  const posts = along(FENCE, 0.62), weave = [];
  posts.forEach((p, i) => { p.y = height(p.x, p.z); p.top = 0.95 + noise(i, 61) * 0.22; const q = new THREE.CylinderGeometry(0.03, 0.04, p.top + 0.3, 6); weave.push(q.translate(p.x, p.y + p.top / 2 - 0.15, p.z)); });
  for (let r = 0; r < 9; r++) {
    const pts = posts.map((p, i) => { const s = ((i + r) % 2 ? 1 : -1) * 0.05; return V(p.x + Math.sin(p.turn) * s, p.y + 0.1 + r * 0.088 + (noise(i, r + 70) - 0.5) * 0.04, p.z + Math.cos(p.turn) * s); });
    weave.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), posts.length * 4, 0.02, 5));
  }
  add(weave.map((g) => { g.computeVertexNormals(); return g; }), new THREE.MeshStandardMaterial({ map: bark.map, normalMap: bark.normalMap, roughness: 0.95, color: '#c99a6c' }));

  // ---- Stones: walls and flagstones, drawn in four batches ----
  const stones = [[], [], [], []], m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  const put = (k, x, y, z, turn, sx2, sy, sz2, tilt = 0) => stones[k % 4].push(m4.compose(V(x, y, z), q.setFromEuler(e.set(tilt, turn, tilt * 0.6, 'YXZ')), V(sx2, sy, sz2)).clone());
  WALLS.forEach((line, n) => { for (let row = 0; row < 4; row++) along(line, 0.44).forEach((p, i) => {
    const j = noise(i + row * 50, n + 80), s = (row % 2) * 0.22;
    put(i + row, p.x + Math.cos(p.turn) * s, height(p.x, p.z) + 0.14 + row * 0.19, p.z - Math.sin(p.turn) * s + (j - 0.5) * 0.07, p.turn + (j - 0.5) * 0.25, 0.54, 0.21, (0.62 - row * 0.06), (j - 0.5) * 0.12);
  }); });
  // Flagstones keep a rough grid, with stretches worn away
  for (let i = 0; i < 230; i++) for (let j = -3; j <= 3; j++) {
    const z = -46 + i * 0.42, k = noise(i, j + 200), x = pathX(z) + j * 0.62 + (i % 2) * 0.3 + (k - 0.5) * 0.12;
    if (smooth(x / 2.3 + 9, z / 2.3) < 0.5 + Math.abs(j) * 0.035 || k < 0.12) continue;
    put(i + j + 30, x, height(x, z) + 0.035 + k * 0.012, z, (k - 0.5) * 0.35, 0.66 * (0.75 + k * 0.4), 0.16, 0.44, (k - 0.5) * 0.05);
  }
  slabs.forEach((g, k) => {
    const u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * 0.4 + k * 0.23, u.getY(i) * 0.4);
    const mesh = new THREE.InstancedMesh(g, mat(rock, '#ffffff', { roughness: 0.95 }), stones[k].length), c = new THREE.Color();
    // The scan is orange sandstone; a cool tint turns it into pale limestone.
    stones[k].forEach((m, i) => { mesh.setMatrixAt(i, m); const v = 0.62 + noise(i, k + 300) * 0.4; mesh.setColorAt(i, c.setRGB(v * 0.8, v * 1.08, v * 1.65)); });
    mesh.castShadow = mesh.receiveShadow = true;
    scene.add(mesh);
  });

  // ---- Meadow flowers, in drifts ----
  const petal = [], n = 6;
  for (let i = 0; i < n; i++) petal.push(new THREE.CircleGeometry(0.014, 5).scale(1, 0.6, 1).translate(0.016, 0, 0).rotateZ((i / n) * 6.283));
  const flower = mergeGeometries(petal).rotateX(-Math.PI / 2), blooms = [];
  for (let i = 0; i < 9000 && blooms.length < 1500; i++) {
    const x = (noise(i, 91) - 0.5) * 80, z = (noise(i, 92) - 0.5) * 80;
    if (smooth(x / 4 + 60, z / 4) < 0.66 || Math.abs(x - pathX(z)) < 3 || Math.hypot((x - 1.8) / 1.7, z - 5) < 5 || (Math.abs(x - hx) < 4 && Math.abs(z - hz) < 3.2)) continue;
    blooms.push([x, z, i]);
  }
  const field = new THREE.InstancedMesh(flower, new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.8 }), blooms.length), fc = new THREE.Color();
  blooms.forEach(([x, z, i], k) => { const s = 0.9 + noise(i, 93) * 0.9; field.setMatrixAt(k, m4.compose(V(x, height(x, z) + 0.2 + noise(i, 94) * 0.14, z), q.setFromEuler(e.set(noise(i, 95) * 0.8 - 0.2, noise(i, 96) * 6, 0)), V(s, s, s))); field.setColorAt(k, fc.set(['#ffffff', '#fff4c2', '#ffd84a'][Math.floor(noise(i, 97) * 3)])); });
  scene.add(field);

  return {
    update(t) {
      fire.intensity = 15 + Math.sin(t * 11) * 2.5 + Math.sin(t * 23.7) * 2;
      coals.material.color.setRGB(4.6 + Math.sin(t * 5) * 0.8, 1.3 + Math.sin(t * 7) * 0.25, 0.2);
      smoke.forEach((s, i) => { const a = (t * 0.16 + i / smoke.length) % 1; s.position.set(ox + a * a * 1.1 + Math.sin(i * 9 + t * 0.6) * 0.18 * a, oy + 2.05 + a * 3.2, oz + Math.cos(i * 5) * 0.2 * a); s.scale.setScalar(0.3 + a * 1.7); s.material.opacity = 0.32 * Math.min(1, a * 6) * (1 - a); s.material.rotation = i + a; });
      flames.forEach((s, i) => { const a = (t * 1.5 + i / flames.length) % 1; s.position.set(ox + Math.sin(i * 7.3) * 0.22, oy + 0.62 + a * 0.24, oz + 1.3); s.scale.set(0.16 * (1 - a) + 0.05, 0.3 * (1 - a) + 0.05, 1); s.material.opacity = 0.8 * (1 - a); });
    },
  };
}
