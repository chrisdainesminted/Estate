// The castle on the hill at the end of the trail. For now it is a view, not a place.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CASTLE, height, noise } from './world.js';

export function buildCastle(scene, stone) {
  const walls = [], roofs = [], dark = [], lit = [], flags = [], y0 = height(CASTLE.x, CASTLE.z) - 1.5;
  const box = (w, h, d, x, y, z) => { // pictures keep the same size on every wall
    const g = new THREE.BoxGeometry(w, h, d), u = g.attributes.uv, n = g.attributes.normal, p = g.attributes.position;
    for (let i = 0; i < u.count; i++) u.setXY(i, (Math.abs(n.getX(i)) > 0.5 ? p.getZ(i) : p.getX(i)) / 4, (Math.abs(n.getY(i)) > 0.5 ? p.getZ(i) : p.getY(i)) / 4);
    return g.translate(x, y + h / 2, z);
  };
  const tower = (x, z, r, h) => {
    const g = new THREE.CylinderGeometry(r, r * 1.12, h, 18, 1, true), u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * r * 1.6, u.getY(i) * h / 4);
    walls.push(g.translate(x, h / 2, z), new THREE.CylinderGeometry(r * 1.22, r, 1.1, 18).translate(x, h, z));
    for (let i = 0; i < 9; i++) { const a = (i / 9) * 6.283; walls.push(box(0.9, 1, 0.5, 0, 0, 0).translate(0, 0, r * 1.12).rotateY(a).translate(x, h + 0.5, z)); }
    roofs.push(new THREE.ConeGeometry(r * 1.08, r * 2.7, 18).translate(x, h + r * 1.35 + 0.6, z));
    const top = h + r * 2.7 + 0.5;
    dark.push(new THREE.CylinderGeometry(0.06, 0.06, 2.4, 5).translate(x, top + 1, z));
    flags.push(new THREE.PlaneGeometry(2.2, 1.1, 6, 1).translate(1.1, 0, 0).translate(x, top + 1.6, z));
    for (let k = 0; k < 3; k++) lit.push(box(0.45, 1.1, 0.2, 0, 0, 0).translate(0, h * (0.35 + k * 0.2), r * 1.09).rotateY((noise(k, x * 3) - 0.5) * 1.6).translate(x, 0, z));
  };
  const wall = (x0, x1, z, h) => { walls.push(box(x1 - x0, h, 1.6, (x0 + x1) / 2, 0, z)); for (let x = x0 + 0.7; x < x1; x += 1.6) walls.push(box(0.85, 0.9, 0.5, x, h, z + 0.6)); };
  wall(-13, -3.4, 8, 8.5); wall(3.4, 13, 8, 8.5);
  walls.push(box(6.8, 11.5, 4, 0, 0, 7.4), box(15, 16, 11, 0, 0, -4), box(1.6, 8.5, 20, -13, 0, -2), box(1.6, 8.5, 20, 13, 0, -2));
  for (let x = -7; x <= 7; x += 1.75) walls.push(box(0.95, 1, 0.5, x, 16, 1.4)); for (let x = -3; x <= 3; x += 1.5) walls.push(box(0.85, 0.9, 0.5, x, 11.5, 9.2));
  for (const [x, z, r, h] of [[-13, 8, 2.7, 13], [13, 8, 2.7, 13], [-7.5, 1, 2.3, 21], [7.5, 1, 2.3, 21], [0, -7, 3.4, 26], [-13, -12, 2.6, 13], [13, -12, 2.6, 13]]) tower(x, z, r, h);
  dark.push(box(3.4, 3.8, 0.4, 0, 0, 9.35), new THREE.CylinderGeometry(1.7, 1.7, 0.4, 20).rotateX(Math.PI / 2).translate(0, 3.8, 9.35));
  for (const x of [-5, -2, 2, 5]) lit.push(box(0.8, 2.2, 0.2, x, 10.5, 1.5));
  for (const x of [-2.5, 2.5]) flags.push(new THREE.PlaneGeometry(1.1, 4, 1, 1).translate(x, 8, 9.5));
  const add = (list, mat) => { const m = new THREE.Mesh(mergeGeometries(list.map((g) => (g.index ? g.toNonIndexed() : g))), mat); m.position.set(CASTLE.x, y0, CASTLE.z); scene.add(m); return m; };
  add(walls, new THREE.MeshStandardMaterial({ ...stone, color: '#b9c4d6' }));
  add(roofs, new THREE.MeshStandardMaterial({ color: '#33548f', roughness: 0.7, flatShading: true }));
  add(dark, new THREE.MeshStandardMaterial({ color: '#2a1e18', roughness: 0.9 }));
  add(lit, new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 1.35, 0.5) }));
  add(flags, new THREE.MeshStandardMaterial({ color: '#b3272b', side: THREE.DoubleSide, roughness: 0.9 }));
}
