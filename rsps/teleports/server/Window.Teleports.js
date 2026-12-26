/** The teleport window: a list for each letter of the magic book, and one of towns. A click on a place takes you there. */
const path = require("path");
const { LISTS } = require("./Places.Teleports");

const GROUP = 30115, LIST_ATTRIBUTE = "teleports2010:list";
const RED = 0xff6b5a;
/** Where things go in the window, in pixels. */
const TABS = { x: 12, y: 40, width: 104, height: 46, gap: 6 };
const LIST = { x: 124, y: 40, width: 360, height: 264 }, ROW = 38, HEADING = 24, COLUMNS = 2;
/** Our own drawings of the letters: numbers for `data/sprites`. */
const PICTURE = { B: 30101, S: 30102, T: 30103, W: 30104, C: 30105 };

/** Where each heading and place of a list goes, and how long the list gets. */
function arrange(places, width) {
  const out = [], half = Math.floor(width / COLUMNS);
  let y = 0, column = 0;
  for (const place of places) {
    if (typeof place === "string") {
      if (column) { y += ROW; column = 0; }
      out.push({ heading: place, at: [0, y, width, HEADING] });
      y += HEADING;
      continue;
    }
    out.push({ place, at: [column * half, y, half - 4, ROW - 4] });
    if (++column === COLUMNS) { column = 0; y += ROW; }
  }
  return { parts: out, height: y + (column ? ROW : 0) };
}

/** `lists`: what each letter offers, with every place worked out; `go(player, place)` takes somebody there. */
function make(lists, go) {
  // The dungeons' own building blocks, which sit next to us once installed.
  const { Panel, GOLD, PALE, DIM, LIT, DARK, BUTTON } = require(path.join(__dirname, "../dungeoneering/Panels.Dungeoneering"));
  const views = [];
  const show = (player, wanted) => {
    player.setAttribute(LIST_ATTRIBUTE, wanted);
    views.forEach(({ view, bar, mark }, i) => panel.show(player, view, i === wanted).show(player, bar, i === wanted).show(player, mark, i === wanted));
  };
  const panel = new Panel(GROUP, "Teleports", (p) => {
    p.box([LIST.x - 4, LIST.y - 4, LIST.width + 8, LIST.height + 8], { opacity: 90 });
    lists.forEach((list, i) => {
      const y = TABS.y + i * (TABS.height + TABS.gap);
      const tab = p.box([TABS.x, y, TABS.width, TABS.height], { color: BUTTON, mouseOverColor: LIT, opacity: 0, actions: [list.name], flags: 2 });
      p.presses.set(tab, (player) => show(player, i));
      const mark = p.box([TABS.x, y, 3, TABS.height], { color: GOLD, mouseOverColor: GOLD, opacity: 0, isHidden: i > 0, hidden: i > 0 });
      p.put(5, [TABS.x + 7, y + 7, 32, 32], { spriteId: PICTURE[list.letter] });
      p.text([TABS.x + 42, y, TABS.width - 44, TABS.height], list.name, { textColor: GOLD, fontId: 494 });
      const { parts, height } = arrange(list.places, LIST.width - 16);
      const view = p.list([LIST.x, LIST.y, LIST.width, LIST.height], height);
      for (const { heading, place, at: [x, top, width, tall] } of parts) {
        if (heading) { p.text([x + 4, top, width - 8, tall], heading, { textColor: GOLD, fontId: 496 }, view); continue; }
        const button = p.box([x, top, width, tall], { color: DARK, mouseOverColor: LIT, opacity: 60, actions: [`Teleport <col=ff9040>${place.name}</col>`], flags: 2 }, view);
        p.presses.set(button, (player) => go(player, place));
        p.put(5, [x + 2, top + 1, 36, 32], { itemId: place.item, itemQuantity: 1, itemQuantityMode: 0 }, view);
        p.text([x + 40, top + (place.note ? 2 : 0), width - 42, place.note ? 16 : tall], place.name, { textColor: PALE }, view);
        if (place.note) p.text([x + 40, top + 17, width - 42, 14], place.note, { textColor: place.wild ? RED : DIM, fontId: 494 }, view);
      }
      const bar = p.uid(p.scroll.at(-1).scrollbarComponent);
      for (const widget of p.widgets) if (i > 0 && (widget.uid === view || widget.uid === bar)) Object.assign(widget, { isHidden: true, hidden: true });
      views.push({ view, bar, mark });
    });
  });
  const open = (player, wanted) => { panel.open(player); show(player, wanted ?? player.getAttribute(LIST_ATTRIBUTE) ?? 0); };
  return { panel, open };
}

module.exports = { make, arrange, PICTURE, LIST_ATTRIBUTE, LETTERS: LISTS.map(({ letter }) => letter) };
