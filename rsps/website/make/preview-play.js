/** The download in the preview, for the owner's own PC. The real website has none. The page may only hand over a few kinds of file, so the one to open (play/make.mjs) goes in a zip. */
import { FILE, FRIEND } from "./play-file.js";

const text = new TextEncoder(), NAME = "DominionPS.bat";
function check(bytes) {
  let sum = -1;
  for (const byte of bytes) { sum ^= byte; for (let i = 0; i < 8; i++) sum = (sum >>> 1) ^ (sum & 1 ? 0xedb88320 : 0); }
  return ~sum >>> 0;
}
/** A zip with one file in it, as it is. */
export function zip(name, inside) {
  const title = text.encode(name), body = text.encode(inside), now = new Date(), day = ((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate(), time = (now.getHours() << 11) | (now.getMinutes() << 5);
  const about = [[2, 20], [2, 0], [2, 0], [2, time], [2, day], [4, check(body)], [4, body.length], [4, body.length], [2, title.length], [2, 0]];
  const bytes = (list) => list.flatMap(([size, value]) => Array.from({ length: size }, (_, i) => (value >>> (8 * i)) & 255));
  const head = [...bytes([[4, 0x04034b50], ...about]), ...title], list = [...bytes([[4, 0x02014b50], [2, 20], ...about, [2, 0], [2, 0], [2, 0], [4, 0], [4, 0]]), ...title];
  return new Uint8Array([...head, ...body, ...list, ...bytes([[4, 0x06054b50], [2, 0], [2, 0], [2, 1], [2, 1], [4, list.length], [4, head.length + body.length], [2, 0]])]);
}
const SAID = { declined: "Nothing was saved. Click again when you want it.", rate_limited: "Wait a moment, then click again." };
globalThis.document?.addEventListener("click", async (event) => {
  const button = event.target.closest("[data-play]");
  if (!button) return;
  const say = (words) => { for (const line of document.querySelectorAll(".play-line")) line.textContent = words; };
  document.querySelector(".play")?.scrollIntoView({ block: "center" });
  button.disabled = true;
  try {
    const downloads = await globalThis.claude?.use("downloads");
    if (!downloads) throw new Error();
    await downloads.save({ filename: button.dataset.play ? "DominionPS for a friend.zip" : "DominionPS.zip", data: zip(NAME, button.dataset.play ? FRIEND : FILE) });
    say(button.dataset.play ? "Saved. Send it to your friend with their own key." : "Saved. Open the zip, then open DominionPS inside it.");
  } catch (error) { say(SAID[error?.code] ?? "This can't be saved here. Open this page in a browser on your PC."); }
  button.disabled = false;
});
