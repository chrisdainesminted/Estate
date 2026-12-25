// The round map in the corner: up is the way the camera looks, N marks north.
import { EDGE, TREES, ROCKS, HOUSE, STALL, OVEN, FENCE, WALLS, pathX } from './world.js';

const SCALE = 6, SPAN = (EDGE + 30) * 2;
let land = null;
function paintLand() {
  const c = document.createElement('canvas'), g = c.getContext('2d');
  c.width = c.height = SPAN * SCALE;
  g.fillStyle = '#5c8a3a'; g.fillRect(0, 0, c.width, c.height);
  g.scale(SCALE, SCALE); g.translate(SPAN / 2, SPAN / 2);
  g.lineCap = g.lineJoin = 'round';
  g.strokeStyle = g.fillStyle = '#c0a070'; g.lineWidth = 3.4; g.beginPath();
  for (let z = -SPAN / 2; z <= SPAN / 2; z += 2) g.lineTo(pathX(z), z);
  g.stroke();
  g.beginPath(); g.ellipse(1.8, 5, 7, 4.2, 0, 0, 7); g.fill();
  const line = (pts, color, w) => { g.strokeStyle = color; g.lineWidth = w; g.beginPath(); pts.forEach((p) => g.lineTo(...p)); g.stroke(); };
  line(FENCE, '#5a3a20', 0.4); WALLS.forEach((w) => line(w, '#cfd3da', 0.7));
  const dot = (o, r, color) => { g.fillStyle = color; g.beginPath(); g.arc(o.x, o.z, r, 0, 7); g.fill(); };
  for (const r of ROCKS) if (r.solid) dot(r, r.r, '#a5a9ad');
  for (const t of TREES) { dot(t, 1.7 * t.s, '#2f5a26'); dot({ x: t.x - 0.3, z: t.z - 0.3 }, 1.1 * t.s, '#417a30'); }
  const box = (b, color) => { g.fillStyle = color; g.fillRect(b.x - b.w / 2, b.z - b.d / 2, b.w, b.d); g.strokeStyle = '#1c1a18'; g.lineWidth = 0.25; g.strokeRect(b.x - b.w / 2, b.z - b.d / 2, b.w, b.d); };
  box(HOUSE, '#4a68a0'); box(STALL, '#c0443c'); dot(OVEN, 1.2, '#e0c49a');
  return c;
}

export function drawMap(canvas, me, players, yaw) {
  land ??= paintLand();
  const size = canvas.clientWidth * Math.min(2, devicePixelRatio || 1);
  if (!size) return;
  if (canvas.width !== size) canvas.width = canvas.height = size;
  const g = canvas.getContext('2d'), k = size / 44, turn = yaw - Math.PI; // 44 m across
  g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#3d5c2a'; g.fillRect(0, 0, size, size);
  g.translate(size / 2, size / 2); g.rotate(turn); g.scale(k, k); g.translate(-me.x, -me.z);
  g.drawImage(land, -SPAN / 2, -SPAN / 2, SPAN, SPAN);
  for (const p of players) { g.fillStyle = '#000a'; g.beginPath(); g.arc(p.x + 0.12, p.z + 0.12, 0.85, 0, 7); g.fill(); g.fillStyle = p === me ? '#fff' : '#ffe14a'; g.beginPath(); g.arc(p.x, p.z, 0.72, 0, 7); g.fill(); }
  g.setTransform(1, 0, 0, 1, 0, 0);
  const nx = size / 2 + Math.sin(turn) * size * 0.41, ny = size / 2 - Math.cos(turn) * size * 0.41;
  g.font = `700 ${size * 0.13}px "Alegreya Sans",sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.lineWidth = size * 0.03; g.strokeStyle = '#000'; g.strokeText('N', nx, ny); g.fillStyle = '#ffd34a'; g.fillText('N', nx, ny);
}
