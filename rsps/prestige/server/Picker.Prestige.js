/** The window to pick one of three things in, for the prestiges that bring a choice. */
const path = require("path");
const { tierName } = require("./Ranks.Prestige");

const WIDTH = 150, STEP = 160, GROUND = 0x8794a0;

/** `pick(player, thing)` once somebody presses a button, `rateOf(player)` for the colour, `note(player)` for the line on top. */
function makePicker({ group, title, things, note, pick, rateOf }) {
  const { Panel, GOLD, DIM } = require(path.join(__dirname, "../dungeoneering/Panels.Dungeoneering"));
  const panel = new Panel(group, title, (p) => {
    const line = p.text([12, 38, 470, 20], "", { textColor: DIM, xTextAlignment: 1 });
    const cards = things.map((thing, i) => {
      const x = 12 + i * STEP;
      p.plate([x, 64, WIDTH, 238]);
      // A lighter ground, for black things to show on.
      p.plate([x + 12, 74, WIDTH - 24, 74], { color: GROUND }, undefined, { cut: false });
      const icon = p.icon([x + 43, 88, 72, 64]);
      const name = p.text([x, 154, WIDTH, 20], thing.name, { textColor: GOLD, fontId: 495, xTextAlignment: 1 });
      p.text([x, 174, WIDTH, 18], thing.style, { xTextAlignment: 1 });
      const about = p.text([x + 4, 196, WIDTH - 8, 60], "", { fontId: 494, xTextAlignment: 1, yTextAlignment: 0, lineHeight: 14 });
      p.button([x + 12, 262, WIDTH - 24, 28], `Take the ${thing.id}`, (player) => pick(player, thing), "Take");
      return { icon, name, about };
    });
    return { line, cards };
  }, "royal");
  function open(player) {
    panel.open(player);
    const rate = rateOf(player), { line, cards } = panel.parts;
    things.forEach(({ items, name, tiers, about }, i) => {
      player.getPacketSender().sendItemOnInterface(cards[i].icon, items[rate], 0, 1);
      panel.say(player, cards[i].name, tierName(name, rate)).say(player, cards[i].about, tiers?.[rate].about ?? about);
    });
    panel.say(player, line, note(player));
  }
  return { panel, open };
}

module.exports = { makePicker };
