/** The teleport window: a tab for each symbol of the magic book, and one of towns. A click on a card takes you there. */
const path = require("path");

const GROUP = 30115, LIST_ATTRIBUTE = "teleports2010:list", TITLE = 30140;
/** Where things go in the window, in pixels. */
const TABS = { x: 10, y: 36, width: 96, height: 42, step: 98 };
const WELL = { x: 10, y: 78, width: 488, height: 242 }, LIST = { x: 14, y: 81, width: 482, height: 236 };
const CARD = { width: 112, height: 114, gap: 4 }, HEADING = 24, COLUMNS = 4, WARNING = 14;
/** Our own symbols, for the magic book and for the tabs: numbers for `data/sprites`. */
const PICTURE = { B: 30101, S: 30102, T: 30103, W: 30104 }, TAB_PICTURE = { B: 30121, S: 30122, T: 30123, W: 30124, C: 30125 };

/** Where each heading and place of a list goes, and how long the list gets. */
function arrange(places) {
  const out = [], across = CARD.width + CARD.gap, down = CARD.height + CARD.gap;
  let y = 0, column = 0;
  for (const place of places) {
    if (typeof place === "string") {
      if (column) { y += down; column = 0; }
      out.push({ heading: place, at: [0, y, COLUMNS * across - CARD.gap, HEADING] });
      y += HEADING;
      continue;
    }
    out.push({ place, at: [column * across, y, CARD.width, CARD.height] });
    if (++column === COLUMNS) { column = 0; y += down; }
  }
  return { parts: out, height: y + (column ? down : 0) };
}

/** Longer names take both lines of their card, unless the line below warns of the Wilderness. */
const ONE_LINE = 21;
const noteOf = ({ name, note, wild }) => (name.length > ONE_LINE && !wild ? "" : note);

/** `lists`: what each tab offers, with every place worked out; `go(player, place)` takes somebody there. */
function make(lists, go) {
  // The dungeons' own building blocks, which sit next to us once installed.
  const { SteelPanel, STEEL, INK } = require(path.join(__dirname, "../dungeoneering/Panels.Dungeoneering"));
  const views = [];
  const show = (player, wanted) => {
    player.setAttribute(LIST_ATTRIBUTE, wanted);
    views.forEach((parts, i) => parts.forEach((part) => panel.show(player, part, i === wanted)));
  };
  const middle = { xTextAlignment: 1, fontId: 494 };
  const panel = new SteelPanel(GROUP, TITLE, (p) => {
    p.well([WELL.x, WELL.y, WELL.width, WELL.height]);
    lists.forEach((list, i) => {
      const x = TABS.x + i * TABS.step, whole = [x, TABS.y, TABS.width, TABS.height], hidden = { isHidden: i > 0, hidden: i > 0 };
      const tab = p.box(whole, { color: INK.card, mouseOverColor: INK.hot, opacity: 0, actions: [list.name], flags: 2 });
      p.presses.set(tab, (player) => show(player, i));
      p.picture(whole, STEEL.tab);
      const chosen = p.picture(whole, STEEL.chosenTab, undefined, hidden);
      p.picture([x + 3, TABS.y + 5, 32, 32], TAB_PICTURE[list.letter]);
      p.text([x + 37, TABS.y + 5, TABS.width - 38, 32], list.name, { textColor: INK.text, fontId: 494 });

      const { parts, height } = arrange(list.places);
      const view = p.list([LIST.x, LIST.y, LIST.width, LIST.height], height);
      for (const { heading, place, at: [left, top, width, tall] } of parts) {
        if (heading) { p.text([left + 4, top, width - 8, tall], heading, { textColor: INK.ember, fontId: 496 }, view); continue; }
        const button = p.box([left, top, width, tall], { color: INK.card, mouseOverColor: INK.hot, opacity: 0, actions: [`Teleport <col=ff9040>${place.name}</col>`], flags: 2 }, view);
        p.presses.set(button, (player) => go(player, place));
        p.picture([left, top, width, tall], STEEL.card, view);
        const down = list.warns && place.wild ? WARNING : 0;
        if (down) p.text([left + 2, top + 4, width - 4, WARNING], "Warning", { ...middle, fontId: 496, textColor: INK.warning }, view);
        if (place.npc !== undefined) p.beast([left + 6, top + 4 + down, width - 12, tall - 38 - down], place.npc, place.animation, view);
        else p.put(5, [left + (width - 72) / 2, top + 9, 72, 64], { itemId: place.item, itemQuantity: 1, itemQuantityMode: 0 }, view);
        const note = noteOf(place);
        p.text([left + 2, top + tall - 31, width - 4, note ? 16 : 30], place.name, { ...middle, textColor: INK.text }, view);
        if (note) p.text([left + 2, top + tall - 17, width - 4, 14], note, { ...middle, textColor: place.wild ? INK.red : INK.dim }, view);
      }
      const bar = p.uid(p.scroll.at(-1).scrollbarComponent);
      for (const widget of p.widgets) if (widget.uid === view || widget.uid === bar) Object.assign(widget, hidden);
      views.push([view, bar, chosen]);
    });
  });
  const open = (player, wanted) => { panel.open(player); show(player, wanted ?? player.getAttribute(LIST_ATTRIBUTE) ?? 0); };
  return { panel, open };
}

module.exports = { make, arrange, noteOf, ONE_LINE, PICTURE, TAB_PICTURE, LIST_ATTRIBUTE };
