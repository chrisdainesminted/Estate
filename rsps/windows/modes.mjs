// What the window "Choose how you play" has of its own: a stage for each mode's figure, lit in its colour, a tick and a cross.
import { createRequire } from "node:module";

const { MODES } = createRequire(import.meta.url)("../modes/server/Choices.Modes.js");
export const STAGE = { first: 31258, width: 142, height: 183 }, TICK = 31264, CROSS = 31265;

const stage = (colour) => `<div class="art" style="width:${STAGE.width}px;height:${STAGE.height}px;background:radial-gradient(ellipse at 50% 100%,#3a444e 0,#14191e 55%,#0a0c0f 100%);border:1px solid #39434c">
  <div class="in" style="left:16px;top:10px;width:108px;height:158px;background:radial-gradient(closest-side,${colour}55,#0000)"></div>
  <div class="in" style="left:14px;top:154px;width:112px;height:22px;background:radial-gradient(closest-side,${colour}cc,#0000)"></div></div>`;
const mark = (path, colour) => `<svg class="art" xmlns="http://www.w3.org/2000/svg" width="14" height="13"><path d="${path}" stroke="#000" stroke-width="2.4" fill="none" transform="translate(1 1)"/><path d="${path}" stroke="${colour}" stroke-width="2.4" fill="none"/></svg>`;

export const modePictures = () => ({
  ...Object.fromEntries(MODES.map(({ id, colour }, i) => [`${STAGE.first + i}-stage-${id === "none" ? "normal" : id}`, stage(`#${colour.toString(16).padStart(6, "0")}`)])),
  [`${TICK}-tick`]: mark("M2 6l4 4 7-9", "#9fdc6a"), [`${CROSS}-cross`]: mark("M2 1l9 9M11 1l-9 9", "#ff5a48"),
});
