// Puts every kind of ground of ours into the game's files, with its pictures.
import { Writer } from "../cache/store.mjs";
import { encode } from "../frame/bars.mjs";
import { FILED, GROUNDS } from "./grounds.mjs";
import { average, cut } from "./pictures.mjs";

const SETTINGS = 2, PICTURES = 8, TEXTURES = 9, UNDERLAY = 1, OVERLAY = 4;

/** Files something of ours under a number that has to be free. */
export function file(map, id, value) {
  if (map.has(id)) throw new Error(`The game already has a ${id} here, so it can't be ours.`);
  map.set(id, value);
}
/** A picture for ground or things, the middle of its colours, and how fast it slides down. */
export function addPicture(store, textures, { texture, picture }, image, colour, move = 0) {
  if (store.table(PICTURES).groups.has(picture)) throw new Error(`The game already has picture ${picture}.`);
  store.put(PICTURES, picture, new Map([[0, encode(image)]]));
  file(textures, texture, new Writer().u16(picture, colour).u8(1, move ? 1 : 0, move).done());
  return texture;
}
/** The game's own way to write a colour. */
export function packed(rgb) {
  const [r, g, b] = [16, 8, 0].map((by) => ((rgb >> by) & 255) / 255), most = Math.max(r, g, b), least = Math.min(r, g, b), range = most - least, light = (most + least) / 2;
  const strong = range ? range / (1 - Math.abs(2 * light - 1)) : 0, hue = !range ? 0 : most === r ? ((g - b) / range + 6) % 6 : most === g ? (b - r) / range + 2 : (r - g) / range + 4;
  return (Math.floor((hue / 6) * 63) << 10) | (Math.min(7, Math.floor(strong * 8)) << 7) | Math.floor(light * 127);
}

export function addGrounds(store) {
  const textures = store.files(TEXTURES, 0), under = store.files(SETTINGS, UNDERLAY), over = store.files(SETTINGS, OVERLAY);
  for (const [name, { picture, across, colour, overlay }] of Object.entries(GROUNDS)) {
    if (overlay !== undefined) continue;
    const filed = FILED[name], image = picture?.(), whole = image ? average(image) : colour;
    if (image) cut(image, across).forEach((part, i) => addPicture(store, textures, { texture: filed.textures[i], picture: filed.pictures[i] }, part, packed(average(part))));
    // Only a colour, for the map: the client gives each tile its picture (rsps/ground/ground.ts).
    const plain = new Writer().u8(1).u24(whole).u8(0).done();
    file(under, filed.under, plain);
    file(over, filed.over, plain);
  }
  store.put(TEXTURES, 0, textures);
  store.put(SETTINGS, UNDERLAY, under);
  store.put(SETTINGS, OVERLAY, over);
}
