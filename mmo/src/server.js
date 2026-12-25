import { DurableObject } from 'cloudflare:workers';
import { Zone, TICK_MS } from '../public/zone.js';

const GONE_MS = 150_000; // no ping for this long: the player has lost connection
const MAX_MESSAGES_PER_SECOND = 60;

export default {
  async fetch(req, env) {
    if (new URL(req.url).pathname !== '/ws') return env.ASSETS?.fetch(req) ?? new Response('Not found', { status: 404 });
    if (req.headers.get('Upgrade') !== 'websocket') return new Response('Expected a WebSocket', { status: 426 });
    // One object per zone. The town and dungeon will get names of their own.
    return env.ZONE.getByName('forest').fetch(req);
  },
};

// One zone, live. It ticks only while someone is walking; the rest of the time
// Cloudflare can put it to sleep with the connections open, so each player's
// state is also kept on their socket and read back on waking.
export class ZoneServer extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.zone = new Zone();
    this.rates = new Map();
    this.timer = null;
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
    for (const ws of ctx.getWebSockets()) {
      const a = ws.deserializeAttachment();
      if (a?.player) this.zone.restore(a.player);
    }
  }

  fetch() {
    const { 0: client, 1: server } = new WebSocketPair();
    this.ctx.acceptWebSocket(server);
    server.serializeAttachment({ id: crypto.randomUUID().slice(0, 8), at: Date.now() });
    return new Response(null, { status: 101, webSocket: client });
  }

  webSocketMessage(ws, raw) {
    const { id } = ws.deserializeAttachment();
    if (typeof raw !== 'string' || raw.length > 1000 || this.flooding(id)) return ws.close(1008, 'Too much');
    let m;
    try { m = JSON.parse(raw); } catch { return; }
    if (!m || typeof m !== 'object') return;

    if (m.t === 'join') {
      this.dropGone();
      const old = this.zone.players.has(id) ? null : this.zone.byKey(m.key);
      if (old) this.remove(this.socketOf(old.id), 4001);
      const p = this.zone.join(id, m.name, m.look);
      if (p.error) return this.send(ws, { t: 'error', text: p.error });
      if (old) Object.assign(p, { x: old.x, z: old.z, a: old.a });
      if (typeof m.key === 'string') p.key = m.key.slice(0, 64);
      this.save(ws, id);
      this.send(ws, { t: 'welcome', id, players: this.zone.everyone() });
      this.broadcast({ t: 'joined', p: this.zone.pub(id) }, ws);
    } else if (m.t === 'move') {
      this.zone.move(id, m.dx, m.dz, m.run);
      if (this.zone.moving) this.startTicking();
    } else if (m.t === 'chat') {
      const text = this.zone.chat(id, m.text, Date.now());
      if (text) this.broadcast({ t: 'chat', id, name: this.zone.players.get(id).name, text });
    }
  }

  webSocketClose(ws) { this.remove(ws); }
  webSocketError(ws) { this.remove(ws); }

  socketOf(id) { return this.ctx.getWebSockets().find((ws) => ws.deserializeAttachment().id === id); }

  // Code 4001 tells a browser it was replaced by a newer tab, so it won't reconnect.
  remove(ws, code = 1000) {
    if (!ws) return;
    const { id } = ws.deserializeAttachment();
    this.rates.delete(id);
    try { ws.close(code); } catch { /* already closed */ }
    if (this.zone.leave(id)) this.broadcast({ t: 'left', id }, ws);
  }

  startTicking() {
    if (this.timer) return;
    this.zone.last = Date.now();
    this.timer = setInterval(() => {
      this.zone.tick(Date.now());
      this.broadcast({ t: 'pos', p: this.zone.positions() });
      if (this.zone.moving) return;
      clearInterval(this.timer);
      this.timer = null;
      for (const ws of this.ctx.getWebSockets()) this.save(ws, ws.deserializeAttachment().id);
    }, TICK_MS);
  }

  save(ws, id) {
    if (!this.zone.players.has(id)) return;
    const a = ws.deserializeAttachment();
    ws.serializeAttachment({ ...a, player: { ...this.zone.pub(id), key: this.zone.players.get(id).key } });
  }

  dropGone() {
    for (const ws of this.ctx.getWebSockets()) {
      const seen = this.ctx.getWebSocketAutoResponseTimestamp(ws)?.getTime() ?? ws.deserializeAttachment().at;
      if (Date.now() - seen > GONE_MS) this.remove(ws);
    }
  }

  flooding(id) {
    const now = Date.now();
    const r = this.rates.get(id);
    if (!r || now - r.from > 1000) { this.rates.set(id, { from: now, n: 1 }); return false; }
    return ++r.n > MAX_MESSAGES_PER_SECOND;
  }

  send(ws, m) { try { ws.send(JSON.stringify(m)); } catch { /* closing */ } }

  broadcast(m, except) {
    const s = JSON.stringify(m);
    for (const ws of this.ctx.getWebSockets()) {
      if (ws === except || !this.zone.players.has(ws.deserializeAttachment().id)) continue;
      try { ws.send(s); } catch { /* closing */ }
    }
  }
}
