/** The capes of the three prestige ranks: the shape of a cape the game has, in our own colours. */
const SHAPE = 9747;
/** The game writes a colour as one number: hue (0-63), how strong (0-7), how light (0-127). */
const colour = (hue, strong, light) => (hue << 10) | (strong << 7) | light;
const CLOTH = [28, 24, 12].map((light) => colour(36, 4, light));
/** Hue, strength and lightness of each rank's trim: bronze, silver, gold. */
const TRIMS = [["Warden", 5, 5, 45, "once"], ["Overlord", 36, 1, 85, "twice"], ["Sovereign", 8, 6, 62, "three times"]];
/** The six colours of that cape that ours stand in for: three of its trim, then three of its cloth. */
const FROM = [57280, 54183, 54503, 796, 920, 908];
const SKILLS = 25;

export const CAPES = TRIMS.map(([name, hue, strong, light, times], i) => ({
  id: 51001 + i, baseItemId: SHAPE,
  objType: {
    name: `${name}'s cape`, examine: `For those who began again ${times}.`, isTradable: false, recolorFrom: FROM,
    recolorTo: [colour(hue, strong, light), colour(hue, strong, light - 5), colour(hue, strong, light - 5), ...CLOTH],
  },
  // Wearing it takes a rank to buy it and no level: a prestiged player has none.
  itemDef: { tradeable: false, requirements: Array(SKILLS).fill(0) },
}));

/** Puts the capes at the end of the game's list of extra items, in place of any of ours already there. `text` is that file. */
export function addCapes(text) {
  const ours = new Map(CAPES.map(({ id, objType }) => [id, objType.name]));
  if (JSON.parse(text).some(({ id, objType }) => ours.has(id) && ours.get(id) !== objType?.name)) throw new Error("The game has items of its own with the prestige capes' numbers.");
  const rest = text.trim().replace(/\]$/, "").trimEnd().split(/\r?\n/).filter((line) => !/^ {2}\{"id":5100[123],/.test(line)).join("\n").replace(/,$/, "");
  const out = `${rest},\n${CAPES.map((cape) => `  ${JSON.stringify(cape)}`).join(",\n")}\n]\n`;
  JSON.parse(out);
  return out;
}
