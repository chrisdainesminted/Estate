// Stands in for the server in the preview: the same Zone rules, run in the
// browser, with nobody else around.
import { Zone, TICK_MS } from '../public/zone.js';

globalThis.makeLink = ({ open, message, close }) => {
  const zone = new Zone();
  const later = (m) => setTimeout(() => message(m), 0);
  const timer = setInterval(() => {
    if (!zone.moving) { zone.last = 0; return; }
    zone.tick(Date.now());
    message({ t: 'pos', p: zone.positions() });
  }, TICK_MS);
  setTimeout(open, 0);
  return {
    send(m) {
      if (m.t === 'join') { const p = zone.join('me', m.name); later(p.error ? { t: 'error', text: p.error } : { t: 'welcome', id: 'me', players: zone.everyone() }); }
      if (m.t === 'move') zone.move('me', m.dx, m.dz, m.sprint);
    },
    close() { clearInterval(timer); setTimeout(close, 0, 1000); },
  };
};
