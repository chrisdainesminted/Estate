/** What everybody at the Hollow Oak sees at the top of the screen: how much of it is left, and under that what to do now. */
const path = require("path");

const GROUP = 30149, SLOT = (161 << 16) | 1;
const BAR = { width: 340, height: 20 }, SMALL = 494, PLAIN = 495, ORANGE = 0xff981f, PALE = 0xffffff;
const BACK = 0x28231c, LINE = 0x0c0a08, EDGE = 0x4a4136, GOLD = 0x9c7a14, EMPTY = 0x1c1a20;
let parts = null;
/** player -> what their game was told last. */
const told = new WeakMap();

function makeWindow(api) {
  const { createWidgetGroup } = require(path.join(__dirname, "../../interface/widgetGroup")), group = createWidgetGroup(GROUP);
  let next = 0;
  const put = (type, parent, [x, y, width, height], more) => group.add(next++, parent, { type, rawX: x, rawY: y, rawWidth: width, rawHeight: height, width, height, ...more });
  const box = (parent, at, color) => put(3, parent, at, { filled: true, color, mouseOverColor: color, opacity: 0 });
  const words = (parent, at, more) => put(4, parent, at, { text: "", fontId: PLAIN, textColor: PALE, textShadowed: true, xTextAlignment: 1, yTextAlignment: 1, ...more });
  const root = put(0, -1, [0, 0, 0, 0], { widthMode: 1, heightMode: 1 }), wide = BAR.width + 12, tall = 66;
  const top = put(0, root, [0, 6, wide, tall], { xPositionMode: 1 });
  box(top, [0, 0, wide, tall], LINE);
  box(top, [1, 1, wide - 2, tall - 2], EDGE);
  box(top, [2, 2, wide - 4, tall - 4], BACK);
  words(top, [0, 3, wide, 19], { textColor: ORANGE, text: "The Hollow Oak" });
  box(top, [5, 22, BAR.width + 2, BAR.height + 2], LINE);
  box(top, [6, 23, BAR.width, BAR.height], EMPTY);
  // The gold moves out to the left of its place as the oak gets weaker.
  const left = box(put(0, top, [6, 23, BAR.width, BAR.height]), [0, 0, BAR.width, BAR.height], GOLD), count = words(top, [6, 23, BAR.width, BAR.height], { fontId: SMALL });
  parts = { left, count, line: words(top, [0, 45, wide, 18]) };
  api.registerCustomInterface({ groupId: GROUP, widgets: group.widgets, scroll: [] });
}

/** `part`: how much is left, from 1 to 0. `count` stands on the bar, and `line` under it. */
function show(player, { part, count, line }) {
  let seen = told.get(player);
  if (!seen) {
    told.set(player, (seen = {}));
    player.getPacketSender().sendSubInterface(SLOT, GROUP, 1);
  }
  const say = (key, uid, text) => { if (seen[key] !== text) player.getPacketSender().sendString((seen[key] = text), uid); };
  say("count", parts.count, count);
  say("line", parts.line, line);
  const x = Math.round((part - 1) * BAR.width);
  if (seen.left !== x) player.getPacketSender().sendInterfacePosition(parts.left, (seen.left = x), 0);
}
function hide(player) {
  if (!told.delete(player) || !player.isRegistered()) return;
  player.getPacketSender().closeSubInterface(SLOT);
  // World bosses and the Gilded Vein have their bars in the same place. Somebody who went straight to one gets it again.
  require(path.join(__dirname, "../worldboss/Board.WorldBoss")).forget(player);
  require(path.join(__dirname, "../vein/Board.Vein")).forget(player);
}
/** A player who comes back has a new screen. */
const forget = (player) => told.delete(player);

module.exports = { GROUP, makeWindow, show, hide, forget };
