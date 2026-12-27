/** The Royal seal's own shape: a round of red wax, pressed flat inside its rim, with a crown standing out. Made here from scratch. */
import { build, solid, write } from "./shape.mjs";

const { cos, sin, PI } = Math;
/** Stand-ins for the colours: the rim, the pressed middle and the crown. */
export const WAX = [8021, 8022, 8023];

const SIDES = 18;
/** Wax runs unevenly: how far out the edge is at each side. */
const EDGE = [50, 52, 49, 47, 50, 53, 51, 48, 46, 49, 52, 50, 47, 50, 53, 50, 47, 48];
/** A ring of points `up` from the ground, out to the edge times `by`, or as far as `size` says. */
const ring = (up, by, size) => EDGE.map((edge, i) => { const turn = (2 * PI * i) / SIDES; return [(size ?? edge * by) * sin(turn), (size ?? edge * by) * cos(turn), up]; });
const wax = solid([ring(0, 0.94), ring(5, 1), ring(12, 0.95), ring(14, 0.86), ring(8, 0, 36), [[0, 0, 8]]], (i) => WAX[i < 3 ? 0 : 1]);

const LOW = 7, HIGH = 14;
/** A flat piece of the crown, with the corners [aside, along] in order round it. */
const piece = (...corners) => solid([LOW, HIGH].map((up) => corners.map(([aside, along]) => [aside, along, up])), () => WAX[2], true);
const pearl = (aside, along, size) => piece([aside - size, along], [aside, along + size], [aside + size, along], [aside, along - size]);
const crown = [
  piece([-20, -19], [-20, -12], [20, -12], [20, -19]),
  piece([-20, -9], [-25, 13], [-7, -9]), piece([-11, -9], [0, 18], [11, -9]), piece([7, -9], [25, 13], [20, -9]),
  pearl(-25, 16, 4), pearl(0, 22, 5), pearl(25, 16, 4),
];

/** It lies on the ground with its face up. */
export const SEAL = write(build([wax, ...crown], ([aside, along, up]) => [aside, -up, along]));
