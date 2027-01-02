/** How the things a prestige brings stand on the steps of the temple, in both of its windows. */

/** Something hidden until it's shown. */
const HIDDEN = { isHidden: true, hidden: true };
/** A place by the window's own pixels, its frame and all. */
const at = (x, y, width, height) => [x - 7, y - 8, width, height];
/** How each thing stands: its angles, then its place from the middle of the step's top: [aside, up, width, height]. `alone` is for one that has the step to itself. */
const STANDS = {
  ring: { angles: [370, 1910, 2024], among: [1, 20, 84, 84], alone: [0, -2, 92, 92] },
  gloves: { angles: [636, 2015, 0], among: [-32, -14, 84, 84], alone: [0, -12, 98, 98] },
  gem: { angles: [368, 220, 1860], among: [32, -6, 72, 72], alone: [0, -6, 90, 90] },
  longsword: { angles: [1560, 1024, 0], among: [0, 0, 44, 118], alone: [0, 0, 44, 118] },
  bow: { angles: [1560, 1075, 0], among: [-27, 4, 56, 104], alone: [0, 0, 62, 112] },
  staff: { angles: [1560, 717, 0], among: [27, 4, 52, 106], alone: [0, 0, 56, 114] },
};
/** The place of something on the step with its middle and its top at `x` and `top`. */
const standing = ([x, top], [aside, up, width, height]) => at(Math.round(x + aside - width / 2), top - up - height + 8, width, height);
/** One of those things on a step of a panel, as the game's own model in the item's colours. `how` is "among" or "alone". */
function stand(panel, step, id, item, how) {
  const { angles: [rotationX, rotationY, rotationZ], [how]: place } = STANDS[id];
  return panel.put(6, standing(step, place), { modelType: 1, modelId: 1, itemId: item, itemQuantity: 1, fitModel: true, rotationX, rotationY, rotationZ, sequenceId: -1, animationId: -1, ...HIDDEN });
}
/** The light that falls on a step. */
const lightOn = (panel, [x, top], more) => panel.picture(at(x - 70, top - 190, 140, 200), 31267, undefined, more);

module.exports = { HIDDEN, STANDS, at, standing, stand, lightOn };
