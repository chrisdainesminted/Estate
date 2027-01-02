/** What everybody at a world boss sees: its health at the top of the screen, and the five who did the most damage on the left. */
const path = require("path");
const { SHOWN, top } = require("./Rules.WorldBoss");

const GROUP = 30132, SLOT = (161 << 16) | 1;
const BAR = { width: 340, height: 20 }, LIST = { width: 178, row: 17, head: 22 };
const SMALL = 494, PLAIN = 495, ORANGE = 0xff981f, PALE = 0xffffff, OWN = 0xffe14a;
const BACK = 0x28231c, LINE = 0x0c0a08, EDGE = 0x4a4136, GREEN = 0x00b400, RED = 0xa00000, GOLD = 0x7a5c14;
/** The game sends a colour of words with five bits each for red, green and blue. */
const small = (colour) => (((colour >> 19) & 31) << 10) | (((colour >> 11) & 31) << 5) | ((colour >> 3) & 31);
let api = null, parts = null;
/** player -> what their game was told last. */
const told = new WeakMap();

function makeWindow(given) {
  api = given;
  const { createWidgetGroup } = require(path.join(__dirname, "../../interface/widgetGroup")), group = createWidgetGroup(GROUP);
  let next = 0;
  const put = (type, parent, [x, y, width, height], more) => group.add(next++, parent, { type, rawX: x, rawY: y, rawWidth: width, rawHeight: height, width, height, ...more });
  const box = (parent, at, color, more) => put(3, parent, at, { filled: true, color, mouseOverColor: color, opacity: 0, ...more });
  const words = (parent, at, more) => put(4, parent, at, { text: "", fontId: PLAIN, textColor: PALE, textShadowed: true, xTextAlignment: 1, yTextAlignment: 1, ...more });
  /** A dark box with a dark line and a lighter one around it. */
  const frame = (parent, [x, y, width, height], more) => {
    const all = put(0, parent, [x, y, width, height], more);
    box(all, [0, 0, width, height], LINE);
    box(all, [1, 1, width - 2, height - 2], EDGE);
    box(all, [2, 2, width - 4, height - 4], BACK);
    return all;
  };
  /** A bar that empties: the box in it is as wide as the bar, and moves out of it to the left. */
  const bar = (parent, [x, y, width, height], color, more) => {
    const hole = put(0, parent, [x, y, width, height], more);
    return box(hole, [0, 0, width, height], color);
  };
  const root = put(0, -1, [0, 0, 0, 0], { widthMode: 1, heightMode: 1 });
  const health = frame(root, [0, 6, BAR.width + 12, 48], { xPositionMode: 1 });
  const name = words(health, [0, 3, BAR.width + 12, 19], { textColor: ORANGE });
  box(health, [5, 22, BAR.width + 2, BAR.height + 2], LINE);
  box(health, [6, 23, BAR.width, BAR.height], RED);
  const left = bar(health, [6, 23, BAR.width, BAR.height], GREEN), count = words(health, [6, 23, BAR.width, BAR.height]);
  const list = frame(root, [8, 34, LIST.width, LIST.head + SHOWN * LIST.row + 5]);
  words(list, [0, 3, LIST.width, 18], { textColor: ORANGE, text: "Most damage" });
  const rows = Array.from({ length: SHOWN }, (_, i) => {
    const y = LIST.head + i * LIST.row, wide = LIST.width - 10, row = put(0, list, [5, y, wide, LIST.row], {}), fill = bar(row, [0, 0, wide, LIST.row - 1], GOLD);
    return { row, fill, name: words(row, [4, 0, wide - 74, LIST.row - 1], { fontId: SMALL, xTextAlignment: 0 }), done: words(row, [wide - 74, 0, 70, LIST.row - 1], { fontId: SMALL, xTextAlignment: 2 }), wide };
  });
  parts = { name, left, count, rows };
  api.registerCustomInterface({ groupId: GROUP, widgets: group.widgets, scroll: [] });
}

/** Tells a player's game only what has changed. */
function put(player, seen, key, value, send) {
  if (seen[key] === value) return;
  seen[key] = value;
  send(player.getPacketSender(), value);
}
const health = (now, most) => `${now.toLocaleString("en")} / ${most.toLocaleString("en")} (${((now / most) * 100).toFixed(1)}%)`;

/** `boss` is { npc, name, now, most, damage, called(name) }: `called` gives the name to show. */
function show(player, boss) {
  let seen = told.get(player);
  if (!seen) {
    told.set(player, (seen = {}));
    player.getPacketSender().sendSubInterface(SLOT, GROUP, 1);
  }
  // The game's own bar for whatever one fights leaves a boss alone that it has heard of here.
  put(player, seen, "npc", boss.npc, (_, npcId) => api.emitCustomEvent("boss-hud:update", { player, npcId }));
  const say = (key, uid, words) => put(player, seen, key, words, (send) => send.sendString(words, uid));
  const slide = (key, uid, x) => put(player, seen, key, x, (send) => send.sendInterfacePosition(uid, x, 0));
  const now = Math.max(0, boss.now);
  say("name", parts.name, boss.name);
  say("health", parts.count, health(now, boss.most));
  slide("left", parts.left, Math.round((now / boss.most - 1) * BAR.width));
  const best = top(boss.damage);
  parts.rows.forEach(({ row, fill, name, done, wide }, i) => {
    const one = best[i];
    put(player, seen, `row${i}`, Boolean(one), (send, on) => send.sendInterfaceDisplayState(row, !on));
    if (!one) return;
    say(`who${i}`, name, `${i + 1}. ${boss.called(one.name)}`);
    say(`done${i}`, done, `${one.damage.toLocaleString("en")} (${Math.round(one.part * 100)}%)`);
    put(player, seen, `own${i}`, one.name === player.getUsername() ? OWN : PALE, (send, colour) => send.sendInterfaceColour(name, small(colour)));
    slide(`fill${i}`, fill, Math.round((one.beside - 1) * wide));
  });
}
function hide(player) {
  if (!told.delete(player) || !player.isRegistered()) return;
  player.getPacketSender().closeSubInterface(SLOT);
}

/** Something else has closed it: it opens again at the next `show`. */
const forget = (player) => told.delete(player);

module.exports = { GROUP, makeWindow, show, hide, forget, health };
