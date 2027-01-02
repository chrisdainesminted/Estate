/** What everybody at the Gilded Vein sees: the gold that is left and the time at the top, and the five who did the most work on the left. */
const path = require("path");

const GROUP = 30147, SLOT = (161 << 16) | 1, SHOWN = 5;
const BAR = { width: 340, height: 20 }, LIST = { width: 178, row: 17, head: 22 };
const SMALL = 494, PLAIN = 495, ORANGE = 0xff981f, PALE = 0xffffff;
const BACK = 0x28231c, LINE = 0x0c0a08, EDGE = 0x4a4136, GOLD = 0x9c7a14, EMPTY = 0x3c3218;
let api = null, parts = null;
/** player -> what their game was told last. */
const told = new WeakMap();

function makeWindow(given) {
  api = given;
  const { createWidgetGroup } = require(path.join(__dirname, "../../interface/widgetGroup")), group = createWidgetGroup(GROUP);
  let next = 0;
  const put = (type, parent, [x, y, width, height], more) => group.add(next++, parent, { type, rawX: x, rawY: y, rawWidth: width, rawHeight: height, width, height, ...more });
  const box = (parent, at, color) => put(3, parent, at, { filled: true, color, mouseOverColor: color, opacity: 0 });
  const words = (parent, at, more) => put(4, parent, at, { text: "", fontId: PLAIN, textColor: PALE, textShadowed: true, xTextAlignment: 1, yTextAlignment: 1, ...more });
  const frame = (parent, [x, y, width, height], more) => {
    const all = put(0, parent, [x, y, width, height], more);
    box(all, [0, 0, width, height], LINE);
    box(all, [1, 1, width - 2, height - 2], EDGE);
    box(all, [2, 2, width - 4, height - 4], BACK);
    return all;
  };
  const root = put(0, -1, [0, 0, 0, 0], { widthMode: 1, heightMode: 1 });
  const top = frame(root, [0, 6, BAR.width + 12, 48], { xPositionMode: 1 });
  const name = words(top, [0, 3, BAR.width + 12, 19], { textColor: ORANGE });
  box(top, [5, 22, BAR.width + 2, BAR.height + 2], LINE);
  box(top, [6, 23, BAR.width, BAR.height], EMPTY);
  // The gold moves out to the left of its place as it is used up.
  const left = box(put(0, top, [6, 23, BAR.width, BAR.height]), [0, 0, BAR.width, BAR.height], GOLD), count = words(top, [6, 23, BAR.width, BAR.height], { fontId: SMALL });
  const list = frame(root, [8, 34, LIST.width, LIST.head + SHOWN * LIST.row + 5]);
  words(list, [0, 3, LIST.width, 18], { textColor: ORANGE, text: "Most work" });
  const rows = Array.from({ length: SHOWN }, (_, i) => {
    const y = LIST.head + i * LIST.row;
    return { name: words(list, [9, y, 118, LIST.row], { fontId: SMALL, xTextAlignment: 0 }), done: words(list, [LIST.width - 53, y, 44, LIST.row], { fontId: SMALL, xTextAlignment: 2 }) };
  });
  parts = { name, left, count, rows };
  api.registerCustomInterface({ groupId: GROUP, widgets: group.widgets, scroll: [] });
}

/** `vein`: as in the rules. `time`: how long it has, as words. `best`: [{ name, part }], the most first. */
function show(player, vein, time, best) {
  let seen = told.get(player);
  if (!seen) {
    told.set(player, (seen = {}));
    player.getPacketSender().sendSubInterface(SLOT, GROUP, 1);
  }
  const say = (key, uid, text) => { if (seen[key] !== text) player.getPacketSender().sendString((seen[key] = text), uid); };
  say("name", parts.name, `The Gilded Vein   ${time}`);
  say("count", parts.count, `To mine ${vein.left}  |  to smelt ${vein.ore}  |  to carve ${vein.bars}`);
  const x = Math.round(((vein.left + vein.ore + vein.bars) / vein.total - 1) * BAR.width);
  if (seen.left !== x) player.getPacketSender().sendInterfacePosition(parts.left, (seen.left = x), 0);
  parts.rows.forEach(({ name, done }, i) => {
    say(`who${i}`, name, best[i] ? `${i + 1}. ${best[i].name}` : i ? "" : "Nobody yet");
    say(`done${i}`, done, best[i] ? `${Math.round(best[i].part * 100)}%` : "");
  });
}
function hide(player) {
  if (!told.delete(player) || !player.isRegistered()) return;
  player.getPacketSender().closeSubInterface(SLOT);
  // A world boss has its bar in the same place. Somebody who went straight to one gets it again.
  require(path.join(__dirname, "../worldboss/Board.WorldBoss")).forget(player);
}
/** A player who comes back has a new screen. */
const forget = (player) => told.delete(player);

module.exports = { GROUP, makeWindow, show, hide, forget };
