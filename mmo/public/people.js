// Loads the four people and makes them stand, walk and run. The movement comes
// from joint angles measured in human gait studies, keyed over one stride.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { WALK, RUN } from './world.js';
import { dress, drape } from './gear.js';

const loader = new GLTFLoader();
// Plain <img> loading: some sandboxes block the default way of reading embedded pictures.
loader.register((parser) => { parser.textureLoader = new THREE.TextureLoader(parser.options.manager); return { name: 'plain-images' }; });
const models = [];
export function loadPerson(look, onProgress) {
  return (models[look] ??= loader.loadAsync(`./assets/person${look}.glb`, onProgress).then((g) => {
    g.scene.traverse((o) => {
      if (!o.isMesh) return;
      o.castShadow = o.receiveShadow = true;
      o.frustumCulled = false;
      const m = o.material;
      if (m.map) m.map.anisotropy = 8;
      if (m.alphaTest) { m.alphaToCoverage = true; o.castShadow = m.name === 'hair'; }
      if (m.name === 'skin') { m.roughness = 0.58; m.envMapIntensity = 0.8; m.color.set('#e6d2c4'); }
      if (m.name === 'brows' || m.name === 'lashes') { m.transparent = true; m.depthWrite = false; m.alphaTest = 0.02; m.alphaToCoverage = false; }
      if (m.name === 'hair') m.envMapIntensity = 0.7;
    });
    dress(g.scene, look);
    return g.scene;
  }));
}

// [moment in the stride 0-1, degrees], for the leg that lands at 0.
const keys = (list) => (t) => {
  t -= Math.floor(t);
  const n = list.length;
  let i = 0;
  while (i < n && list[i][0] <= t) i++;
  const at = (k) => { const w = Math.floor(k / n), [a, v] = list[k - w * n]; return [a + w, v]; };
  const [[a0, p0], [a1, p1], [a2, p2], [a3, p3]] = [at(i - 2), at(i - 1), at(i), at(i + 1)];
  const u = (t - a1) / (a2 - a1), h = a2 - a1, m1 = ((p2 - p0) / (a2 - a0)) * h, m2 = ((p3 - p1) / (a3 - a1)) * h;
  return (2 * u ** 3 - 3 * u * u + 1) * p1 + (u ** 3 - 2 * u * u + u) * m1 + (3 * u * u - 2 * u ** 3) * p2 + (u ** 3 - u * u) * m2;
};
const walk = {
  hip: keys([[0, 27], [0.12, 23], [0.3, 5], [0.5, -11], [0.6, -5], [0.75, 21], [0.87, 30]]),
  knee: keys([[0, 5], [0.14, 17], [0.4, 6], [0.5, 10], [0.62, 40], [0.73, 60], [0.87, 28], [0.96, 5]]),
  foot: keys([[0, 1], [0.08, -5], [0.4, 10], [0.5, 4], [0.62, -18], [0.75, -2], [0.87, 2]]),
};
const run = {
  hip: keys([[0, 34], [0.15, 25], [0.36, -8], [0.48, -10], [0.7, 32], [0.85, 48]]),
  knee: keys([[0, 20], [0.15, 42], [0.36, 18], [0.5, 42], [0.68, 102], [0.84, 72], [0.95, 26]]),
  foot: keys([[0, 5], [0.15, 20], [0.36, -20], [0.5, -12], [0.7, 0], [0.9, 5]]),
};
const STRIDE = [1.42, 2.7]; // metres covered by one full stride

const X = new THREE.Vector3(1, 0, 0);
const q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), e1 = new THREE.Euler();
const rad = Math.PI / 180, mix = (a, b, t) => a + (b - a) * t;

export class Person {
  constructor(model) {
    this.body = clone(model);
    this.object = new THREE.Group();
    this.object.add(this.body);
    this.b = {};
    this.cloth = [];
    this.body.traverse((o) => { if (o.isBone) this.b[o.name] = o; if (o.userData.rows) { o.geometry = o.geometry.clone(); this.cloth.push(o); } });
    this.stride = Math.random(); this.age = Math.random() * 20; this.go = 0; this.fast = 0;
    const b = this.b, dir = (c) => c.position.clone();
    this.rootY = b.root.position.y;
    this.thigh = -(b.upperleg02_L.position.y + b.lowerleg01_L.position.y);
    this.shin = -(b.lowerleg02_L.position.y + b.foot_L.position.y);
    // People are modelled with their arms out; bring them down to their sides.
    this.down = {};
    for (const [s, k] of [['L', 1], ['R', -1]]) {
      const arm = dir(b[`upperarm02_${s}`]).add(b[`lowerarm01_${s}`].position).normalize();
      this.down[s] = new THREE.Quaternion().setFromUnitVectors(arm, new THREE.Vector3(0.13 * k, -1, -0.02).normalize());
      // Hands hang with the palms inward and the fingers a little closed.
      b[`lowerarm02_${s}`].quaternion.setFromAxisAngle(dir(b[`lowerarm02_${s}`]).add(b[`wrist_${s}`].position).normalize(), 1.15 * k);
      const curl = this.down[s].clone().invert().multiply(q1.setFromAxisAngle(X, -0.34)).multiply(this.down[s]);
      for (let f = 2; f <= 5; f++) for (let j = 1; j <= 3; j++) b[`finger${f}-${j}_${s}`]?.quaternion.copy(curl);
    }
  }

  // speed in metres a second, along the ground
  update(dt, speed) {
    const b = this.b, k = 1 - Math.exp(-dt * 9);
    this.age += dt;
    this.go = mix(this.go, Math.min(1, speed / WALK), k);
    this.fast = mix(this.fast, Math.max(0, Math.min(1, (speed - WALK - 0.4) / (RUN - WALK - 0.4))), k);
    const g = this.go, r = this.fast;
    this.stride = (this.stride + (dt * speed) / mix(...STRIDE, r)) % 1;
    const still = 1 - g, breath = Math.sin(this.age * 1.5), sway = Math.sin(this.age * 0.55) * still;

    const reach = [], hips = [];
    for (const [s, off] of [['L', 0], ['R', 0.5]]) {
      const t = this.stride + off, side = s === 'L' ? 1 : -1;
      const hip = mix(walk.hip(t), run.hip(t), r) * g + 1.5 * still, knee = mix(walk.knee(t), run.knee(t), r) * g + 3 * still;
      const foot = mix(walk.foot(t), run.foot(t), r) * g + 1.5 * still;
      b[`upperleg01_${s}`].quaternion.setFromEuler(e1.set(-hip * rad, 0, side * -(still * 3 + g * 6) * rad));
      b[`lowerleg01_${s}`].quaternion.setFromAxisAngle(X, knee * rad);
      b[`foot_${s}`].quaternion.setFromEuler(e1.set(-foot * rad, 0, side * (still * 3 + g * 6) * rad));
      hips.push(hip);
      reach.push(this.thigh * Math.cos(hip * rad) + this.shin * Math.cos((hip - knee) * rad));

      const swing = Math.sin((t + 0.29) * Math.PI * 2); // each arm goes with the opposite leg
      const lift = mix(17, 34, r) * swing * g + mix(4, -8, r) * g;
      const bend = mix(5 + 7 * swing, 92 + 14 * swing, r) * g + (4 + breath) * still;
      q1.setFromEuler(e1.set(lift * rad, 0, side * (r * 8 + breath * 0.4) * rad));
      // Share the lowering between shoulder and arm, so the shoulder keeps its shape.
      b[`shoulder01_${s}`].quaternion.identity().slerp(this.down[s], 0.3);
      b[`upperarm01_${s}`].quaternion.copy(b[`shoulder01_${s}`].quaternion).invert().multiply(q1).multiply(this.down[s]);
      q2.copy(this.down[s]).invert();
      b[`lowerarm01_${s}`].quaternion.copy(q2).multiply(q1.setFromEuler(e1.set(-bend * rad, side * -r * 18 * rad, 0))).multiply(this.down[s]);
    }
    // Walking, the hips ride on the straighter leg; running, they bounce.
    const c = Math.cos(this.stride * Math.PI * 2), c2 = Math.cos((this.stride - 0.15) * Math.PI * 4);
    const drop = Math.max(...reach) - this.thigh - this.shin;
    b.root.position.y = this.rootY + 0.01 + mix(drop, (-0.06 - 0.035 * c2) * g, r);
    b.root.position.x = Math.cos((this.stride - 0.25) * Math.PI * 2) * 0.018 * g + sway * 0.012;
    const twist = c * mix(5, 9, r) * g;
    b.root.quaternion.setFromEuler(e1.set(mix(1, 7, r) * g * rad, -twist * rad, 0));
    b.spine03.quaternion.setFromEuler(e1.set((mix(1.5, 5, r) * g + breath * 0.35) * rad, twist * 1.1 * rad, sway * -0.8 * rad));
    b.spine01.quaternion.setFromEuler(e1.set(breath * 0.4 * rad, twist * 0.9 * rad, 0));
    b.neck02.quaternion.setFromEuler(e1.set(-mix(2, 9, r) * g * rad, (-twist + Math.sin(this.age * 0.31) * 7 * still) * rad, 0));
    b.head.quaternion.setFromEuler(e1.set((breath * -0.4 + Math.sin(this.age * 0.23) * 2 * still) * rad, 0, 0));
    for (const m of this.cloth) drape(m, { hips, go: g, fast: r, age: this.age });
  }
}
