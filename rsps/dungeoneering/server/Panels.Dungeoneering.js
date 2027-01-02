/** The building blocks of our windows: a framed window over the game, and what goes on it. */
const path = require("path");
const Common = require("./Common.Dungeoneering");

/** The world's own list of widget defaults. */
const group = () => require(path.join(__dirname, "../../interface/widgetGroup"));
/** The window, and the place inside its frame that everything stands on. */
const HOST = (161 << 16) | 16, FRAME = { width: 508, height: 330 }, WIDTH = 494, HEIGHT = 316, INSET = { x: 7, y: 8 };
/** The colours of dark steel: words, quiet words, headings, warnings; then what lies under them, from deep to hot. */
const PALE = 0xdfe6ec, DIM = 0x97a3ad, GOLD = 0xff8a5c, RED = 0xff6b5a, WARNING = 0xff2a1f, WELL = 0x0a0c0f, DARK = 0x1f262c, EDGE = 0x39434c, BUTTON = 0x46525d, LIT = 0xa83c22, EMBER = 0xe2492e, CHOSEN = 0x7a2a1a, FAINT = 0x5d6872, GREEN = 0x9fdc6a;
/** The same for words with colours inside them. */
const INK = { pale: "dfe6ec", dim: "97a3ad", faint: "5d6872", gold: "ff8a5c", red: "ff6b5a", green: "9fdc6a" };
/** The drawings of `windows/art.mjs`: numbers for `data/sprites`. */
const ART = { tab: 30131, chosenTab: 30132, card: 30133, close: 30134, shade: 30135 };
/** What a window can be made of: its background, its cut corners, its thin edges, and other colours for the steel ones. */
const LOOKS = {
  steel: { window: 30130, corners: [30136, 30137, 30138, 30139], rim: 0xffffff, colours: {} },
  brown: { window: 30150, corners: [30152, 30153, 30154, 30155], rim: 0xc8b48a, colours: { [PALE]: 0xe6dfc0, [DIM]: 0xa89c7c, [GOLD]: 0xe0ac1c, [WELL]: 0x12100c, [DARK]: 0x2a261d, [EDGE]: 0x4b4437, [BUTTON]: 0x4a4130, [LIT]: 0x8a6414, [EMBER]: 0x8a7440, [CHOSEN]: 0x5a4616, [FAINT]: 0x6e6650 } },
  // Pale stone: dark words on it, and no shadow under them.
  marble: { window: 30160, corners: [30161, 30162, 30163, 30164], rim: 0x6b5020, flat: true, colours: { [PALE]: 0x2c2210, [DIM]: 0x5a4a2c, [GOLD]: 0x7a4a08, [RED]: 0xa31515, [WELL]: 0xd8d0bc, [DARK]: 0xe6e0d0, [EDGE]: 0x8a6a2c, [BUTTON]: 0xc79a4a, [LIT]: 0xf0cc7c, [EMBER]: 0xd9a441, [CHOSEN]: 0xf2d48a, [FAINT]: 0x9a8a68, [GREEN]: 0x1f6b22 } },
// Black stone in a gold frame: the upgrading station, which has drawings of its own for all that's on it.
  gold: { window: 31193, corners: [], rim: 0xe9c46a, colours: { [PALE]: 0xf3ead2, [DIM]: 0x9c917a, [GOLD]: 0xe9c46a, [RED]: 0xff6a5c, [GREEN]: 0x5fe096, [WELL]: 0x0c0906, [DARK]: 0x15130f, [EDGE]: 0x3a2d14, [BUTTON]: 0xc08a2c, [LIT]: 0x8a5a17, [EMBER]: 0xd9a441, [CHOSEN]: 0x5e4a22, [FAINT]: 0x6e6650 } },
  // A world boss's casket: black, in a gold frame.
  casket: { window: 31242, corners: [], rim: 0xe9c46a, colours: {} },
  // The temple at home at dusk, for the prestige window.
  temple: { window: 31266, corners: [], rim: 0xa97b2e, colours: { [PALE]: 0xe9e2d6, [DIM]: 0xb3a695, [GOLD]: 0xffcf5e, [RED]: 0xff6a55, [GREEN]: 0x8fe06a, [DARK]: 0x3a2d20, [EDGE]: 0x1a120c, [BUTTON]: 0x3a2d20, [LIT]: 0x7a5a24, [FAINT]: 0x6e6650 } },
  // And one in a frame of blood red.
  blood: { window: 31250, corners: [], rim: 0xc83a2c, colours: {} },
  // The player stores, as the exchange looked in 2010: names that change, so they are words and no drawing, and round buttons in a few sizes.
  exchange: {
    window: 30176, corners: [], rim: 0x776c5e, press: 0xe8a838, plates: { "36x23": 30183, "20x18": 30184, "60x18": 30185, "102x18": 30186, "89x20": 30187, "62x23": 30188, "160x32": 30189, "110x28": 30190, "180x20": 31191 },
    colours: { [PALE]: 0xe6e2da, [DIM]: 0xb4aba0, [GOLD]: 0xffb83f, [WELL]: 0x322b23, [DARK]: 0x3c332a, [EDGE]: 0x2a231b, [BUTTON]: 0x5f5145, [LIT]: 0x7d6a56, [EMBER]: 0x8c7c5e, [CHOSEN]: 0x5a4a34, [FAINT]: 0x8c8068 },
  },
  royal: { window: 30151, corners: [30156, 30157, 30158, 30159], rim: 0xe8b85a, colours: { [PALE]: 0xfbeedd, [DIM]: 0xd0aa96, [GOLD]: 0xffd36b, [WELL]: 0x140405, [DARK]: 0x2a090c, [EDGE]: 0x6b3a1a, [BUTTON]: 0x701c22, [LIT]: 0xb5821f, [EMBER]: 0xd9a441, [CHOSEN]: 0x6b3a1a } },
};
LOOKS.casket.colours = LOOKS.gold.colours;
/** The temple with its steps as high as each other, to pick one of three things. */
LOOKS.level = { ...LOOKS.temple, window: 31271 };
LOOKS.blood.colours = { ...LOOKS.gold.colours, [GOLD]: 0xff7a5c, [EDGE]: 0x3a1614, [BUTTON]: 0xa02a20, [LIT]: 0x7a1a14, [EMBER]: 0xd9483a, [CHOSEN]: 0x5e2622 };
/** Relics and achievements: the same, a little darker. */
LOOKS.relics = { ...LOOKS.exchange, window: 31165 };
/** The same in a tab of the journal, which has its own ground and nothing around it. */
LOOKS.journal = { ...LOOKS.relics, bare: { width: 184, height: 233 } };
/** Every window's name is a drawing too. */
const TITLES = { Teleports: 30140, "Dungeon Party": 30141, "Dungeon Map": 30142, "Dungeon Complete": 30143, "Dungeoneering Rewards": 30144, Familiar: 30145, Obelisk: 30146, "Choose how you play": 30147, Prestige: 30148, "First steps": 31273, "Completionist Cape": 31192, "Choose your weapon": 30149, "Pet's Tools": 30168, "Pet's Bag": 30169, "Slayer Gem": 30166, "Choose your reward": 30167, "Upgrading Station": 30175, "Solgrim's Casket": 31243, "Skarn's Casket": 31251, "The Daily Oath": 31300, "Weapon Perks": 31280 };
const CORNER = 5;

/**
 * One window. `build(panel)` puts things on it and gives back what it wants to find again.
 * Buttons say themselves what they do: `press(player, event)`. `look` is one of `LOOKS`; colours are always
 * asked for as the steel ones, and each look has its own in their place.
 */
class Panel {
  constructor(id, title, build, look = "steel") {
    const { createWidgetGroup } = group();
    Object.assign(this, { id, title, look: LOOKS[look], presses: new Map(), frames: new Map(), scroll: [], next: 1, ...createWidgetGroup(id) });
    if (this.look.bare) {
      const { width, height } = this.look.bare;
      this.root = this.body = this.add(0, -1, { rawWidth: width, rawHeight: height, width, height });
      this.parts = build(this);
      return;
    }
    this.root = this.add(0, -1, { rawWidth: FRAME.width, rawHeight: FRAME.height, ...FRAME, xPositionMode: 1, yPositionMode: 1 });
    this.picture([0, 0, FRAME.width, FRAME.height], this.look.window, this.root);
    if (this.look.plates) this.heading = this.text([70, 6, FRAME.width - 140, 22], title, { textColor: GOLD, fontId: 496, xTextAlignment: 1 }, this.root);
    else this.picture([(FRAME.width - 300) / 2, 8, 300, 24], TITLES[title], this.root);
    const shut = [FRAME.width - 34, 10, 20, 20];
    this.presses.set(this.box(shut, { color: EDGE, mouseOverColor: LIT, opacity: 90, actions: ["Close"], flags: 2 }, this.root), (player) => this.close(player));
    this.picture(shut, ART.close, this.root);
    this.body = this.put(0, [INSET.x, INSET.y, WIDTH, HEIGHT], {}, this.root);
    this.parts = build(this);
  }
  /** This look's own colour in place of a steel one. */
  tint(colour) { return this.look.colours[colour] ?? colour; }
  /** The same for the colours inside words. */
  dye(words) { return String(words).replace(/<col=([0-9a-f]{6})>/g, (_, hex) => `<col=${this.tint(parseInt(hex, 16)).toString(16).padStart(6, "0")}>`); }
  put(type, [x, y, width, height], more = {}, parent = this.body) {
    more = { ...more };
    for (const key of ["color", "mouseOverColor", "textColor"]) if (key in more) more[key] = this.tint(more[key]);
    if (more.text) more.text = this.dye(more.text);
    if (type === 4 && this.look.flat) more.textShadowed = false;
    return this.add(this.next++, parent, { type, rawX: x, rawY: y, rawWidth: width, rawHeight: height, width, height, ...more });
  }
  box(at, more, parent) { return this.put(3, at, { filled: true, color: DARK, mouseOverColor: more?.color ?? DARK, opacity: 0, ...more }, parent); }
  picture(at, spriteId, parent, more) { return this.put(5, at, { spriteId, ...more }, parent); }
  text(at, words = "", more, parent) { return this.put(4, at, { text: words, fontId: 495, textColor: PALE, textShadowed: true, yTextAlignment: 1, ...more }, parent); }
  /** `counts`: whether piles say how many. */
  icon(at, parent, counts = false) { return this.put(5, at, { itemQuantityMode: counts ? 2 : 0 }, parent); }
  /** A thin light line around something. */
  rim(at, parent, more) { return this.put(3, at, { filled: false, color: this.look.rim, mouseOverColor: this.look.rim, opacity: 185, ...more }, parent); }
  /** A sheet of what the window is made of: shaded, with a light rim, and its corners cut unless it is a row of a list. Answers the box, which takes the clicks. */
  plate(at, more, parent, { cut = true } = {}) {
    const [x, y, width, height] = at, id = this.box(at, more, parent);
    if (this.look.plates) {
      this.picture(at, this.look.plates[`${width}x${height}`], parent);
      return id;
    }
    this.picture(at, ART.shade, parent);
    this.rim(at, parent);
    if (cut) [[x, y], [x + width - CORNER, y], [x, y + height - CORNER], [x + width - CORNER, y + height - CORNER]].forEach(([left, top], i) => this.picture([left, top, CORNER, CORNER], this.look.corners[i], parent));
    return id;
  }
  /** A sunken place with a red line along its top. */
  well([x, y, width, height], parent) {
    this.box([x, y, width, height], { color: EDGE }, parent);
    this.box([x, y, width, 1], { color: EMBER }, parent);
    this.box([x + 1, y + 1, width - 2, height - 2], { color: WELL }, parent);
  }
  /** A button with words on it. Answers the words' number, to change them. */
  button(at, words, press, action = words, parent) {
    this.presses.set(this.plate(at, { color: BUTTON, mouseOverColor: LIT, actions: [action], flags: 2 }, parent), press);
    return this.text(at, words, { xTextAlignment: 1, ...(this.look.press && { textColor: this.look.press }) }, parent);
  }
  /** What a chosen thing looks like, laid over it: hidden until it is. Answers its parts, for `show`. */
  chosen(at, parent, hidden = true) {
    const more = { isHidden: hidden, hidden };
    return [this.box(at, { color: CHOSEN, ...more }, parent), this.picture(at, ART.shade, parent, more), this.rim(at, parent, { color: GOLD, mouseOverColor: GOLD, opacity: 0, ...more })];
  }
  /** A body of a monster, moving, as large as fits. */
  beast(at, npc, animation, parent, more) {
    return this.put(6, at, { modelType: 2, modelId: npc, npcTypeId: npc, isNpcChathead: true, npcFullBody: true, rotationX: 128, rotationY: 1870, sequenceId: animation, animationId: animation, ...more }, parent);
  }
  /** Places for things, `columns` wide: a click is `press(player, which, all)`. Answers their pictures, for `fill`. `ground` is what they lie on. */
  slots(left, top, columns, count, words, press, ground = DARK) {
    return Array.from({ length: count }, (_, i) => {
      const at = [left + (i % columns) * 38, top + Math.floor(i / columns) * 34, 36, 32];
      const box = this.box(at, { color: ground, mouseOverColor: LIT, actions: words === "Choose" ? [words] : [words, "All"], flags: words === "Choose" ? 2 : 6 }), rim = this.rim(at), icon = this.icon(at, undefined, true);
      this.presses.set(box, (player, event) => press(player, i, event?.option === "All" || event?.opId === 2));
      this.frames.set(icon, [box, rim]);
      return icon;
    });
  }
  /** Shows only the first `count` of such places. */
  room(player, slots, count) {
    slots.forEach((slot, i) => this.show(player, this.frames.get(slot), i < count));
    return this;
  }
  /** Puts `things`, [{ id, amount }…] with gaps for nothing, in such places. */
  fill(player, slots, things) {
    slots.forEach((slot, i) => {
      const one = things[i];
      this.show(player, slot, Boolean(one));
      if (one) player.getPacketSender().sendItemOnInterface(slot, one.id, 0, one.amount);
    });
    return this;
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
    player.getPacketSender().sendSubInterface(HOST, this.id, 0, {});
  }
  close(player) { if (this.isOpen(player)) player.getPacketSender().sendInterfaceRemoval(); }
  say(player, id, words) { player.getPacketSender().sendString(this.dye(words), id); return this; }
  /** `ids`: one part, or several. */
  show(player, ids, shown) { for (const id of [ids].flat()) player.getPacketSender().sendInterfaceDisplayState(id, !shown); return this; }
}

/** What a player carries, slot by slot, for `fill`. */
const packOf = (player) => player.getInventory().getItems().map((item) => (item?.getId() > 0 ? { id: item.getId(), amount: item.getAmount() } : null));
const thousands = (n) => Math.round(n).toLocaleString("en-US");
module.exports = { Panel, packOf, thousands, ART, LOOKS, TITLES, INK, PALE, DIM, GOLD, RED, WARNING, WELL, DARK, EDGE, BUTTON, LIT, WIDTH, HEIGHT };
