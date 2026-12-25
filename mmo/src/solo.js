// Stands in for the server in the one-file preview: the same Zone rules, run in
// the browser, with a few computer-controlled villagers for company.
import { Zone, TICK_MS } from '../public/zone.js';

globalThis.makeLink = ({ open, message, close }) => {
  const zone = new Zone();
  const lines = ['Good light for a walk.', 'They say the castle gates open soon.', 'The trail goes on past the hill.', 'Mind the oven, it is hot.'];
  const folk = [['Maren', 1], ['Tobin', 2], ['Isolde', 3]].map(([name, look], i) => { zone.join(`v${i}`, name, look); return `v${i}`; });
  const later = (m) => setTimeout(() => message(m), 0);
  const timer = setInterval(() => {
    for (const id of folk) {
      if (Math.random() < 0.02) { const a = Math.floor(Math.random() * 16) * Math.PI / 8; zone.move(id, Math.cos(a), Math.sin(a), Math.random() < 0.15); }
      else if (Math.random() < 0.03) zone.move(id, 0, 0, false);
      if (Math.random() < 0.0012) talk(id, lines[Math.floor(Math.random() * lines.length)]);
    }
    zone.tick(Date.now());
    if (zone.players.has('me')) message({ t: 'pos', p: zone.positions() });
  }, TICK_MS);
  const talk = (id, text) => { const t = zone.chat(id, text, Date.now()); if (t && zone.players.has('me')) later({ t: 'chat', id, name: zone.players.get(id).name, text: t }); };
  setTimeout(open, 0);
  return {
    send(m) {
      if (m.t === 'join') { const p = zone.join('me', m.name, m.look); later(p.error ? { t: 'error', text: p.error } : { t: 'welcome', id: 'me', players: zone.everyone() }); }
      if (m.t === 'move') zone.move('me', m.dx, m.dz, m.run);
      if (m.t === 'chat') talk('me', m.text);
    },
    close() { clearInterval(timer); setTimeout(close, 0, 1000); },
  };
};
