/** Solgrim's armour, his spear and his little one: shapes the game has, in black with gold on it. Their names are in `server/Rules.WorldBoss.js`. */
import { createRequire } from "node:module";
import { hsl } from "../home/shape.mjs";
import { COLOURS } from "./solgrim.mjs";
import { CASKET_MODELS } from "./vault.mjs";
const { GEAR, PET, CASKET } = createRequire(import.meta.url)("./server/Rules.WorldBoss.js");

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

const WEAR = [null, "Wear", null, null, "Drop"], DEFENCE = [0, 80], ATTACK = [80];
/** The 14 bonuses are for stab, slash, crush, magic and ranged; the same again for defence; then strength, ranged strength, magic damage and prayer. */
const SHAPES = [
  { base: 43711, slot: "FULL_HELMET", weight: 2, paint: recolour(HELM), needs: DEFENCE, bonuses: [0, 0, 0, -5, -5, 62, 63, 65, -2, 60, 9, 0, 0, 1] },
  { base: 44259, slot: "PLATEBODY", weight: 9.5, paint: recolour(BODY), needs: DEFENCE, bonuses: [0, 0, 0, -18, -14, 121, 115, 121, -11, 146, 7, 0, 0, 1] },
  { base: 43689, slot: "LEGS", weight: 9, paint: recolour(LEGS), needs: DEFENCE, bonuses: [0, 0, 0, -24, -11, 90, 81, 82, -9, 105, 5, 0, 0, 1] },
  { base: 11840, slot: "BOOTS", weight: 1, paint: recolour([900, 912, 926, 43119]), needs: DEFENCE, bonuses: [3, 3, 3, -4, -1, 24, 24, 24, 0, 5, 6, 0, 0, 0] },
  { base: 7462, slot: "GLOVES", weight: 0.5, paint: recolour([8656, 10394], (colour) => (colour === 8656 ? gold(0.75) : black(0.35))), needs: DEFENCE, bonuses: [17, 17, 17, -16, -16, 4, 4, 4, 0, 4, 15, 0, 0, 0] },
  // It holds and swings like the spear it is made from.
  { base: 30369, weight: 4.5, paint: recolour(Object.keys(SPEAR).map(Number), (colour) => SPEAR[colour]), needs: ATTACK, options: [null, "Wield", null, null, "Drop"], bonuses: [150, 95, 0, 0, 0, 70, 70, 70, 28, 70, 145, 0, 0, 0] },
];
const levels = (needs) => Array.from({ length: 25 }, (_, i) => needs[i] ?? 0), WORTH = 5_000_000;

export const WORLD_ITEMS = [
  ...GEAR.map(({ item, name, examine }, i) => {
    const { base, slot, weight, paint, needs, options = WEAR, bonuses } = SHAPES[i];
    return { id: item, baseItemId: base, objType: { name, examine, isTradable: true, subops: [], inventoryActions: options, ...paint },
      itemDef: { ...(slot && { equipmentType: slot }), tradeable: true, weight, requirements: levels(needs), bonuses, value: WORTH, highAlch: WORTH * 0.06, lowAlch: WORTH * 0.04 } };
  }),
  // The pet's picture is the dragon himself, from far away.
  { id: PET.item, baseItemId: 12646, objType: { name: PET.name, examine: PET.examine, isTradable: false, subops: [], model: 35_014, zoom2d: 10000, xan2d: 60, yan2d: 1900, zan2d: 0, offsetX2d: 0, offsetY2d: 0, recolorFrom: COLOURS.map(([from]) => from), recolorTo: COLOURS.map(([, to]) => to), inventoryActions: [null, null, null, null, "Drop"] },
    itemDef: { tradeable: false, requirements: levels([]), value: 0, highAlch: 0, lowAlch: 0 } },
  { id: CASKET.item, baseItemId: 405, objType: { name: CASKET.name, examine: CASKET.examine, isTradable: true, subops: [], model: CASKET_MODELS.chest.shut, zoom2d: 5900, xan2d: 130, yan2d: 1848, zan2d: 0, offsetX2d: 0, offsetY2d: 0, inventoryActions: ["Open", null, null, null, "Drop"] },
    itemDef: { tradeable: true, weight: 2, requirements: levels([]), value: WORTH / 2, highAlch: 0, lowAlch: 0 } },
];
