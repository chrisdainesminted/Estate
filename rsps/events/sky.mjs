// The skies over home while an event is on, of the same make as the evening sky of home: a golden one, and a dark red one with a big moon.
import { createRequire } from "node:module";
import { writeModel } from "../cache/model.mjs";
import { SUN, sunset } from "../home/sky.mjs";

const { EVENTS } = createRequire(import.meta.url)("./server/Rules.Events.js");
const MODELS = 7;
const LOOKS = {
  rush: {
    stops: [[-1.6, 0x8a5c2c], [-0.7, 0xb8803c], [-0.2, 0xe4b054], [0, 0xffe49a], [0.07, 0xfcc862], [0.2, 0xe8a03c], [0.45, 0xb87030], [0.9, 0x7a4630], [1.6, 0x4e2c2c]],
    sun: { ...SUN, size: 0.11, colour: 0xfff8d8 }, glow: [[1.9, 0.18], [1.5, 0.3], [1.2, 0.5], [1, 1]], wisp: 0xfff0b0,
  },
  moon: {
    stops: [[-1.6, 0x140407], [-0.7, 0x2a080c], [-0.2, 0x541014], [0, 0x92261c], [0.07, 0x741a1a], [0.2, 0x501218], [0.45, 0x320a14], [0.9, 0x1a0710], [1.6, 0x0c040a]],
    sun: { around: SUN.around - 0.02, up: 0.13, size: 0.12, colour: 0xe04a30 }, glow: [[1.5, 0.12], [1.28, 0.24], [1.12, 0.42], [1, 1]], wisp: 0xa03028,
    spot: 0xb83626, spots: [[-0.35, 0.3, 0.26], [0.3, 0.42, 0.16], [0.25, -0.2, 0.32], [-0.3, -0.45, 0.18], [0.62, 0.1, 0.12], [-0.68, -0.05, 0.13]],
  },
};
export const skyOf = (key) => sunset(LOOKS[key]);

export function addEventSkies(store) {
  for (const [key, { sky }] of Object.entries(EVENTS)) store.put(MODELS, sky, new Map([[0, writeModel(skyOf(key))]]));
}
