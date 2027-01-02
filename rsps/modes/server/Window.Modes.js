/** The window where a player picks a game mode and an XP rate: the modes in a list, the one picked in full armour, and what it lets you do. */
const path = require("path");
const { MODES, RATES, RULES, USUAL, modeOf, rateOf, timesOf, prestigeOf } = require("./Choices.Modes");

const GROUP = 30117;
const GREEN = 0x9fdc6a, WARM = 0xffb59a, HOT = 0x8a2e1b;
/** Our drawings (`windows/modes.mjs`): a stage for each mode, a tick and a cross. */
const STAGE = 31258, TICK = 31264, CROSS = 31265;
/** Where things go in the window, in pixels. */
const LIST = { x: 7, y: 34, width: 140, row: 28, step: 31 }, SCENE = [153, 34, 142, 183], SHEET = { x: 301, y: 34, width: 186, height: 183 };
const RATE = { x: 7, y: 246, width: 310, height: 48, gap: 6 }, START = [327, 246, 160, 48], FOOT = 296;

/** `current(player)` is what they play now, or null; `choose(player, choice)` is the button at the bottom. */
function make(current, choose) {
  // The dungeons' own building blocks, which sit next to us once installed.
  const { Panel, GOLD, DIM, LIT, BUTTON, DARK, EDGE } = require(path.join(__dirname, "../dungeoneering/Panels.Dungeoneering"));
  const picked = new WeakMap(), parts = { modes: [], scenes: [], rules: [], rates: [] };
  const draw = (player) => {
    const { mode, rate } = picked.get(player), { name, lines: [first, rest], rules } = modeOf(mode) ?? { name: "", lines: ["", ""], rules: [] };
    parts.modes.forEach((lit, i) => panel.show(player, lit, MODES[i].id === mode));
    parts.scenes.forEach((scene, i) => panel.show(player, scene, MODES[i].id === mode));
    parts.rates.forEach(({ lit, times }, i) => panel.show(player, lit, RATES[i].id === rate).say(player, times, `${timesOf(RATES[i].id, prestigeOf(player))} x`));
    panel.say(player, parts.name, name).say(player, parts.first, first).say(player, parts.rest, rest).say(player, parts.speed, rateOf(rate).line);
    parts.rules.forEach(({ yes, no, words }, i) => panel.show(player, yes, rules[i] === true).show(player, no, rules[i] === false).say(player, words, typeof rules[i] === "string" ? rules[i] : ""));
    panel.say(player, parts.done, current(player) ? "Change" : "Start playing");
    panel.say(player, parts.note, current(player) ? "You can change to something easier, but never back." : "Later you can only change to something easier.");
  };
  const pick = (what) => (player) => { picked.set(player, { ...picked.get(player), ...what }); draw(player); };

  const panel = new Panel(GROUP, "Choose how you play", (p) => {
    /** One thing to pick: red hot, with a bright edge, once it is picked. */
    const option = (at, name, what, color = BUTTON) => {
      const button = p.plate(at, { color, mouseOverColor: LIT, actions: [`Choose <col=ff9040>${name}</col>`], flags: 2 });
      p.presses.set(button, pick(what));
      return p.chosen(at);
    };
    MODES.forEach((mode, i) => {
      const y = LIST.y + i * LIST.step;
      parts.modes.push(option([LIST.x, y, LIST.width, LIST.row], mode.name, { mode: mode.id }, DARK));
      p.box([LIST.x, y + 3, 4, LIST.row - 6], { color: mode.colour });
      p.text([LIST.x + 14, y, LIST.width - 16, LIST.row], mode.name);
    });
    const [x, y, width, height] = SCENE, hidden = { isHidden: true, hidden: true };
    parts.scenes = MODES.map(({ figure: [npc, moves] }, i) => [p.picture(SCENE, STAGE + i, undefined, hidden), p.beast([x + 1, y - 2, width - 2, height + 2], npc, moves, undefined, { ...hidden, rotationX: 40, rotationY: 170 })]);

    const left = SHEET.x + 10, wide = SHEET.width - 18;
    p.plate([SHEET.x, SHEET.y, SHEET.width, SHEET.height], { color: DARK });
    parts.name = p.text([left, SHEET.y + 5, wide, 18], "", { textColor: GOLD, fontId: 496 });
    parts.first = p.text([left, SHEET.y + 22, wide, 18], "", { textColor: GREEN });
    parts.rest = p.text([left, SHEET.y + 41, wide, 76], "", { yTextAlignment: 0, lineHeight: 15 });
    p.box([left, SHEET.y + 119, wide, 1], { color: EDGE });
    parts.rules = RULES.map((name, i) => {
      const top = SHEET.y + 121 + i * 15, more = { xTextAlignment: 2, textColor: WARM };
      p.text([left, top, 100, 15], name, { textColor: DIM });
      return { yes: p.picture([left + wide - 15, top + 1, 14, 13], TICK, undefined, hidden), no: p.picture([left + wide - 15, top + 1, 14, 13], CROSS, undefined, hidden), words: p.text([left + 80, top, wide - 80, 15], "", more) };
    });

    p.text([RATE.x, RATE.y - 22, 60, 18], "XP rate", { textColor: GOLD, fontId: 496 });
    parts.speed = p.text([RATE.x + 58, RATE.y - 22, 300, 18], "", { textColor: DIM, fontId: 494 });
    const each = (RATE.width - 2 * RATE.gap) / RATES.length | 0;
    RATES.forEach((rate, i) => {
      const at = RATE.x + i * (each + RATE.gap), lit = option([at, RATE.y, each, RATE.height], `${rate.name} XP`, { rate: rate.id });
      p.text([at, RATE.y + 5, each, 18], rate.name, { xTextAlignment: 1 });
      parts.rates.push({ lit, times: p.text([at, RATE.y + 23, each, 18], "", { textColor: GOLD, fontId: 496, xTextAlignment: 1 }) });
    });
    p.presses.set(p.plate(START, { color: HOT, mouseOverColor: LIT, actions: ["Confirm"], flags: 2 }), (player) => choose(player, picked.get(player)));
    p.rim(START, undefined, { color: GOLD, mouseOverColor: GOLD, opacity: 0 });
    parts.done = p.text(START, "Start playing", { fontId: 496, xTextAlignment: 1 });
    parts.note = p.text([RATE.x, FOOT, 480, 16], "", { textColor: DIM, fontId: 494, xTextAlignment: 1 });
  });
  const open = (player) => { picked.set(player, { ...(current(player) ?? USUAL) }); panel.open(player); draw(player); };
  return { panel, open };
}

module.exports = { make, GROUP };
