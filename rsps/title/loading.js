// The loading screen: our picture, logo and a bar, from the moment the page opens until the
// login screen is there, and again while the world loads after logging in. It only looks at how
// far the game says it is; it changes nothing in the game.
(function () {
  "use strict";
  const NAME = "DominionPS";
  const TIPS = [
    "The letters in your magic book take you to bosses, skilling, training and the Wilderness.",
    "Adventurer Jon, by the fountain at home, can change your game mode or XP rate to something easier.",
    "Monsters all over the world drop charms. Turn them into familiars at an obelisk.",
    "The Dungeoneering tutor at home takes you to Daemonheim, where every floor is different.",
    "The pool at home heals you and fills up your prayer, run energy and special attack.",
    "A Hardcore Ironman has one life, but deaths inside Daemonheim are safe.",
    "Familiars can fight beside you inside the dungeons too.",
    "Right-click the Summoning orb by the map to call your familiar or send it away.",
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
      return { part: part * 0.7, words: `${login.downloadLabel || "Downloading the game's files"} – ${Math.floor(part * 100)}%` };
    }
    // After a download, the rest of the bar is for loading what came in.
    const part = Math.max(0, Math.min(1, (login.loadingPercent || 0) / 100)), start = downloaded ? 0.7 : 0;
    return { part: start + part * (1 - start), words: login.loadingText || "Loading…" };
  }

  if (typeof module !== "undefined") module.exports = { progress, TIPS, NAME };
  if (typeof document === "undefined") return;
  if (/[?&](edit|editor)\b/.test(location.search)) return;

  const base = (document.currentScript?.src || "").replace(/[^/]*$/, "");
  const style = document.createElement("style");
  style.textContent = `
@font-face { font-family: "Title2010"; src: url("${base}title/text.woff2") format("woff2"); font-display: block; }
#loading2010 { position: fixed; inset: 0; z-index: 2147483000; background: #150d1c url("${base}title/loading.jpg") center / cover no-repeat;
  opacity: 1; transition: opacity .45s; font-family: "Title2010", Georgia, serif; color: #f3e3c3; text-align: center; user-select: none; overflow: hidden; }
#loading2010.gone { opacity: 0; pointer-events: none; }
#loading2010::before { content: ""; position: absolute; inset: 0; background: radial-gradient(ellipse at 50% 45%, transparent 40%, rgba(10,5,16,.62) 100%), linear-gradient(transparent 55%, rgba(10,5,16,.78) 92%); }
#loading2010 .logo { position: absolute; left: 50%; top: 9vh; width: min(720px, 74vw, 92vh); transform: translateX(-50%); filter: drop-shadow(0 6px 14px rgba(0,0,0,.6)); }
#loading2010 .foot { position: absolute; left: 50%; bottom: 7vh; width: min(620px, 86vw); transform: translateX(-50%); text-shadow: 0 1px 3px #000, 0 0 10px #000; }
#loading2010 .words { font-size: 16px; margin-bottom: 9px; min-height: 20px; }
#loading2010 .bar { position: relative; height: 24px; border: 1px solid #0b0810; box-shadow: 0 0 0 2px #a87638, 0 0 0 3px #0b0810, 0 5px 18px rgba(0,0,0,.6); background: linear-gradient(#0f0b14, #1d1626); }
#loading2010 .bar::before, #loading2010 .bar::after { content: ""; position: absolute; top: 50%; width: 16px; height: 16px; background: #7fe9f2; border: 4px solid #a87638; outline: 1px solid #0b0810; box-sizing: border-box; transform: translateY(-50%) rotate(45deg); z-index: 1; }
#loading2010 .bar::before { left: -11px; } #loading2010 .bar::after { right: -11px; }
#loading2010 .fill { position: relative; height: 100%; width: 0; overflow: hidden; transition: width .25s; background: linear-gradient(#8df3f4, #22a5bd 45%, #0d5c7c); box-shadow: 0 0 16px rgba(64,214,232,.55); }
#loading2010 .fill::after { content: ""; position: absolute; inset: 0; width: 120px; background: linear-gradient(90deg, transparent, rgba(255,255,255,.55), transparent); animation: sweep2010 1.8s linear infinite; }
#loading2010 .unsure .fill { width: 100% !important; opacity: .55; transition: none; }
@keyframes sweep2010 { from { transform: translateX(-140px); } to { transform: translateX(640px); } }
#loading2010 .tip { font-size: 14px; line-height: 1.45; margin-top: 18px; min-height: 42px; color: #d9c8ea; }
@media (prefers-reduced-motion: reduce) { #loading2010 .fill::after { animation: none; } }`;
  document.head.append(style);

  const screen = document.createElement("div");
  screen.id = "loading2010";
  screen.innerHTML = `<img class="logo" alt="${NAME}" src="${base}title/logo.png"><div class="foot"><div class="words"></div><div class="bar"><div class="fill"></div></div><div class="tip"></div></div>`;
  document.documentElement.append(screen);
  const [words, bar, fill, tip] = [".words", ".bar", ".fill", ".tip"].map((name) => screen.querySelector(name));

  let shown = true, downloaded = false, turn = Math.floor(Math.random() * TIPS.length), turned = -Infinity, best = 0;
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
      screen.classList.toggle("gone", !shown);
    }
    if (!at) return;
    if (now - turned > 7000) { turned = now; tip.textContent = TIPS[turn++ % TIPS.length]; }
    if (words.textContent !== at.words) words.textContent = at.words;
    bar.classList.toggle("unsure", at.part === null);
    // It never runs backwards.
    best = Math.max(best, at.part ?? 0);
    const width = `${(best * 100).toFixed(1)}%`;
    if (fill.style.width !== width) fill.style.width = width;
  }
  requestAnimationFrame(look);
})();
