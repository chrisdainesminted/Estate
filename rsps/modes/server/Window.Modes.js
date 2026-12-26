/** The window where a player picks a game mode and an XP rate. */
const path = require("path");
const { MODES, RATES, USUAL, modeOf, rateOf, timesOf, prestigeOf } = require("./Choices.Modes");

const GROUP = 30117;
const GREEN = 0x9fdc6a;
/** Where things go in the window, in pixels. */
const LEFT = { x: 12, y: 60, width: 192, row: 40, gap: 1 };
const RIGHT = { x: 214, width: 268 };

/** `current(player)` is what they play now, or null; `choose(player, choice)` is the button at the bottom. */
function make(items, current, choose) {
  // The dungeons' own building blocks, which sit next to us once installed.
  const { Panel, GOLD, PALE, DIM, LIT, DARK, BUTTON } = require(path.join(__dirname, "../dungeoneering/Panels.Dungeoneering"));
  const picked = new WeakMap(), parts = { modes: [], rates: [] };
  const draw = (player) => {
    const { mode, rate } = picked.get(player);
    parts.modes.forEach(({ mark, lit }, i) => panel.show(player, mark, MODES[i].id === mode).show(player, lit, MODES[i].id === mode));
    parts.rates.forEach(({ mark, lit, times }, i) => panel.show(player, mark, RATES[i].id === rate).show(player, lit, RATES[i].id === rate).say(player, times, `${timesOf(RATES[i].id, prestigeOf(player))} x`));
    const [first, rest] = modeOf(mode)?.lines ?? ["", ""];
    panel.say(player, parts.name, modeOf(mode)?.name ?? "").say(player, parts.first, first).say(player, parts.rest, rest).say(player, parts.speed, rateOf(rate).line);
    panel.say(player, parts.done, current(player) ? "Change" : "Start playing");
    panel.say(player, parts.note, current(player) ? "You can change to something easier, but never back." : "Later you can only change to something easier.");
  };
  const pick = (what) => (player) => { picked.set(player, { ...picked.get(player), ...what }); draw(player); };

  const panel = new Panel(GROUP, "Choose how you play", (p) => {
    /** One thing to pick: lit up, with a gold edge, once it is picked. */
    const option = (at, name, what) => {
      const [x, y, width, height] = at;
      const button = p.box(at, { color: BUTTON, mouseOverColor: LIT, opacity: 60, actions: [`Choose <col=ff9040>${name}</col>`], flags: 2 });
      p.presses.set(button, pick(what));
      const lit = p.box(at, { color: LIT, mouseOverColor: LIT, opacity: 60, isHidden: true, hidden: true });
      const mark = p.box([x, y, 3, height], { color: GOLD, mouseOverColor: GOLD, opacity: 0, isHidden: true, hidden: true });
      return { lit, mark };
    };
    p.text([LEFT.x, 38, LEFT.width, 20], "Game mode", { textColor: GOLD, fontId: 496 });
    MODES.forEach((mode, i) => {
      const y = LEFT.y + i * (LEFT.row + LEFT.gap);
      parts.modes.push(option([LEFT.x, y, LEFT.width, LEFT.row], mode.name, { mode: mode.id }));
      p.put(5, [LEFT.x + 8, y + 4, 36, 32], { itemId: items[mode.item], itemQuantity: 1, itemQuantityMode: 0 });
      p.text([LEFT.x + 50, y, LEFT.width - 54, LEFT.row], mode.name, { textColor: PALE });
    });
    p.box([RIGHT.x, 40, RIGHT.width, 112], { color: DARK, opacity: 60 });
    parts.name = p.text([RIGHT.x + 10, 46, RIGHT.width - 20, 18], "", { textColor: GOLD, fontId: 496 });
    parts.first = p.text([RIGHT.x + 10, 66, RIGHT.width - 20, 18], "", { textColor: GREEN });
    parts.rest = p.text([RIGHT.x + 10, 86, RIGHT.width - 20, 62], "", { textColor: PALE, yTextAlignment: 0, lineHeight: 15 });
    p.text([RIGHT.x, 156, RIGHT.width, 20], "XP rate", { textColor: GOLD, fontId: 496 });
    const wide = Math.floor((RIGHT.width - 8) / RATES.length);
    RATES.forEach((rate, i) => {
      const x = RIGHT.x + i * (wide + 4);
      const shown = option([x, 178, wide, 44], `${rate.name} XP`, { rate: rate.id });
      p.text([x, 181, wide, 20], rate.name, { textColor: PALE, xTextAlignment: 1 });
      parts.rates.push({ ...shown, times: p.text([x, 200, wide, 18], "", { textColor: GOLD, fontId: 496, xTextAlignment: 1 }) });
    });
    parts.speed = p.text([RIGHT.x, 224, RIGHT.width, 18], "", { textColor: DIM, fontId: 494, xTextAlignment: 1 });
    parts.done = p.button([RIGHT.x + 54, 246, RIGHT.width - 108, 32], "Start playing", (player) => choose(player, picked.get(player)), "Confirm");
    parts.note = p.text([RIGHT.x, 282, RIGHT.width, 18], "", { textColor: DIM, fontId: 494, xTextAlignment: 1 });
  });
  const open = (player) => { picked.set(player, { ...(current(player) ?? USUAL) }); panel.open(player); draw(player); };
  return { panel, open };
}

module.exports = { make, GROUP };
