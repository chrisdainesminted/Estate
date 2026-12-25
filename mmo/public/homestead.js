// The homestead: a cottage, market stall, lamps, a clay oven, a log pile, a woven
// fence, dry-stone walls and flagstones. Everything is made here from simple shapes.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { HOUSE, OVEN, LOGS, BENCH, BEAMS, STAIRS, BARRELS, STALL, LAMPS, FENCE, WALLS, along, height, noise, pathX, smooth } from './world.js';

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
    const m = new THREE.Mesh(Array.isArray(parts) ? mergeGeometries(parts.some((g) => !g.index) ? parts.map((g) => (g.index ? g.toNonIndexed() : g)) : parts) : parts, mat);
    m.castShadow = cast; m.receiveShadow = true;
    scene.add(m);
    return m;
  };
  const mat = (set, color, more) => new THREE.MeshStandardMaterial({ ...set, color, ...more });
  const oak = mat(planks, '#8d7c68'), pale = mat(planks, '#c9c4b0'), stone = mat(rock, '#a9b0ba');

  // ---- The cottage: stone footing, plaster and timber walls, a slate roof ----
  const { x: hx, z: hz, w, d } = HOUSE, y0 = height(hx, hz), fl = y0 + 0.5, wall = 2.55, X = w / 2 - 0.1, Z = d / 2 - 0.1, F = [], at = (x, y, z) => V(hx + x, fl + y, hz + z);
  const block3 = (a, b, k = 2) => { // a box between two corners, with even texture
    const g = new THREE.BoxGeometry(b.x - a.x, b.y - a.y, b.z - a.z), u = g.attributes.uv, n = g.attributes.normal, p = g.attributes.position;
    for (let i = 0; i < u.count; i++) u.setXY(i, (Math.abs(n.getX(i)) > 0.5 ? p.getZ(i) : p.getX(i)) / k, (Math.abs(n.getY(i)) > 0.5 ? p.getZ(i) : p.getY(i)) / k);
    return g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
  };
  const rise = 2.7, slope = (z) => wall + rise * (1 - Math.abs(z) / Z), plaster = new THREE.MeshStandardMaterial({ map: rock.map, normalMap: rock.normalMap, normalScale: new THREE.Vector2(0.35, 0.35), color: '#fffdf2', roughness: 0.95 });
  plaster.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', 'float lm = dot(texture2D(map, vMapUv).rgb, vec3(.33)); diffuseColor.rgb *= vec3(.80, .70, .52) * mix(.78, 1.12, smoothstep(.05, .4, lm));'); };
  const gable = new THREE.ExtrudeGeometry(new THREE.Shape([new THREE.Vector2(-Z, 0), new THREE.Vector2(Z, 0), new THREE.Vector2(0, rise)]), { depth: 2 * X - 0.12, bevelEnabled: false }).rotateY(Math.PI / 2).translate(hx - X + 0.06, fl + wall, hz);
  add([block3(at(-X + 0.06, 0, -Z + 0.06), at(X - 0.06, wall, Z - 0.06)).toNonIndexed(), gable], plaster);
  const foot = []; // big rough stones round the bottom
  for (const [x0, z0, x1, z1] of [[-w / 2, d / 2, w / 2, d / 2], [-w / 2, -d / 2, w / 2, -d / 2], [-w / 2, -d / 2, -w / 2, d / 2], [w / 2, -d / 2, w / 2, d / 2]]) {
    const n = Math.round(Math.hypot(x1 - x0, z1 - z0) / 0.55), side = x0 === x1;
    for (let r = 0; r < 3; r++) for (let i = 0; i < n; i++) { const t = (i + 0.5 + (r % 2) * 0.3 - 0.15) / n, j = noise(i + r * 20, n + x0 * 7 + z0 * 3); foot.push(slab((i + r) % 4).scale(0.62, 0.3, 0.34 + j * 0.1).rotateY(side ? Math.PI / 2 : 0).translate(hx + x0 + (x1 - x0) * t, fl - 0.62 + (r + 1) * 0.28, hz + z0 + (z1 - z0) * t)); }
  }
  add(foot, mat(rock, '#8d9bb3'));
  for (const z of [-Z, Z]) {
    for (const x of [-X, -X * 0.42, 0.06 * X, X * 0.5, X]) F.push(beam(at(x, -0.05, z), at(x, wall, z), 0.24));
    F.push(beam(at(-X - 0.15, wall, z), at(X + 0.15, wall, z), 0.26, 0.28), beam(at(-X, 0.08, z), at(X, 0.08, z), 0.22), beam(at(X * 0.06, 1.0, z), at(X, 1.0, z), 0.16));
    F.push(beam(at(-X * 0.97, 0.1, z), at(-X * 0.8, 1, z), 0.14), beam(at(X * 0.1, 0.1, z), at(X * 0.47, 1, z), 0.15), beam(at(X * 0.96, 0.1, z), at(X * 0.54, 1, z), 0.15));
  }
  for (const x of [-X, X]) {
    F.push(beam(at(x, -0.05, 0), at(x, wall + rise, 0), 0.22), beam(at(x, wall, -Z - 0.1), at(x, wall, Z + 0.1), 0.26, 0.28), beam(at(x, 0.08, -Z), at(x, 0.08, Z), 0.22), beam(at(x, 1.0, -Z), at(x, 1.0, Z), 0.16), beam(at(x, wall + 1.2, -Z * 0.55), at(x, wall + 1.2, Z * 0.55), 0.18));
    for (const s of [-1, 1]) F.push(beam(at(x, 0.1, s * 0.15), at(x, 1, s * Z * 0.9), 0.15), beam(at(x, wall + 0.1, s * Z * 0.75), at(x, wall + 1.15, s * 0.15), 0.15), beam(at(x + Math.sign(x) * 0.42, wall - 0.4, s * (Z + 0.5)), at(x + Math.sign(x) * 0.42, wall + rise + 0.2, 0), 0.14, 0.26));
  }
  // Roof slates, each its own shade
  const tiles = [], shades = [], tone = new THREE.Color();
  const roof = (cx, cy, cz, half, run, up, turn) => { // two slopes meeting at a ridge of length 2*half
    const long = Math.hypot(run, up), rows2 = Math.round(long / 0.3), cols = Math.round((half * 2) / 0.42), tilt = Math.atan2(up, run);
    for (const s of [-1, 1]) for (let r = 0; r < rows2; r++) for (let c = 0; c < cols; c++) {
      const j = noise(c + s * 40, r + half * 9), t = (r + 0.45) / rows2, g = new THREE.BoxGeometry(0.44, 0.055, 0.42 + j * 0.05);
      g.rotateX(0.09).rotateY((j - 0.5) * 0.05).rotateX(tilt).translate(-half + (c + 0.5 + (r % 2) * 0.5 - 0.25) * 0.42, -up * t + 0.05, run * t);
      if (s < 0) g.rotateY(Math.PI);
      tiles.push(g.rotateY(turn).translate(cx, cy, cz));
      tone.setHSL(0.6 + (j - 0.5) * 0.05, 0.34, 0.15 + noise(r, c * 3) * 0.1); for (let i = 0; i < 24; i++) shades.push(tone.r, tone.g, tone.b);
    }
  };
  const slope2 = rise / Z, over = Z + 0.55;
  roof(hx, fl + wall + rise + 0.16, hz, X + 0.45, over, over * slope2, 0);
  // Porch over the door
  const px = STAIRS.x, pz = hz + d / 2 + 0.55, py = fl + 3.05;
  roof(px, py, pz, 0.8, 1.25, 0.95, Math.PI / 2);
  for (const s of [-1, 1]) F.push(beam(V(px + s * 0.92, y0 - 0.1, pz + 0.6), V(px + s * 0.92, py - 0.72, pz + 0.6), 0.17), beam(V(px + s * 0.92, py - 0.76, pz - 0.7), V(px + s * 0.92, py - 0.76, pz + 0.74), 0.15), beam(V(px + s * 1.12, py - 0.84, pz + 0.72), V(px, py + 0.02, pz + 0.72), 0.13, 0.16));
  F.push(beam(V(px - 1, py - 0.74, pz + 0.68), V(px + 1, py - 0.74, pz + 0.68), 0.14), beam(at(-X - 0.5, wall + rise + 0.2, 0), at(X + 0.5, wall + rise + 0.2, 0), 0.2, 0.16));
  add(F, oak);
  add(new THREE.ShapeGeometry(new THREE.Shape([new THREE.Vector2(-1.05, -0.74), new THREE.Vector2(1.05, -0.74), new THREE.Vector2(0, 0.02)])).translate(px, py, pz + 0.66), new THREE.MeshStandardMaterial({ color: '#b59a6c', side: THREE.DoubleSide, roughness: 0.95 }));
  const slates = mergeGeometries(tiles); slates.setAttribute('color', new THREE.Float32BufferAttribute(shades, 3));
  add(slates, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, envMapIntensity: 0.5, normalMap: rock.normalMap, normalScale: new THREE.Vector2(0.4, 0.4) }));
  // Door, windows, flower boxes, chimney, steps
  const dx = px - hx, doorB = [], iron = [];
  for (let i = -2; i <= 2; i++) doorB.push(beam(at(dx + i * 0.21, 0.02, Z + 0.07), at(dx + i * 0.21, 1.98 - Math.abs(i) * 0.05, Z + 0.07), 0.2, 0.08));
  add(doorB.slice(), mat(planks, '#c08a5a'));
  for (const s of [-1, 1]) iron.push(block3(at(dx - 0.52, 0.5 + (s + 1) * 0.5, Z + 0.1), at(dx + 0.42, 0.57 + (s + 1) * 0.5, Z + 0.13)));
  iron.push(new THREE.TorusGeometry(0.06, 0.013, 6, 14).translate(hx + dx + 0.34, fl + 1, hz + Z + 0.14));
  const frame = [beam(at(dx - 0.6, 0, Z + 0.06), at(dx - 0.6, 2.05, Z + 0.06), 0.16), beam(at(dx + 0.6, 0, Z + 0.06), at(dx + 0.6, 2.05, Z + 0.06), 0.16), beam(at(dx - 0.7, 2.1, Z + 0.06), at(dx + 0.7, 2.1, Z + 0.06), 0.18)];
  const panes = [], leads = [], box = [], petals = [], leaves = [];
  const window2 = (x, y, z, turn) => {
    const put2 = (g) => g.rotateY(turn).translate(hx + x, fl + y, hz + z);
    panes.push(put2(new THREE.PlaneGeometry(0.86, 0.92).translate(0, 0, 0.03)));
    for (const s of [-1, 1]) { frame.push(put2(beam(V(s * 0.47, -0.55, 0.05), V(s * 0.47, 0.55, 0.05), 0.11)), put2(beam(V(-0.55, s * 0.5, 0.05), V(0.55, s * 0.5, 0.05), 0.11))); doorB.push(put2(beam(V(s * 0.74, -0.5, 0.06), V(s * 0.74, 0.5, 0.06), 0.36, 0.05))); }
    for (let i = -3; i <= 3; i++) for (const s of [-1, 1]) leads.push(put2(new THREE.BoxGeometry(0.018, 1.02 - Math.abs(i) * 0.2, 0.02).rotateZ(s * 0.72).translate(i * 0.2, 0, 0.045)));
    box.push(put2(block3(V(-0.56, -0.86, 0.08), V(0.56, -0.62, 0.34))));
    for (let i = 0; i < 26; i++) { const a = noise(i, x * 9), b = noise(i, 7 + z); (i % 2 ? petals : leaves).push(put2(new THREE.IcosahedronGeometry(i % 2 ? 0.05 : 0.085, 0).translate((a - 0.5) * 1.04, -0.58 + b * 0.13 + (i % 2) * 0.05, 0.1 + noise(i, 3) * 0.24))); }
  };
  window2(-X * 0.71 - 0.02 + 0.0, 1.55, Z + 0.04, 0); window2(X * 0.76, 1.65, Z + 0.04, 0); window2(-X - 0.04, 1.65, Z * 0.5, -Math.PI / 2); window2(X + 0.04, 1.65, -Z * 0.5, Math.PI / 2);
  add(frame, oak); add(doorB.slice(5), mat(planks, '#5f8fae')); add(box, pale); add(iron, new THREE.MeshStandardMaterial({ color: '#3a3b40', metalness: 0.7, roughness: 0.5 }));
  add(leads, new THREE.MeshStandardMaterial({ color: '#2e2a26' }), false); add(panes, new THREE.MeshBasicMaterial({ color: new THREE.Color(1.5, 0.95, 0.38) }), false);
  add(petals, new THREE.MeshStandardMaterial({ color: '#e0455f', roughness: 0.8 })); add(leaves, new THREE.MeshStandardMaterial({ color: '#4c8a34', roughness: 0.9 }));
  const cx = hx + X * 0.62, cz = hz - Z * 0.35, ct = fl + wall + rise + 0.95, chim = [];
  for (let r = 0; r < 12; r++) for (let i = 0; i < 4; i++) chim.push(slab((r + i) % 4).scale(0.62, 0.3, 0.42).translate(((r % 2) - 0.5) * 0.12, 0, 0.3).rotateY((i * Math.PI) / 2).translate(cx, ct - 3.1 + r * 0.27, cz));
  chim.push(slab(1).scale(1.35, 0.2, 1.35).translate(cx, ct + 0.2, cz)); add(chim, mat(rock, '#8d9bb3'));
  const st = []; for (let i = 0; i < 3; i++) for (const s of [-1, 0, 1]) st.push(slab(i + s + 1).scale(0.72, 0.3, 0.62).translate(px + s * 0.56, fl - 0.04 - i * 0.2, hz + d / 2 + 0.24 + i * 0.36));
  add(st, mat(rock, '#9aa7bd'));

  // ---- Market stall with a striped awning ----
  const S = STALL, sy = height(S.x, S.z), sp = [], cloths = [[], []], goods = { '#c8402f': [], '#e0a23a': [], '#7fa83c': [], '#c98d52': [] };
  for (const x of [-1, 1]) for (const z of [-1, 1]) sp.push(beam(V(S.x + x * 1.3, sy - 0.2, S.z + z * 0.55), V(S.x + x * 1.3, sy + (z > 0 ? 2.15 : 2.6), S.z + z * 0.55), 0.12));
  sp.push(beam(V(S.x - 1.4, sy + 0.86, S.z + 0.38), V(S.x + 1.4, sy + 0.86, S.z + 0.38), 0.1, 0.62), beam(V(S.x - 1.3, sy + 2.15, S.z + 0.55), V(S.x + 1.3, sy + 2.15, S.z + 0.55), 0.1), beam(V(S.x - 1.3, sy + 2.6, S.z - 0.55), V(S.x + 1.3, sy + 2.6, S.z - 0.55), 0.1));
  for (let i = 0; i < 9; i++) sp.push(beam(V(S.x - 1.24 + i * 0.31, sy + 0.05, S.z + 0.6), V(S.x - 1.24 + i * 0.31, sy + 0.82, S.z + 0.6), 0.29, 0.05));
  for (let i = 0; i < 10; i++) { const x = S.x - 1.5 + (i + 0.5) * 0.3; cloths[i % 2].push(new THREE.BoxGeometry(0.3, 0.03, 1.72).rotateX(0.36).translate(x, sy + 2.42, S.z + 0.06), new THREE.CylinderGeometry(0.15, 0.15, 0.03, 12, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateY(-Math.PI / 2).translate(x, sy + 2.12, S.z + 0.87)); }
  Object.values(goods).forEach((list, n) => { const x = S.x - 1.02 + n * 0.68; sp.push(block3(V(x - 0.28, sy + 0.91, S.z + 0.12), V(x + 0.28, sy + 1.0, S.z + 0.62))); for (let i = 0; i < 16; i++) list.push(new THREE.SphereGeometry(0.075, 10, 7).scale(1, n === 3 ? 0.7 : 0.95, n === 3 ? 1.5 : 1).translate(x + ((i % 4) - 1.5) * 0.13, sy + 1.06 + (i > 11 ? 0.09 : 0), S.z + 0.2 + (Math.floor(i / 4) % 3) * 0.15)); });
  add(sp, pale); cloths.forEach((c, i) => add(c, new THREE.MeshStandardMaterial({ color: i ? '#efe6cf' : '#b5322e', roughness: 0.9 }))); for (const [c, list] of Object.entries(goods)) add(list, new THREE.MeshStandardMaterial({ color: c, roughness: 0.6 }));

  // ---- Lamp posts ----
  const lp = [], cage = [], flame = [];
  for (const l of LAMPS) { const y = height(l.x, l.z); lp.push(beam(V(l.x, y - 0.2, l.z), V(l.x, y + 2.7, l.z), 0.15), beam(V(l.x - 0.1, y + 2.55, l.z), V(l.x + 0.62, y + 2.55, l.z), 0.1), beam(V(l.x, y + 2.05, l.z), V(l.x + 0.42, y + 2.5, l.z), 0.08)); cage.push(new THREE.ConeGeometry(0.17, 0.14, 6).translate(l.x + 0.52, y + 2.36, l.z), new THREE.CylinderGeometry(0.12, 0.1, 0.03, 6).translate(l.x + 0.52, y + 2.01, l.z)); for (let i = 0; i < 6; i++) cage.push(new THREE.BoxGeometry(0.016, 0.28, 0.016).translate(l.x + 0.52 + Math.cos(i * 1.047) * 0.11, y + 2.15, l.z + Math.sin(i * 1.047) * 0.11)); flame.push(new THREE.OctahedronGeometry(0.075, 1).scale(1, 1.4, 1).translate(l.x + 0.52, y + 2.15, l.z)); }
  add(lp, oak); add(cage.map((g) => g.toNonIndexed()), new THREE.MeshStandardMaterial({ color: '#3a3b40', metalness: 0.6, roughness: 0.5 })); add(flame, new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 1.9, 0.6) }), false);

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
    stones[k].forEach((m, i) => { mesh.setMatrixAt(i, m); const v = 0.55 + noise(i, k + 300) * 0.35; mesh.setColorAt(i, c.setRGB(v * 0.8, v * 1.08, v * 1.65)); });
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
