// The practice floor: an empty, softly lit space with a grid, so every step shows.
import * as THREE from 'three';
import { EDGE } from './world.js';

const BACK = '#2c3941';

export function buildPlace() {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(BACK);
  scene.fog = new THREE.Fog(BACK, 14, 46);

  const c = document.createElement('canvas'), g = c.getContext('2d'), size = 1024, tile = size / 4;
  c.width = c.height = size;
  g.fillStyle = '#50626c'; g.fillRect(0, 0, size, size);
  for (let x = 0; x < 4; x++) for (let y = 0; y < 4; y++) {
    if ((x + y) % 2) { g.fillStyle = 'rgba(255,255,255,.045)'; g.fillRect(x * tile, y * tile, tile, tile); }
    g.strokeStyle = 'rgba(15,22,27,.35)'; g.lineWidth = 3; g.strokeRect(x * tile, y * tile, tile, tile);
  }
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace; map.wrapS = map.wrapT = THREE.RepeatWrapping; map.anisotropy = 8;
  map.repeat.setScalar((EDGE * 2) / 4); // one tile is one metre
  const floor = new THREE.Mesh(new THREE.CircleGeometry(EDGE + 1, 64), new THREE.MeshLambertMaterial({ map }));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true;
  scene.add(floor);

  scene.add(new THREE.HemisphereLight('#dfeaf2', '#5b5348', 2.1));
  const sun = new THREE.DirectionalLight('#fff1da', 2.5);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -3, right: 3, top: 3, bottom: -3, near: 1, far: 20 });
  sun.shadow.bias = -0.0015; sun.shadow.normalBias = 0.03; sun.shadow.radius = 1.2;
  scene.add(sun, sun.target);

  return { scene, follow(x, z) { sun.target.position.set(x, 0, z); sun.position.set(x + 3.2, 8, z + 5); } };
}
