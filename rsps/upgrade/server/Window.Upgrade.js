/** The upgrading station's window: what somebody has to upgrade, what one try would bring, and what it takes. */
const path = require("path");
const { NUMERALS } = require("./Rules.Upgrade");

const GROUP = 30124, COLUMNS = 5, ROWS = 8, LINES = 4, GROUND = 0x77718f, RIGHT = 214, WIDE = 268;

/** `press.choose(player, which)`, `press.go(player)`: what the window's parts do. */
function make(press, { group = GROUP, look = "rune" } = {}) {
  // The dungeons' own building blocks, which sit next to us once installed.
  const { Panel, INK, GOLD, DIM, thousands } = require(path.join(__dirname, "../dungeoneering/Panels.Dungeoneering"));
  const panel = new Panel(group, "Upgrading Station", (p) => {
    p.well([10, 36, COLUMNS * 38 + 4, ROWS * 34 + 2]);
    const slots = p.slots(13, 38, COLUMNS, COLUMNS * ROWS, "Choose", press.choose, GROUND);
    const empty = p.text([16, 120, 182, 90], "You carry and wear nothing<br>that can be upgraded.<br><br>It has to be as good as<br>an abyssal whip, or better.", { textColor: DIM, fontId: 494, xTextAlignment: 1, lineHeight: 14 });
    p.plate([RIGHT, 36, WIDE, 76]);
    p.box([RIGHT + 10, 46, 56, 56], { color: GROUND });
    p.rim([RIGHT + 10, 46, 56, 56]);
    const icon = p.icon([RIGHT + 14, 52, 50, 46]);
    const name = p.text([RIGHT + 74, 42, WIDE - 80, 20], "", { textColor: GOLD, fontId: 496 });
    const step = p.text([RIGHT + 74, 62, WIDE - 80, 20], "", { fontId: 496 });
    const note = p.text([RIGHT + 74, 84, WIDE - 80, 18], "", { textColor: DIM, fontId: 494 });
    const lines = Array.from({ length: LINES }, (_, i) => {
      const y = 116 + i * 17;
      return [p.text([RIGHT + 8, y, 120, 17], "", { textColor: DIM, fontId: 494 }), p.text([RIGHT + 128, y, 132, 17], "", { fontId: 494, xTextAlignment: 2 })];
    });
    const costs = [0, 1, 2].map((i) => {
      const x = RIGHT + i * 91;
      const frame = p.plate([x, 188, 86, 62]);
      return { all: [frame], icon: p.icon([x + 25, 191, 36, 32]), count: p.text([x, 223, 86, 14], "", { fontId: 495, xTextAlignment: 1 }), have: p.text([x, 236, 86, 13], "", { textColor: DIM, fontId: 494, xTextAlignment: 1 }) };
    });
    const chance = p.text([RIGHT, 253, WIDE, 20], "", { fontId: 495, xTextAlignment: 1 });
    p.button([RIGHT, 276, WIDE, 32], "Upgrade", press.go, "Upgrade");
    return { slots, empty, icon, name, step, note, lines, costs, chance };
  }, look);

  /**
   * `view`: `things` [{ id }…] to choose from, `which` is chosen, and of that one `name`, `level`, `full`, `lines`
   * [what, now, then], `costs` [{ id, need, have }…] and `chance` in per cent.
   */
  function show(player, view) {
    if (!panel.isOpen(player)) panel.open(player);
    const { slots, empty, icon, name, step, note, lines, costs, chance } = panel.parts, one = view.things[view.which];
    panel.room(player, slots, view.things.length).fill(player, slots, view.things.map(({ id }) => ({ id, amount: 1 })));
    view.things.forEach((_, i) => { const [box] = panel.frames.get(slots[i]); player.getPacketSender().sendInterfaceDisplayState(box, false); });
    panel.show(player, empty, !view.things.length).show(player, icon, Boolean(one));
    if (one) player.getPacketSender().sendItemOnInterface(icon, one.id, 0, 1);
    panel.say(player, name, view.name ?? "").say(player, step, !one ? "" : view.full ? `<col=${INK.green}>As good as it gets</col>` : `${view.level ? `(${NUMERALS[view.level]})` : "Not upgraded"}  <col=${INK.dim}>to</col>  <col=${INK.green}>(${NUMERALS[view.level + 1]})</col>`);
    panel.say(player, note, view.note ?? "");
    lines.forEach(([what, words], i) => { const line = view.lines?.[i]; panel.say(player, what, line?.[0] ?? "").say(player, words, line ? (line[2] === undefined ? `${line[1]}` : `${line[1]}  <col=${INK.dim}>to</col>  <col=${INK.green}>${line[2]}</col>`) : ""); });
    costs.forEach((part, i) => {
      const cost = view.costs?.[i];
      panel.show(player, part.icon, Boolean(cost));
      if (cost) player.getPacketSender().sendItemOnInterface(part.icon, cost.id, 0, 1);
      panel.say(player, part.count, cost ? `<col=${cost.have >= cost.need ? INK.green : INK.red}>${thousands(cost.need)}</col>` : "").say(player, part.have, cost ? `you have ${thousands(cost.have)}` : "");
    });
    panel.say(player, chance, view.chance ? `It works <col=${view.chance >= 60 ? INK.green : view.chance >= 40 ? INK.gold : INK.red}>${view.chance}%</col> of the time` : "");
  }
  return { panel, show };
}

module.exports = { make, GROUP };
