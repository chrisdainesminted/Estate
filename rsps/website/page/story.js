/** The top of the home page: scrolling takes you past both bosses, through the eclipse and down to the islands of home. */
import { film } from "/frames.js";
import { split } from "/split.js";

const calm = matchMedia("(prefers-reduced-motion:reduce)").matches, clamp = (x) => Math.max(0, Math.min(1, x)), smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
/** How much of the scrolling is with the bosses. The rest is the flight home, which has this many pictures. */
const BOSSES = 0.64, FLIGHT = 60, DARK = BOSSES * 0.965;
/** What is said on the way: from when to when, as shares of all the scrolling. */
const at = (part) => part * BOSSES, home = (part) => BOSSES + part * (1 - BOSSES);
export const CHAPTERS = [
  { key: "both", name: "Start", from: -1, to: at(0.13), stop: 0 }, { key: "solgrim", name: "Solgrim", from: at(0.2), to: at(0.43), stop: at(0.31) },
  { key: "skarn", name: "Skarn", from: at(0.48), to: at(0.7), stop: at(0.59) }, { key: "fight", name: "The fight", from: at(0.74), to: at(0.89), stop: at(0.81) },
  { key: "above", name: "Home", from: home(0.12), to: home(0.5), stop: home(0.3) }, { key: "square", name: "The square", from: home(0.62), to: 2, stop: 1 },
];
let boss, flight;

export function openStory(story) {
  if (calm) story.classList.add("calm");
  const stage = story.querySelector(".film"), says = CHAPTERS.map((one) => ({ ...one, box: story.querySelector(`[data-say=${one.key}]`) })), dots = [...story.querySelectorAll(".dots button")];
  if (!boss) {
    const canvas = document.createElement("canvas");
    canvas.className = "boss"; canvas.setAttribute("role", "img"); canvas.setAttribute("aria-label", "Solgrim the black and gold dragon and Skarn the beast of bone and blood, under an eclipse");
    boss = { canvas };
    stage.prepend(canvas);
    import("/scene.js").then(({ begin }) => begin(canvas, { from: "/shapes", still: calm, onMove: (who, move) => { if (/smash|chain/.test(move)) setTimeout(() => split.flare(), 900); } }))
      .then((scene) => { boss.scene = scene; canvas.classList.add("on"); story.classList.add("live"); go(); }, (error) => { console.warn("The bosses can't be shown.", error); boss.none = true; canvas.remove(); story.classList.add("nobody"); go(); });
    const place = (event) => { const box = canvas.getBoundingClientRect(); return [(event.clientX - box.left) / box.width, (event.clientY - box.top) / box.height]; };
    canvas.addEventListener("pointermove", (event) => { const [x, y] = place(event); if (!boss.scene) return; if (event.pointerType === "mouse") boss.scene.look(x * 2 - 1, y * 2 - 1); canvas.style.cursor = boss.scene.under(x, y) ? "pointer" : ""; });
    canvas.addEventListener("click", (event) => { const who = boss.scene?.under(...place(event)); if (who) boss.scene.provoke(who); });
  } else if (boss.none) story.classList.add("nobody"); else { stage.prepend(boss.canvas); if (boss.scene) story.classList.add("live"); }
  if (!calm) {
    if (!flight) { const canvas = document.createElement("canvas"); canvas.className = "fly"; canvas.setAttribute("aria-hidden", "true"); flight = { canvas, film: film(canvas) }; }
    stage.querySelector(".shade").before(flight.canvas);
  }

  let waiting = 0, chapter = -1;
  function lay() {
    waiting = 0;
    if (!story.isConnected) return removeEventListener("scroll", go), removeEventListener("resize", go);
    const long = story.offsetHeight - stage.offsetHeight, part = long > 0 ? clamp((scrollY - story.offsetTop) / long) : 0, there = clamp(part / BOSSES), down = clamp((part - DARK) / (1 - DARK));
    boss.scene?.scroll(there);
    // A phone that is turned gets the other film.
    const shape = innerWidth < innerHeight ? "tall" : "wide";
    if (flight && flight.shape !== shape) { flight.film.clear(); flight.shape = shape; flight.pack = flight.film.add(`/film/home-${shape}.json`, FLIGHT); }
    if (flight && part > 0.12) flight.pack.load().catch(() => {});
    if (flight) {
      flight.film.show(down * (FLIGHT - 1));
      // Out of the dark of the eclipse, as through a hole that opens.
      const open = down <= 0 ? 0 : smooth(0, 0.16, down);
      flight.canvas.style.visibility = open ? "visible" : "hidden"; flight.canvas.style.clipPath = open < 1 ? `circle(${(open * 75).toFixed(2)}% at 50% 45%)` : "";
      boss.canvas.style.visibility = open === 1 && flight.film.ready ? "hidden" : "";
      stage.style.setProperty("--shade", down > 0 ? open.toFixed(3) : "0");
    }
    let now = 0;
    says.forEach(({ from, to, box }, i) => {
      const soft = 0.022, on = smooth(from, from + soft, part) * (1 - smooth(to - soft, to, part));
      box.style.opacity = on.toFixed(3); box.style.visibility = on ? "visible" : "hidden"; box.style.translate = calm ? "" : `0 ${((part < (from + to) / 2 ? 1 : -1) * (1 - on) * 38).toFixed(1)}px`;
      if (part >= from) now = i;
    });
    if (now !== chapter) { chapter = now; dots.forEach((dot, i) => dot.setAttribute("aria-current", i === now ? "step" : "false")); }
    story.classList.toggle("past", part >= 1);
  }
  const go = () => { waiting ||= requestAnimationFrame(lay); };
  dots.forEach((dot, i) => { dot.onclick = () => scrollTo({ top: story.offsetTop + CHAPTERS[i].stop * (story.offsetHeight - stage.offsetHeight), behavior: "smooth" }); });
  addEventListener("scroll", go, { passive: true }); addEventListener("resize", go);
  lay();
}
