// The loading screen: pictures of home, our logo and stones that light up, from the moment the page opens until the
// login screen is there, and again while the world loads after logging in. It only looks at how
// far the game says it is; it changes nothing in the game.
(function () {
  "use strict";
  const NAME = "DominionPS";
  const TIPS = [
    "The symbols in your magic book take you to bosses, skilling, training and the Wilderness.",
    "Adventurer Jon, by the fountain at home, can change your game mode or XP rate to something easier.",
    "Monsters all over the world drop charms. Turn them into familiars at an obelisk.",
    "Daemonheim is under the skilling teleports. Every one of its floors is different each time.",
    "The circle of light on the square at home is a portal. It takes you to bosses, dungeons and training.",
    "Bring your best gear to the rune ring at home to make it stronger. Fighting bosses pays for it.",
    "The Eternal spots around the pool at home train a skill until you stop, at half the experience.",
    "The pool at home heals you and fills up your prayer, run energy and special attack.",
    "A Hardcore Ironman has one life, but deaths inside Daemonheim are safe.",
    "Familiars can fight beside you inside the dungeons too.",
    "Right-click the Summoning orb by the map to call your familiar or send it away.",
  ];
  /** The pictures, all of home, and the colour of the sparks in each. */
  const SCENES = [["islands", "#ffce7a"], ["ring", "#c98bff"], ["square", "#ffd98a"]];
  /** What is cut in the stones that light up, drawn on 16 by 20. */
  const RUNES = [
    "M4 2V18M4 4L12 8L4 12", "M4 18V3L12 9V18", "M3 3L8 9L13 3M8 9V18", "M8 2V18M3 6L8 2L13 6", "M3 18L13 6M3 6L13 18M8 1L3 6M8 1L13 6", "M4 2V18M4 3L12 7L4 11L12 18",
    "M8 2L13 8L8 14L3 8ZM8 14L4 18M8 14L12 18", "M4 2V18M12 2V18M4 7L12 13", "M4 2V18M4 2L12 6M4 8L12 12", "M3 4L13 16M13 4L3 16", "M8 18V2M8 7L3 2M8 7L13 2", "M4 18V2L12 6L4 10",
  ];
  /** The game's own numbers for what it is doing. */
  const DOWNLOADING = -1, LOADING = 0, LOGIN = 10, ENTERING = 25;

  /** What to show for a state: how full the bar is (null: no idea yet), and the words; or null for nothing at all. */
  function progress(state, login, downloaded) {
    if (state === undefined) return { part: null, words: "Starting…" };
    if (state === ENTERING) return { part: null, words: `Entering ${NAME}…` };
    if (state >= LOGIN) return null;
    if (state === DOWNLOADING) {
      const part = login.downloadTotal > 0 ? Math.min(1, login.downloadCurrent / login.downloadTotal) : 0;
      return { part: part * 0.7, words: login.downloadLabel || "Downloading the game's files" };
    }
    // After a download, the rest of the bar is for loading what came in.
    const part = Math.max(0, Math.min(1, (login.loadingPercent || 0) / 100)), start = downloaded ? 0.7 : 0;
    return { part: start + part * (1 - start), words: login.loadingText || "Loading…" };
  }

  /** How brightly each stone glows, from 0 to 1, when so much is done. */
  const lights = (done) => RUNES.map((_, i) => Math.round(Math.max(0, Math.min(1, done * RUNES.length - i)) * 100) / 100);

  if (typeof module !== "undefined") module.exports = { progress, lights, TIPS, NAME, SCENES };
  if (typeof document === "undefined") return;
  if (/[?&](edit|editor)\b/.test(location.search)) return;

  const base = (document.currentScript?.src || "").replace(/[^/]*$/, "");
  const style = document.createElement("style");
  style.textContent = `
@font-face { font-family: "Title2010"; src: url("${base}title/text.woff2") format("woff2"); font-display: block; }
#loading2010 { position: fixed; inset: 0; z-index: 2147483000; background: #150d1c; opacity: 1; transition: opacity .45s;
  font-family: "Title2010", Georgia, serif; color: #f6ead0; text-align: center; user-select: none; overflow: hidden; }
#loading2010.gone { opacity: 0; visibility: hidden; pointer-events: none; transition: opacity .45s, visibility 0s .45s; }
#loading2010 .scene { position: absolute; inset: 0; background: center 60% / cover no-repeat; animation: near2010 40s ease-out both; }
#loading2010.gone .scene, #loading2010.gone .motes i { animation-play-state: paused; }
@keyframes near2010 { from { transform: scale(1); } to { transform: scale(1.07); } }
#loading2010::before { content: ""; position: absolute; inset: 0; z-index: 1; background: linear-gradient(rgba(12,6,22,.38), transparent 34%), linear-gradient(transparent 62%, rgba(10,5,18,.88) 97%); }
#loading2010 .logo { position: absolute; z-index: 2; left: 50%; top: 3vh; width: min(520px, 74vw, 64vh); transform: translateX(-50%); filter: drop-shadow(0 4px 14px rgba(0,0,0,.65)); }
#loading2010 .foot { position: absolute; z-index: 2; left: 50%; bottom: 5.2vh; width: min(720px, 88vw); transform: translateX(-50%); text-shadow: 0 1px 3px #000, 0 0 12px #000; }
#loading2010 .line { display: flex; justify-content: space-between; gap: 16px; font-size: 17px; line-height: 22px; min-height: 22px; margin: 0 4px 10px; }
#loading2010 .words { text-align: left; }
#loading2010 .stones { display: flex; justify-content: space-between; gap: 4px; }
#loading2010 .stone { position: relative; flex: 0 1 50px; aspect-ratio: 25 / 27; filter: drop-shadow(0 3px 5px rgba(0,0,0,.6)); }
#loading2010 .stone i { position: absolute; inset: 0; display: grid; place-items: center; clip-path: polygon(14% 0, 86% 3%, 100% 20%, 97% 84%, 84% 100%, 12% 97%, 0 82%, 3% 14%); background: linear-gradient(160deg, #55506e, #2c2940 60%, #1c1a2b); }
#loading2010 .stone .lit { background: linear-gradient(160deg, #6a5d92, #3b2d63 60%, #241a44); }
#loading2010 .stone .lit, #loading2010 .stone::before { opacity: var(--lit, 0); transition: opacity .35s; }
#loading2010 .stone::before { content: ""; position: absolute; inset: -12px; background: radial-gradient(closest-side, rgba(170,80,255,.75), transparent); }
#loading2010 .stone svg { width: 52%; height: 60%; fill: none; stroke: #16131f; stroke-width: 2.4; stroke-linecap: round; stroke-linejoin: round; }
#loading2010 .stone .lit svg { stroke: #dcb0ff; filter: drop-shadow(0 0 3px #b04cff) drop-shadow(0 0 7px #a040ff); }
#loading2010 .unsure .stone .lit, #loading2010 .unsure .stone::before { animation: wave2010 1.8s ease-in-out infinite; animation-delay: calc(var(--at) * .15s - 1.8s); }
@keyframes wave2010 { 0%, 55%, 100% { opacity: .08; } 25% { opacity: 1; } }
#loading2010 .tip { font-size: 15px; line-height: 1.45; margin-top: 17px; min-height: 44px; color: #d8cbe6; }
#loading2010 .motes i { position: absolute; z-index: 1; bottom: -3vh; left: calc(var(--x) * 1%); width: calc(var(--size) * 1px); height: calc(var(--size) * 1px); border-radius: 50%; background: radial-gradient(#fff, var(--glow) 45%, transparent 72%); animation: rise2010 calc(var(--time) * 1s) linear calc(var(--time) * var(--start) * -1s) infinite; }
@keyframes rise2010 { from { transform: translate(0, 0); opacity: 0; } 15%, 60% { opacity: .85; } to { transform: translate(7vw, -85vh); opacity: 0; } }
@media (prefers-reduced-motion: reduce) { #loading2010 *, #loading2010 *::before { animation: none !important; } #loading2010 .unsure .stone .lit { opacity: .4; } }`;
  document.head.append(style);

  const STONE = (rune) => `<svg viewBox="0 0 16 20"><path d="${rune}"/></svg>`;
  const mote = (i) => `<i style="--x:${(i * 37) % 100};--size:${4 + (i * 5) % 7};--time:${11 + (i * 7) % 9};--start:${((i * 29) % 100) / 100}"></i>`;
  const screen = document.createElement("div");
  screen.id = "loading2010";
  screen.innerHTML = `<div class="scene"></div><div class="motes">${Array.from({ length: 16 }, (_, i) => mote(i)).join("")}</div><img class="logo" alt="${NAME}" src="${base}title/logo.png">
<div class="foot"><div class="line"><span class="words"></span><span class="part"></span></div><div class="stones">${RUNES.map((rune, i) => `<div class="stone" style="--at:${i}"><i>${STONE(rune)}</i><i class="lit">${STONE(rune)}</i></div>`).join("")}</div><div class="tip"></div></div>`;
  document.documentElement.append(screen);
  const [scene, words, part, stones, tip] = [".scene", ".words", ".part", ".stones", ".tip"].map((name) => screen.querySelector(name));

  // The pictures take turns, also from one visit to the next.
  let picture = 0;
  try { picture = Number(localStorage.getItem("loading2010")) || 0; } catch { /* this browser keeps nothing */ }
  function nextPicture() {
    const [file, glow] = SCENES[picture++ % SCENES.length];
    scene.style.backgroundImage = `url("${base}title/${file}.jpg")`;
    screen.style.setProperty("--glow", glow);
    // It starts from afar again.
    scene.style.animation = "none";
    void scene.offsetWidth;
    scene.style.animation = "";
    try { localStorage.setItem("loading2010", String(picture % SCENES.length)); } catch { /* then it starts with the first one again */ }
  }
  /** Has the picture that comes next ready, so that it is there at once. */
  const fetchNext = () => { new Image().src = `${base}title/${SCENES[picture % SCENES.length][0]}.jpg`; };
  nextPicture();

  let shown = true, downloaded = false, turn = Math.floor(Math.random() * TIPS.length), turned = -Infinity, best = 0;
  const lit = [];
  function look(now) {
    requestAnimationFrame(look);
    const game = window.osrsClient, state = game?.gameState;
    // A page that says what went wrong must be seen.
    const trouble = !game && document.querySelector("#root .content-text");
    const at = trouble ? null : progress(state, game?.loginState ?? {}, downloaded);
    if (state === DOWNLOADING) downloaded = true;
    if (Boolean(at) !== shown) {
      shown = Boolean(at);
      best = 0;
      if (shown) nextPicture(); else setTimeout(fetchNext, 600);
      screen.classList.toggle("gone", !shown);
    }
    if (!at) return;
    if (now - turned > 7000) { turned = now; tip.textContent = TIPS[turn++ % TIPS.length]; }
    if (words.textContent !== at.words) words.textContent = at.words;
    stones.classList.toggle("unsure", at.part === null);
    // It never runs backwards.
    best = Math.max(best, at.part ?? 0);
    const percent = at.part === null ? "" : `${Math.floor(best * 100)}%`;
    if (part.textContent !== percent) part.textContent = percent;
    lights(best).forEach((light, i) => { if (lit[i] !== light) { lit[i] = light; stones.children[i].style.setProperty("--lit", light); } });
  }
  requestAnimationFrame(look);
})();
