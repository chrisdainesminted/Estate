/** The two windows of the relics: the tree itself, and the achievements that give the points for it. */
const path = require("path");
const { COLUMNS, RELICS, MOST, isOpen, picked, waiting } = require("./Tree.Relics");
const { ACHIEVEMENTS, as, reached, closest } = require("./Progress.Relics");
const { GROUPS } = require("./List.Relics");
const { BADGE, SMALL } = require("./Art.Relics");

const TREE = 30126, LIST = 30128, SIDE = 30129;
const YELLOW = 0xffd65a, WHITE = 0xffffff, BLACK = 0x0e0b08, ORANGE = 0xffb83f, GREEN = 0x78d264, OUT = 0x786f64, VIOLET = 0xc8a0f0;
const OPEN = { ground: 0x383027, rim: 0x6e604c }, SHUT = { ground: 0x26211b, rim: 0x3a332b };
const THIN = 494, BOLD = 496;
/** The bar of points, and where the columns stand, in the window's own pixels. */
const BAR = { x: 9, y: 32, width: 476, height: 19 }, FIRST = 10, STEP = 59.5, COLUMN = { y: 74, width: 56, height: 234 }, BADGE_SIZE = 34;
/** Where the badges of a column stand: three of them, or the last one alone. */
const PLACES = { 3: [96, 166, 236], 1: [142] };
const CARD = { x: 72, y: 74, width: 350, height: 176 };
const ROW = 45, LEVELS = { Easy: 0x6ebe5a, Medium: 0x5a96dc, Hard: 0xdc783c, Elite: 0xbe6ee6 }, METER = 180;

const hex = (colour) => colour.toString(16).padStart(6, "0");
const dyed = (words, colour) => `<col=${hex(colour)}>${words}</col>`;
const kit = () => require(path.join(__dirname, "../dungeoneering/Panels.Dungeoneering"));
/** A flat box with a black line around it. */
function cell(p, [x, y, width, height], { ground, rim }, parent, more = {}) {
  const line = p.box([x - 1, y - 1, width + 2, height + 2], { color: BLACK, mouseOverColor: BLACK, ...more }, parent);
  const box = p.box([x, y, width, height], { color: ground, mouseOverColor: ground, ...more }, parent);
  return [line, box, ...(rim ? [p.rim([x, y, width, height], parent, { color: rim, mouseOverColor: rim, opacity: 0, ...more })] : [])];
}
/** A bar that fills from the left. Answers what to move, for `fill`. */
function meter(p, [x, y, width, height], colour, light, parent) {
  const hole = p.put(0, [x, y, width, height], {}, parent), inside = p.put(0, [-width, 0, width, height], {}, hole);
  p.box([0, 0, width, height], { color: colour, mouseOverColor: colour }, inside);
  if (light) p.box([0, 0, width, Math.floor(height / 3)], { color: light, mouseOverColor: light }, inside);
  return { inside, width };
}
/** Any progress shows, and only all of it fills the bar. */
const fill = (player, { inside, width }, part) => player.getPacketSender().sendInterfacePosition(inside, Math.min(part >= 1 ? 0 : -1, Math.max(part > 0 ? 1 : 0, Math.floor(width * part)) - width), 0);

/**
 * `press`: { pick(player, relic), pickExtra(player, relic), achievements(player) }; `see(player)`: { points, chosen, room, extra },
 * where `room` is for one more relic in the trimmed cape, and `extra` is the one in it.
 */
function makeTree(press, see) {
  const { Panel, DIM, thousands } = kit(), looking = new WeakMap();
  const at = (points) => Math.floor((BAR.width * points) / MOST);
  const panel = new Panel(TREE, "Relics", (p) => {
    p.button([14, 6, 102, 18], "Achievements", press.achievements, "Achievements", p.root);
    cell(p, [BAR.x, BAR.y, BAR.width, BAR.height], { ground: 0x4a100a });
    const bar = meter(p, [BAR.x, BAR.y, BAR.width, BAR.height], 0xce461e, 0xe86832);
    for (const { points } of COLUMNS.slice(0, -1)) p.box([BAR.x + at(points) - 1, BAR.y, 2, BAR.height], { color: BLACK, mouseOverColor: BLACK });
    const earned = p.text([BAR.x, BAR.y, BAR.width, BAR.height], "", { textColor: WHITE, fontId: BOLD, xTextAlignment: 1 });
    const news = p.text([BAR.x, 54, BAR.width, 16], "", { textColor: YELLOW, xTextAlignment: 1 });
    const columns = COLUMNS.map(({ points, relics }, i) => {
      const x = FIRST + Math.floor(i * STEP), whole = [x, COLUMN.y, COLUMN.width, COLUMN.height];
      const shut = cell(p, whole, SHUT), open = cell(p, whole, OPEN, undefined, { isHidden: true, hidden: true });
      const need = p.text([x, COLUMN.y + 3, COLUMN.width, 15], thousands(points), { textColor: OUT, fontId: THIN, xTextAlignment: 1 });
      return { shut, open, need, relics: relics.map((relic, j) => {
        const last = relics.length === 1, size = last ? 52 : BADGE_SIZE, y = PLACES[relics.length][j], box = p.box([x + 1, y - 2, COLUMN.width - 2, size + 32], { opacity: 255, actions: [`Look at <col=ff9040>${relic.name}</col>`], flags: 2 });
        p.presses.set(box, (player) => look(player, relic.key));
        const states = Object.fromEntries(Object.entries(BADGE[relic.badge]).map(([state, sprite]) => [state, p.picture([x + (COLUMN.width - size) / 2, y, size, size], sprite, undefined, state === "shut" ? {} : { isHidden: true, hidden: true })]));
        const name = p.text([x, y + size + 1, COLUMN.width, 28], "", { fontId: THIN, xTextAlignment: 1, lineHeight: 13 });
        return { ...relic, last, lines: relic.name.split(" "), states, says: name };
      }) };
    });
    // One relic, up close: it lies over the rest, and nothing under it can be clicked.
    const card = p.put(0, [0, 28, 494, 288], { isHidden: true, hidden: true }), away = p.box([0, 0, 494, 288], { color: 0x0a0806, mouseOverColor: 0x0a0806, opacity: 90, actions: ["Back"], flags: 2 }, card);
    p.presses.set(away, (player) => look(player, null));
    const { x, width } = CARD, y = CARD.y - 28;
    cell(p, [x, y, width, CARD.height], { ground: 0x3a3128, rim: 0x8c7c5e }, card, { noClickThrough: true });
    const question = p.text([x, y + 6, width, 18], "", { textColor: DIM, xTextAlignment: 1 }, card);
    const faces = Object.fromEntries([...RELICS.values()].map(({ key, badge }) => { const size = badge === "soul" ? 52 : BADGE_SIZE; return [key, p.picture([x + (width - size) / 2, y + (badge === "soul" ? 22 : 30), size, size], BADGE[badge].got, card, { isHidden: true, hidden: true })]; }));
    const title = p.text([x, y + 72, width, 18], "", { textColor: ORANGE, fontId: BOLD, xTextAlignment: 1 }, card), does = p.text([x + 14, y + 90, width - 28, 32], "", { xTextAlignment: 1, lineHeight: 15 }, card);
    const note = p.text([x + 14, y + 122, width - 28, 18], "", { textColor: YELLOW, fontId: THIN, xTextAlignment: 1 }, card);
    const both = p.put(0, [x, y + 142, width, 28], { isHidden: true, hidden: true }, card), alone = p.put(0, [x, y + 142, width, 28], {}, card);
    const go = p.button([60, 0, 110, 28], "Pick this one", (player) => { const relic = looking.get(player); if (relic) press.pick(player, relic); }, "Pick", both);
    p.button([180, 0, 110, 28], "Back", (player) => look(player, null), "Back", both);
    p.button([120, 0, 110, 28], "Back", (player) => look(player, null), "Back", alone);
    const three = p.put(0, [x, y + 142, width, 28], { isHidden: true, hidden: true }, card);
    p.button([8, 0, 110, 28], "Swap", (player) => { const relic = looking.get(player); if (relic) press.pick(player, relic); }, "Swap", three);
    p.button([120, 0, 110, 28], "Put in my cape", (player) => { const relic = looking.get(player); if (relic) press.pickExtra(player, relic); }, "Put in my cape", three);
    p.button([232, 0, 110, 28], "Back", (player) => look(player, null), "Back", three);
    return { bar, earned, news, columns, card, question, faces, title, does, note, both, alone, three, go };
  }, "relics");

  /** What somebody can do with a relic: words under it, what the button says, if there is one, and whether it may go in their cape. */
  function chance(player, relic) {
    const { points, chosen, room, extra } = see(player), { column } = RELICS.get(relic), here = picked(column, points, chosen), last = COLUMNS[column].relics.length === 1;
    if (!isOpen(column, points)) return [`${last ? "It comes" : "Opens"} at ${thousands(COLUMNS[column].points)} points. You have ${thousands(points)}.`];
    if (here?.key === relic) return [last ? "It's yours." : "You have this one."];
    if (room && extra === relic) return ["It's in your cape, and works while you wear it."];
    if (room && here) return [extra ? "Either swap takes a Royal seal." : "Your cape has room for one more relic.", "Swap", true];
    return here ? [`You have ${here.name}. Swapping takes a Royal seal.`, "Swap"] : ["You can only pick one of these three.", "Pick this one"];
  }
  function look(player, relic) {
    const { card, question, faces, title, does, note, both, alone, three, go } = panel.parts, before = looking.get(player);
    looking.set(player, relic);
    if (before && before !== relic) panel.show(player, faces[before], false);
    if (!relic) return void panel.show(player, card, false);
    const one = RELICS.get(relic), [words, button, cape = false] = chance(player, relic);
    panel.say(player, question, COLUMNS[one.column].question).say(player, title, one.name).say(player, does, one.does).say(player, note, words);
    if (button) panel.say(player, go, button);
    panel.show(player, faces[relic], true).show(player, both, Boolean(button) && !cape).show(player, three, cape).show(player, alone, !button).show(player, card, true);
  }
  function draw(player) {
    const { bar, earned, news, columns } = panel.parts, { points, chosen, room, extra } = see(player), free = waiting(points, chosen), next = COLUMNS.find((column) => column.points > points);
    fill(player, bar, points / MOST);
    panel.say(player, earned, `${thousands(points)} points earned`);
    panel.say(player, news, free ? (free > 1 ? `You can pick ${free} new relics!` : "You can pick a new relic!") : next ? dyed(`${thousands(next.points - points)} points to the next relic`, 0xb4aba0) : room && !extra ? "Your cape has room for one more relic: pick any!" : "You have them all!");
    columns.forEach((column, i) => {
      const open = isOpen(i, points), have = picked(i, points, chosen);
      panel.show(player, column.open, open).show(player, column.shut, !open).say(player, column.need, dyed(thousands(COLUMNS[i].points), open ? YELLOW : OUT));
      for (const relic of column.relics) {
        const inCape = room && extra === relic.key, state = have?.key === relic.key || inCape ? "got" : open ? "open" : "shut";
        for (const [name, id] of Object.entries(relic.states)) panel.show(player, id, name === state);
        panel.say(player, relic.says, relic.lines.map((line) => dyed(line, relic.last || inCape ? VIOLET : { got: ORANGE, open: 0xe6e2da, shut: OUT }[state])).join("<br>"));
      }
    });
  }
  function open(player) {
    looking.delete(player);
    panel.open(player);
    draw(player);
  }
  return { panel, open, draw, look };
}

/** `see(player)`: their { counts, done, iron }. */
function makeList(press, see) {
  const { Panel, thousands } = kit(), shown = new WeakMap();
  const panel = new Panel(LIST, "Achievements", (p) => {
    p.button([14, 6, 60, 18], "Relics", press.relics, "Relics", p.root);
    const page = { ground: 0x322b23, rim: 0x5c5246 };
    cell(p, [7, 30, 120, 278], page);
    cell(p, [133, 30, 354, 278], page);
    const tabs = GROUPS.map((group, i) => {
      const at = [10, 34 + i * 34, 114, 31], [, box] = cell(p, at, { ground: 0x3e352b }), [, on] = cell(p, at, { ground: 0x604622 }, undefined, { isHidden: true, hidden: true });
      const press = p.box(at, { opacity: 255, actions: [`Show <col=ff9040>${group}</col>`], flags: 2 });
      p.presses.set(press, (player) => show(player, i));
      return { box, on, name: p.text([17, 35 + i * 34, 104, 15], group, { textColor: ORANGE, fontId: BOLD }), done: p.text([17, 49 + i * 34, 104, 14], "") };
    });
    const views = GROUPS.map((group) => {
      const all = ACHIEVEMENTS.filter((one) => one.group === group), view = p.list([135, 32, 350, 274], all.length * ROW + 1);
      const bar = p.uid(p.scroll.at(-1).scrollbarComponent);
      for (const widget of p.widgets) if (widget.uid === view || widget.uid === bar) Object.assign(widget, { isHidden: true, hidden: true });
      const rows = all.map((one, i) => {
        const y = 1 + i * ROW, ground = i % 2 ? 0x42382d : 0x3b3228;
        p.box([1, y, 332, 43], { color: ground, mouseOverColor: ground }, view);
        const name = p.text([8, y + 2, 240, 16], one.name, { textColor: ORANGE, fontId: BOLD }, view);
        const words = p.text([8, y + 17, 262, 14], one.words, {}, view);
        p.box([8, y + 33, METER + 2, 7], { color: 0x18130e, mouseOverColor: 0x18130e }, view);
        const todo = meter(p, [9, y + 34, METER, 5], 0xce6e1e, null, view), full = p.box([9, y + 34, METER, 5], { color: 0x50a03c, mouseOverColor: 0x50a03c, isHidden: true, hidden: true }, view);
        const far = p.text([198, y + 29, 130, 14], "", { textColor: WHITE }, view);
        p.text([248, y + 2, 80, 30], `${dyed(`${one.points} points`, YELLOW)}<br>${dyed(one.level, LEVELS[one.level])}`, { xTextAlignment: 2, yTextAlignment: 0, lineHeight: 15 }, view);
        return { one, title: name, about: words, todo, full, far };
      });
      return { all, parts: [view, bar], rows };
    });
    return { tabs, views };
  }, "relics");

  function draw(player) {
    const { tabs, views } = panel.parts, state = see(player), { iron } = state, done = new Set(state.done), which = shown.get(player) ?? 0;
    tabs.forEach(({ on, name, done: count }, i) => {
      panel.show(player, on, i === which).say(player, name, dyed(GROUPS[i], i === which ? YELLOW : ORANGE));
      panel.say(player, count, `${views[i].all.filter((one) => done.has(as(one, iron).key)).length} of ${views[i].all.length} done`);
    });
    for (const row of views[which].rows) {
      const one = as(row.one, iron), ready = done.has(one.key), now = reached(state, one);
      if (row.one.iron === false) panel.say(player, row.about, one.words);
      fill(player, row.todo, ready ? 0 : now / one.need);
      panel.show(player, row.full, ready).say(player, row.title, dyed(one.name, ready ? GREEN : ORANGE)).say(player, row.far, ready ? dyed("Done", GREEN) : `${thousands(now)} / ${thousands(one.need)}`);
    }
  }
  function show(player, which) {
    shown.set(player, which);
    panel.parts.views.forEach(({ parts }, i) => panel.show(player, parts, i === which));
    draw(player);
  }
  function open(player, group) { panel.open(player); show(player, group ? GROUPS.indexOf(group) : shown.get(player) ?? 0); }
  return { panel, open, draw };
}

/** The buttons along the top of the journal's own tab, for its pages. `open`: what the others do, by name. */
function pages(p, here, open) {
  ["Relics", "Icons"].forEach((name, i) => {
    const at = [2 + i * 91, 2, 89, 20];
    if (name !== here) return void p.button(at, name, open[name]);
    cell(p, at, { ground: 0x7a531c, rim: 0xffc850 });
    p.text(at, name, { textColor: WHITE, xTextAlignment: 1 });
  });
}

/** The journal's own tab: the points, the relics, and what somebody is closest to. `see(player)`: { points, chosen, state }. */
const NEAR = 4;
function makeSide(press, see) {
  const { Panel, thousands } = kit(), near = new WeakMap(), width = 184;
  const panel = new Panel(SIDE, "Relics", (p) => {
    pages(p, "Relics", { Icons: press.icons });
    cell(p, [5, 27, width - 10, 15], { ground: 0x4a100a });
    const bar = meter(p, [5, 27, width - 10, 15], 0xce461e, 0xe86832);
    const earned = p.text([5, 27, width - 10, 15], "", { textColor: WHITE, xTextAlignment: 1 }), news = p.text([0, 43, width, 16], "", { textColor: YELLOW, xTextAlignment: 1 });
    const slots = COLUMNS.map(({ relics }, i) => {
      const at = [5 + Math.round(i * 22), 60, 20, 20], last = relics.length === 1;
      const states = Object.fromEntries([...relics.map(({ key, badge }) => [key, SMALL[`${badge}-got`]]), ...(last ? [] : [["open", SMALL["none-open"]]]), ["shut", SMALL[last ? "soul-shut" : "none-shut"]]].map(([state, sprite]) => [state, p.picture(at, sprite, undefined, state === "shut" ? {} : { isHidden: true, hidden: true })]));
      p.presses.set(p.box(at, { opacity: 255, actions: ["Relics"], flags: 2 }), press.relics);
      return { states, last };
    });
    p.text([5, 81, width - 10, 16], "Almost done", { textColor: ORANGE, fontId: BOLD });
    const rows = Array.from({ length: NEAR }, (_, i) => {
      const y = 97 + i * 23, name = p.text([5, y, width - 10, 16], ""), far = p.text([5, y, width - 10, 16], "", { textColor: WHITE, xTextAlignment: 2 });
      p.box([5, y + 16, width - 10, 6], { color: 0x18130e, mouseOverColor: 0x18130e });
      const todo = meter(p, [6, y + 17, width - 12, 4], 0xce6e1e);
      p.presses.set(p.box([0, y, width, 23], { opacity: 255, actions: ["Show in the list"], flags: 2 }), (player) => press.achievements(player, near.get(player)?.[i]?.group));
      return { name, far, todo };
    });
    p.button([2, 189, 180, 20], "Weapon Perks", press.perks);
    p.button([2, 210, 89, 20], "Relics", press.relics);
    p.button([93, 210, 89, 20], "Achievements", (player) => press.achievements(player));
    return { bar, earned, news, slots, rows };
  }, "journal");
  panel.isOpen = (player) => player.getPacketSender().isSubInterfaceOpen(SIDE);
  function draw(player) {
    const { bar, earned, news, slots, rows } = panel.parts, { points, chosen, state } = see(player), free = waiting(points, chosen), next = COLUMNS.find((column) => column.points > points);
    fill(player, bar, points / MOST);
    panel.say(player, earned, `${thousands(points)} points`);
    panel.say(player, news, free ? (free > 1 ? `You can pick ${free} relics!` : "You can pick a relic!") : next ? `${thousands(next.points - points)} to the next relic` : "You have them all!");
    slots.forEach(({ states, last }, i) => {
      const now = picked(i, points, chosen)?.key ?? (isOpen(i, points) && !last ? "open" : "shut");
      for (const [name, id] of Object.entries(states)) panel.show(player, id, name === now);
    });
    const first = closest(state, NEAR, state.iron);
    near.set(player, first);
    rows.forEach(({ name, far, todo }, i) => {
      const one = first[i];
      panel.say(player, name, one?.name ?? (i || first.length ? "" : "Everything is done!")).say(player, far, one ? `${thousands(one.now)}/${thousands(one.need)}` : "");
      fill(player, todo, one ? one.now / one.need : 0);
    });
  }
  return { panel, draw };
}

module.exports = { makeTree, makeList, makeSide, cell, meter, fill, pages, TREE, LIST, SIDE };
