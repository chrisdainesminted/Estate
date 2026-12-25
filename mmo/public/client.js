import { TILE, W, H, SPEED, step, facing } from './world.js';
import { ground, props, personSprite, LOOK_COUNT } from './art.js';

const $ = (id) => document.getElementById(id);
const canvas = $('game'), g = canvas.getContext('2d');
const players = new Map(); // id -> what we draw; tx, ty is where the server says they are
let myId = null, link = null, joined = false, retry = 0;
const me = () => players.get(myId);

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
let look = Math.min(LOOK_COUNT - 1, Math.max(0, Number(store.get('lr-look')) || 0));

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

const add = (p) => players.set(p.id, { ...p, tx: p.x, ty: p.y, moving: 0, walk: 0 });

function receive(m) {
  if (m.t === 'welcome') {
    players.clear();
    m.players.forEach(add);
    myId = m.id;
    if (!joined) note('Welcome to town.');
    joined = true; retry = 0; sent = '0,0';
    status('');
    $('join').hidden = true; $('hud').hidden = false;
    if (document.activeElement) document.activeElement.blur();
  } else if (m.t === 'error') {
    $('problem').textContent = m.text;
    joined = false;
    $('join').hidden = false; $('hud').hidden = true;
    status('');
    link?.close();
  } else if (m.t === 'joined') { add(m.p); note(`${m.p.name} arrived.`); }
  else if (m.t === 'left') { const p = players.get(m.id); if (p) note(`${p.name} left.`); players.delete(m.id); }
  else if (m.t === 'pos') {
    for (const [id, x, y, f, moving] of m.p) {
      const p = players.get(id);
      if (!p) continue;
      p.tx = x; p.ty = y; p.moving = moving;
      if (id !== myId) p.f = f;
    }
  } else if (m.t === 'chat') {
    const p = players.get(m.id);
    if (p) { p.say = m.text; p.sayUntil = performance.now() + 5000; }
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

// ---- Join screen and chat ----
for (let i = 0; i < LOOK_COUNT; i++) {
  const b = document.createElement('button');
  b.type = 'button';
  b.setAttribute('aria-label', `Character ${i + 1}`);
  b.setAttribute('aria-pressed', i === look);
  const c = document.createElement('canvas');
  c.width = 16; c.height = 20;
  c.getContext('2d').drawImage(personSprite(i, 'd', 0), 0, 0);
  b.append(c);
  b.onclick = () => { look = i; [...$('looks').children].forEach((el, j) => el.setAttribute('aria-pressed', j === i)); };
  $('looks').append(b);
}
$('name').value = store.get('lr-name') ?? '';
$('enter').onsubmit = (e) => {
  e.preventDefault();
  if (link) return;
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
const KEYS = { ArrowUp: 'u', KeyW: 'u', ArrowDown: 'd', KeyS: 'd', ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r' };
let stick = null, sent = '0,0', sentAt = 0;
addEventListener('keydown', (e) => {
  if (!joined || e.target.tagName === 'INPUT') { if (e.key === 'Escape') e.target.blur(); return; }
  if (e.key === 'Enter' && e.target.tagName !== 'BUTTON') { e.preventDefault(); $('text').focus(); }
  if (KEYS[e.code] && !e.ctrlKey && !e.metaKey && !e.altKey) { held.add(e.code); e.preventDefault(); }
});
addEventListener('keyup', (e) => held.delete(e.code));
const letGo = () => { held.clear(); stick = null; };
addEventListener('blur', letGo);
document.addEventListener('visibilitychange', () => { if (document.hidden) { letGo(); steer(performance.now()); } });
$('text').addEventListener('focus', letGo);
canvas.addEventListener('pointerdown', (e) => {
  if (!joined || stick) return;
  $('text').blur();
  stick = { id: e.pointerId, x: e.clientX, y: e.clientY, cx: e.clientX, cy: e.clientY };
  canvas.setPointerCapture(e.pointerId);
});
canvas.addEventListener('pointermove', (e) => { if (stick?.id === e.pointerId) { stick.cx = e.clientX; stick.cy = e.clientY; } });
for (const t of ['pointerup', 'pointercancel']) canvas.addEventListener(t, (e) => { if (stick?.id === e.pointerId) stick = null; });

function direction() {
  let dx = 0, dy = 0;
  for (const c of held) { const k = KEYS[c]; if (k === 'l') dx = Math.max(-1, dx - 1); if (k === 'r') dx = Math.min(1, dx + 1); if (k === 'u') dy = Math.max(-1, dy - 1); if (k === 'd') dy = Math.min(1, dy + 1); }
  if (stick) {
    const x = stick.cx - stick.x, y = stick.cy - stick.y, d = Math.hypot(x, y);
    if (d > 10) { const a = Math.round(Math.atan2(y, x) / (Math.PI / 8)) * (Math.PI / 8); dx = Math.round(Math.cos(a) * 100) / 100; dy = Math.round(Math.sin(a) * 100) / 100; }
  }
  return [dx, dy];
}
function steer(now) {
  const [dx, dy] = direction();
  if (`${dx},${dy}` !== sent && (now - sentAt > 40 || (!dx && !dy))) { sent = `${dx},${dy}`; sentAt = now; link?.send({ t: 'move', dx, dy }); }
  return sent.split(',').map(Number);
}

// ---- Drawing ----
let zoom = 3, dpr = 1, before = performance.now();
function resize() {
  dpr = Math.min(3, devicePixelRatio || 1);
  canvas.width = Math.round(innerWidth * dpr); canvas.height = Math.round(innerHeight * dpr);
  zoom = Math.max(2, Math.min(5, Math.round(Math.min(innerWidth / 200, innerHeight / 180))));
}
addEventListener('resize', resize);
resize();

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (now - before) / 1000);
  before = now;
  const mine = joined && link ? me() : null;
  if (mine) {
    // Move at once, without waiting for the server, then settle on its answer.
    const [dx, dy] = steer(now);
    step(mine, dx, dy, dt);
    mine.f = facing(dx, dy, mine.f);
    const off = Math.hypot(mine.tx - mine.x, mine.ty - mine.y);
    const stopped = !dx && !dy;
    if (off > SPEED) { mine.x = mine.tx; mine.y = mine.ty; }
    else if (stopped && !mine.moving) { const k = 1 - Math.exp(-dt * 10); mine.x += (mine.tx - mine.x) * k; mine.y += (mine.ty - mine.y) * k; }
    mine.walk = stopped ? 0 : mine.walk + dt;
  }
  for (const p of players.values()) if (p !== mine) {
    const k = 1 - Math.exp(-dt * 14);
    p.x += (p.tx - p.x) * k; p.y += (p.ty - p.y) * k;
    p.walk = p.moving ? p.walk + dt : 0;
  }
  draw(now);
}

function draw(now) {
  const s = zoom * dpr, vw = canvas.width / s, vh = canvas.height / s;
  const eye = me() ?? { x: 24 * TILE + Math.sin(now / 9000) * 90, y: 18 * TILE };
  const clamp = (v, size, view) => view >= size ? (size - view) / 2 : Math.max(0, Math.min(size - view, v - view / 2));
  const cx = Math.round(clamp(eye.x, W * TILE, vw) * s) / s, cy = Math.round(clamp(eye.y - 8, H * TILE, vh) * s) / s;
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.fillStyle = '#24523a'; g.fillRect(0, 0, canvas.width, canvas.height);
  g.setTransform(s, 0, 0, s, -cx * s, -cy * s);
  g.imageSmoothingEnabled = false;
  g.drawImage(ground, 0, 0);

  const items = props.filter((p) => p.x < cx + vw && p.x + p.img.width > cx && p.y < cy + vh && p.y + p.img.height > cy);
  g.fillStyle = '#12332a55';
  const shadow = (x, y, w) => { g.beginPath(); g.ellipse(x, y, w, w * 0.4, 0, 0, 7); g.fill(); };
  for (const p of items) if (p.shade) shadow(p.x + 14, p.foot, p.shade);
  for (const p of players.values()) { shadow(p.x, p.y, 6); items.push({ player: p, foot: p.y }); }
  items.sort((a, b) => a.foot - b.foot);
  for (const it of items) {
    if (!it.player) { g.drawImage(it.img, it.x, it.y); continue; }
    const p = it.player, n = p.walk ? 1 + (Math.floor(p.walk * 7) % 2) : 0;
    g.drawImage(personSprite(p.look, p.f, n), Math.round((p.x - 8) * s) / s, Math.round((p.y - 18) * s) / s);
  }

  // Names and speech at full screen resolution, so they stay sharp.
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.textAlign = 'center';
  g.lineJoin = 'round';
  for (const p of players.values()) {
    const x = (p.x - cx) * zoom, y = (p.y - 21 - cy) * zoom;
    g.font = '600 14px system-ui, sans-serif';
    g.lineWidth = 4; g.strokeStyle = '#0e2828'; g.strokeText(p.name, x, y);
    g.fillStyle = p.id === myId ? '#ffd15c' : '#fff'; g.fillText(p.name, x, y);
    if (p.say && now < p.sayUntil) bubble(p.say, x, y - 20);
  }
  if (stick) {
    g.strokeStyle = '#ffffff90'; g.lineWidth = 3; g.beginPath(); g.arc(stick.x, stick.y, 44, 0, 7); g.stroke();
    const x = stick.cx - stick.x, y = stick.cy - stick.y, k = Math.min(1, 44 / (Math.hypot(x, y) || 1));
    g.fillStyle = '#ffffffb0'; g.beginPath(); g.arc(stick.x + x * k, stick.y + y * k, 20, 0, 7); g.fill();
  }
}

function bubble(text, x, y) {
  g.font = '14px system-ui, sans-serif';
  const lines = [''];
  for (const ch of Array.from(text)) {
    const last = lines.length - 1;
    if (g.measureText(lines[last] + ch).width <= 190) { lines[last] += ch; continue; }
    if (last === 2) { lines[2] = `${lines[2].slice(0, -1)}…`; break; }
    const gap = lines[last].lastIndexOf(' '); // wrap at a word when there is one
    if (gap > 0 && ch !== ' ') { lines.push(lines[last].slice(gap + 1) + ch); lines[last] = lines[last].slice(0, gap); } else lines.push(ch.trim());
  }
  const w = Math.max(...lines.map((l) => g.measureText(l).width)) + 18, h = lines.length * 18 + 10, top = y - h;
  g.fillStyle = '#fffdf2'; g.strokeStyle = '#0e2828'; g.lineWidth = 2;
  g.beginPath(); g.roundRect(x - w / 2, top, w, h, 6); g.fill(); g.stroke();
  g.beginPath(); g.moveTo(x - 5, y); g.lineTo(x, y + 6); g.lineTo(x + 5, y); g.fill();
  g.fillStyle = '#1d2b2b';
  lines.forEach((l, i) => g.fillText(l, x, top + 18 + i * 18));
}
requestAnimationFrame(frame);
