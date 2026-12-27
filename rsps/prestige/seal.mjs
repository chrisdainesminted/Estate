/** The Royal seal's own shape: a round of red wax, pressed flat inside its rim, with a gold crown standing out. Made here from scratch. */
import { build, solid, write } from "./shape.mjs";

const { cos, sin, PI } = Math;
/** Stand-ins for the colours: the rim, the pressed middle and the crown. */
export const WAX = [8021, 8022, 8023];

const SIDES = 18;
/** Wax runs unevenly: how far out the edge is at each side. */
const EDGE = [50, 51, 50, 49, 50, 52, 51, 49, 48, 50, 51, 50, 49, 50, 52, 50, 49, 49];
/** A ring of points `up` from the ground, out to the edge times `by`, or as far as `size` says. */
const ring = (up, by, size) => EDGE.map((edge, i) => { const turn = (2 * PI * i) / SIDES; return [(size ?? edge * by) * sin(turn), (size ?? edge * by) * cos(turn), up]; });
const wax = solid([ring(0, 0.94), ring(5, 1), ring(12, 0.95), ring(14, 0.86), ring(8, 0, 36), [[0, 0, 8]]], (i) => WAX[i < 3 ? 0 : 1]);

const LOW = 7, HIGH = 14;
/** A flat piece of the crown, with the corners [aside, along] in order round it. */
const piece = (...corners) => solid([LOW, HIGH].map((up) => corners.map(([aside, along]) => [aside, along, up])), () => WAX[2], true);
const pearl = (aside, along, size) => piece([aside - size, along], [aside, along + size], [aside + size, along], [aside, along - size]);
const crown = [
  piece([-22, -21], [-22, -13], [22, -13], [22, -21]),
  piece([-22, -9], [-27, 15], [-6, -9]), piece([-13, -9], [0, 22], [13, -9]), piece([6, -9], [27, 15], [22, -9]),
  pearl(-27, 17, 5), pearl(0, 21, 6), pearl(27, 17, 5),
];

/** It lies on the ground with its face up. */
export const SEAL = write(build([wax, ...crown], ([aside, along, up]) => [aside, -up, along]));
