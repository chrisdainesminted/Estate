/** The window to pick one of three things in, for the prestiges that bring a choice: the temple, with each on a step and light on all three. */
const path = require("path");
const { tierName } = require("./Ranks.Prestige");
const { at, stand, lightOn } = require("./Steps.Prestige");

/** The middle and the top of each step: as high as each other here, because none is worth more. */
const STEPS = [[92, 171], [254, 171], [416, 171]], BUTTON = 31272, INK = 0x2b1603;

/** `pick(player, thing)` once somebody presses a button, `rateOf(player)` for the colour, `note(player)` for the line on top. */
function makePicker({ group, title, things, note, pick, rateOf }) {
  const { Panel, GOLD, DARK } = require(path.join(__dirname, "../dungeoneering/Panels.Dungeoneering"));
  const panel = new Panel(group, title, (p) => {
    const line = p.text(at(54, 37, 400, 16), "", { fontId: 494, xTextAlignment: 1 });
    const cards = things.map((thing, i) => {
      const [x, top] = STEPS[i], words = (y, height, more) => p.text(at(x - 79, y, 158, height), "", { xTextAlignment: 1, ...more });
      lightOn(p, STEPS[i]);
      const models = Object.fromEntries(Object.entries(thing.items).map(([rate, item]) => [rate, stand(p, STEPS[i], thing.id, item, "alone")]));
      // What it's for, on the step itself.
      const plate = at(x - 33, top + 14, 66, 18);
      p.plate(plate, { color: DARK }, undefined, { cut: false });
      p.text(plate, thing.style, { xTextAlignment: 1 });
      const name = words(218, 16, { textColor: GOLD, fontId: 496 }), about = words(236, 42, { fontId: 494, yTextAlignment: 0, lineHeight: 14 }), button = at(x - 70, 290, 140, 28);
      p.presses.set(p.box(button, { opacity: 255, actions: ["Take"], flags: 2 }), (player) => pick(player, thing));
      p.picture(button, BUTTON);
      p.text(button, `Take the ${thing.id}`, { textColor: INK, textShadowed: false, fontId: 496, xTextAlignment: 1 });
      return { models, name, about };
    });
    return { line, cards };
  }, "level");
  function open(player) {
    panel.open(player);
    const rate = rateOf(player), { line, cards } = panel.parts;
    things.forEach(({ name, tiers, about }, i) => {
      for (const [one, model] of Object.entries(cards[i].models)) panel.show(player, model, one === rate);
      panel.say(player, cards[i].name, tierName(name, rate)).say(player, cards[i].about, tiers?.[rate].about ?? about);
    });
    panel.say(player, line, note(player));
  }
  return { panel, open };
}

module.exports = { makePicker };
