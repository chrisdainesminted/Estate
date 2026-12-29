/**
 * A film that goes as far as the page is scrolled. Its pictures come in packs ({ frames: [a WebP, in base64] }) and only
 * those near the one that shows are unpacked, so that a phone doesn't run out of memory.
 */
const NEAR = 7;
export function film(canvas, { onShow = () => {} } = {}) {
  const pen = canvas.getContext("2d"), packs = [], open = new Map();
  let want = 0, at = -1, shown = null, running = 0, before = 0, busy = 0;
  const count = () => packs.reduce((sum, pack) => sum + pack.count, 0);
  function bytes(i) {
    for (const pack of packs) { if (i < pack.count) return pack.frames?.[i]; i -= pack.count; }
    return undefined;
  }
  async function unpack(i) {
    const text = bytes(i);
    if (!text || open.has(i) || busy > 3) return;
    busy++; open.set(i, null);
    try {
      const picture = await createImageBitmap(new Blob([Uint8Array.from(atob(text), (c) => c.charCodeAt(0))], { type: "image/webp" }));
      if (open.has(i) && bytes(i) === text) open.set(i, picture); else picture.close();
    } catch { open.delete(i); }
    busy--; go();
  }
  /** The picture that is wanted, or the nearest one that is ready. */
  function nearest(i) {
    for (let off = 0; off <= NEAR * 2; off++) for (const one of [i - off, i + off]) if (open.get(one)) return one;
    return -1;
  }
  /** Between two pictures it shows some of both, so that few of them make a smooth film. */
  function draw(spot) {
    const low = Math.floor(spot), both = open.get(low) && open.get(low + 1) && spot > low, first = both ? low : nearest(Math.round(spot)), { clientWidth: w, clientHeight: h } = canvas, k = Math.min(devicePixelRatio || 1, 2), name = both ? spot.toFixed(2) : String(first);
    if (first < 0 || !w) return;
    const W = Math.round(w * k), H = Math.round(h * k);
    if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; shown = null; }
    if (shown === name) return;
    const put = (picture, clear) => { const big = Math.max(W / picture.width, H / picture.height), x = picture.width * big, y = picture.height * big; pen.globalAlpha = clear; pen.drawImage(picture, (W - x) / 2, (H - y) / 2, x, y); };
    put(open.get(first), 1);
    if (both) put(open.get(low + 1), spot - low);
    shown = name; onShow();
  }
  function step(stamp) {
    running = 0;
    const long = before ? Math.min(100, stamp - before) : 16; before = stamp;
    if (at < 0) at = want;
    at += (want - at) * (1 - Math.exp(-long / 90));
    if (Math.abs(want - at) < 0.02) at = want;
    const mid = Math.round(at), all = count();
    if (!all) return;
    for (const [i, picture] of open) if (Math.abs(i - mid) > NEAR + 2) { picture?.close(); open.delete(i); }
    for (let off = 0; off <= NEAR; off++) for (const i of [mid + off, mid - off]) if (i >= 0 && i < all) unpack(i);
    draw(at);
    if (at !== want || busy) go(); else before = 0;
  }
  const go = () => { running ||= requestAnimationFrame(step); };
  new ResizeObserver(() => { shown = null; go(); }).observe(canvas);
  return {
    /** Starts over with other packs. */
    clear() { for (const picture of open.values()) picture?.close(); open.clear(); packs.length = 0; go(); },
    /** Says that a pack of `many` pictures comes next. They're fetched when `load` of it is called. */
    add(url, many) {
      const pack = { count: many, frames: null, load: () => (pack.coming ??= fetch(url).then((answer) => { if (!answer.ok) throw new Error(`${url}: ${answer.status}`); return answer.json(); }).then(({ frames }) => { pack.frames = frames; go(); }, (error) => { pack.coming = null; throw error; })) };
      packs.push(pack);
      return pack;
    },
    /** Shows a picture, by number. It gets there smoothly. */
    show(i) { want = Math.max(0, Math.min(count() - 1, Math.round(i))); go(); },
    get ready() { return shown !== null; },
  };
}
