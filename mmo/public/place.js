// Builds the valley: sky, light, ground, trees, grass and rocks. The homestead is in homestead.js.
import * as THREE from 'three';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { buildHomestead } from './homestead.js';
import { buildCastle } from './castle.js';
import { LAND, HOUSE, OVEN, LOGS, BENCH, BEAMS, STALL, TREES, ROCKS, height, pathGap, noise, smooth } from './world.js';

const pics = new THREE.TextureLoader();
async function pic(name, color, repeat = true) {
  const t = await pics.loadAsync(`./assets/${name}`);
  if (color) t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}
const scan = async (n) => { const [map, normalMap, roughnessMap] = await Promise.all([pic(`${n}_diff.jpg`, true), pic(`${n}_nor.jpg`), pic(`${n}_rough.jpg`)]); return { map, normalMap, roughnessMap }; };
const json = async (n) => (await fetch(`./assets/${n}`)).json();

export async function buildPlace(renderer, high) {
  const [sky, light, info, grass, dirt, rock, bark, planks, leafPic, slate, stone] = await Promise.all([
    pic('sky.jpg', true, false), new HDRLoader().loadAsync('./assets/light.hdr'), json('sky.json'),
    scan('grass'), scan('dirt'), scan('rock'), scan('bark'), scan('planks'), pic('leaves.png', true, false), scan('stone'), json('rock.json')]);
  const scene = new THREE.Scene(), time = { value: 0 }, eye = { value: new THREE.Vector3() };

  // ---- Sky and light ----
  const haze = new THREE.Color('#9fc6e6');
  scene.fog = new THREE.FogExp2(haze, 0.0058);
  light.mapping = THREE.EquirectangularReflectionMapping;
  const pm = new THREE.PMREMGenerator(renderer);
  scene.environment = pm.fromEquirectangular(light).texture;
  scene.environmentIntensity = 0.55;
  scene.add(new THREE.HemisphereLight('#a9ccff', '#7d8a4a', 1.7)); // cool, blue shade
  pm.dispose(); light.dispose();
  const toSun = new THREE.Vector3(...info.sun).normalize();
  const dome = new THREE.Mesh(new THREE.SphereGeometry(400, 64, 24, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, uniforms: { sky: { value: sky }, haze: { value: haze }, sun: { value: toSun } },
    vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `uniform sampler2D sky; uniform vec3 haze, sun; varying vec3 d;
      void main(){ vec3 n = normalize(d); vec2 uv = vec2(atan(n.z, n.x) / 6.2831853 + .5, asin(clamp(n.y, 0., 1.)) / 1.5707963);
        vec3 c = textureGrad(sky, uv, vec2(.0003, 0.), vec2(0., .001)).rgb; c = mix(vec3(.1, .33, .8), vec3(1.35), smoothstep(.3, 1.1, dot(c, vec3(.4))));
        c += vec3(1., .86, .62) * (pow(max(dot(n, sun), 0.), 900.) * 14. + pow(max(dot(n, sun), 0.), 14.) * .35);
        gl_FragColor = vec4(mix(haze, c, smoothstep(.02, .3, n.y)), 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` }));
  dome.renderOrder = -1; dome.frustumCulled = false;
  scene.add(dome);
  const sun = new THREE.DirectionalLight('#ffeecb', 5.2);
  sun.castShadow = true;
  sun.shadow.mapSize.setScalar(high ? 3072 : 1024);
  const reach = high ? 30 : 20;
  Object.assign(sun.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 1, far: 140 });
  sun.shadow.normalBias = 0.05; sun.shadow.bias = -0.0004; sun.shadow.radius = 2.5;
  scene.add(sun, sun.target);

  // ---- Ground: one grid of heights shared by the mesh and the grass ----
  const N = 256, cell = LAND / (N - 1), field = new Float32Array(N * N * 4), trees = TREES.map((t) => ({ ...t, y: height(t.x, t.z) }));
  const shade = new Float32Array(N * N); // darker under trees and beside things
  const stain = (x, z, r, k) => {
    const c = (v) => (v + LAND / 2) / cell, n = Math.ceil(r / cell);
    for (let j = Math.max(0, Math.floor(c(z)) - n); j <= Math.min(N - 1, c(z) + n); j++) for (let i = Math.max(0, Math.floor(c(x)) - n); i <= Math.min(N - 1, c(x) + n); i++) {
      const d = Math.hypot(i - c(x), j - c(z)) * cell / r; if (d < 1) shade[j * N + i] = Math.min(1, shade[j * N + i] + k * (1 - d) ** 2);
    }
  };
  for (const t of trees) stain(t.x, t.z, 2.2 * t.s, 0.6);
  for (const r of ROCKS) stain(r.x, r.z, r.s * 1.5 + 0.7, 0.5);
  for (const b of [HOUSE, LOGS, BENCH, BEAMS, STALL]) for (let x = -b.w / 2; x <= b.w / 2; x++) for (let z = -b.d / 2; z <= b.d / 2; z++) stain(b.x + x, b.z + z, 1.9, 0.45);
  stain(OVEN.x, OVEN.z, 3, 0.9);
  const land = new THREE.PlaneGeometry(LAND, LAND, N - 1, N - 1).rotateX(-Math.PI / 2), P = land.attributes.position, mask = new Float32Array(N * N * 2);
  for (let i = 0; i < N * N; i++) {
    const x = P.getX(i), z = P.getZ(i), y = height(x, z), gap = pathGap(x, z) + (smooth(x / 1.7, z / 1.7) - 0.5) * 1.2;
    // Bare, trodden earth: the trail, and the yard in front of the oven and house.
    const yard = Math.hypot((x - 1.8) / 1.7, z - 5) + (smooth(x / 1.9 + 5, z / 1.9) - 0.5) * 2.6 + (smooth(x / 0.7, z / 0.7) - 0.5) * 0.8;
    const trail = Math.max(1 - THREE.MathUtils.smoothstep(gap, 1.2, 2.5), 1 - THREE.MathUtils.smoothstep(yard, 3.4, 4.9));
    P.setY(i, y);
    mask[i * 2] = Math.max(trail, shade[i] * 0.7); mask[i * 2 + 1] = shade[i];
    const inside = [HOUSE, LOGS, BENCH, BEAMS, STALL].some((b) => Math.abs(x - b.x) < b.w / 2 && Math.abs(z - b.z) < b.d / 2) || Math.hypot(x - OVEN.x, z - OVEN.z) < 1.6;
    field.set([y, inside ? 0 : Math.max(0, 1 - Math.max(trail * 1.25, shade[i] * 0.55)), smooth(x / 6, z / 6), shade[i]], i * 4);
  }
  land.setAttribute('mask', new THREE.BufferAttribute(mask, 2));
  land.computeVertexNormals();
  const uv = land.attributes.uv; for (let i = 0; i < N * N; i++) uv.setXY(i, P.getX(i) / 2.6, P.getZ(i) / 2.6);
  const ground = new THREE.MeshStandardMaterial({ ...dirt, normalScale: new THREE.Vector2(0.7, 0.7) });
  const C = THREE.ShaderChunk;
  ground.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { gMap: { value: grass.map }, gNor: { value: grass.normalMap }, gRough: { value: grass.roughnessMap } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 mask; varying vec2 vM;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvM = mask;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vM; uniform sampler2D gMap, gNor, gRough;')
      .replace('#include <map_fragment>', `vec2 gu = vMapUv * .8;
        float away = smoothstep(18., 70., length(vViewPosition));
        vec3 da = mix(texture2D(map, vMapUv).rgb, texture2D(map, vMapUv.yx * .61 + .2).rgb, .5), db = texture2D(map, vMapUv * .23 + .37).rgb;
        vec3 ga = mix(texture2D(gMap, gu).rgb, textureLod(gMap, gu, 9.).rgb, away), gb = mix(texture2D(gMap, gu * .19 + .2).rgb, texture2D(gMap, gu.yx * .023).rgb, away);
        float k = smoothstep(.3, .62, vM.x + (dot(da, vec3(.5)) - .2) * .9);
        vec3 dirtC = da * mix(vec3(1.), db * 5., .4) * vec3(1.5, 1.42, 1.25), grassC = mix(vec3(dot(ga, vec3(.4))), vec3(dot(gb, vec3(.4))), .4) * vec3(.72, 1.12, .3) + vec3(.02, .045, .006);
        diffuseColor.rgb *= mix(grassC, dirtC, k) * (1. - vM.y * .5);`)
      .replace('#include <normal_fragment_maps>', C.normal_fragment_maps.replace('texture2D( normalMap, vNormalMapUv ).xyz', 'mix(texture2D(gNor, gu).xyz, texture2D(normalMap, vNormalMapUv).xyz, k)'))
      .replace('#include <roughnessmap_fragment>', C.roughnessmap_fragment.replace('texture2D( roughnessMap, vRoughnessMapUv )', 'max(vec4(.72), mix(texture2D(gRough, gu), texture2D(roughnessMap, vRoughnessMapUv), k))'));
  };
  const floor = new THREE.Mesh(land, ground);
  floor.receiveShadow = true;
  scene.add(floor);

  // ---- Grass: a patch of tufts that follows you, set on the height grid ----
  const heights = new THREE.DataTexture(Uint16Array.from(field, THREE.DataUtils.toHalfFloat), N, N, THREE.RGBAFormat, THREE.HalfFloatType);
  heights.magFilter = heights.minFilter = THREE.LinearFilter; heights.needsUpdate = true;
  const size = high ? 44 : 28, tufts = high ? 26000 : 7000, blades = 6, bp = [], bi = [];
  for (let b = 0; b < blades; b++) { // each blade: two segments and a tip; z holds which blade it is
    const o = b * 5;
    for (const [x, y] of [[-1, 0], [1, 0], [-0.75, 0.55], [0.75, 0.55], [0, 1]]) bp.push(x, y, b);
    bi.push(o, o + 1, o + 3, o, o + 3, o + 2, o + 2, o + 3, o + 4);
  }
  const tuft = new THREE.InstancedBufferGeometry();
  tuft.setAttribute('position', new THREE.Float32BufferAttribute(bp, 3));
  tuft.setAttribute('normal', new THREE.Float32BufferAttribute(bp.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  tuft.setIndex(bi);
  const seeds = new Float32Array(tufts * 4); for (let i = 0; i < seeds.length; i++) seeds[i] = Math.random();
  tuft.setAttribute('seed', new THREE.InstancedBufferAttribute(seeds, 4));
  tuft.instanceCount = tufts;
  const blade = new THREE.MeshStandardMaterial({ roughness: 0.72, side: THREE.DoubleSide, envMapIntensity: 0.8 });
  blade.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { field: { value: heights }, time, eye });
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      attribute vec4 seed; uniform sampler2D field; uniform float time; uniform vec3 eye; varying vec3 vTint;`)
      .replace('#include <begin_vertex>', `vec2 c = (seed.xy - .5) * ${size.toFixed(1)};
        c = mod(c - eye.xz + ${(size / 2).toFixed(1)}, ${size.toFixed(1)}) - ${(size / 2).toFixed(1)} + eye.xz;
        float b = position.z, a = seed.z * 6.283 + b * 1.05, h1 = fract(seed.w * 7.3 + b * .37), h2 = fract(seed.z * 5.1 + b * .61);
        vec2 root = c + vec2(cos(a * 3.1), sin(a * 3.1)) * h2 * .13;
        vec4 f = textureLod(field, (root / ${LAND.toFixed(1)} + .5) * ${((N - 1) / N).toFixed(6)} + ${(0.5 / N).toFixed(6)}, 0.);
        float far = length(root - eye.xz) / ${(size / 2).toFixed(1)}, grow = smoothstep(.3, .85, f.g * mix(.55, 1.1, f.b) + (seed.w - .5) * .4) * (1. - smoothstep(.72, 1., far));
        float tall = grow * mix(.1, .24, h1) * mix(.7, 1.3, f.b), t = position.y;
        vec2 side = vec2(cos(a), sin(a)), lean = vec2(-side.y, side.x) * mix(.25, .85, h2);
        float gust = sin(time * 1.1 + root.x * .35 + root.y * .22) * .5 + sin(time * 2.7 + root.x * 1.3 + seed.z * 6.) * .22;
        vec3 transformed = vec3(root.x, f.r - .015, root.y);
        transformed.xz += side * position.x * .0135 * (1. + far * 1.6) * step(.01, grow) + (lean + vec2(.8, .35) * gust * .4) * tall * t * t;
        transformed.y += tall * t * (1. - .18 * t);
        vTint = mix(vec3(.075, .16, .03), mix(vec3(.17, .33, .05), vec3(.3, .42, .09), smoothstep(.45, 1., h2) * .8), t) * mix(.8, 1.25, f.b) * (1. - f.a * .4);`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vTint;')
      .replace('#include <color_fragment>', 'diffuseColor.rgb = vTint;')
      .replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;');
  };
  const meadow = new THREE.Mesh(tuft, blade);
  meadow.frustumCulled = false; meadow.receiveShadow = true;
  scene.add(meadow);

  // ---- Broadleaf trees in three shapes, and bushes ----
  const barkMat = new THREE.MeshStandardMaterial({ ...bark, color: '#d8b48e' });
  const leafMat = new THREE.MeshStandardMaterial({ map: leafPic, alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.75, envMapIntensity: 0.6, alphaToCoverage: true });
  leafMat.onBeforeCompile = (s) => {
    s.uniforms.time = time;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float time; attribute vec2 tip; varying float vIn;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vIn = tip.y;
        float ph = instanceMatrix[3].x * .3 + instanceMatrix[3].z * .2 + position.y * .7 + position.x;
        transformed.y += sin(time * 1.4 + ph) * .05 * tip.x; transformed.x += sin(time * .8 + instanceMatrix[3].x) * .0016 * position.y * position.y * .3;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vIn;')
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= mix(vec3(.34, .55, .42), vec3(1.3, 1.36, .82), vIn);')
      // light from both sides of a branch looks the same, so it never flips to black
      .replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;');
  };
  // A limb is a tapered tube between two points; crowns are clouds of leafy cards
  // lit as if each cloud were round, which is what makes them look soft.
  const limb = (a, b, r0, r1) => {
    const len = a.distanceTo(b), g = new THREE.CylinderGeometry(r1, r0, len, 8, 3, true), p = g.attributes.position, u = g.attributes.uv;
    for (let i = 0; i < p.count; i++) { const t = p.getY(i) / len + 0.5; p.setX(i, p.getX(i) + Math.sin(t * Math.PI) * len * 0.05); u.setXY(i, u.getX(i) * 1.5, t * len / 1.6); }
    return g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize())).translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
  };
  function crown(clouds, count, size, rnd) {
    const pos = [], nor = [], uvs = [], tip = [], idx = [], c = new THREE.Vector3(), n = new THREE.Vector3(), u = new THREE.Vector3(), w = new THREE.Vector3();
    const low = Math.min(...clouds.map((o) => o.y - o.r)), top = Math.max(...clouds.map((o) => o.y + o.r));
    let k = 0;
    for (const o of clouds) for (let i = 0; i < count * o.r * o.r; i++) {
      const y = 1 - 2 * rnd(++k), a = rnd(++k) * 6.283, s = Math.sqrt(1 - y * y), deep = 0.62 + 0.42 * Math.sqrt(rnd(++k));
      n.set(Math.cos(a) * s, y, Math.sin(a) * s);
      c.copy(n).multiplyScalar(o.r * deep); c.y *= 0.78; c.add(o);
      u.set(rnd(++k) - 0.5, rnd(++k) - 0.5, rnd(++k) - 0.5).cross(n).normalize(); w.crossVectors(n, u).addScaledVector(n, (rnd(++k) - 0.5) * 1.3).normalize();
      const h = size * (0.75 + rnd(++k) * 0.5), at = pos.length / 3, light = Math.min(1, Math.max(0, ((c.y - low) / (top - low)) * 0.75 + (deep - 0.62) * 0.9));
      for (const [p, q] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        pos.push(c.x + (u.x * p + w.x * q) * h, c.y + (u.y * p + w.y * q) * h, c.z + (u.z * p + w.z * q) * h);
        const v = new THREE.Vector3(c.x + (u.x * p + w.x * q) * h - o.x, c.y + (u.y * p + w.y * q) * h - o.y + o.r * 0.35, c.z + (u.z * p + w.z * q) * h - o.z).normalize();
        nor.push(v.x, v.y, v.z); uvs.push((p + 1) / 2, (q + 1) / 2); tip.push(0.6 + q * 0.4, light);
      }
      idx.push(at, at + 1, at + 2, at, at + 2, at + 3);
    }
    const g = new THREE.BufferGeometry();
    for (const [name, list, by] of [['position', pos, 3], ['normal', nor, 3], ['uv', uvs, 2], ['tip', tip, 2]]) g.setAttribute(name, new THREE.Float32BufferAttribute(list, by));
    g.setIndex(idx);
    return g;
  }
  function treeShape(k) {
    const rnd = (n) => noise(n, k * 977 + 13), V = (x, y, z) => new THREE.Vector3(x, y, z), fork = 2.6 + k * 0.5, parts = [], clouds = [];
    const base = V(0, -0.4, 0), mid = V(rnd(1) * 0.5 - 0.25, fork, rnd(2) * 0.5 - 0.25);
    const trunk = limb(base, mid, 0.46, 0.32), p = trunk.attributes.position;
    for (let i = 0; i < p.count; i++) if (p.getY(i) < 0) { p.setX(i, p.getX(i) * 1.7); p.setZ(i, p.getZ(i) * 1.7); }
    parts.push(trunk);
    const arms = 5;
    for (let i = 0; i < arms; i++) {
      const a = (i / arms) * 6.283 + rnd(i + 10), out = 1.5 + rnd(i + 20) * 1.1, end = V(mid.x + Math.cos(a) * out, fork + 1.9 + rnd(i + 30) * 1.6, mid.z + Math.sin(a) * out);
      parts.push(limb(mid, end, 0.22, 0.09));
      const far = end.clone().add(V(Math.cos(a + 0.5) * 0.9, 0.9, Math.sin(a + 0.5) * 0.9)); parts.push(limb(end, far, 0.075, 0.03));
      clouds.push(Object.assign(far.clone(), { r: 1.35 + rnd(i + 40) * 0.6 }));
    }
    const top = V(mid.x, fork + 4.1 + k * 0.4, mid.z); parts.push(limb(mid, top, 0.17, 0.05));
    clouds.push(Object.assign(top, { r: 2.1 }));
    parts.forEach((g) => g.computeVertexNormals());
    return [mergeGeometries(parts), crown(clouds, high ? 26 : 17, high ? 0.54 : 0.62, (n) => noise(n, k + 400))];
  }
  const bush = [null, crown([{ x: 0, y: 0.5, z: 0, r: 0.8 }, { x: 0.7, y: 0.35, z: 0.2, r: 0.55 }, { x: -0.5, y: 0.35, z: 0.5, r: 0.6 }], 50, 0.24, (n) => noise(n, 900))];
  const m4 = new THREE.Matrix4(), qt = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), tint = new THREE.Color();
  const place = (mesh, i, o, y, sx, sy = sx) => mesh.setMatrixAt(i, m4.compose(new THREE.Vector3(o.x, y, o.z), qt.setFromAxisAngle(up, o.turn), new THREE.Vector3(sx, sy, sx)));
  const bushes = [];
  for (let i = 0; i < 260; i++) {
    const x = (noise(i, 31) - 0.5) * 130, z = (noise(i, 32) - 0.5) * 130;
    if (pathGap(x, z) > 3 && Math.hypot((x - 5) / 1.5, z - 1) > 12 && smooth(x / 9, z / 9) > 0.5) bushes.push({ x, z, y: height(x, z), s: 0.5 + noise(i, 33) * 0.9, turn: noise(i, 34) * 6.28, kind: 3 });
  }
  // Grouped by area, so the parts of the forest behind you aren't drawn.
  const groups = new Map();
  for (const t of [...trees, ...bushes]) { const k = `${t.kind},${Math.floor(t.x / 40)},${Math.floor(t.z / 40)}`; if (!groups.has(k)) groups.set(k, []); groups.get(k).push(t); }
  const shapes = [...[0, 1, 2].map(treeShape), bush];
  for (const [k, list] of groups) for (const [j, mat] of [[0, barkMat], [1, leafMat]]) {
    if (!shapes[k[0]][j]) continue;
    const mesh = new THREE.InstancedMesh(shapes[k[0]][j], mat, list.length);
    list.forEach((t, i) => { place(mesh, i, t, t.y - 0.1, t.s); if (j) mesh.setColorAt(i, tint.setHSL(0.2 + noise(i, 5) * 0.1, 0.25, 0.62 + noise(i, 6) * 0.2)); });
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.computeBoundingSphere();
    scene.add(mesh);
  }

  // ---- Rocks ----
  const rg = new THREE.BufferGeometry();
  rg.setAttribute('position', new THREE.Float32BufferAttribute(stone.p, 3)); rg.setAttribute('normal', new THREE.Float32BufferAttribute(stone.n, 3));
  rg.setAttribute('uv', new THREE.Float32BufferAttribute(stone.u.map((v) => v * 2.2), 2)); rg.setIndex(stone.i);
  rg.center();
  const rocks = new THREE.InstancedMesh(rg, new THREE.MeshStandardMaterial({ ...rock, color: '#e2dccf' }), ROCKS.length);
  ROCKS.forEach((r, i) => place(rocks, i, r, height(r.x, r.z) + r.s * 0.16, r.s * 4.4, r.s * (3.2 + noise(i, 8) * 2)));
  rocks.castShadow = rocks.receiveShadow = true;
  scene.add(rocks);

  const home = buildHomestead(scene, { rock: slate, planks, bark, dirt }, high);

  buildCastle(scene, slate);

  return {
    scene,
    // Called every frame: keeps the grass, the sky and the sharp shadows around you.
    follow(x, y, z, now, camera) {
      time.value = now / 1000;
      eye.value.set(x, y, z);
      home.update(now / 1000);
      dome.position.copy(camera.position);
      const snap = (reach * 2) / sun.shadow.mapSize.x * 8; // move in steps, so shadows don't shimmer
      sun.target.position.set(Math.round(x / snap) * snap, y, Math.round(z / snap) * snap);
      sun.position.copy(toSun).multiplyScalar(70).add(sun.target.position);
    },
  };
}
