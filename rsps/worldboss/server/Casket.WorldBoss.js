/** The window of a world boss's casket: it shakes, bursts open, and everything that was in it shows at once. */
const path = require("path");

/**
 * Each boss's own: the window's number and name, its drawings (windows/casket.mjs), and the models of both caskets, shut and open (vault.mjs, crypt.mjs):
 * the one underground, and the chest that players keep.
 */
const WINDOWS = {
  solgrim: { group: 30133, title: "Solgrim's Casket", look: "casket", art: { rays: 31244, flash: 31245, place: 31246, large: 31247, special: 31248, take: 31249 }, models: { vault: { shut: 65_403, open: 65_404 }, chest: { shut: 65_405, open: 65_406 } } },
  skarn: { group: 30134, title: "Skarn's Casket", look: "blood", art: { rays: 31252, flash: 31253, place: 31254, large: 31255, special: 31256, take: 31257 }, models: { vault: { shut: 65_407, open: 65_408 }, chest: { shut: 65_409, open: 65_410 } } },
};
/** In the frame's inside, 494 by 316: the middle of the casket, and of the row above it. */
const CASKET = [247, 214], ROW = 88, RAYS = 560, GLOW = 320, SLOT = 56, BIG = 92, GAP = 8, MOST = 6;
/** How the window looks at it. */
const LOOK = { rotationX: 130, rotationY: 1750, modelZoom: 860 };
/** By then all of it shows, in ticks: also for somebody whose game page doesn't play the burst. */
const SHOWN = 5;

/**
 * Where everything stands, for a row with one large thing in it: { large: x, small: [x…] }, from the left side. What is
 * left over when there's no middle goes on the right.
 */
function rowOf(count) {
  const wide = BIG + (count - 1) * (SLOT + GAP), left = Math.floor((count - 1) / 2), start = Math.round(CASKET[0] - wide / 2), large = start + left * (SLOT + GAP);
  return { large, small: Array.from({ length: count - 1 }, (_, i) => (i < left ? start + i * (SLOT + GAP) : large + BIG + GAP + (i - left) * (SLOT + GAP))) };
}

/** 2.3M, 171K, 28. */
const short = (count) => (count >= 1e6 ? `${Math.floor(count / 1e5) / 10}M` : count >= 1e4 ? `${Math.floor(count / 1e3)}K` : `${count}`);

/** The window of the boss `key`. `take(player)`: they are done looking. */
function make(key, take) {
  const { group, title, look, art: ART, models: MODELS } = WINDOWS[key];
  const Common = require("../dungeoneering/Common.Dungeoneering"), { Panel, GOLD, DIM } = require(path.join(__dirname, "../dungeoneering/Panels.Dungeoneering"));
  const around = ([x, y], width, height = width) => [Math.round(x - width / 2), Math.round(y - height / 2), width, height];
  const looking = new Map();
  const panel = new Panel(group, title, (p) => {
    const hidden = { isHidden: true, hidden: true }, view = p.put(0, [0, 30, 494, 278]), inside = ([x, y]) => [x, y - 30];
    const rays = p.picture(around(inside(CASKET), RAYS), ART.rays, view, hidden);
    const casket = p.put(6, around(inside(CASKET), 360, 200), { modelType: 1, modelId: MODELS.vault.shut, sequenceId: -1, animationId: -1, ...LOOK }, view);
    const flash = p.picture(around(inside(CASKET), GLOW), ART.flash, view, hidden);
    const top = ROW - BIG / 2, low = ROW - SLOT / 2 + 8;
    const large = { place: p.picture([0, top, BIG, BIG], ART.large, undefined, hidden), special: p.picture([0, top, BIG, BIG], ART.special, undefined, hidden), icon: p.icon([0, top + 4, 81, 72], undefined, true), amount: p.text([0, top + BIG - 22, BIG, 18], "", { xTextAlignment: 1, textColor: GOLD, fontId: 494, ...hidden }) };
    const small = Array.from({ length: MOST - 1 }, () => ({ place: p.picture([0, low, SLOT, SLOT], ART.place, undefined, hidden), icon: p.icon([0, low + 12, 36, 32], undefined, true) }));
    const name = p.text([0, ROW + BIG / 2 + 2, 494, 18], "", { xTextAlignment: 1, textColor: GOLD, fontId: 496, ...hidden }), note = p.text([0, 262, 494, 16], "", { xTextAlignment: 1, textColor: DIM, fontId: 494 });
    const at = around([CASKET[0], 298], 180, 30), press = p.box(at, { opacity: 255, actions: ["Take all"], flags: 2, ...hidden }), button = p.picture(at, ART.take, undefined, hidden);
    p.presses.set(press, (player) => { take(player); p.close(player); });
    return { rays, casket, flash, large, small, name, note, end: [name, press, button] };
  }, look);

  /** `things`: [{ id, count }…], the best one first; `special` is its name if it is something rare, `kind` which casket. Everything rises out of the casket by itself. */
  function show(player, things, special = "", kind = "vault") {
    const { rays, casket, flash, large, small, name, note, end } = panel.parts, sender = player.getPacketSender(), [best, ...rest] = things.slice(0, MOST), row = rowOf(Math.min(MOST, things.length));
    panel.open(player);
    const frame = special ? large.special : large.place, top = ROW - BIG / 2, low = ROW - SLOT / 2 + 8;
    panel.show(player, [rays, flash, large.place, large.special, large.icon, large.amount, ...small.flatMap(({ place, icon }) => [place, icon]), ...end], false);
    sender.sendInterfaceRawModel(casket, MODELS[kind].shut);
    panel.say(player, name, special).say(player, note, "");
    const put = (uid, x, y) => sender.sendInterfacePosition(uid, x, y);
    put(frame, row.large, top); put(large.icon, row.large + 6, top + 4); put(large.amount, row.large, top + BIG - 22);
    panel.say(player, large.amount, best.count > 1 ? short(best.count) : "");
    sender.sendItemOnInterface(large.icon, best.id, 0, best.count);
    rest.forEach(({ id, count }, i) => { put(small[i].place, row.small[i], low); put(small[i].icon, row.small[i] + 10, low + 12); sender.sendItemOnInterface(small[i].icon, id, 0, count); });
    const parts = [[frame, large.icon, large.amount], ...rest.map((_, i) => [small[i].place, small[i].icon])];
    player.getSession()?.sendClientPacket?.(Common.core.encodePluginMessage("worldboss2010:casket", { casket, open: MODELS[kind].open, rays, flash, things: parts, end }));
    const mine = {};
    looking.set(player, mine);
    Common.later(SHOWN, () => {
      if (looking.get(player) !== mine || !player.isRegistered() || !panel.isOpen(player)) return;
      sender.sendInterfaceRawModel(casket, MODELS[kind].open);
      panel.show(player, [rays, ...parts.flat(), ...end], true);
    });
  }
  /** Whoever has shut the window, by whatever way, takes what they saw. */
  function watch() { for (const player of [...looking.keys()]) if (!player.isRegistered() || !panel.isOpen(player)) { looking.delete(player); take(player); } }
  return { panel, show, watch, forget: (player) => looking.delete(player) };
}

module.exports = { make, rowOf, WINDOWS, MOST };
