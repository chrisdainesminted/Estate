/**
 * What the world bosses leave: Solgrim's armour and spear, in black with gold on it, and Skarn's armour and bow, in bone and blood. All of it has shapes
 * that the game has. And their little ones and caskets. The names are in `server/Rules.WorldBoss.js`.
 */
import { createRequire } from "node:module";
import { hsl } from "../home/shape.mjs";
import { blood, bone } from "./bones.mjs";
import { COLOURS as BEAST } from "./skarn.mjs";
import { COLOURS as DRAGON } from "./solgrim.mjs";
const { SOLGRIM, SKARN } = createRequire(import.meta.url)("./server/Rules.WorldBoss.js"), { WINDOWS } = createRequire(import.meta.url)("./server/Casket.WorldBoss.js");

const black = (light) => hsl(45, 1, Math.round(7 + light * 20)), gold = (light) => hsl(8, 6, Math.round(26 + light * 53));
/** What each colour of the shapes becomes: their dark metal black, what shines on them gold. */
const metal = (colour) => {
  const hue = colour >> 10, light = (colour & 127) / 127;
  if (hue === 0) return black(light * 3);
  if (hue === 42) return gold(0.8);
  if (hue === 2) return black(light * 2.2);
  return light > 0.35 ? gold(0.12 + light * 0.9) : black(light * 2);
};
const recolour = (colours, to = metal) => ({ recolorFrom: colours, recolorTo: colours.map(to) });

const HELM = [2816, 2830, 2838, 2840, 2848, 2855, 2857, 2866, 4110, 7275, 7500, 7680, 7684, 7693, 7694, 7698, 7706, 7711, 7712, 7713, 7716, 7718, 7721, 7726, 7728, 7731, 7733, 7738, 7743, 7753, 7757];
const BODY = [2816, 2817, 2822, 2823, 2824, 2826, 2827, 2828, 2830, 2831, 2833, 2834, 2839, 2840, 2844, 2845, 2846, 2847, 2848, 2853, 2855, 2862, 2863, 2866, 2880, 2888, 7694, 7703, 7710, 7717, 7731, 33093, 33117];
const LEGS = [2816, 2822, 2823, 2825, 2827, 2828, 2830, 2832, 2833, 2836, 2839, 2840, 2842, 2844, 2847, 2848, 2853, 2857, 2866, 2876, 2880, 7694, 7700, 7703, 7710, 7714, 7715, 7719, 7721, 7724, 7731, 7735, 7740];
const SPEAR = { 5801: gold(0.72), 5795: gold(0.55), 4897: gold(0.38), 4894: gold(0.4), 6841: gold(0.95), 3350: black(0.22), 679: gold(0.5), 43303: black(0.35), 41071: black(0.35), 691: gold(0.6), 7894: hsl(8, 7, 78), 61: gold(0.6) };

const dark = (light) => hsl(0, 1, Math.round(6 + light * 20)), RED = hsl(1, 7, 64);
/** Skarn's armour: its plates bone, its cloth blood red, and its eyes glow. */
const hunter = (colour) => {
  const hue = colour >> 10, rich = (colour >> 7) & 7, light = (colour & 127) / 128;
  if (hue === 0 && rich === 7) return RED;
  if (hue === 6 && rich >= 5) return bone(light * 1.25);
  if (hue === 5) return bone(light * 0.75);
  if (hue === 0 && rich >= 2) return blood(light * 2);
  if (hue === 3) return blood(light * 1.6);
  if (hue === 4) return bone(light * 0.95);
  if ([26, 32, 37].includes(hue)) return blood(light * 1.3);
  return dark(light * 3);
};
const string = (colour) => {
  const hue = colour >> 10, rich = (colour >> 7) & 7, light = (colour & 127) / 128;
  if (rich === 7) return blood(0.35 + light);
  if (hue === 5 || hue === 3) return bone(0.3 + light);
  if (rich === 1) return bone(0.75);
  return light > 0.5 ? blood(light * 0.8) : light > 0.3 ? bone(0.5) : dark(light * 4 + 0.2);
};
const MASK = [0, 8, 16, 262, 268, 274, 284, 414, 423, 557, 784, 939, 4634, 5281, 5301, 5305, 6812, 6817, 6837, 6839, 6843, 6848, 7081, 26772, 32910, 32920, 32922, 40214, 43150];
const COAT = [0, 16, 268, 274, 278, 284, 423, 3346, 4550, 5281, 5301, 5305, 5309, 6812, 6819, 6837, 6843, 7060, 7081, 26776, 32906, 32922, 33290, 38036];
const CHAPS = [4, 8, 12, 540, 3346, 5281, 5289, 5301, 6695, 6812, 6837, 7081, 16549, 26776, 29574, 38036];
const BOW = [0, 12, 22, 33, 51, 72, 80, 88, 97, 103, 127, 198, 926, 933, 957, 966, 3346, 5309];
/** The boots' leather dark and their wings bone, the vambraces blood red with bone on them. */
const BOOTS = { 8481: dark(0.6), 8493: dark(0.8), 15252: blood(0.35), 16549: bone(0.4), 17294: blood(0.25), 17746: bone(0.8) }, BRACES = { 4550: bone(0.8), 53935: blood(0.45), 53956: blood(0.7), 54294: dark(0.7), 54302: bone(0.35), 54307: bone(0.45), 54313: bone(0.6) };
const byName = (colours) => recolour(Object.keys(colours).map(Number), (colour) => colours[colour]);

const WEAR = [null, "Wear", null, null, "Drop"], WIELD = [null, "Wield", null, null, "Drop"], DEFENCE = [0, 80], ATTACK = [80], RANGED = [0, 80, 0, 0, 80], BOWMAN = [0, 0, 0, 0, 80];
/** The 14 bonuses are for stab, slash, crush, magic and ranged; the same again for defence; then strength, ranged strength, magic damage and prayer. */
const SOLGRIMS = [
  { base: 43711, slot: "FULL_HELMET", weight: 2, paint: recolour(HELM), needs: DEFENCE, bonuses: [0, 0, 0, -5, -5, 62, 63, 65, -2, 60, 9, 0, 0, 1] },
  { base: 44259, slot: "PLATEBODY", weight: 9.5, paint: recolour(BODY), needs: DEFENCE, bonuses: [0, 0, 0, -18, -14, 121, 115, 121, -11, 146, 7, 0, 0, 1] },
  { base: 43689, slot: "LEGS", weight: 9, paint: recolour(LEGS), needs: DEFENCE, bonuses: [0, 0, 0, -24, -11, 90, 81, 82, -9, 105, 5, 0, 0, 1] },
  { base: 11840, slot: "BOOTS", weight: 1, paint: recolour([900, 912, 926, 43119]), needs: DEFENCE, bonuses: [3, 3, 3, -4, -1, 24, 24, 24, 0, 5, 6, 0, 0, 0] },
  { base: 7462, slot: "GLOVES", weight: 0.5, paint: recolour([8656, 10394], (colour) => (colour === 8656 ? gold(0.75) : black(0.35))), needs: DEFENCE, bonuses: [17, 17, 17, -16, -16, 4, 4, 4, 0, 4, 15, 0, 0, 0] },
  // It holds and swings like the spear it is made from.
  { base: 30369, weight: 4.5, paint: recolour(Object.keys(SPEAR).map(Number), (colour) => SPEAR[colour]), needs: ATTACK, options: WIELD, bonuses: [150, 95, 0, 0, 0, 70, 70, 70, 28, 70, 145, 0, 0, 0] },
];
const SKARNS = [
  { base: 27235, slot: "FULL_HELMET", weight: 1.5, paint: recolour(MASK, hunter), needs: RANGED, bonuses: [0, 0, 0, -1, 14, 9, 11, 13, 13, 10, 0, 3, 0, 1] },
  { base: 27238, slot: "PLATEBODY", weight: 5, paint: recolour(COAT, hunter), needs: RANGED, bonuses: [0, 0, 0, -4, 46, 61, 54, 66, 76, 62, 0, 5, 0, 1] },
  { base: 27241, slot: "LEGS", weight: 4, paint: recolour(CHAPS, hunter), needs: RANGED, bonuses: [0, 0, 0, -2, 29, 37, 32, 41, 48, 39, 0, 3, 0, 1] },
  { base: 13237, slot: "BOOTS", weight: 1, paint: byName(BOOTS), needs: RANGED, bonuses: [0, 0, 0, -12, 17, 6, 6, 6, 6, 6, 0, 2, 0, 0] },
  { base: 26235, slot: "GLOVES", weight: 0.5, paint: byName(BRACES), needs: RANGED, bonuses: [-8, -8, -8, 0, 20, 9, 9, 9, 6, 9, 0, 3, 0, 1] },
  // It makes its own arrows (server/Bow.WorldBoss.js).
  { base: 27655, weight: 1.5, paint: recolour(BOW, string), needs: BOWMAN, options: WIELD, bonuses: [0, 0, 0, 0, 140, 0, 0, 0, 0, 0, 0, 118, 0, 0] },
];
const levels = (needs) => Array.from({ length: 25 }, (_, i) => needs[i] ?? 0), WORTH = 5_000_000;

/** Everything of one boss's. The pet's picture is the boss himself, from far away. */
const itemsOf = ({ key, gear, pet, casket }, shapes, { model, zoom, turn, colours }) => [
  ...gear.map(({ item, name, examine }, i) => {
    const { base, slot, weight, paint, needs, options = WEAR, bonuses } = shapes[i];
    return { id: item, baseItemId: base, objType: { name, examine, isTradable: true, subops: [], inventoryActions: options, ...paint },
      itemDef: { ...(slot && { equipmentType: slot }), tradeable: true, weight, requirements: levels(needs), bonuses, value: WORTH, highAlch: WORTH * 0.06, lowAlch: WORTH * 0.04 } };
  }),
  { id: pet.item, baseItemId: 12646, objType: { name: pet.name, examine: pet.examine, isTradable: false, subops: [], model, zoom2d: zoom, xan2d: 60, yan2d: turn, zan2d: 0, offsetX2d: 0, offsetY2d: 0, recolorFrom: colours.map(([from]) => from), recolorTo: colours.map(([, to]) => to), inventoryActions: [null, null, null, null, "Drop"] },
    itemDef: { tradeable: false, requirements: levels([]), value: 0, highAlch: 0, lowAlch: 0 } },
  { id: casket.item, baseItemId: 405, objType: { name: casket.name, examine: casket.examine, isTradable: true, subops: [], model: WINDOWS[key].models.chest.shut, zoom2d: 5900, xan2d: 130, yan2d: 1848, zan2d: 0, offsetX2d: 0, offsetY2d: 0, inventoryActions: ["Open", null, null, null, "Drop"] },
    itemDef: { tradeable: true, weight: 2, requirements: levels([]), value: WORTH / 2, highAlch: 0, lowAlch: 0 } },
];
export const WORLD_ITEMS = [
  ...itemsOf(SOLGRIM, SOLGRIMS, { model: 35_014, zoom: 10_000, turn: 1900, colours: DRAGON }),
  ...itemsOf(SKARN, SKARNS, { model: 43_463, zoom: 9000, turn: 1850, colours: BEAST }),
];
