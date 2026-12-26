/** The building blocks of our windows: a framed window over the game, and what goes on it. */
const path = require("path");
const Common = require("./Common.Dungeoneering");

/** The world's own list of widget defaults. */
const group = () => require(path.join(__dirname, "../../interface/widgetGroup"));
const HOST = (161 << 16) | 16, FRAME_SCRIPT = 227, WIDTH = 494, HEIGHT = 316;
const GOLD = 0xffd27f, PALE = 0xe8ded0, ORANGE = 0xff981f, DIM = 0xb8ab94, DARK = 0x211b16, BUTTON = 0x3b2f20, LIT = 0x54432c;

/**
 * One window. `build(panel)` puts things on it and gives back what it wants to find again.
 * Buttons say themselves what they do: `press(player, event)`.
 */
class Panel {
  constructor(id, title, build) {
    const { createWidgetGroup } = group();
    Object.assign(this, { id, title, presses: new Map(), scroll: [], next: 2, ...createWidgetGroup(id) });
    this.root = this.add(0, -1, { rawWidth: 18, rawHeight: 18, widthMode: 1, heightMode: 1, width: WIDTH, height: HEIGHT, xPositionMode: 1, yPositionMode: 1 });
    this.frame = this.add(1, this.root, { widthMode: 1, heightMode: 1, width: WIDTH, height: HEIGHT });
    this.parts = build(this);
  }
  put(type, [x, y, width, height], more = {}, parent = this.root) {
    return this.add(this.next++, parent, { type, rawX: x, rawY: y, rawWidth: width, rawHeight: height, width, height, ...more });
  }
  box(at, more, parent) { return this.put(3, at, { filled: true, color: DARK, mouseOverColor: more?.color ?? DARK, opacity: 32, ...more }, parent); }
  text(at, words = "", more, parent) { return this.put(4, at, { text: words, fontId: 495, textColor: PALE, textShadowed: true, yTextAlignment: 1, ...more }, parent); }
  /** `counts`: whether piles say how many. */
  icon(at, parent, counts = false) { return this.put(5, at, { itemQuantityMode: counts ? 2 : 0 }, parent); }
  /** A button with words on it. Answers the words' number, to change them. */
  button(at, words, press, action = words, parent) {
    const id = this.box(at, { color: BUTTON, mouseOverColor: LIT, opacity: 0, actions: [action], flags: 2 }, parent);
    this.presses.set(id, press);
    return this.text(at, words, { textColor: GOLD, xTextAlignment: 1 }, parent);
  }
  /** A list longer than its place, `length` high in all. */
  list([x, y, width, height], length) {
    const view = this.put(0, [x, y, width - 16, height], { scrollWidth: width - 16, scrollHeight: length });
    const bar = this.put(0, [x + width - 16, y, 16, height], { noClickThrough: true });
    this.scroll.push({ viewComponent: view & 0xffff, scrollbarComponent: bar & 0xffff, contentHeight: length });
    return view;
  }
  register(api) {
    api.registerCustomInterface({ groupId: this.id, widgets: this.widgets, scroll: this.scroll });
    for (const [id, press] of this.presses) api.onInterfaceActionButton(id, (event) => { if (this.isOpen(event.player)) press(event.player, event); return true; });
  }
  isOpen(player) { return player.getInterfaceId() === this.id; }
  open(player) {
    player.setInterfaceId(this.id);
    player.getPacketSender().sendSubInterface(HOST, this.id, 0, { postScripts: [{ scriptId: FRAME_SCRIPT, args: [this.frame, this.title] }] });
  }
  close(player) { if (this.isOpen(player)) player.getPacketSender().sendInterfaceRemoval(); }
  say(player, id, words) { player.getPacketSender().sendString(String(words), id); return this; }
  show(player, id, shown) { player.getPacketSender().sendInterfaceDisplayState(id, !shown); return this; }
}

const thousands = (n) => Math.round(n).toLocaleString("en-US");
module.exports = { Panel, thousands, GOLD, PALE, ORANGE, DIM, DARK, BUTTON, LIT, WIDTH, HEIGHT };
