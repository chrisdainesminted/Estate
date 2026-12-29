/** Stands in for the game in the preview: it answers what the pages ask, from made-up players, and keeps which page shows after the #. */
import { board, ranks } from "./boards.js";

const HOME = "https://preview.invalid", PAGES = ["leaderboard", "signup", "guides", "news", "rules"];
const real = window.fetch.bind(window), data = real("data.json").then((answer) => answer.json());
const wordy = (name) => name.toLowerCase().replaceAll(" ", "-");

/** Where we are, like the address of the real website. Its own # and what is chosen in a list aren't kept in the address here. */
let at = new URL("/", HOME), back = () => {}, wrote = null;
const nameOf = ({ pathname, searchParams }) => { const player = pathname.match(/^\/player\/(.+)$/)?.[1], other = searchParams.get("with"); return player ? `player-${wordy(decodeURIComponent(player))}${other ? `-with-${wordy(other)}` : ""}` : pathname.slice(1); };
async function find(name) {
  if (!name) return new URL("/", HOME);
  if (PAGES.includes(name)) return new URL(`/${name}`, HOME);
  const [, player, other] = name.match(/^player-(.+?)(?:-with-(.+))?$/) ?? [];
  if (!player) return null;
  const { players } = await data, one = (word) => players.find((some) => wordy(some.name) === word)?.name, to = new URL(`/player/${encodeURIComponent(one(player) ?? player)}`, HOME);
  if (one(other)) to.searchParams.set("with", one(other));
  return to;
}
function go(to, how) {
  const from = nameOf(at);
  at = new URL(new URL(to, location.href).origin === location.origin && /^https?:/.test(to) ? to.slice(location.origin.length) : to, at);
  const name = nameOf(at);
  if (name === from) return;
  wrote = name;
  if (how === "push") location.hash = name; else history.replaceState(null, "", `#${name}`);
}
export const place = {
  home: HOME, get pathname() { return at.pathname; }, get search() { return at.search; }, get hash() { return at.hash; },
  push: (to) => go(to, "push"), replace: (to) => go(to, "replace"), onBack: (run) => { back = run; },
};
addEventListener("hashchange", async () => {
  const name = location.hash.slice(1);
  if (name === wrote) return void (wrote = null);
  wrote = null;
  const to = await find(name);
  if (to) { at = to; back(); }
});
// A link to a place on the same page goes there, without taking the page's own name out of the address.
document.addEventListener("click", (event) => {
  const to = event.target.closest?.('a[href^="#"]')?.getAttribute("href").slice(1);
  if (to === undefined) return;
  event.preventDefault();
  document.getElementById(to)?.scrollIntoView();
}, true);
at = (await find(location.hash.slice(1))) ?? at;

const ago = (minutes, name, side, text) => ({ at: Date.now() - minutes * 60_000, name, side, text });
const moments = [ago(2, "Mirefoot", "boss", "beat Theatre of Blood 100 times"), ago(9, "Pell", "skill", "reached 99 Runecraft"), ago(31, "Quillon", "boss", "beat The Corrupted Gauntlet for the first time"), ago(58, "Bramble", "skill", "prestiged for the first time"), ago(140, "Ashwick", "boss", "finished the achievement Third time lucky"), ago(200, "Hob", "skill", "started playing")];
const same = (name) => (one) => one.name.toLowerCase() === String(name).trim().toLowerCase();
const ANSWERS = {
  facts: ({ facts }) => facts,
  now: () => ({ online: 7, moments, game: 3000 }),
  board: ({ facts, players }, asked) => board(players, asked, facts.skills),
  player: ({ facts, players }, { name }) => { const one = players.find(same(name)); return one && { ...one, ranks: ranks(players, one, facts.skills), online: one.name.length % 2 === 0 }; },
  find: ({ players }, { q }) => players.filter(({ name }) => name.toLowerCase().includes(q.trim().toLowerCase())).slice(0, 8),
  free: ({ players }, { name }) => ({ no: players.some(same(name)) ? "Somebody already has that name. Pick another one." : null }),
  signup: () => ({ error: "This is only a preview. On the real website your character is made now." }),
};
export async function fetch(what, how) {
  const url = new URL(what, HOME), [, name] = url.pathname.match(/^\/api\/(.+)$/) ?? [];
  if (!name) return real(what, how);
  const answer = ANSWERS[name](await data, Object.fromEntries(url.searchParams));
  return { ok: Boolean(answer), status: answer ? 200 : 404, json: async () => structuredClone(answer) };
}
/** Something happens in the world now and then, so the list on the first page moves. */
const NEXT = [["Sunder", "boss", "beat Zulrah for the first time"], ["Wren Hollow", "skill", "reached 99 Cooking"], ["Kestrin", "skill", "chose a new relic"], ["Dovemark", "boss", "beat Tombs of Amascut 10 times"], ["Fennel", "skill", "reached 99 Summoning"]];
export class EventSource {
  addEventListener(name, tell) {
    if (name !== "moment") return;
    let turn = 0;
    const timer = setInterval(() => { const next = NEXT[turn++]; if (!next) return clearInterval(timer); const one = ago(0, ...next); moments.unshift(one); tell({ data: JSON.stringify(one) }); }, 15_000);
  }
}
export function picture(hero) {
  hero.classList.add("live");
  hero.insertAdjacentHTML("afterbegin", `<picture><source media="(max-width:820px)" srcset="img/tall.jpg"><img src="img/wide.jpg" alt="Solgrim the black and gold dragon and Skarn the beast of bone and blood, back to back under an eclipse"></picture>`);
}
