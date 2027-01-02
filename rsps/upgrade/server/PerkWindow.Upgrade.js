/** The window of the perks: somebody's ascended weapons and what is on them, all perks of a kind, and what each takes. */
const path = require("path");
const { PERKS, PLACES } = require("./Rules.Upgrade");

const GROUP = 30136, COLUMNS = 4, SLOTS = 12, ROW = 46;
const LEFT = 8, WIDE = 152, RIGHT = 170, LONG = 316;
/** The game's own pictures of its skills. */
const ICONS = { accuracy: 197, defence: 199, prayer: 201 }, POWER = { melee: 198, ranged: 200, magic: 202 };
const STYLES = [["melee", "Melee"], ["ranged", "Ranged"], ["magic", "Magic"]];
const iconOf = (key, style) => ICONS[key] ?? POWER[style];

/** `press.choose(player, which)`, `press.look(player, style)`, `press.ask(player, key)`: what the window's parts do. */
function make(press) {
  const { Panel, INK, GOLD, DIM, DARK, EDGE, BUTTON, LIT, CHOSEN, thousands } = require(path.join(__dirname, "../dungeoneering/Panels.Dungeoneering"));
  const hidden = { isHidden: true, hidden: true }, middle = { xTextAlignment: 1 }, small = { fontId: 494, textColor: DIM };
  const pictures = (p, at, keys) => Object.fromEntries(keys.map((key) => [key, p.picture(at, key, undefined, hidden)]));
  const panel = new Panel(GROUP, "Weapon Perks", (p) => {
    const cell = (at, more) => { const box = p.box(at, { color: DARK, opacity: 60, ...more }); p.rim(at, undefined, { color: EDGE, opacity: 0 }); return box; };
    const button = (at, words, act, action) => { const box = p.plate(at, { color: BUTTON, mouseOverColor: LIT, actions: [action], flags: 2 }, undefined, { cut: false }); p.presses.set(box, act); return p.text(at, words, middle); };
    p.text([LEFT, 32, WIDE, 18], "Your ascended weapons", { ...middle, textColor: GOLD });
    const slots = Array.from({ length: SLOTS }, (_, i) => {
      const at = [LEFT + (i % COLUMNS) * 38, 52 + Math.floor(i / COLUMNS) * 34, 37, 33];
      const box = cell(at, { mouseOverColor: LIT, actions: ["Choose"], flags: 2 }), rim = p.rim(at, undefined, { color: GOLD, opacity: 0, ...hidden });
      p.presses.set(box, (player) => press.choose(player, i));
      return { rim, icon: p.icon([at[0] + 1, at[1] + 1, 36, 32]) };
    });
    const none = p.text([LEFT, 60, WIDE, 80], "You have none with you.<br><br>Ascend a weapon at (V) at<br>the upgrading station.", { ...middle, lineHeight: 15 });
    const name = p.text([LEFT, 155, WIDE, 32], "", { ...middle, textColor: GOLD, fontId: 496, lineHeight: 15 });
    const places = Array.from({ length: PLACES }, (_, i) => {
      const y = 189 + i * 28;
      cell([LEFT, y, WIDE, 26]);
      return { icons: pictures(p, [LEFT + 2, y + 1, 25, 25], [...Object.values(ICONS), ...Object.values(POWER)]), words: p.text([LEFT + 32, y, WIDE - 34, 26], "") };
    });
    const tabs = STYLES.map(([style, words], i) => {
      const at = [RIGHT + i * 106, 32, 104, 20], on = [p.box(at, { color: CHOSEN, ...hidden }), p.rim(at, undefined, { color: GOLD, opacity: 0, ...hidden })];
      // What is chosen lies over the button, and the words over both.
      const box = p.plate(at, { color: BUTTON, mouseOverColor: LIT, actions: [`Show ${words}`], flags: 2, opacity: 120 }, undefined, { cut: false });
      p.presses.set(box, (player) => press.look(player, style));
      p.text(at, words, middle);
      return { style, on };
    });
    const rows = PERKS.melee.map(({ key }, i) => {
      const y = 57 + i * ROW, at = [RIGHT + LONG - 78, y + 9, 70, 24];
      cell([RIGHT, y, LONG, ROW - 3]);
      const icons = pictures(p, [RIGHT + 8, y + 9, 25, 25], STYLES.map(([style]) => iconOf(key, style)).filter((one, j, all) => all.indexOf(one) === j));
      const title = p.text([RIGHT + 42, y + 5, 190, 17], "", { textColor: GOLD, fontId: 496 }), gives = p.text([RIGHT + 42, y + 21, 200, 16], "");
      const first = p.next, words = button(at, "Choose", (player) => press.ask(player, key), "Choose");
      const parts = []; for (let id = first; id <= (words & 0xffff); id++) parts.push((GROUP << 16) | id);
      for (const widget of p.widgets) if (parts.includes(widget.uid)) Object.assign(widget, hidden);
      return { icons, title, gives, button: parts, on: p.text(at, "", middle) };
    });
    p.text([LEFT, 246, 480, 16], `Each perk takes <col=${INK.dim}>(you have / you need)</col>`, { textColor: GOLD });
    const costs = [[0, 110], [112, 110], [224, 116], [342, 136]].map(([from, wide]) => {
      const x = LEFT + from;
      cell([x, 264, wide, 35]);
      return { icon: p.icon([x + 1, 266, 36, 32]), what: p.text([x + 38, 266, wide - 38, 16], "", small), far: p.text([x + 38, 281, wide - 38, 14], "", { fontId: 494 }) };
    });
    const note = p.text([LEFT, 299, 478, 16], "", middle);
    return { slots, none, name, places, tabs, rows, costs, note };
  }, "casket");

  const only = (player, icons, one) => { for (const [which, id] of Object.entries(icons)) panel.show(player, id, +which === one); };
  /** `view`: see `viewOf` in Perks.Upgrade.js. */
  function show(player, view) {
    if (!panel.isOpen(player)) panel.open(player);
    const { slots, none, name, places, tabs, rows, costs, note } = panel.parts;
    panel.show(player, none, !view.weapons.length).say(player, name, view.name ?? "").say(player, note, view.note);
    slots.forEach(({ rim, icon }, i) => panel.fill(player, [icon], [view.weapons[i] && { id: view.weapons[i], amount: 1 }]).show(player, rim, view.weapons.length > 0 && i === view.which));
    places.forEach(({ icons, words }, i) => {
      const one = view.have[i];
      only(player, icons, one && iconOf(one.key, view.own));
      panel.say(player, words, one ? `<col=${INK.green}>${one.name} ${plus(one)}</col>` : view.name ? `<col=${INK.dim}>Room for a perk</col>` : "");
    });
    for (const { style, on } of tabs) panel.show(player, on, style === view.style);
    view.perks.forEach((one, i) => {
      const { icons, title, gives, button, on } = rows[i];
      only(player, icons, iconOf(one.key, view.style));
      panel.say(player, title, one.name).say(player, gives, one.gives).show(player, button, one.free).say(player, on, one.on ? `<col=${INK.green}>On it</col>` : "");
    });
    view.costs.forEach(({ id, name: what, need, have }, i) => {
      panel.fill(player, [costs[i].icon], [{ id, amount: 1 }]);
      panel.say(player, costs[i].what, what).say(player, costs[i].far, `<col=${have >= need ? INK.green : INK.red}>${thousands(have)} / ${thousands(need)}</col>`);
    });
  }
  return { panel, show };
}
const plus = ({ gives }) => gives.split(" ")[0];

module.exports = { make, GROUP };
