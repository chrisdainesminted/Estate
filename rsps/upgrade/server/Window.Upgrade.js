/** The upgrading station's window: what somebody has to upgrade, the wheel that says whether it works, and what one try takes and brings. */
const path = require("path");
const { NUMERALS, MOST } = require("./Rules.Upgrade");

const GROUP = 30124, COLUMNS = 3, ROWS = 7, PAGE = COLUMNS * ROWS, LINES = 4;
/** Where things stand, inside the frame: the middle of the wheel, and where the left and right sides begin. */
const MIDDLE = [247, 126], LEFT = 3, RIGHT = 349, WIDE = 142, WHEEL = 188, BURST = WHEEL + 40, PIP = 32;
/** The drawings of `windows/wheel.mjs`. */
const ART = { wheels: { 90: 31194, 75: 31195, 60: 31196, 45: 31197, 30: 31198 }, full: 31199, pointer: 31200, upgrade: 31201, turning: 31202, again: 31203, max: 31204, off: 31205, on: 31210, won: 31215, lost: 31216, slot: 31217, chosen: 31218, cost: 31219, back: 31220, next: 31221, burst: 31222, ascend: 31276, ascended: 31277, risen: 31278, light: 31279, perks: 31281 };

/** `press.choose(player, which)`, `press.go(player)`: what the window's parts do. */
function make(press) {
  // The dungeons' own building blocks, which sit next to us once installed.
  const { Panel, INK, GOLD, DIM, thousands } = require(path.join(__dirname, "../dungeoneering/Panels.Dungeoneering"));
  /** Which page of their things each player looks at, and what they saw last. */
  const pages = new WeakMap(), seen = new WeakMap();
  const around = ([x, y], width, height = width) => [Math.round(x - width / 2), Math.round(y - height / 2), width, height];
  const turn = (by) => (player) => { const view = seen.get(player); if (view) { pages.set(player, pageOf(player, view) + by); things(player, view); } };
  const pageOf = (player, view) => Math.min(Math.max(0, pages.get(player) ?? Math.floor(Math.max(0, view.which) / PAGE)), Math.max(0, Math.ceil(view.things.length / PAGE) - 1));
  const panel = new Panel(GROUP, "Upgrading Station", (p) => {
    const small = { textColor: DIM, fontId: 494 }, middle = { xTextAlignment: 1 };
    // Drawings load when they're first drawn. These lie as single dots behind the first slot, so that none is missing when it's needed.
    const later = [...Object.values(ART.wheels), ART.full, ART.turning, ART.again, ART.max, ART.won, ART.lost, ART.chosen, ART.ascend, ART.ascended, ART.perks, ART.risen, ART.light, ...Array.from({ length: MOST }, (_, i) => ART.on + i), ...Array.from({ length: 20 }, (_, i) => ART.burst + i)];
    later.forEach((art) => p.picture([LEFT + 30, 66, 1, 1], art));
    // What they have, a page at a time.
    p.text([LEFT, 29, WIDE, 18], "Your gear", { ...middle, textColor: GOLD, fontId: 496 });
    const flip = [["back", LEFT + 8, -1, "Back"], ["next", LEFT + WIDE - 24, 1, "More"]].map(([way, x, by, words]) => {
      const box = p.box([x, 30, 16, 16], { opacity: 255, actions: [words], flags: 2 }), arrow = p.picture([x, 30, 16, 16], ART[way]);
      p.presses.set(box, turn(by));
      return [box, arrow];
    });
    const slots = Array.from({ length: PAGE }, (_, i) => {
      const x = LEFT + 12 + (i % COLUMNS) * 40, y = 50 + Math.floor(i / COLUMNS) * 36;
      const box = p.box([x, y, 38, 34], { opacity: 255, actions: ["Choose"], flags: 2 });
      p.picture([x, y, 38, 34], ART.slot);
      const chosen = p.picture([x, y, 38, 34], ART.chosen, undefined, { isHidden: true, hidden: true }), icon = p.icon([x + 1, y + 1, 36, 32]);
      p.presses.set(box, (player) => { const view = seen.get(player); if (view) press.choose(player, pageOf(player, view) * PAGE + i); });
      return { box, chosen, icon };
    });
    const empty = p.text([RIGHT + 6, 90, WIDE - 12, 120], "You carry and wear<br>nothing that can be<br>upgraded.<br><br>Bring Barrows, dragon<br>gear or tools, or what<br>is as good as a whip.", { ...middle, lineHeight: 15 });
    // The wheel: only the coloured part turns. What flies off it lies under the item.
    const hidden = { isHidden: true, hidden: true };
    const wheels = Object.fromEntries([...Object.entries(ART.wheels), ["full", ART.full], ["light", ART.light]].map(([chance, art]) => [chance, p.picture(around(MIDDLE, WHEEL), art, undefined, hidden)]));
    const burst = p.picture(around(MIDDLE, BURST), ART.burst, undefined, hidden);
    const icon = p.icon(around([MIDDLE[0], MIDDLE[1] + 1], 81, 72));
    const pointer = p.picture(around([MIDDLE[0], MIDDLE[1] - 96], 56), ART.pointer);
    const signs = Object.fromEntries(["won", "lost", "risen"].map((one) => [one, p.picture(around([MIDDLE[0], MIDDLE[1] + 52], 196, 34), ART[one], undefined, hidden)]));
    const chance = p.text([MIDDLE[0] - 95, 230, 190, 16], "", { ...middle, fontId: 496 });
    // One row for each highest level, so that every row stands in the middle.
    const pips = [3, 4, 5].map((most) => Array.from({ length: most }, (_, i) => [ART.off, ART.on].map((art) => p.picture(around([MIDDLE[0] + (i - (most - 1) / 2) * PIP, 260], PIP), art + i, undefined, hidden))));
    const at = around([MIDDLE[0], 293], 180, 30);
    p.presses.set(p.box(at, { opacity: 255, actions: ["Upgrade"], flags: 2 }), press.go);
    // Over the other one, for a weapon that can be ascended.
    const rise = p.box(at, { opacity: 255, actions: ["Ascend"], flags: 2, ...hidden });
    p.presses.set(rise, press.go);
    // And for one that is.
    const perks = p.box(at, { opacity: 255, actions: ["Perks"], flags: 2, ...hidden });
    p.presses.set(perks, press.go);
    const buttons = Object.fromEntries(["upgrade", "turning", "again", "max", "ascend", "ascended", "perks"].map((one) => [one, p.picture(at, ART[one], undefined, one === "upgrade" ? {} : hidden)]));
    // What a try brings, and what it takes.
    const name = p.text([RIGHT + 4, 30, WIDE - 8, 32], "", { ...middle, textColor: GOLD, fontId: 496, lineHeight: 15 }), step = p.text([RIGHT, 62, WIDE, 16], "", middle);
    const lines = Array.from({ length: LINES }, (_, i) => [p.text([RIGHT + 6, 82 + i * 15, 90, 15], "", small), p.text([RIGHT + 40, 82 + i * 15, WIDE - 46, 15], "", { fontId: 494, xTextAlignment: 2 })]);
    // The fourth is for an ascension, which has no note.
    const costs = [0, 1, 2, 3].map((i) => {
      const y = 148 + i * 39;
      return { all: [p.picture([RIGHT + 6, y, 130, 36], ART.cost)], icon: p.icon([RIGHT + 8, y + 2, 36, 32]), count: p.text([RIGHT + 43, y + 3, 96, 16], ""), have: p.text([RIGHT + 43, y + 18, 96, 14], "", small) };
    });
    const note = p.text([RIGHT, 268, WIDE, 34], "", { ...small, ...middle, lineHeight: 14 });
    return { flip, slots, empty, wheels, burst, icon, pointer, signs, chance, pips, rise, perks, buttons, name, step, lines, costs, note };
  }, "gold");

  function things(player, view) {
    const { flip, slots } = panel.parts, page = pageOf(player, view), pages = Math.ceil(view.things.length / PAGE);
    panel.show(player, flip[0], page > 0).show(player, flip[1], page < pages - 1);
    slots.forEach(({ box, chosen, icon }, i) => {
      const at = page * PAGE + i, one = view.things[at];
      panel.show(player, box, Boolean(one)).show(player, icon, Boolean(one)).show(player, chosen, Boolean(one) && at === view.which);
      if (one) player.getPacketSender().sendItemOnInterface(icon, one.id, 0, 1);
    });
  }
  /**
   * `view`: `things` [{ id }…] to choose from, `which` is chosen, and of that one `name`, `level`, `most` (how many pips), `full`, `rises` (when the next step is an ascension), `room` (when it is ascended and has room for a perk), `lines`
   * [what, now, then], `costs` [{ id, short, need, have }…] and `chance` in per cent. While the wheel turns `state` is
   * "turning", and then "won" or "lost" for a moment; right after an ascension it is "risen".
   */
  function show(player, view) {
    if (!panel.isOpen(player)) { pages.delete(player); panel.open(player); }
    seen.set(player, view);
    const { empty, wheels, burst, icon, pointer, signs, chance, pips, rise, perks, buttons, name, step, lines, costs, note } = panel.parts, one = view.things[view.which], { state } = view, level = view.level ?? 0, ascended = level > MOST;
    things(player, view);
    panel.show(player, empty, !view.things.length).show(player, icon, Boolean(one));
    if (one) player.getPacketSender().sendItemOnInterface(icon, one.id, 0, 1);
    for (const [which, picture] of Object.entries(wheels)) panel.show(player, picture, which === (view.chance ? `${view.chance}` : view.rises || ascended ? "light" : "full"));
    panel.show(player, pointer, Boolean(view.chance));
    if (!(state in signs)) panel.show(player, burst, false);
    for (const [which, sign] of Object.entries(signs)) panel.show(player, sign, state === which);
    panel.show(player, rise, Boolean(view.rises)).show(player, perks, ascended);
    const shown = !one ? "upgrade" : view.rises ? "ascend" : ascended ? (view.room ? "perks" : "ascended") : view.full ? "max" : state === "turning" ? "turning" : state === "lost" ? "again" : "upgrade";
    for (const [which, picture] of Object.entries(buttons)) panel.show(player, picture, which === shown);
    for (const row of pips) { const right = row.length === (view.most ?? MOST); row.forEach(([off, on], i) => panel.show(player, off, right && i >= level).show(player, on, right && i < level)); }
    panel.say(player, chance, view.rises || ascended ? `<col=${INK.green}>${ascended ? "Ascended" : "Always works"}</col>` : view.full ? `<col=${INK.green}>Max level</col>` : view.chance ? `Success rate <col=${view.chance >= 60 ? INK.green : view.chance >= 40 ? INK.gold : INK.red}>${view.chance}%</col>` : "");
    panel.say(player, name, view.name ?? "").say(player, step, !one || view.full || state === "won" ? "" : `${level ? `(${NUMERALS[level]})` : "Not upgraded"} <col=${INK.dim}>to</col> <col=${INK.green}>${view.rises ? "Ascended" : `(${NUMERALS[level + 1]})`}</col>`);
    lines.forEach(([what, words], i) => { const line = view.lines?.[i]; panel.say(player, what, (line?.[0] ?? "").replace("defence", "def.").replace("Ranged attack", "Ranged att.").replace(/ged strength/, "ged str.")).say(player, words, line ? (line[2] === undefined ? `${line[1]}` : `${line[1]} <col=${INK.dim}>to</col> <col=${INK.green}>${line[2]}</col>`) : ""); });
    costs.forEach((part, i) => {
      const cost = view.costs?.[i];
      panel.show(player, [...part.all, part.icon], Boolean(cost));
      if (cost) player.getPacketSender().sendItemOnInterface(part.icon, cost.id, 0, 1);
      // What this try took is gone already: that is no reason to turn red.
      const enough = state || (cost && cost.have >= cost.need);
      panel.say(player, part.count, cost ? `<col=${enough ? INK.green : INK.red}>${thousands(cost.need)} ${cost.need === 1 ? cost.short.replace(/s$/, "") : cost.short}</col>` : "").say(player, part.have, cost ? `you have ${thousands(cost.have)}` : "");
    });
    panel.say(player, note, view.note ?? "");
  }
  const { wheels, burst, pointer } = panel.parts;
  return { panel, show, wheel: { wheels: Object.values(wheels), pointer, burst } };
}

module.exports = { make, GROUP };
