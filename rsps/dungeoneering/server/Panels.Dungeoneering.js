/** The building blocks of our windows: a framed window over the game, and what goes on it. */
const path = require("path");
const Common = require("./Common.Dungeoneering");

/** The world's own list of widget defaults. */
const group = () => require(path.join(__dirname, "../../interface/widgetGroup"));
const HOST = (161 << 16) | 16, FRAME_SCRIPT = 227, WIDTH = 494, HEIGHT = 316, STEEL_WIDTH = 508, STEEL_HEIGHT = 330;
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

/** The pictures of a dark steel window, drawn by `windows/art.mjs`: numbers for `data/sprites`. */
const STEEL = { window: 30130, tab: 30131, chosenTab: 30132, card: 30133, close: 30134 };
/** Its colours. `card` and `hot` are a card at rest and under the mouse; the glass over it does the shading. */
const INK = { text: 0xdfe6ec, dim: 0x97a3ad, lit: 0xffd5c2, ember: 0xff8a5c, red: 0xff6b5a, warning: 0xff2a1f, well: 0x0a0c0f, edge: 0x39434c, card: 0x46525d, hot: 0xa83c22 };

/** A window in dark steel, with its name as a picture. It has its own frame, so the game's frame script stays out of it. */
class SteelPanel extends Panel {
  constructor(id, title, build) {
    super(id, title, (panel) => {
      panel.framed(title);
      return build(panel);
    });
  }
  framed(title) {
    Object.assign(this.widgets.find(({ uid }) => uid === this.root), { rawWidth: STEEL_WIDTH, rawHeight: STEEL_HEIGHT, widthMode: 0, heightMode: 0, width: STEEL_WIDTH, height: STEEL_HEIGHT });
    this.picture([0, 0, STEEL_WIDTH, STEEL_HEIGHT], STEEL.window);
    this.picture([(STEEL_WIDTH - 300) / 2, 8, 300, 24], title);
    const shut = this.box([STEEL_WIDTH - 34, 10, 20, 20], { color: INK.edge, mouseOverColor: INK.hot, opacity: 90, actions: ["Close"], flags: 2 });
    this.presses.set(shut, (player) => this.close(player));
    this.picture([STEEL_WIDTH - 34, 10, 20, 20], STEEL.close);
  }
  picture(at, spriteId, parent, more) { return this.put(5, at, { spriteId, ...more }, parent); }
  /** A sunken place with a red line along its top. */
  well([x, y, width, height]) {
    this.box([x, y, width, height], { color: INK.edge, opacity: 0 });
    this.box([x, y, width, 1], { color: 0xe2492e, opacity: 0 });
    this.box([x + 1, y + 1, width - 2, height - 2], { color: INK.well, opacity: 0 });
  }
  /** A body of a monster, moving, as large as fits. */
  beast(at, npc, animation, parent) {
    return this.put(6, at, { modelType: 2, modelId: npc, npcTypeId: npc, isNpcChathead: true, npcFullBody: true, rotationX: 128, rotationY: 1870, sequenceId: animation, animationId: animation }, parent);
  }
  open(player) {
    player.setInterfaceId(this.id);
    player.getPacketSender().sendSubInterface(HOST, this.id, 0, {});
  }
}

const thousands = (n) => Math.round(n).toLocaleString("en-US");
module.exports = { Panel, SteelPanel, STEEL, INK, thousands, GOLD, PALE, ORANGE, DIM, DARK, BUTTON, LIT, WIDTH, HEIGHT };
