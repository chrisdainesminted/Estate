// Every kind of ground there is on land of ours. A new kind is one line here, and nothing else.
import { ash, dusk, grass, rock, sand, slabs } from "./pictures.mjs";

/** Grass as it comes out in Lumbridge, where the game blends several greens and browns: mostly the first, in places greener or browner. */
export const GRASS = [0x5e6c0b, 0x506c0b, 0x6c6a0b];

/**
 * In order: where two meet, the later one lies on the earlier one, with a soft edge.
 *   picture  what it looks like. It covers `across` by `across` tiles, and then repeats.
 *   hd       what HD takes it for, by the names of HD's own list: for blades of grass, steps and rain.
 *   colour   for ground without a picture.
 *   mixed    the colours that the rest of the game mixes for it, most of the first. It is drawn like that, without the picture.
 *   overlay  the game's own floor of that number, in place of one of ours.
 */
export const GROUNDS = {
  grass: { picture: grass, across: 4, hd: "GRASS", mixed: GRASS },
  sand: { picture: sand, across: 2, hd: "SAND" },
  rock: { picture: rock, across: 2, hd: "ROCK" },
  slabs: { picture: slabs, across: 2 },
  stone: { colour: 0xc4b48c },
  water: { overlay: 5 },
  ash: { picture: ash, across: 2, hd: "ROCK" },
  dusk: { picture: dusk, across: 2 },
};

/** The numbers that the game files them under. Each is there twice: to lie under another ground, and on one. */
const FIRST = { under: 900, over: 1900, texture: 300, picture: 31_101 };
let texture = FIRST.texture, picture = FIRST.picture;
export const FILED = Object.fromEntries(Object.entries(GROUNDS).map(([name, { overlay, picture: made, across = 0 }], i) => {
  const count = made ? across * across : 0, one = { name, under: overlay === undefined ? FIRST.under + i : undefined, over: overlay ?? FIRST.over + i, across, textures: Array.from({ length: count }, () => texture++), pictures: Array.from({ length: count }, () => picture++) };
  return [name, one];
}));
const known = new Map(Object.values(FILED).flatMap(({ name, under, over }) => [[`under${under}`, name], [`over${over}`, name]]));
/** What a finished tile is made of: [the ground on top, the ground under it]. */
export const groundsOf = ({ overlay, underlay }) => [overlay && known.get(`over${overlay - 1}`), underlay && known.get(`under${underlay - 1}`)];

/** What the client is told about them: floor number to pictures. */
export const forClient = () => {
  const drawn = Object.values(FILED).filter(({ across }) => across), table = (which) => drawn.map(({ name, across, textures, ...ids }) => [ids[which], { across, textures, mixed: GROUNDS[name].mixed }]);
  return `// Made by rsps/install.mjs from rsps/ground/grounds.mjs.\nimport type { Ground } from "./ground";\nexport const UNDER = new Map<number, Ground>(${JSON.stringify(table("under"))});\nexport const OVER = new Map<number, Ground>(${JSON.stringify(table("over"))});\n`;
};
