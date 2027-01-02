/** The small timer at the top of the screen while an event is on: its name and how long it has left. */
const path = require("path");

const GROUP = 30144, WIDE = 158, HIGH = 24, SMALL = 495, PALE = 0xffffff;
const BACK = 0x28231c, LINE = 0x0c0a08, EDGE = 0x4a4136;
let api = null, parts = null, slot = null;
/** player -> what their game was told last. */
const told = new WeakMap();

function makeWindow(given, events) {
  api = given;
  // A place in the game's screen that nothing else uses, so no other bar is pushed away.
  slot = api.core.CacheDefinitions.getComponentId("toplevel_osrs_stretch:hud_container_front");
  const { createWidgetGroup } = require(path.join(__dirname, "../../interface/widgetGroup")), group = createWidgetGroup(GROUP);
  let next = 0;
  const put = (type, parent, [x, y, width, height], more) => group.add(next++, parent, { type, rawX: x, rawY: y, rawWidth: width, rawHeight: height, width, height, ...more });
  const box = (parent, at, color) => put(3, parent, at, { filled: true, color, mouseOverColor: color, opacity: 0 });
  const words = (parent, at, more) => put(4, parent, at, { text: "", fontId: SMALL, textColor: PALE, textShadowed: true, yTextAlignment: 1, ...more });
  const root = put(0, -1, [0, 0, 0, 0], { widthMode: 1, heightMode: 1 });
  // Under the place of a boss's health, clear of the words the game writes in the top left corner.
  const frame = put(0, root, [0, 58, WIDE, HIGH], { xPositionMode: 1 });
  box(frame, [0, 0, WIDE, HIGH], LINE);
  box(frame, [1, 1, WIDE - 2, HIGH - 2], EDGE);
  box(frame, [2, 2, WIDE - 4, HIGH - 4], BACK);
  // One name for each event, as a name keeps its colour.
  const names = Object.fromEntries(Object.entries(events).map(([key, { name, colour }]) => [key, words(frame, [8, 2, WIDE - 52, HIGH - 4], { text: name, textColor: colour, isHidden: true, hidden: true })]));
  parts = { names, time: words(frame, [WIDE - 52, 2, 44, HIGH - 4], { xTextAlignment: 2 }) };
  api.registerCustomInterface({ groupId: GROUP, widgets: group.widgets, scroll: [] });
}

function show(player, key, time) {
  const send = player.getPacketSender();
  let seen = told.get(player);
  if (!seen) {
    told.set(player, (seen = {}));
    send.sendSubInterface(slot, GROUP, 1);
  }
  if (seen.key !== key) {
    seen.key = key;
    for (const [one, id] of Object.entries(parts.names)) send.sendInterfaceDisplayState(id, one !== key);
  }
  if (seen.time !== time) send.sendString((seen.time = time), parts.time);
}
function hide(player) {
  if (told.delete(player)) player.getPacketSender().closeSubInterface(slot);
}
/** A player who comes back has a new screen. */
const forget = (player) => told.delete(player);

module.exports = { GROUP, makeWindow, show, hide, forget };
