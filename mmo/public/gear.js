// Turns the four plain people into a knight, a ranger, a fighter and a mage.
// Fitted pieces (plate, boots, gloves) are copies of the body's own surface,
// puffed out a little and trimmed by a mask, so they bend with the person.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), f = (n) => n.toFixed(4);
const GOLD = '#e2a93c', STEEL = '#a9b7c9', LEATHER = '#6b4326';
const KITS = [
  { plate: STEEL, metal: 0.62, trim: GOLD, cloth: '#29447f', boots: STEEL, gloves: STEEL, pads: 3, cape: '#29447f', skirt: 0.36, sword: true },
  { plate: '#5c4526', metal: 0, trim: '#a4b04e', cloth: '#48652f', boots: LEATHER, gloves: LEATHER, pads: 1, skirt: 0.3, bow: true },
  { plate: '#8e5a35', metal: 0.62, trim: '#e8c56a', cloth: '#8a2a25', boots: '#7b5234', gloves: '#7b5234', pads: 3, skirt: 0.36, shield: true },
  { trim: GOLD, cloth: '#4c3378', gloves: '#3a2560', pads: 0, skirt: 0.84, robe: true, hat: true, staff: true },
];

function fitted(color, trim, metal, mask, edge = 0.014) {
  const m = new THREE.MeshStandardMaterial({ color, metalness: metal, roughness: metal ? 0.42 : 0.85, side: THREE.DoubleSide });
  const t = new THREE.Color(trim);
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRest;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
        varying vec3 vRest;
        float rnd(vec3 p){ return fract(sin(dot(p, vec3(12.9, 78.2, 37.7))) * 43758.5); }
        float dab(vec3 p){ vec3 i = floor(p), u = fract(p); u = u * u * (3. - 2. * u);
          return mix(mix(mix(rnd(i), rnd(i + vec3(1,0,0)), u.x), mix(rnd(i + vec3(0,1,0)), rnd(i + vec3(1,1,0)), u.x), u.y), mix(mix(rnd(i + vec3(0,0,1)), rnd(i + vec3(1,0,1)), u.x), mix(rnd(i + vec3(0,1,1)), rnd(i + vec3(1,1,1)), u.x), u.y), u.z); }`)
      .replace('#include <color_fragment>', `vec3 p = vRest; float a = abs(p.x); float d = ${mask};
        if (d < 0.) discard;
        float rim = 1. - smoothstep(${f(edge * 0.8)}, ${f(edge)}, d);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(${t.toArray().map(f)}), rim) * (.72 + .5 * dab(p * vec3(26., 9., 26.))) * (1. - .45 * smoothstep(${f(edge * 1.7)}, ${f(edge)}, d) * (1. - rim));`)
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = max(metalnessFactor, rim * .55); roughnessFactor = mix(roughnessFactor, .4, rim);');
  };
  m.customProgramCacheKey = () => mask + trim + edge;
  return m;
}

function shell(src, inside, puff, material) {
  const g = src.geometry, P = g.attributes.position, N = g.attributes.normal, I = g.index.array, idx = [];
  const keep = Uint8Array.from({ length: P.count }, (_, i) => inside(P.getX(i), P.getY(i), P.getZ(i)));
  for (let i = 0; i < I.length; i += 3) if (keep[I[i]] || keep[I[i + 1]] || keep[I[i + 2]]) idx.push(I[i], I[i + 1], I[i + 2]);
  if (!idx.length) return;
  const map = new Map(), list = [];
  const index = idx.map((i) => { if (!map.has(i)) { map.set(i, list.length); list.push(i); } return map.get(i); });
  const out = new THREE.BufferGeometry(), pos = [];
  for (const i of list) { const k = typeof puff === 'function' ? puff(P.getX(i), P.getY(i), P.getZ(i)) : puff; pos.push(P.getX(i) + N.getX(i) * k, P.getY(i) + N.getY(i) * k, P.getZ(i) + N.getZ(i) * k); }
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  for (const n of ['normal', 'skinIndex', 'skinWeight']) {
    const a = g.attributes[n], arr = new a.array.constructor(list.length * a.itemSize);
    list.forEach((i, k) => { for (let c = 0; c < a.itemSize; c++) arr[k * a.itemSize + c] = a.array[i * a.itemSize + c]; });
    out.setAttribute(n, new THREE.BufferAttribute(arr, a.itemSize, a.normalized));
  }
  out.setIndex(index);
  const m = new THREE.SkinnedMesh(out, material);
  m.bind(src.skeleton, src.bindMatrix);
  m.frustumCulled = false; m.receiveShadow = true;
  src.parent.add(m);
}

export function dress(scene, look) {
  const kit = KITS[look], bone = {}, part = {};
  scene.updateMatrixWorld(true);
  scene.traverse((o) => { if (o.isBone) bone[o.name] = o; if (o.isMesh) part[o.material.name] = o; });
  const at = (n) => bone[n].getWorldPosition(V(0, 0, 0));
  const { clothes, skin } = part, C = clothes.geometry.attributes.position;
  // How wide and deep the body is at some height, arms left out.
  const girth = (y) => { let x = 0.12, front = 0.05, back = -0.05; for (let i = 0; i < C.count; i++) if (Math.abs(C.getY(i) - y) < 0.025 && Math.abs(C.getX(i)) < 0.23) { x = Math.max(x, Math.abs(C.getX(i))); front = Math.max(front, C.getZ(i)); back = Math.min(back, C.getZ(i)); } return { x, front, back }; };
  const shoulder = at('upperarm01_L'), elbow = at('lowerarm01_L'), wrist = at('wrist_L'), knee = at('lowerleg01_L'), neck = at('neck01'), hip = at('upperleg01_L'), chest = at('spine01');
  const fore = wrist.clone().sub(elbow), len = fore.length(), dir = fore.clone().normalize();
  const along = (x, y, z) => ((Math.abs(x) - elbow.x) * dir.x + (y - elbow.y) * dir.y + (z - elbow.z) * dir.z) / len;
  const u = `(dot(vec3(a, p.yz) - vec3(${f(elbow.x)}, ${f(elbow.y)}, ${f(elbow.z)}), vec3(${f(dir.x)}, ${f(dir.y)}, ${f(dir.z)})) / ${f(len)})`;
  const belt = hip.y + 0.13, waist = girth(belt);

  // Heroic proportions: a bigger head, hands and feet read better from afar.
  bone.head.scale.setScalar(1.1);
  for (const s of 'LR') { bone[`wrist_${s}`].scale.setScalar(1.16); bone[`foot_${s}`].scale.setScalar(1.13); }

  if (kit.plate) {
    const mask = `min(min(p.y - ${f(belt + 0.03)} - a * .12, ${f(shoulder.x + 0.012)} - a), length(vec2(p.x, p.y - ${f(neck.y + 0.045)})) - .1)`;
    shell(clothes, (x, y) => y > belt - 0.02 && Math.abs(x) < shoulder.x + 0.05, 0.016, fitted(kit.plate, kit.trim, kit.metal, mask));
  }
  if (kit.boots) shell(clothes, (x, y) => y < knee.y + 0.05, 0.014, fitted(kit.boots, kit.trim, kit.metal ?? 0, `min(${f(knee.y - 0.04)} + p.z * .5 - p.y, p.y - .05)`));
  const hand = (x, y, z) => { const k = along(x, y, z); return Math.abs(x) > elbow.x * 0.8 && k > 0.2; };
  if (!kit.robe) for (const src of [clothes, skin]) shell(src, hand, 0.013, fitted(kit.gloves, kit.trim, kit.metal ?? 0, `min(${u} - .34, 1.04 - ${u}) * ${f(len)}`));
  shell(skin, (x, y, z) => Math.abs(x) > elbow.x && along(x, y, z) > 0.8, 0.0035, fitted(kit.gloves, kit.gloves, 0, `(${u} - .9) * ${f(len)}`));
  if (kit.robe) for (const src of [clothes, skin]) shell(src, (x, y, z) => Math.abs(x) > shoulder.x * 0.9 && y > wrist.y - 0.1 && y < shoulder.y + 0.1 && along(x, y, z) < 1.1, (x, y, z) => 0.012 + Math.max(0, along(x, y, z) + 0.2) ** 2 * 0.045, fitted(kit.cloth, kit.trim, 0, `min((1. - ${u}) * ${f(len)}, min(a - ${f(shoulder.x * 0.98)}, ${u} + 1.6) * 20.)`, 0.02));

  // Pieces fixed to one bone. Everything is placed in the standing pose.
  const mats = {}, piles = new Map();
  const mat = (c, metal = 0) => (mats[c + metal] ??= new THREE.MeshStandardMaterial({ color: c, metalness: metal, roughness: metal ? 0.4 : 0.8, side: THREE.DoubleSide }));
  const fix = (b, g, m) => { const k = `${b}|${m.uuid}`; if (!piles.has(k)) piles.set(k, { b, m, list: [] }); const o = at(b); piles.get(k).list.push((g.index ? g.toNonIndexed() : g).translate(-o.x, -o.y, -o.z)); };
  const point = (g, d) => g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.clone().normalize()));
  const gold = mat(kit.trim, 0.6);
  for (const s of [1, -1]) for (let i = 0; i < kit.pads; i++) { // layered shoulder plates
    const r = 0.118 - i * 0.012, side = s > 0 ? 'L' : 'R', d = V(s * (0.42 + i * 0.42), 0.9 - i * 0.12, 0), o = V(s * (shoulder.x - 0.012 + i * 0.024), shoulder.y - 0.018 - i * 0.05, shoulder.z);
    fix(`shoulder01_${side}`, point(new THREE.SphereGeometry(r, 18, 6, 0, 6.2832, 0, 1.25).scale(1, 0.86, 1.06), d).translate(o.x, o.y, o.z), mat(kit.plate, kit.metal));
    fix(`shoulder01_${side}`, point(new THREE.TorusGeometry(r * 0.95, 0.0085, 6, 22).rotateX(Math.PI / 2).scale(1, 1, 1.06).translate(0, r * 0.86 * Math.cos(1.25), 0), d).translate(o.x, o.y, o.z), gold);
  }
  fix('root', new THREE.BoxGeometry(0.07, 0.06, 0.02).translate(0, belt, waist.front + 0.035), gold);
  const back = girth(chest.y).back - 0.035;
  if (kit.sword) {
    const lean = (g) => g.rotateX(0.42).translate(waist.x + 0.055, belt - 0.02, 0);
    fix('root', lean(new THREE.BoxGeometry(0.025, 0.66, 0.06).translate(0, -0.32, 0)), mat('#4a2c1c'));
    fix('root', lean(mergeGeometries([new THREE.BoxGeometry(0.035, 0.03, 0.2).translate(0, 0.025, 0), new THREE.BoxGeometry(0.03, 0.06, 0.065).translate(0, -0.64, 0), new THREE.SphereGeometry(0.026, 10, 8).translate(0, 0.2, 0)])), gold);
    fix('root', lean(new THREE.CylinderGeometry(0.015, 0.017, 0.15, 8).translate(0, 0.11, 0)), mat('#2d2430'));
  }
  if (kit.bow) {
    const q = (g) => g.rotateZ(-0.5).translate(0.02, chest.y - 0.05, back - 0.04);
    fix('spine02', q(new THREE.CylinderGeometry(0.055, 0.042, 0.44, 12, 1, true)), mat(LEATHER)); fix('spine02', q(new THREE.CylinderGeometry(0.058, 0.058, 0.03, 12, 1, true).translate(0, 0.2, 0)), gold);
    for (let i = 0; i < 6; i++) { const x = Math.cos(i * 1.05) * 0.028, z = Math.sin(i * 1.05) * 0.028; fix('spine02', q(new THREE.BoxGeometry(0.026, 0.09, 0.004).rotateY(i).translate(x, 0.32 + (i % 2) * 0.02, z)), mat(i % 2 ? '#e9e2cc' : '#b8402f')); }
    fix('spine02', new THREE.TorusGeometry(0.52, 0.013, 6, 24, 2.1).rotateZ(-1.05).scale(0.62, 1, 1).rotateZ(0.55).translate(-0.2, chest.y - 0.22, back - 0.1), mat('#8a5228'));
  }
  if (kit.shield) {
    const p = (g) => g.rotateX(-Math.PI / 2).translate(0, chest.y - 0.14, back - 0.05);
    fix('spine02', p(new THREE.SphereGeometry(0.55, 28, 5, 0, 6.2832, 0, 0.52).translate(0, -0.48, 0)), mat(kit.cloth));
    fix('spine02', p(new THREE.TorusGeometry(0.272, 0.02, 8, 30).rotateX(Math.PI / 2)), gold);
    fix('spine02', p(new THREE.SphereGeometry(0.07, 14, 6, 0, 6.2832, 0, 1.57).translate(0, 0.055, 0)), gold);
    for (const a of [0, Math.PI / 2]) fix('spine02', p(new THREE.BoxGeometry(0.5, 0.02, 0.045).translate(0, 0.05, 0).rotateY(a)), gold);
  }
  if (kit.staff) {
    const p = (g) => g.rotateZ(0.42).translate(0, chest.y - 0.14, back - 0.06);
    fix('spine02', p(new THREE.CylinderGeometry(0.017, 0.014, 1.5, 8)), mat('#6a4427')); fix('spine02', p(new THREE.TorusGeometry(0.075, 0.013, 6, 18, 4.9).rotateZ(-0.9).translate(0, 0.83, 0)), gold);
    fix('spine02', p(new THREE.OctahedronGeometry(0.05).scale(1, 1.35, 1).translate(0, 0.83, 0)), new THREE.MeshStandardMaterial({ color: '#7fe3ff', emissive: '#2fb4ff', emissiveIntensity: 2.2, roughness: 0.2 }));
  }
  if (kit.hat) {
    const H = skin.geometry; H.computeBoundingBox(); const top = H.boundingBox.max.y - 0.085, z = at('head').z + 0.012;
    const cone = new THREE.CylinderGeometry(0.006, 0.112, 0.36, 20, 8, true), P = cone.attributes.position;
    for (let i = 0; i < P.count; i++) { const t = (P.getY(i) + 0.18) / 0.36; P.setZ(i, P.getZ(i) * 1.15 - t * t * 0.13); P.setX(i, P.getX(i) + t * t * 0.05); P.setY(i, P.getY(i) - t * t * t * 0.05); }
    cone.computeVertexNormals();
    fix('head', cone.translate(0, top + 0.18, z), mat(kit.cloth));
    fix('head', new THREE.LatheGeometry([[0.1, 0], [0.16, -0.004], [0.225, 0.012], [0.23, 0.02], [0.16, 0.008], [0.1, 0.02]].map((q) => new THREE.Vector2(...q)), 28).scale(1, 1, 1.1).translate(0, top, z), mat(kit.cloth));
    fix('head', new THREE.CylinderGeometry(0.109, 0.116, 0.036, 22, 1, true).scale(1, 1, 1.15).translate(0, top + 0.026, z), gold);
  }
  for (const { b, m, list } of piles.values()) { const mesh = new THREE.Mesh(mergeGeometries(list.map((g) => { g.deleteAttribute('uv'); return g; })), m); mesh.castShadow = mesh.receiveShadow = true; bone[b].add(mesh); }

  // Cloth that moves: a skirt or robe round the hips, and a cape.
  const cloth = (name, b, cols, rows, o, info) => {
    const g = new THREE.PlaneGeometry(1, 1, cols, rows), n = (cols + 1) * (rows + 1), col = new Float32Array(n * 3), c = new THREE.Color(), hem = new THREE.Color(kit.trim);
    for (let i = 0; i < n; i++) { const r = Math.floor(i / (cols + 1)), k = i % (cols + 1); c.set(kit.cloth).multiplyScalar(1.15 - (r / rows) * 0.45 + ((k % cols) % 2) * 0.22); if (r >= rows - 1) c.copy(hem); col.set(c.toArray(), i * 3); }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: THREE.DoubleSide }));
    m.name = name; m.position.copy(o).sub(at(b)); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.userData = { cols, rows, ...info };
    bone[b].add(m);
  };
  cloth('skirt', 'root', 28, 9, V(0, belt + 0.015, 0), { long: kit.skirt, x: waist.x + 0.018, front: waist.front + 0.018, back: -waist.back + (kit.robe ? 0.04 : 0.032) });
  if (kit.cape) cloth('cape', 'spine01', 12, 12, V(0, shoulder.y + 0.045, girth(shoulder.y - 0.05).back - 0.03), { long: shoulder.y - 0.3 });
}

// Moves one person's cloth. hips: each leg's forward angle, in degrees.
export function drape(mesh, { hips, go, fast, age }) {
  const { cols, rows, long } = mesh.userData, u = mesh.userData, P = mesh.geometry.attributes.position, rad = Math.PI / 180;
  for (let r = 0, i = 0; r <= rows; r++) for (let c = 0; c <= cols; c++, i++) {
    // The last two rows are the gold hem, the one before it ends the plain cloth.
    const t = r === rows ? 1 : r === rows - 1 ? 1 - 0.028 / long : (r / (rows - 2)) * (1 - 0.03 / long), s = c / cols;
    if (mesh.name === 'cape') {
      const w = (0.19 + 0.13 * t) * (s - 0.5) * 2, fold = Math.cos(s * 6.283 * 3.5) * 0.02 * t, wind = Math.sin(age * (2.2 + fast * 5) - t * 4 + s * 2) * (0.012 + go * 0.025 + fast * 0.05) * t;
      const a = (0.1 + go * 0.12 + fast * 0.62) * (0.4 + 0.6 * t);
      P.setXYZ(i, w, -long * t * Math.cos(a), -long * t * Math.sin(a) + fold + wind + (1 - t) * (s - 0.5) ** 2 * 0.42);
    } else {
      const a = s * 6.2832 + Math.PI, sx = Math.sin(a), sz = Math.cos(a), flare = 1 + t * (long > 0.6 ? 0.62 : 0.3) + Math.cos(a * 9) * 0.035 * t;
      const x = sx * u.x * flare, k = Math.max(0, Math.min(1, x / 0.2 + 0.5)), L = Math.sin(hips[0] * rad), R = Math.sin(hips[1] * rad);
      const leg = R + (L - R) * k, push = sz > 0 ? Math.max(leg, 0) * Math.min(1, sz * 2) : Math.min(leg - fast * 0.35, 0) * Math.min(1, -sz * 2);
      P.setXYZ(i, x, -long * t * (1 - Math.abs(push) * 0.28), sz * (sz > 0 ? u.front : u.back) * flare + push * long * t * 0.98 + Math.sin(age * 1.7 + a * 2) * 0.006 * t);
    }
  }
  P.needsUpdate = true;
  mesh.geometry.computeVertexNormals();
  if (mesh.name === 'skirt') { // join the seam at the back
    const N = mesh.geometry.attributes.normal;
    for (let r = 0; r <= rows; r++) { const i = r * (cols + 1), j = i + cols, x = N.getX(i) + N.getX(j), y = N.getY(i) + N.getY(j), z = N.getZ(i) + N.getZ(j), n = Math.hypot(x, y, z) || 1; N.setXYZ(i, x / n, y / n, z / n); N.setXYZ(j, x / n, y / n, z / n); }
  }
}
