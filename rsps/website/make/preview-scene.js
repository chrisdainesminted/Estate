/** Stands in for the live scene in the preview: the same `begin`, but it shows a film of it. A stay at each stop repeats, and the moves go as far as the page is scrolled. */
const NEAR = 8, FRAMES = 12, STAY = 60, MOVES = [48, 48, 40, 48];
/** Until how far along the way each piece lasts: a stay, a move, a stay ... */
const UNTIL = [0.1, 0.22, 0.41, 0.51, 0.68, 0.76, 0.87, 1];

export async function begin(canvas, { still = false } = {}) {
  const shapeNow = () => (innerWidth < innerHeight ? "tall" : "wide"), pen = canvas.getContext("2d"), old = document.createElement("canvas"), oldPen = old.getContext("2d");
  let shape = shapeNow();
  const make = () => UNTIL.map((_, i) => ({ stay: i % 2 === 0, count: i % 2 ? MOVES[(i - 1) / 2] : STAY, url: `film/${shape}-${i}.json`, open: new Map(), frames: null }));
  let pieces = make();
  const load = (piece) => (piece.coming ??= fetch(piece.url).then((answer) => { if (!answer.ok) throw new Error(piece.url); return answer.json(); }).then(({ frames }) => { piece.frames = frames; }).catch((error) => { piece.coming = null; throw error; }));
  let busy = 0, now = 0, shown = 0, spot = 0, part = 0, went = 0, before = 0, melt = 0, seen = true, running = 0, drawn = false;
  async function unpack(piece, i) {
    if (!piece.frames || piece.open.has(i) || busy > 4) return;
    busy++; piece.open.set(i, null);
    try { const picture = await createImageBitmap(new Blob([Uint8Array.from(atob(piece.frames[i]), (c) => c.charCodeAt(0))], { type: "image/webp" })); if (piece.open.has(i)) piece.open.set(i, picture); else picture.close(); } catch { piece.open.delete(i); }
    busy--;
  }
  const put = (picture, clear) => { const big = Math.max(canvas.width / picture.width, canvas.height / picture.height), w = picture.width * big, h = picture.height * big; pen.globalAlpha = clear; pen.drawImage(picture, (canvas.width - w) / 2, (canvas.height - h) / 2, w, h); };
  function frame(stamp) {
    running = 0;
    const long = before ? Math.min(100, stamp - before) : 16; before = stamp;
    if (shapeNow() !== shape) { shape = shapeNow(); for (const { open } of pieces) { for (const picture of open.values()) picture?.close(); open.clear(); } pieces = make(); }
    went += (part - went) * (1 - Math.exp(-long / 130));
    if (Math.abs(part - went) < 0.0005) went = part;
    now = UNTIL.findIndex((until) => went <= until); if (now < 0) now = UNTIL.length - 1;
    const piece = pieces[now], from = now ? UNTIL[now - 1] : 0;
    for (const one of [now, now + 1, now + 2, now - 1]) if (pieces[one]) load(pieces[one]).catch(() => {});
    // A stay starts from its beginning, which follows on from the move, or from its end when the page is scrolled back up.
    if (now !== shown && piece.stay) spot = 0;
    spot = piece.stay ? (spot + (still ? 0 : (long / 1000) * FRAMES)) % piece.count : ((went - from) / (UNTIL[now] - from)) * (piece.count - 1);
    const low = Math.floor(spot), high = piece.stay ? (low + 1) % piece.count : Math.min(piece.count - 1, low + 1), near = new Set();
    for (let off = -2; off <= NEAR; off++) for (const i of piece.stay ? [low + off] : [low + off, low - off]) { const one = piece.stay ? (i + piece.count) % piece.count : i; if (one >= 0 && one < piece.count) near.add(one); }
    for (const i of [low, high, ...near]) unpack(piece, i);
    for (const one of pieces) for (const [i, picture] of one.open) if (one === piece ? !near.has(i) : one !== pieces[shown] && !(i === 0 || i === one.count - 1)) { picture?.close(); one.open.delete(i); }
    for (const next of [pieces[now + 1], pieces[now - 1]]) if (next) unpack(next, next === pieces[now + 1] || next.stay ? 0 : next.count - 1);
    const k = Math.min(devicePixelRatio || 1, 2), W = Math.round(canvas.clientWidth * k), H = Math.round(canvas.clientHeight * k), a = piece.open.get(low), b = piece.open.get(high);
    if (W && (a || b)) {
      if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; melt = 0; }
      if (now !== shown) { if (drawn) { old.width = W; old.height = H; oldPen.drawImage(canvas, 0, 0); melt = 1; } shown = now; }
      // Only a stay may show some of two pictures: in a move the camera goes too far between them.
      put(!a || (b && !piece.stay && spot - low > 0.5) ? b : a, 1);
      if (a && b && piece.stay) put(b, spot - low);
      if (melt > 0) { pen.globalAlpha = melt; pen.drawImage(old, 0, 0); melt = Math.max(0, melt - long / 280); }
      drawn = true;
    }
    go();
  }
  const go = () => { if (!running && seen && !document.hidden) running = requestAnimationFrame(frame); };
  new IntersectionObserver(([one]) => { seen = one.isIntersecting; if (seen) { before = 0; go(); } }).observe(canvas);
  document.addEventListener("visibilitychange", () => { before = 0; go(); });
  await load(pieces[0]);
  go();
  for (let i = 0; i < 100 && !drawn; i++) await new Promise((done) => { setTimeout(done, 50); });
  return { look() {}, provoke() {}, under: () => null, scroll: (to) => { part = Math.max(0, Math.min(1, to)); } };
}
