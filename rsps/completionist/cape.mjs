/**
 * The Completionist cape's ten items. Its shape is the one of RuneScape's own cape of 2011, which is Jagex's: the installer fetches it to the
 * PC that plays (cache/archive2010.mjs), and it is never added to this repository. The colours are ours.
 */
import { createRequire } from "node:module";
import { readModel, writeModel } from "../cache/model.mjs";
import { hsl } from "../home/shape.mjs";
import { MODELS as STAFF } from "../prestige/staff.mjs";
const { NAME, TRIMMED, COLOURS, BONUSES, STAFF_LOOK } = createRequire(import.meta.url)("./server/Rules.Completionist.js");

/** The number each of its three models gets in the game's files, in the pack and on a man and a woman, and the one it has in the archive. */
export const CAPE_MODELS = [[65400, 65270], [65401, 65297], [65402, 65316]].map(([id, from]) => ({ id, from }));
const MODELS = 7;
/** Faces this see-through or more are only there to hold the cape together: this game would show them. */
const UNSEEN = 250;

/** Its colours as they are: the cloth from light to dark, more of its reds on the picture in the pack, the metal, the gems and the pattern. */
const CLOTH = [65214, 65200, 65186, 62995], REDS = [62992, 62994, 62998, 62999, 63002, 63009, 63011, 63014, 63018, 63023, 63292, 65475, 65478];
const METAL = [5437, 5441, 5463, 5481, 5669, 5683, 5694, 5706, 5708, 5714, 5759], GEMS = [383, 762, 767, 945, 954, 961], PATTERN = 64639;
const light = (colour) => colour & 127, GOLD = [7, 6, 1];
/** For each colour: the cloth, then metal and gems as [hue, how strong, times as light]. What isn't said stays as it was. */
const LOOKS = {
  Red: { trimmedCloth: [[63, 5, 62], [63, 5, 48], [63, 5, 34], [62, 4, 19]] },
  Black: { cloth: [[6, 1, 30], [6, 1, 21], [6, 1, 14], [6, 1, 7]], metal: [7, 6, 1.05], gems: [8, 7, 1] },
  Purple: { cloth: [[49, 5, 46], [49, 5, 35], [49, 5, 25], [49, 5, 12]], metal: GOLD, gems: [54, 6, 1.15] },
  White: { cloth: [[8, 1, 112], [8, 1, 98], [8, 1, 82], [6, 2, 58]], metal: GOLD, gems: [33, 6, 1.1], pattern: [38, 0, 54] },
  Blue: { cloth: [[38, 6, 46], [38, 6, 34], [38, 6, 24], [39, 5, 11]], metal: [37, 1, 1.35], gems: [33, 7, 1.2] },
};
const WHITE = [7, 0, 112], GOLDEN = [7, 6, 64];

/** What each colour of the shape becomes, as pairs. */
export function paint(name, trimmed) {
  const look = LOOKS[name], cloth = look.cloth, out = new Map([[PATTERN, hsl(...(trimmed ? GOLDEN : look.pattern ?? WHITE))]]);
  if (cloth) {
    CLOTH.forEach((from, i) => out.set(from, hsl(...cloth[i])));
    // The picture's other reds lie between the cape's own: each takes the shade that its lightness has among them.
    const [bright, , , dark] = CLOTH.map(light), [[hue, strong, top], , , [, , low]] = cloth;
    for (const from of REDS) out.set(from, hsl(hue, strong, low + (top - low) * Math.max(0, Math.min(1.15, (light(from) - dark) / (bright - dark)))));
  }
  const tinted = (list, [hue, strong, times]) => { for (const from of list) out.set(from, hsl(hue, strong, Math.min(120, light(from) * times))); };
  const metal = trimmed ? look.trimmedMetal ?? (look.metal && name !== "Blue" ? look.metal : GOLD) : look.metal;
  if (metal) tinted(METAL, metal);
  if (look.gems) tinted(GEMS, look.gems);
  return [...out];
}

const cape = (id, name, trimmed) => {
  const pairs = paint(name, trimmed);
  return {
    // It starts from the infernal cape, which is worn as this one is.
    id, baseItemId: 21295,
    objType: {
      name: trimmed ? TRIMMED : NAME, examine: trimmed ? "It was dipped in the Golden spring, with ten thousand souls." : "Its owner has done it all.",
      model: CAPE_MODELS[0].id, maleModel: CAPE_MODELS[1].id, femaleModel: CAPE_MODELS[2].id, zoom2d: 2232, xan2d: 687, yan2d: 27, offsetX2d: 0, offsetY2d: 0,
      recolorFrom: pairs.map(([from]) => from), recolorTo: pairs.map(([, to]) => to), inventoryActions: [null, "Wear", "Colour", null, "Drop"], isTradable: false, subops: [],
    },
    itemDef: { tradeable: false, requirements: Array(25).fill(0), bonuses: BONUSES, value: 0, highAlch: 0, lowAlch: 0 },
  };
};
export const CAPES = [false, true].flatMap((trimmed) => COLOURS.map(({ name, plain, trimmed: gold }) => cape(trimmed ? gold : plain, name, trimmed)));

/**
 * The shape as this game has it. The archive's files number what moves a point from one, with nought for none; this game's
 * number it from nought. Left as they are, the cape's hem moves with the right forearm, and pulls it off the arm.
 */
export const worn = (model) => ({
  ...model,
  points: model.points.map((point) => ({ ...point, group: Math.max(0, point.group - 1) })),
  faces: model.faces.filter(({ clear }) => !(clear >= UNSEEN)),
});

/** How far down the collar goes on a man and on a woman, whose shoulders are lower, by the shape's number. */
const DOWN = { 65401: 3, 65402: 8 };

/**
 * The people of 2011 were taller and thicker at the shoulders, so there the collar hangs in the air behind the neck.
 * This rests it on the shoulders: more and more from the middle of the back up, so the hem stays where it was.
 */
export const rested = (model, down) => ({
  ...model,
  points: model.points.map((point) => {
    const [x, y, z] = point.at, part = Math.max(0, Math.min(1, (-110 - y) / 45)), high = part * part * (3 - 2 * part);
    const front = high * Math.max(0, Math.min(1, (14 - z) / 14));
    return { ...point, at: [x * (1 - 0.2 * front), y + down * high + front, z - 8 * high].map(Math.round) };
  }),
});

/** Puts the shape in the game's files, from the archive, and beside it the Dominion staff as it is worn: the shadow under the temple has both. */
export async function addCape(store, archive) {
  const put = (id, model) => store.put(MODELS, id, new Map([[0, model]]));
  for (const { id, from } of CAPE_MODELS) {
    // Its first byte says which kind of model follows.
    const model = readModel((await archive.later(MODELS, from)).subarray(1));
    put(id, writeModel(DOWN[id] ? rested(worn(model), DOWN[id]) : worn(model)));
  }
  Object.values(STAFF_LOOK).forEach((id, i) => put(id, STAFF[["equip", "equip-female"][i]]));
}
