// The drawings of the prestige window: the temple with its three steps, the light on the next one, the big button and the mark for what's done.
import { readFileSync } from "node:fs";
import { flat } from "./wheel.mjs";

/** Their numbers. The window's own is in LOOKS, in dungeoneering/server/Panels.Dungeoneering.js. */
const WINDOW = 31266, LIGHT = 31267, READY = 31268, WAITING = 31269, DONE = 31270, LEVEL = 31271, TAKE = 31272;
/** How large the light and the button are. */
export const BEAM = { width: 140, height: 200 }, BUTTON = { width: 140, height: 30 };

const window = (width, height, scene) => `<div class="art" style="width:${width}px;height:${height}px;background:#160d22">
  <img class="in" src="data:image/png;base64,${readFileSync(new URL(`${scene}.png`, import.meta.url)).toString("base64")}" style="left:0;top:0;width:${width}px;height:${height}px">
  <div class="in" style="left:0;top:0;width:${width}px;height:64px;background:linear-gradient(#0d0716e6,#0d071600)"></div>
  <div class="in" style="left:0;top:204px;width:${width}px;height:${height - 204}px;background:linear-gradient(#0d071600,#0d0716f2 22%)"></div>
  <div class="in" style="left:14px;top:283px;width:${width - 28}px;height:1px;background:linear-gradient(90deg,#7d5a1f00,#c8922f,#7d5a1f00)"></div>
  <div class="in" style="inset:0;border:2px solid #0c0806;box-shadow:inset 0 0 0 2px #c8922f,inset 0 0 0 3px #5c3c0e,inset 0 0 0 5px #120c08,inset 0 0 0 6px #7d5a1f"></div>
  ${["left:2px;top:2px", "right:2px;top:2px;transform:scaleX(-1)", "left:2px;bottom:2px;transform:scaleY(-1)", "right:2px;bottom:2px;transform:scale(-1)"].map((at) => `<div class="in" style="${at};width:22px;height:22px;background:linear-gradient(135deg,#ffe6a0,#b87a1d 60%,#6d430b);clip-path:polygon(0 0,100% 0,62% 22%,22% 62%,0 100%)"></div>`).join("")}</div>`;

/** It falls from above and lies in a pool on the step. */
const light = `<div class="art" style="width:${BEAM.width}px;height:${BEAM.height}px">
  <div class="in" style="inset:0 0 12px;background:linear-gradient(#fff0c022,#ffd777a0);clip-path:polygon(36% 0,64% 0,88% 100%,12% 100%);filter:blur(2px)"></div>
  <div class="in" style="left:12px;top:${BEAM.height - 34}px;width:${BEAM.width - 24}px;height:32px;background:radial-gradient(closest-side,#ffeab0dd,#ffd77766 50%,#ffd77700)"></div></div>`;
const button = ([top, middle, low, rim, foot, ink, shine], words = "Prestige", height = BUTTON.height) => `<div class="art" style="width:${BUTTON.width}px;height:${height}px;background:linear-gradient(${top},${middle} 45%,${low});border:1px solid ${rim};box-shadow:inset 0 -2px ${foot};text-align:center;font:19px/27px Cinzel;color:${ink};text-shadow:0 1px ${shine}">${words}</div>`;
const done = flat(60, 18, `<rect x=".5" y=".5" width="59" height="17" fill="#16351a" fill-opacity=".94" stroke="#6fc04f"/>`);

const GOLD = ["#ffe08c", "#e0a034", "#b87417", "#ffeeb0", "#8a5210", "#2b1603", "#ffe9a8"];

export const prestigePictures = (width, height) => ({
  [`${WINDOW}-window-temple`]: window(width, height, "temple"), [`${LEVEL}-window-temple-level`]: window(width, height, "temple-level"), [`${LIGHT}-temple-light`]: light, [`${DONE}-temple-done`]: done,
  [`${READY}-temple-button`]: button(GOLD), [`${TAKE}-temple-button-take`]: button(GOLD, "", 28),
  [`${WAITING}-temple-button-waiting`]: button(["#77706a", "#57514c", "#453f3b", "#8a837a", "#2f2a27", "#1d1916", "#8d867e"]),
});
