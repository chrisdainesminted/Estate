import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { drawMap } from './minimap.js';
import { SPAWN, TREES, WALK, RUN, height, step } from './world.js';
import { LOOKS } from './zone.js';
import { buildPlace } from './place.js';
import { Person, loadPerson } from './people.js';

const $ = (id) => document.getElementById(id);
const players = new Map(); // id -> { ...what the server said, x, z shown now, tx, tz where they really are }
let myId = null, link = null, joined = false, retry = 0;
const me = () => players.get(myId);

// ---- Picture quality: phones get a lighter version of the same place ----
const asked = new URLSearchParams(location.search).get('q');
// ?q=high or ?q=low picks one; ?q=test stops drawing after three frames, for automatic tests.
const high = asked ? asked === 'high' : !matchMedia('(pointer: coarse)').matches;
const renderer = new THREE.WebGLRenderer({ canvas: $('game'), antialias: !high, powerPreference: 'high-performance' });
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1;
renderer.shadowMap.enabled = asked !== 'test';
renderer.shadowMap.type = THREE.PCFShadowMap;
const camera = new THREE.PerspectiveCamera(52, 1, 0.08, 900);
let place = null, composer = null, ratio = asked === 'test' ? 0.1 : Math.min(devicePixelRatio || 1, 1.5);
function resize() {
  renderer.setPixelRatio(ratio);
  renderer.setSize(innerWidth, innerHeight, false);
  composer?.setPixelRatio(ratio);
  composer?.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight;
  camera.fov = camera.aspect < 1 ? 60 : 48;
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
const makeLink = globalThis.makeLink ?? online; // the solo preview supplies its own

const store = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch { /* private mode */ } },
};
const key = Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('');
let look = (Number(store.get('lr-look')) || 0) % LOOKS;

function connect() {
  link = makeLink({
    open: () => link.send({ t: 'join', name: $('name').value, look, key }),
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

function add(p) {
  remove(p.id);
  const tag = document.createElement('div');
  tag.className = 'tag';
  tag.append(Object.assign(document.createElement('span'), { className: 'say', hidden: true }), Object.assign(document.createElement('b'), { textContent: p.name }));
  $('tags').append(tag);
  const o = { ...p, tx: p.x, tz: p.z, face: p.a, gait: 0, pace: 0, tag };
  players.set(p.id, o);
  loadPerson(p.look).then((model) => {
    if (players.get(p.id) !== o) return;
    o.person = new Person(model);
    place.scene.add(o.person.object);
  });
}
function remove(id) {
  const p = players.get(id);
  if (!p) return;
  p.tag.remove();
  p.person?.object.removeFromParent();
  players.delete(id);
}

function receive(m) {
  if (m.t === 'welcome') {
    [...players.keys()].forEach(remove);
    m.players.forEach(add);
    myId = m.id;
    if (!joined) note('Welcome to the valley.');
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
    for (const [id, x, z, a, gait] of m.p) {
      const p = players.get(id);
      if (!p) continue;
      p.tx = x; p.tz = z; p.gait = gait;
      if (id !== myId) p.a = a;
    }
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

// ---- Join screen: the person you're choosing stands in front of you ----
let model = null;
async function show(i) {
  look = (i + LOOKS) % LOOKS;
  const want = look, body = await loadPerson(look);
  if (want !== look || joined) return;
  model?.object.removeFromParent();
  model = new Person(body);
  model.object.position.set(SPAWN.x, height(SPAWN.x, SPAWN.z), SPAWN.z);
  place.scene.add(model.object);
}
$('prev').onclick = () => show(look - 1);
$('next').onclick = () => show(look + 1);
$('name').value = store.get('lr-name') ?? '';
$('enter').onsubmit = (e) => {
  e.preventDefault();
  if (link || !place) return;
  $('problem').textContent = '';
  status('');
  store.set('lr-name', $('name').value); store.set('lr-look', look);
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
let stick = null, turn = null, sent = '0,0,0', sentAt = 0;
let yaw = Math.PI, pitch = 0.42, far = 6.6; // where the camera looks
const lookBy = (dx, dy, k) => { yaw -= dx * k; pitch = Math.max(-0.35, Math.min(1.1, pitch + dy * k)); };
addEventListener('keydown', (e) => {
  if (!joined || e.target.tagName === 'INPUT') { if (e.key === 'Escape') e.target.blur?.(); return; }
  if (e.key === 'Enter' && e.target.tagName !== 'BUTTON') { e.preventDefault(); document.exitPointerLock?.(); $('text').focus(); }
  if (KEYS[e.code] && !e.ctrlKey && !e.metaKey && !e.altKey) { held.add(e.code); e.preventDefault(); }
  if (e.key === 'Shift') held.add('run');
  steer(performance.now());
});
addEventListener('keyup', (e) => { held.delete(e.code); if (e.key === 'Shift') held.delete('run'); if (joined) steer(performance.now()); });
const letGo = () => { held.clear(); stick = turn = null; };
addEventListener('blur', letGo);
document.addEventListener('visibilitychange', () => { if (document.hidden) { letGo(); steer(performance.now()); } });
$('text').addEventListener('focus', letGo);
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
canvas.addEventListener('wheel', (e) => { far = Math.max(1.6, Math.min(13, far * (1 + Math.sign(e.deltaY) * 0.1))); }, { passive: true });

// The way you push is relative to the camera; what we send is a compass direction.
function steer(now) {
  let x = 0, z = 0, run = held.has('run');
  for (const c of held) { const k = KEYS[c]; x += k === 'r' ? 1 : k === 'l' ? -1 : 0; z += k === 'f' ? 1 : k === 'b' ? -1 : 0; }
  if (stick) { const dx = stick.cx - stick.x, dy = stick.cy - stick.y, d = Math.hypot(dx, dy); if (d > 10) { x = dx / d; z = -dy / d; run = d > 62; } }
  const d = Math.hypot(x, z);
  let msg = '0,0,0';
  if (d) { const a = Math.atan2(x, z), s = yaw - a; msg = `${Math.sin(s).toFixed(2)},${Math.cos(s).toFixed(2)},${run ? 1 : 0}`; }
  if (msg !== sent && (now - sentAt > 45 || !d)) { sent = msg; sentAt = now; const [dx, dz, r] = msg.split(',').map(Number); link?.send({ t: 'move', dx, dz, run: r === 1 }); }
  return sent.split(',').map(Number);
}

// ---- Every frame ----
const target = new THREE.Vector3(), want = new THREE.Vector3(), v = new THREE.Vector3();
let before = performance.now(), camFar = far, slow = 0, drawn = 0;
const turnTo = (from, to, k) => from + Math.atan2(Math.sin(to - from), Math.cos(to - from)) * k;

function frame(now) {
  requestAnimationFrame(frame);
  const real = (now - before) / 1000, dt = Math.min(0.1, real);
  before = now;
  // If the computer can't keep up, draw fewer pixels.
  slow = Math.max(0, slow + (real > 1 / 28 ? real : -real));
  if (slow > 2.5 && ratio > 0.65 && !asked) { ratio *= 0.82; slow = 0; resize(); }

  const mine = joined && link ? me() : null;
  for (const p of players.values()) {
    const ox = p.x, oz = p.z;
    if (p === mine) {
      const [dx, dz, run] = steer(now), stopped = !dx && !dz;
      step(p, dx, dz, run === 1, dt); // move at once, then settle on the server's answer
      if (!stopped) p.a = Math.atan2(dx, dz);
      const off = Math.hypot(p.tx - p.x, p.tz - p.z);
      if (off > 4) { p.x = p.tx; p.z = p.tz; }
      else if (stopped && !p.gait) { const k = 1 - Math.exp(-dt * 8); p.x += (p.tx - p.x) * k; p.z += (p.tz - p.z) * k; }
      p.pace = stopped ? 0 : Math.hypot(p.x - ox, p.z - oz) / Math.max(dt, 1e-3);
    } else {
      const k = 1 - Math.exp(-dt * 11);
      p.x += (p.tx - p.x) * k; p.z += (p.tz - p.z) * k;
      p.pace = [0, WALK, RUN][p.gait];
    }
    p.face = turnTo(p.face, p.a, 1 - Math.exp(-dt * 11));
    if (p.person) { p.person.object.position.set(p.x, height(p.x, p.z), p.z); p.person.object.rotation.y = p.face; p.person.update(dt, p.pace); }
  }

  const who = me();
  if (joined && who) {
    // Behind and above, pulled in if a trunk or a hill is in the way.
    const ground = height(who.x, who.z), side = 0;
    target.set(who.x - Math.cos(yaw) * side, ground + 1.52, who.z + Math.sin(yaw) * side);
    v.set(-Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch));
    let room = far;
    for (const t of TREES) {
      const ax = t.x - target.x, az = t.z - target.z, along = ax * v.x + az * v.z;
      if (along > 0.3 && along < room && Math.abs(ax * v.z - az * v.x) < t.r + 0.15) room = Math.max(0.9, along - 0.4);
    }
    camFar += (room - camFar) * (1 - Math.exp(-dt * (room < camFar ? 18 : 4)));
    want.copy(target).addScaledVector(v, camFar);
    want.y = Math.max(want.y, height(want.x, want.z) + 0.25);
    camera.position.copy(want);
    camera.lookAt(target);
    if (who.person) who.person.object.visible = camFar > 0.7;
  } else {
    const g = height(SPAWN.x, SPAWN.z), wide = camera.aspect > 1, t = now / 7000;
    model?.update(dt, 0);
    camera.position.set(SPAWN.x + Math.sin(t) * 0.25 + 0.5, g + 1.5, SPAWN.z + (wide ? 2.9 : 3.5));
    camera.lookAt(SPAWN.x + (wide ? -0.8 : 0), g + (wide ? 1.12 : 0.62), SPAWN.z);
  }
  const at = joined && who ? who : SPAWN;
  place.follow(at.x, height(at.x, at.z), at.z, now, camera);
  if (asked !== 'test' || drawn++ < 3) composer ? composer.render(dt) : renderer.render(place.scene, camera);

  for (const p of players.values()) {
    v.set(p.x, height(p.x, p.z) + 1.93, p.z);
    const d = v.distanceTo(camera.position);
    v.project(camera);
    p.tag.hidden = v.z > 1 || d > 45;
    p.tag.style.transform = `translate(-50%,-100%) translate(${((v.x + 1) / 2) * innerWidth}px,${((1 - v.y) / 2) * innerHeight}px)`;
    p.tag.style.opacity = p === who && p.tag.firstChild.hidden ? 0 : Math.min(1, (50 - d) / 20);
  }
  if (joined && who && asked !== 'test') drawMap($('map'), who, players.values(), yaw);
  const s = $('stick');
  s.hidden = !stick;
  if (stick) { const x = stick.cx - stick.x, y = stick.cy - stick.y, k = Math.min(1, 62 / (Math.hypot(x, y) || 1)); s.style.transform = `translate(${stick.x}px,${stick.y}px)`; s.firstChild.style.transform = `translate(${x * k}px,${y * k}px)`; }
}

// ---- Start ----
let loaded = 0;
THREE.DefaultLoadingManager.onProgress = (_, done, total) => { loaded = Math.max(loaded, Math.round((done / Math.max(total, 24)) * 100)); if (!place) status(`Loading the valley… ${Math.min(99, loaded)}%`); };
status('Loading the valley…');
try {
  const built = await buildPlace(renderer, high);
  place = built;
  await show(look);
  if (high) {
    composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 }));
    composer.addPass(new RenderPass(place.scene, camera));
    composer.addPass(new UnrealBloomPass(new THREE.Vector2(256, 256), 0.3, 0.8, 0.88));
    composer.addPass(new OutputPass());
    resize();
  }
  status('');
  document.querySelector('.go').disabled = false;
  $('join').classList.add('ready');
  requestAnimationFrame(frame);
} catch (e) {
  console.error(e);
  status('The 3D world could not load. Check the connection and reload.');
}
