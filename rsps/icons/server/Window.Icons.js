/** The Icons page of the journal's own tab: every icon, how far somebody is with it, and how their name looks in the chat. */
const path = require("path");
const { cell, meter, fill, pages } = require("../relics/Window.Relics");
const { ICONS, NONE, stepOf, shownOf, largeOf } = require("./List.Icons");
const { ROWS } = require("./Pictures.Icons");

const PAGE = 30109, WIDTH = 184, BOLD = 496;
const ORANGE = 0xffb83f, WHITE = 0xffffff, DIM = 0xb4aba0;
/** Three cells a row, and three rows. A cell without an icon stays empty. */
const ACROSS = 3, CELLS = 9, CELL = { width: 56, height: 32, gap: 3 };
const PLACE = (i) => [5 + (i % ACROSS) * (CELL.width + CELL.gap), 27 + Math.floor(i / ACROSS) * (CELL.height + CELL.gap), CELL.width, CELL.height];
const picture = (frame) => `<img=${frame}>`;

/**
 * `press`: { relics(player), choose(player, key), title(player) }. `see(player)`: { choice, amounts, name, frames, title }, where `frames` are
 * all the pictures before their name.
 */
function makePage(press, see) {
  const { Panel, thousands } = require(path.join(__dirname, "../dungeoneering/Panels.Dungeoneering")), looking = new WeakMap();
  const panel = new Panel(PAGE, "Icons", (p) => {
    pages(p, "Icons", { Relics: press.relics });
    const cells = Array.from({ length: CELLS }, (_, i) => {
      const icon = ICONS[i], at = PLACE(i);
      cell(p, at, icon ? { ground: 0x322b23, rim: 0x5c5246 } : { ground: 0x2a241d });
      if (!icon) return null;
      const on = cell(p, at, { ground: 0x604622, rim: 0xffc850 }, undefined, { isHidden: true, hidden: true });
      // The game stands a picture on the line of the letters: this much lower puts it in the middle, whatever its height.
      const { height } = ROWS.find(({ frame }) => frame === largeOf(icon, 0));
      const face = p.text([at[0], at[1] + 6 + Math.round((height - 22) * 0.65), at[2], at[3]], "", { xTextAlignment: 1 });
      p.presses.set(p.box(at, { opacity: 255, actions: [`Choose <col=ff9040>${icon.name}</col>`], flags: 2 }), (player) => look(player, icon));
      return { icon, on, face };
    }).filter(Boolean);
    const line = (y, more) => p.text([5, y, WIDTH - 10, 16], "", more);
    const name = line(132, { textColor: ORANGE, fontId: BOLD }), step = line(132, { textColor: DIM, xTextAlignment: 2 });
    const counts = line(148), far = line(148, { textColor: WHITE, xTextAlignment: 2 });
    p.box([5, 165, WIDTH - 10, 6], { color: 0x18130e, mouseOverColor: 0x18130e });
    const bar = meter(p, [6, 166, WIDTH - 12, 4], 0xce6e1e);
    cell(p, [5, 178, WIDTH - 10, 24], { ground: 0xcfbd98 });
    const chat = p.text([10, 178, WIDTH - 16, 24], "", { textColor: 0x000000, textShadowed: false });
    const none = p.button([2, 210, 89, 20], "No icon", (player) => { press.choose(player, NONE); draw(player); });
    // Until somebody has the title, a click only says what it takes.
    const title = p.button([93, 210, 89, 20], "", (player) => { press.title(player); draw(player); }, "Title");
    return { cells, name, step, counts, far, bar, chat, none, title };
  }, "journal");
  panel.isOpen = (player) => player.getPacketSender().isSubInterfaceOpen(PAGE);

  /** A click on an icon shows it before the name, if they have it, and tells how far they are either way. */
  function look(player, icon) {
    looking.set(player, icon);
    if (stepOf(icon, see(player).amounts)) press.choose(player, icon.key);
    draw(player);
  }
  function draw(player) {
    const { cells, name, step, counts, far, bar, chat, none, title: words } = panel.parts, { choice, amounts, name: called, frames, title } = see(player);
    const shown = shownOf(choice, amounts), one = looking.get(player) ?? shown ?? ICONS[0];
    for (const { icon, on, face } of cells) panel.show(player, on, icon === shown).say(player, face, picture(largeOf(icon, stepOf(icon, amounts), amounts.rate)));
    const has = stepOf(one, amounts), next = one.steps[has], amount = Math.floor(amounts[one.key] ?? 0);
    panel.say(player, name, one.name).say(player, step, has ? one.steps[has - 1].name : "Not yet").say(player, counts, one.counts);
    panel.say(player, far, next ? `${thousands(amount)} / ${thousands(next.need)}` : thousands(amount));
    fill(player, bar, next ? amount / next.need : 1);
    // A long name with a title fills the line by itself.
    const greeting = title.shows && called.length > 6 ? "" : " <col=0000ff>hello!</col>";
    panel.say(player, chat, `${frames.map(picture).join("")}${called}${title.shows ? ` <col=${title.colour}>the ${title.name}</col>` : ""}:${greeting}`);
    panel.say(player, none, shown ? "No icon" : "<col=b4aba0>No icon</col>");
    panel.say(player, words, title.has ? `Title ${title.shows ? "on" : "off"}` : `<col=b4aba0>Title ${Math.floor(title.done ?? 0)}/${title.kills ?? 0}</col>`);
  }
  return { panel, draw, forget: (player) => looking.delete(player) };
}

module.exports = { makePage, PAGE };
