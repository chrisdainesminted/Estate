// What HD takes home's pieces for, by their colours: weathered stone, wood, leaves. Without HD they look as they are.
import { USABLE_IDS, OBJECTS } from "./store.mjs";

const HUE = 1, SATURATION = 2, LIGHT = 3, IS = 0, UP_TO = 3, FROM = 5;
/** A surface from HD's list, laid around a piece from all six sides, over that many tiles. */
const surface = (number, tiles) => [number, 0, "BOX", tiles, 0, 0, 0, 0, true, false];
/** Places in the list that HD keeps for pieces (its 1088 on): fine-25, fine-16 and ground-1 in UHD (uhd/textures). */
const CRACKED = 99, GRAIN = 25, LEAFY = 269;
/** [surface, colours it's for]: a colour fits where all of a row holds. */
const SURFACES = [
  [surface(CRACKED, 1), [
    [[HUE, FROM, 7], [HUE, UP_TO, 8], [SATURATION, UP_TO, 3], [LIGHT, FROM, 34]],
    [[HUE, IS, 14], [SATURATION, UP_TO, 4]],
  ]],
  [surface(CRACKED, 2.5), [[[HUE, IS, 6], [SATURATION, IS, 4], [LIGHT, UP_TO, 60]]]],
  [surface(GRAIN, 1), [[[HUE, IS, 5], [SATURATION, IS, 3]]]],
  [surface(LEAFY, 1), [[[HUE, FROM, 13], [HUE, UP_TO, 17], [SATURATION, IS, 5]]]],
];
const PROFILE = [0, [], [[0, 0, "VANILLA", 1, 0, 0, 0, 0, true, false], SURFACES, {}]];

export const SURFACE_EDITS = [["client/game/plugins/hd/HdFaceOverrides.ts", [[
  "const areas = overrides.areas as unknown as AreaProfiles;",
  `/** Home's pieces (rsps/home/surfaces.mjs). */\nconst home = (profiles as FaceProfile[]).push(${JSON.stringify(PROFILE)} as unknown as FaceProfile) - 1;\nfor (const id of ${JSON.stringify([...OBJECTS, ...USABLE_IDS])}) (models.loc as Record<number, number>)[id] = home;\nconst areas = overrides.areas as unknown as AreaProfiles;`,
]]]];
