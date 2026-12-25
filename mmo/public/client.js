import * as THREE from 'three';
import { RUN, SPAWN, WALK, step, wrap } from './world.js';
import { buildPlace } from './place.js';
import { Person } from './person.js';

const $ = (id) => document.getElementById(id);
const players = new Map(); // id -> { x, z, a, v shown now; tx, tz, ta, tv what the server last said }
const solo = !!globalThis.makeLink; // the preview has no server and nobody to talk to
let myId = null, link = null, joined = false, retry = 0;
const me = () => players.get(myId);
const near = (rate, dt) => 1 - Math.exp(-rate * dt);

// ---- Picture ----
const test = new URLSearchParams(location.search).get('q') === 'test'; // for automatic tests: three small frames, then none
const renderer = new THREE.WebGLRenderer({ canvas: $('game'), antialias: true, powerPreference: 'high-performance' });
renderer.shadowMap.enabled = !test;
const camera = new THREE.PerspectiveCamera(40, 1, 0.08, 200);
const place = buildPlace();
let ratio = test ? 0.1 : Math.min(devicePixelRatio || 1, 2);
function resize() {
  renderer.setPixelRatio(ratio);
  renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight;
  camera.fov = camera.aspect < 1 ? 52 : 40;
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);
resize();

// ---- Connection ----
function online({ open, message, close }) {
  const ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`);
  let beat;
  ws.onopen = () => { beat = setInterval(() => ws.send('ping'), 20000); open(); };
  ws.onmessage = (e) => { if (e.data !== 'pong') message(JSON.parse(e.data)); };
  ws.onclose = (e) => { clearInterval(beat); close(e.code); };
  return { send: (m) => ws.readyState === 1 && ws.send(JSON.stringify(m)), close: () => ws.close() };
}
const makeLink = globalThis.makeLink ?? online;
const store = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch { /* private mode */ } },
};
const key = Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('');

function connect() {
  link = makeLink({
    open: () => link.send({ t: 'join', name: solo ? 'You' : $('name').value, key }),
    message: receive,
    close(code) {
      link = null;
      document.querySelector('.go').disabled = false;
      if (code === 4001) { status('You opened the game somewhere else.'); joined = false; return; }
      if (!joined) { if (!$('problem').textContent) $('problem').textContent = 'Could not reach the server. Try again.'; return; }
      status('Connection lost. Reconnecting…');
      setTimeout(connect, Math.min(8000, 500 * 2 ** retry++));
    },
  });
}

let motion = null;
function add(p) {
  remove(p.id);
  const tag = document.createElement('div');
  tag.className = 'tag';
  tag.append(Object.assign(document.createElement('span'), { className: 'say', hidden: true }), Object.assign(document.createElement('b'), { textContent: p.name }));
  $('tags').append(tag);
  const o = { ...p, v: 0, tx: p.x, tz: p.z, ta: p.a, tv: 0, tag, person: new Person(motion) };
  players.set(p.id, o);
  place.scene.add(o.person.object);
}
function remove(id) {
  const p = players.get(id);
  if (!p) return;
  p.tag.remove();
  p.person.object.removeFromParent();
  players.delete(id);
}

function receive(m) {
  if (m.t === 'welcome') {
    [...players.keys()].forEach(remove);
    m.players.forEach(add);
    myId = m.id;
    joined = true; retry = 0; sent = '0,0,0';
    if (model) model.object.visible = false;
    status('');
    $('join').hidden = true; $('hud').hidden = false;
    document.activeElement?.blur();
  } else if (m.t === 'error') {
    $('problem').textContent = m.text;
    joined = false;
    $('join').hidden = false; $('hud').hidden = true;
    status('');
    link?.close();
  } else if (m.t === 'joined') { add(m.p); note(`${m.p.name} arrived.`); }
  else if (m.t === 'left') { const p = players.get(m.id); if (p) note(`${p.name} left.`); remove(m.id); }
  else if (m.t === 'pos') {
    for (const [id, x, z, a, v] of m.p) { const p = players.get(id); if (p) { p.tx = x; p.tz = z; p.ta = a; p.tv = v; } }
  } else if (m.t === 'chat') {
    const p = players.get(m.id);
    if (p) { const s = p.tag.firstChild; s.textContent = m.text; s.hidden = false; clearTimeout(p.quiet); p.quiet = setTimeout(() => { s.hidden = true; }, 6000); }
    line(m.name, m.text);
  }
  $('count').textContent = players.size;
}

function line(who, text) {
  const li = document.createElement('li');
  if (who) { const b = document.createElement('b'); b.textContent = `${who}: `; li.append(b); } else li.className = 'note';
  li.append(text);
  $('log').append(li);
  while ($('log').children.length > 5) $('log').firstChild.remove();
}
const note = (text) => line('', text);
const status = (text) => { $('status').textContent = text; $('status').hidden = !text; };

$('name').value = store.get('lr-name') ?? '';
$('enter').onsubmit = (e) => {
  e.preventDefault();
  if (link || !motion) return;
  $('problem').textContent = '';
  status('');
  store.set('lr-name', $('name').value);
  document.querySelector('.go').disabled = true;
  connect();
};
$('say').onsubmit = (e) => {
  e.preventDefault();
  if ($('text').value.trim()) link?.send({ t: 'chat', text: $('text').value });
  $('text').value = '';
  $('text').blur();
};

// ---- Controls ----
const held = new Set();
const KEYS = { ArrowUp: 'f', KeyW: 'f', ArrowDown: 'b', KeyS: 'b', ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r' };
let stick = null, turn = null, sent = '0,0,0', sentAt = 0, slowly = false;
let yaw = Math.PI, pitch = 0.2, far = 4.2; // where the camera looks, and how far back it is
const lookBy = (dx, dy, k) => { yaw = wrap(yaw - dx * k); pitch = Math.max(-0.12, Math.min(1.3, pitch + dy * k)); };
const zoom = (k) => { far = Math.max(1.5, Math.min(12, far * k)); };
addEventListener('keydown', (e) => {
  if (!joined || e.target.tagName === 'INPUT') { if (e.key === 'Escape') e.target.blur?.(); return; }
  if (e.key === 'Enter' && !solo && e.target.tagName !== 'BUTTON') { e.preventDefault(); document.exitPointerLock?.(); $('text').focus(); }
  if (e.code === 'KeyC' && !e.repeat && !e.ctrlKey && !e.metaKey) { slowly = !slowly; $('pace').hidden = !slowly; }
  if (KEYS[e.code] && !e.ctrlKey && !e.metaKey && !e.altKey) { held.add(e.code); e.preventDefault(); }
  if (e.key === 'Shift') held.add('sprint');
  steer(performance.now());
});
addEventListener('keyup', (e) => { held.delete(e.code); if (e.key === 'Shift') held.delete('sprint'); if (joined) steer(performance.now()); });
const letGo = () => { held.clear(); stick = turn = null; };
addEventListener('blur', letGo);
document.addEventListener('visibilitychange', () => { if (document.hidden) { letGo(); steer(performance.now()); } });
$('text').addEventListener('focus', letGo);
$('closer').onclick = () => zoom(0.75);
$('further').onclick = () => zoom(1.33);
const canvas = $('game');
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
canvas.addEventListener('pointerdown', (e) => {
  if (!joined) return;
  $('text').blur();
  const t = { id: e.pointerId, x: e.clientX, y: e.clientY, cx: e.clientX, cy: e.clientY };
  if (e.pointerType !== 'mouse' && e.clientX < innerWidth / 2 && !stick) stick = t;
  else if (!turn) turn = t;
  if (e.pointerType === 'mouse') { try { canvas.requestPointerLock?.()?.catch?.(() => {}); } catch { /* dragging still works */ } }
  try { canvas.setPointerCapture(e.pointerId); } catch { /* locked */ }
});
canvas.addEventListener('pointermove', (e) => {
  if (document.pointerLockElement === canvas) return lookBy(e.movementX, e.movementY, 0.0024);
  if (stick?.id === e.pointerId) { stick.cx = e.clientX; stick.cy = e.clientY; }
  if (turn?.id === e.pointerId) { lookBy(e.clientX - turn.cx, e.clientY - turn.cy, 0.0055); turn.cx = e.clientX; turn.cy = e.clientY; }
});
for (const t of ['pointerup', 'pointercancel']) canvas.addEventListener(t, (e) => { if (stick?.id === e.pointerId) stick = null; if (turn?.id === e.pointerId) turn = null; if (joined) steer(performance.now()); });
canvas.addEventListener('wheel', (e) => zoom(1 + Math.sign(e.deltaY) * 0.1), { passive: true });

// The way you push is relative to the camera; what we send is a compass direction,
// as long as you push hard: a small push on the stick is a walk, a full one a run,
// and past the ring is a sprint.
const RING = 58, SLOW = WALK / RUN;
function steer(now) {
  let x = 0, z = 0, push = slowly ? SLOW : 1, sprint = held.has('sprint');
  for (const c of held) { const k = KEYS[c]; x += k === 'r' ? 1 : k === 'l' ? -1 : 0; z += k === 'f' ? 1 : k === 'b' ? -1 : 0; }
  if (stick) {
    const dx = stick.cx - stick.x, dy = stick.cy - stick.y, d = Math.hypot(dx, dy);
    if (d > 8) { x = dx; z = -dy; push = d < 26 ? SLOW : Math.min(1, SLOW + ((d - 26) / 22) * (1 - SLOW)); sprint = d > RING + 14; }
  }
  let msg = '0,0,0';
  if (x || z) { const s = yaw - Math.atan2(x, z); msg = `${(Math.sin(s) * push).toFixed(2)},${(Math.cos(s) * push).toFixed(2)},${sprint ? 1 : 0}`; }
  if (msg !== sent && (now - sentAt > 45 || msg === '0,0,0' || sent === '0,0,0')) { sent = msg; sentAt = now; const [dx, dz, s] = msg.split(',').map(Number); link?.send({ t: 'move', dx, dz, sprint: s === 1 }); }
  return sent.split(',').map(Number);
}

// ---- Every frame ----
const target = new THREE.Vector3(), v = new THREE.Vector3();
let before = performance.now(), camFar = far, slow = 0, drawn = 0, gone = 0, model = null;

function frame(now) {
  requestAnimationFrame(frame);
  const real = (now - before) / 1000, dt = Math.min(0.1, real);
  before = now;
  // If the computer can't keep up, draw fewer pixels.
  slow = Math.max(0, slow + (real > 1 / 40 ? real : -real));
  if (slow > 2 && ratio > 0.8 && !test) { ratio *= 0.8; slow = 0; resize(); }

  const mine = joined && link ? me() : null;
  for (const p of players.values()) {
    if (p === mine) {
      const [dx, dz, sprint] = steer(now);
      step(p, dx, dz, sprint === 1, dt); // move at once, then settle on the server's answer
      const off = Math.hypot(p.tx - p.x, p.tz - p.z);
      if (off > 5) { p.x = p.tx; p.z = p.tz; }
      else if (!p.v && !p.tv && off > 0.04) { const k = near(5, dt); p.x += (p.tx - p.x) * k; p.z += (p.tz - p.z) * k; }
      gone += p.v * dt;
    } else {
      // Carry on the way they were going, and drift onto the latest news.
      p.tx += Math.sin(p.ta) * p.tv * dt; p.tz += Math.cos(p.ta) * p.tv * dt;
      const k = near(9, dt);
      p.v += (p.tv - p.v) * near(14, dt); if (p.v < 0.02) p.v = 0;
      p.a = wrap(p.a + wrap(p.ta - p.a) * near(14, dt));
      p.x += Math.sin(p.a) * p.v * dt; p.z += Math.cos(p.a) * p.v * dt;
      p.x += (p.tx - p.x) * k; p.z += (p.tz - p.z) * k;
    }
    p.person.update(dt, p.x, p.z, p.a, p.v);
  }

  const who = me(), at = joined && who ? who : SPAWN;
  if (!joined) model?.update(dt, SPAWN.x, SPAWN.z, 0, 0);
  // Behind and a little above, following softly so starts and stops can be felt.
  if (Math.hypot(at.x - target.x, at.z - target.z) > 6) target.set(at.x, 0, at.z);
  const tall = camera.aspect < 1, k = near(13, dt);
  target.x += (at.x - target.x) * k; target.z += (at.z - target.z) * k;
  camFar += (far * (tall ? 1.05 : 1) - camFar) * near(8, dt);
  target.y = 0.98 + Math.max(0, 2.6 - camFar) * 0.42; // close up, look at the face
  v.set(-Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch));
  camera.position.copy(target).addScaledVector(v, camFar);
  camera.position.y = Math.max(0.12, camera.position.y);
  camera.lookAt(target);
  place.follow(at.x, at.z);
  if (!test || drawn++ < 3) renderer.render(place.scene, camera);

  for (const p of players.values()) {
    v.set(p.x, 1.98, p.z);
    const d = v.distanceTo(camera.position);
    v.project(camera);
    p.tag.hidden = v.z > 1 || d > 40 || (p === who && p.tag.firstChild.hidden);
    p.tag.style.transform = `translate(-50%,-100%) translate(${((v.x + 1) / 2) * innerWidth}px,${((1 - v.y) / 2) * innerHeight}px)`;
  }
  if (gone > 12) $('how').classList.add('done');
  const s = $('stick');
  s.hidden = !stick;
  if (stick) { const x = stick.cx - stick.x, y = stick.cy - stick.y, d = Math.hypot(x, y) || 1, k = Math.min(1, RING / d); s.classList.toggle('sprint', d > RING + 14); s.style.transform = `translate(${stick.x}px,${stick.y}px)`; s.firstChild.style.transform = `translate(${x * k}px,${y * k}px)`; }
}

// ---- Start ----
document.body.classList.toggle('solo', solo);
try {
  const r = await fetch('./motion.json');
  if (!r.ok) throw new Error(`motion.json: ${r.status}`);
  motion = await r.json();
  status('');
  if (solo) connect();
  else {
    model = new Person(motion);
    place.scene.add(model.object);
    document.querySelector('.go').disabled = false;
    $('join').hidden = false;
  }
  requestAnimationFrame(frame);
} catch (e) {
  console.error(e);
  status('The game could not load. Check the connection and reload.');
}
