// Shrinks the scanned rock (CC0, ambientCG) from 33,000 triangles to about 2,500.
// node tools/build_rock.mjs package/asset/models/rock.glb public/assets/rock.json
import { readFileSync, writeFileSync } from 'node:fs';
import { MeshoptSimplifier as M } from 'meshoptimizer';
const b = readFileSync(process.argv[2]), n = b.readUInt32LE(12), j = JSON.parse(b.subarray(20, 20 + n));
const bin = b.subarray(28 + n), prim = j.meshes[0].primitives[0];
const read = (i, size) => { const a = j.accessors[i], v = j.bufferViews[a.bufferView], at = (v.byteOffset ?? 0) + (a.byteOffset ?? 0);
  const T = { 5126: Float32Array, 5125: Uint32Array, 5123: Uint16Array }[a.componentType];
  return new T(new Uint8Array(bin.subarray(at, at + a.count * size * T.BYTES_PER_ELEMENT)).buffer); };
const pos = read(prim.attributes.POSITION, 3), nor = read(prim.attributes.NORMAL, 3), uv = read(prim.attributes.TEXCOORD_0, 2), idx = Uint32Array.from(read(prim.indices, 1));
await M.ready;
const [out] = M.simplify(idx, pos, 3, 7500, 0.05, ['Permissive'].slice(1));
const map = new Map(), P = [], N = [], U = [], I = [];
for (const i of out) {
  if (!map.has(i)) { map.set(i, map.size); // the model lies on its back: turn it upright
    P.push(pos[i * 3], -pos[i * 3 + 2], pos[i * 3 + 1]); N.push(nor[i * 3], -nor[i * 3 + 2], nor[i * 3 + 1]); U.push(uv[i * 2], uv[i * 2 + 1]); }
  I.push(map.get(i));
}
const r = (a, k) => a.map((v) => Math.round(v * k) / k);
writeFileSync(process.argv[3], JSON.stringify({ p: r(P, 1e4), n: r(N, 1e3), u: r(U, 1e4), i: I }));
console.log(I.length / 3, 'triangles');
