// Puts home into the game's files: its pieces, floors, pictures, sky and land. All of it is made here.
import { createRequire } from "node:module";
import { writeGround, writePlacements } from "../cache/convert.mjs";
import { writeModel } from "../cache/model.mjs";
import { Writer } from "../cache/store.mjs";
import { addGrounds, addPicture, file } from "../ground/store.mjs";
import { water } from "../ground/pictures.mjs";
import { ARC, arcAt, ARCS, BRIDGES, CLOUDS, FALLS, FOUNTAIN_SIZE, ISLETS, makeLand, RISE, squares } from "./land.mjs";
import { arc, bridge, cloud, islet, pillar, rubble, stand, temple, underside, waterfall } from "./pieces.mjs";
import { sunset } from "./sky.mjs";
import * as stations from "./stations.mjs";

const { CIRCLE, ISLANDS, SOUTH, TEMPLE, USABLE, SKY, HALL } = createRequire(import.meta.url)("./server/Islands.Home.js");
const SETTINGS = 2, MAPS = 5, MODELS = 7, TEXTURES = 9, OBJECT = 6;
/** Numbers of ours that nothing in the game uses. */
const FIRST = { model: 1_710_001, object: 131_000 }, FALLING = { texture: 299, picture: 31_100 };
/** The game's own fountain, which ours is made from. */
const FOUNTAIN = 57_340;
/** What looks away from the sun is lit a little more, with less between sun and shade: [light, contrast]. */
const LIGHT = { market: [28, 34], upgrading: [36, 10], eternalStall: [28, 34], eternalRift: [28, 34], eternalAnvil: [20, 16] };

/** Adds lines to the end of a thing's settings, where they win from the ones before. */
const changed = (settings, act) => { const w = new Writer(); w.bytes(settings.subarray(0, settings.length - 1)); act(w); return w.u8(0).done(); };

/** Every piece by name, given the number of the moving picture of water. */
export function pieces(moving) {
  const all = {};
  // A thing's height is counted from the ground it stands on, and the temple's floor is raised.
  const lower = (model) => ({ ...model, points: model.points.map(({ at: [x, y, z] }) => ({ at: [x, y + RISE, z] })) });
  for (const island of ISLANDS) underside(island).forEach((model, i) => { all[`under:${island.name}:${i}`] = island === TEMPLE || island === SOUTH ? lower(model) : model; });
  BRIDGES.forEach(({ length }, i) => { all[`bridge:${i}`] = bridge(length, i + 2); });
  for (let i = 0; i < ARCS; i++) all[`arc:${i}`] = arc(CIRCLE, (i * ARC * Math.PI) / 180, ((i + 1) * ARC * Math.PI) / 180, arcAt(i), i + 70);
  FALLS.forEach(([wide, high], i) => { all[`fall:${i}`] = waterfall(wide, high, i + 4, moving); });
  CLOUDS.forEach(([size, below], i) => { all[`cloud:${i}`] = cloud(size, below, i + 20); });
  ISLETS.forEach(([size, below, top], i) => { all[`islet:${i}`] = islet(size, below, top, i + 31); });
  for (const i of [0, 1, 2, 3]) { all[`stand:${i}`] = stand(i); all[`pillar:${i}`] = pillar(i < 3, i + 9); }
  for (const i of [0, 1, 2]) all[`rubble:${i}`] = rubble(i + 50);
  temple(HALL, RISE).forEach((model, i) => { all[`temple:${i}`] = lower(model); });
  temple(HALL, RISE, true).forEach((model, i) => { all[`market:${i}`] = lower(model); });
  for (const { piece } of USABLE) all[piece] = stations[piece]();
  return all;
}

/** The numbers of home's pieces: those that are only there to look at, and those that players use. */
export const USABLE_IDS = USABLE.map(({ id }) => id);
export const OBJECTS = Object.keys(pieces(0)).filter((name) => !USABLE.some(({ piece }) => piece === name)).map((_, i) => FIRST.object + i);

export function addHome(store) {
  addGrounds(store);
  const textures = store.files(TEXTURES, 0), moving = addPicture(store, textures, FALLING, water(), (35 << 10) | (3 << 7) | 90, 2);
  store.put(TEXTURES, 0, textures);
  const taken = (type, id) => { if (store.table(type).groups.has(id)) throw new Error(`The game already has file ${id} of kind ${type}, so home can't use it.`); return id; };

  const objects = store.files(SETTINGS, OBJECT), numbers = new Map();
  let model = FIRST.model, object = FIRST.object;
  for (const [name, piece] of Object.entries(pieces(moving))) {
    store.put(MODELS, taken(MODELS, model), new Map([[0, writeModel(piece)]]));
    const use = USABLE.find(({ piece: ours }) => ours === name), id = use?.id ?? object++, w = new Writer().u8(7, 1).s32(model++);
    if (use) { w.u8(2).text(use.name).u8(14, use.size, 15, use.size); use.options.forEach((option, i) => w.u8(30 + i).text(option)); } else w.u8(17);
    const light = LIGHT[name.split(":")[0]];
    if (light) w.u8(29, light[0], 39, light[1]);
    file(objects, id, w.u8(0).done());
    numbers.set(name, id);
  }
  const grown = Math.round((FOUNTAIN_SIZE / 3) * 0.98 * 128);
  objects.set(object, changed(objects.get(FOUNTAIN), (w) => w.u8(14, FOUNTAIN_SIZE, 15, FOUNTAIN_SIZE, 65).u16(grown).u8(66).u16(grown).u8(67).u16(grown)));
  numbers.set("fountain", object);
  store.put(SETTINGS, OBJECT, objects);
  store.put(MODELS, taken(MODELS, SKY), new Map([[0, writeModel(sunset())]]));

  const same = { underlay: (id) => id, overlay: (id) => id };
  for (const [id, ground, places] of squares(makeLand((name) => numbers.get(name)))) {
    store.put(MAPS, taken(MAPS, id), new Map([[0, writeGround(ground, same)], [1, writePlacements(places)]]));
  }
}
