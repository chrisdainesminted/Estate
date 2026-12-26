/** The teleport window: a tab for each symbol of the magic book, one of dungeons and one of towns. A click on a card takes you there. */
const path = require("path");

const GROUP = 30115, LIST_ATTRIBUTE = "teleports2010:list";
/** Where things go in the window, in pixels. */
/** `words`: how wide each tab's name is; what is left over is shared between them. */
const TABS = { x: 3, y: 28, width: 488, height: 42, gap: 2, picture: 28, words: { B: 37, S: 38, T: 42, D: 49, W: 56, C: 31 } };
const BACK = { x: 3, y: 70, width: 488, height: 242 }, LIST = { x: 7, y: 73, width: 482, height: 236 };
const CARD = { width: 112, height: 114, gap: 4 }, HEADING = 24, COLUMNS = 4, WARNED = 14;
/** Our own symbols, for the magic book and for the tabs: numbers for `data/sprites`. */
const PICTURE = { B: 30101, S: 30102, T: 30103, W: 30104 }, TAB_PICTURE = { B: 30121, S: 30122, T: 30123, W: 30124, C: 30125, D: 30126 };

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

/** The left edge and width of each tab. */
function tabsFor(lists) {
  const free = TABS.width - TABS.gap * (lists.length - 1) - lists.reduce((sum, { letter }) => sum + TABS.words[letter], 0);
  let x = TABS.x;
  return lists.map(({ letter }, i) => {
    const width = TABS.words[letter] + Math.floor(free / lists.length) + (i < free % lists.length ? 1 : 0), at = [x, width];
    x += width + TABS.gap;
    return at;
  });
}

/** Longer names take both lines of their card, unless the line below warns of the Wilderness. */
const ONE_LINE = 21;
const noteOf = ({ name, note, wild }) => (name.length > ONE_LINE && !wild ? "" : note);

/** `lists`: what each tab offers, with every place worked out; `go(player, place)` takes somebody there. */
function make(lists, go) {
  // The dungeons' own building blocks, which sit next to us once installed.
  const { Panel, ART, PALE, DIM, GOLD, RED, WARNING, BUTTON, LIT } = require(path.join(__dirname, "../dungeoneering/Panels.Dungeoneering"));
  const views = [], tabs = tabsFor(lists);
  const show = (player, wanted) => {
    player.setAttribute(LIST_ATTRIBUTE, wanted);
    views.forEach((parts, i) => parts.forEach((part) => panel.show(player, part, i === wanted)));
  };
  const middle = { xTextAlignment: 1, fontId: 494 };
  const panel = new Panel(GROUP, "Teleports", (p) => {
    p.well([BACK.x, BACK.y, BACK.width, BACK.height]);
    lists.forEach((list, i) => {
      const [x, wide] = tabs[i], whole = [x, TABS.y, wide, TABS.height], hidden = { isHidden: i > 0, hidden: i > 0 };
      const tab = p.box(whole, { color: BUTTON, mouseOverColor: LIT, actions: [list.name], flags: 2 });
      p.presses.set(tab, (player) => show(player, i));
      p.picture(whole, ART.tab);
      const chosen = p.picture(whole, ART.chosenTab, undefined, hidden);
      p.picture([x + 3, TABS.y + 7, TABS.picture, TABS.picture], TAB_PICTURE[list.letter]);
      p.text([x + TABS.picture + 6, TABS.y + 5, wide - TABS.picture - 6, 32], list.name, { textColor: PALE, fontId: 494 });

      const { parts, height } = arrange(list.places);
      const view = p.list([LIST.x, LIST.y, LIST.width, LIST.height], height);
      for (const { heading, place, at: [left, top, width, tall] } of parts) {
        if (heading) { p.text([left + 4, top, width - 8, tall], heading, { textColor: GOLD, fontId: 496 }, view); continue; }
        const button = p.box([left, top, width, tall], { color: BUTTON, mouseOverColor: LIT, actions: [`Teleport <col=ff9040>${place.name}</col>`], flags: 2 }, view);
        p.presses.set(button, (player) => go(player, place));
        p.picture([left, top, width, tall], ART.card, view);
        const down = list.warns && place.wild ? WARNED : 0;
        if (down) p.text([left + 2, top + 4, width - 4, WARNED], "Warning", { ...middle, fontId: 496, textColor: WARNING }, view);
        if (place.npc !== undefined) p.beast([left + 6, top + 4 + down, width - 12, tall - 38 - down], place.npc, place.animation, view);
        else p.put(5, [left + (width - 72) / 2, top + 9, 72, 64], { itemId: place.item, itemQuantity: 1, itemQuantityMode: 0 }, view);
        const note = noteOf(place);
        p.text([left + 2, top + tall - 31, width - 4, note ? 16 : 30], place.name, { ...middle, textColor: PALE }, view);
        if (note) p.text([left + 2, top + tall - 17, width - 4, 14], note, { ...middle, textColor: place.wild ? RED : DIM }, view);
      }
      const bar = p.uid(p.scroll.at(-1).scrollbarComponent);
      for (const widget of p.widgets) if (widget.uid === view || widget.uid === bar) Object.assign(widget, hidden);
      views.push([view, bar, chosen]);
    });
  });
  const open = (player, wanted) => { panel.open(player); show(player, wanted ?? player.getAttribute(LIST_ATTRIBUTE) ?? 0); };
  return { panel, open };
}

module.exports = { make, arrange, tabsFor, TABS, noteOf, ONE_LINE, PICTURE, TAB_PICTURE, LIST_ATTRIBUTE };
