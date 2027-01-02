/** The prestige window: the temple with a step for each time, and on it what that time brings. Light falls on the next one. */
const path = require("path");
const { RANKS, NEEDED, PETS, BOONS, WEAPONS, rewardOf, pickedOf, short } = require("./Ranks.Prestige");

const GROUP = 30118;
/** Our drawings (`windows/prestige.mjs`): the light, the button for somebody who can and who can't, and the mark for what's done. */
const LIGHT = 31267, READY = 31268, WAITING = 31269, DONE = 31270;
/** The middle and the top of each step, in the window's own pixels. */
const STEPS = [[92, 189], [254, 171], [416, 153]];
/** How each thing stands: its angles, then its place from the middle of the step's top: [aside, up, width, height]. `alone` is where it stands once it is the one picked. */
const STANDS = {
  ring: { angles: [370, 1910, 2024], among: [1, 20, 84, 84], alone: [0, -2, 92, 92] },
  gloves: { angles: [636, 2015, 0], among: [-32, -14, 84, 84], alone: [0, -12, 98, 98] },
  gem: { angles: [368, 220, 1860], among: [32, -6, 72, 72], alone: [0, -6, 90, 90] },
  longsword: { angles: [1560, 1024, 0], among: [0, 0, 44, 118], alone: [0, 0, 44, 118] },
  bow: { angles: [1560, 1075, 0], among: [-27, 4, 56, 104], alone: [0, 0, 62, 112] },
  staff: { angles: [1560, 717, 0], among: [27, 4, 52, 106], alone: [0, 0, 56, 114] },
};
/** The same for each rate's pet. The gargoyle flies, with its shadow on the step. */
const PET_STANDS = { easy: [0, -2, 128, 104], normal: [0, -2, 128, 104], hard: [0, -2, 156, 124] };
/** How many letters fit beside the button. */
const ROOM = 30;

/** What to say of the skills still to go: those nearest to done, as many as fit. */
function nextOf(missing) {
  let words = "", plain = "Next:";
  for (const [name, level] of [...missing].reverse()) {
    const more = `${plain === "Next:" ? "" : ","} ${name} ${level}`;
    if (plain.length + more.length > ROOM) break;
    plain += more;
    words += more.replace(/\d+$/, (n) => `<col=ff6b5a>${n}</col>`);
  }
  return `Next:${words}`;
}

/** A line in two parts, broken where they are most alike. */
function halved(line) {
  const gaps = [...line.matchAll(/ /g)].map(({ index }) => index), middle = line.length / 2;
  if (line.length < 22 || !gaps.length) return [line];
  const gap = gaps.reduce((best, one) => (Math.abs(one - middle) < Math.abs(best - middle) ? one : best));
  return [line.slice(0, gap), line.slice(gap + 1)];
}

/** `see(player)` says how somebody stands; `go(player)` is the button to prestige, `replace(player)` the one for lost items. */
function make({ see, go, replace }) {
  // The dungeons' own building blocks and the XP rates, which sit next to us once installed.
  const { Panel, INK, GOLD } = require(path.join(__dirname, "../dungeoneering/Panels.Dungeoneering"));
  const { timesOf } = require(path.join(__dirname, "../modes/Choices.Modes"));

  const panel = new Panel(GROUP, "Prestige", (p) => {
    const hidden = { isHidden: true, hidden: true }, at = (x, y, width, height) => [x - 7, y - 8, width, height];
    /** Something that stands on a step. */
    const standing = ([x, top], [aside, up, width, height]) => at(Math.round(x + aside - width / 2), top - up - height + 8, width, height);
    const thing = (step, item, { angles: [rotationX, rotationY, rotationZ] }, place) => p.put(6, standing(step, place), { modelType: 1, modelId: 1, itemId: item, itemQuantity: 1, fitModel: true, rotationX, rotationY, rotationZ, sequenceId: -1, animationId: -1, ...hidden });
    p.text(at(104, 37, 300, 16), "Skills start over from level 1. You keep the rest.", { fontId: 494, xTextAlignment: 1 });
    const lights = STEPS.map(([x, top]) => p.picture(at(x - 70, top - 190, 140, 200), LIGHT, undefined, hidden));
    const pets = Object.fromEntries(Object.entries(PETS).map(([rate, { base }]) => [rate, p.beast(standing(STEPS[0], PET_STANDS[rate]), base, -1, undefined, { ...hidden, rotationX: 40, rotationY: 170 })]));
    /** For each rate, every thing of a time together, and each of them alone. */
    const choices = [null, BOONS, WEAPONS].map((things, i) => things && Object.fromEntries(Object.keys(PETS).map((rate) => {
      const each = (place) => things.map(({ id, items }) => thing(STEPS[i], items[rate], STANDS[id], STANDS[id][place]));
      const alone = each("alone");
      return [rate, { together: each("among"), alone: Object.fromEntries(things.map(({ id }, n) => [id, alone[n]])) }];
    })));
    const steps = RANKS.map((_, i) => {
      const [x, top] = STEPS[i], plate = at(x - 30, Math.min(top + 12, 197), 60, 18), line = (y, height, more) => p.text(at(x - 79, y, 158, height), "", { xTextAlignment: 1, ...more });
      return { done: [p.picture(plate, DONE, undefined, hidden), p.text(plate, `<col=${INK.green}>Done</col>`, { xTextAlignment: 1, ...hidden })],
        name: line(218, 16, { fontId: 496 }), words: line(235, 28, { fontId: 494, lineHeight: 13, yTextAlignment: 0 }), rate: line(263, 15, { fontId: 494 }) };
    });
    const count = p.text(at(20, 288, 160, 16), "", { textColor: GOLD, fontId: 496 }), left = p.text(at(20, 303, 168, 16), "", { fontId: 494 });
    const button = at(190, 289, 140, 30);
    p.presses.set(p.box(button, { opacity: 255, mouseOverColor: 0xffffff, actions: ["Prestige"], flags: 2 }), go);
    const ready = p.picture(button, READY, undefined, hidden), waiting = p.picture(button, WAITING, undefined, hidden);
    p.button(at(352, 291, 140, 26), "Replace a lost item", replace, "Replace");
    return { lights, pets, choices, steps, count, left, ready, waiting };
  }, "temple");

  function open(player) {
    panel.open(player);
    const { rank, levels, rate, picks } = see(player), { lights, pets, choices, steps, count, left, ready, waiting } = panel.parts;
    const missing = short(levels), all = rank >= RANKS.length, kind = PETS[rate] ? rate : "normal";
    panel.show(player, pets[kind], true);
    steps.forEach(({ done, name, words, rate: after }, i) => {
      const { name: what, line } = rewardOf(i, { rate, picks }), next = i === rank, ink = (colour, text) => (next ? `<col=${colour}>${text}</col>` : `<col=${INK.dim}>${text}</col>`);
      if (i) {
        const picked = pickedOf(i, picks), { together, alone } = choices[i][kind];
        panel.show(player, picked ? alone[picked.id] : together, true);
      }
      panel.show(player, lights[i], next).show(player, done, i < rank);
      panel.say(player, name, next ? `<col=${INK.gold}>${what}</col>` : what).say(player, words, halved(line).map((half) => ink(INK.pale, half)).join("<br>")).say(player, after, `<col=${INK.dim}>XP</col> ${ink(INK.gold, `${timesOf(rate, i + 1)} x`)}`);
    });
    panel.say(player, count, all ? "All three done" : `${levels.length - missing.length} of ${levels.length} skills at ${NEEDED}`);
    panel.say(player, left, all ? "There is nothing left to prestige." : missing.length ? nextOf(missing) : `<col=${INK.green}>You are ready.</col>`);
    panel.show(player, all || missing.length ? waiting : ready, true);
  }
  return { panel, open };
}

module.exports = { make, nextOf, halved, GROUP, STANDS, ROOM };
