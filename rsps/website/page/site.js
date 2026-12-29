/** The website: which page shows at which address, and how each is made from what the world answers. */
import { split } from "/split.js";
import { CHAPTERS, openStory } from "/story.js";

const page = document.getElementById("page"), note = document.getElementById("note"), calm = matchMedia("(prefers-reduced-motion:reduce)").matches, narrow = matchMedia("(max-width:820px)");
/** Text for a page: what is put in is always plain text, unless it's already one of ours. */
class Html extends String {}
const ESC = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
const show = (one) => (one instanceof Html ? one : Array.isArray(one) ? one.map(show).join("") : one === null || one === undefined || one === false ? "" : String(one).replace(/[&<>"']/g, (c) => ESC[c]));
const h = (parts, ...given) => new Html(parts.reduce((all, part, i) => all + part + (i < given.length ? show(given[i]) : ""), ""));
const n = (x) => Math.floor(x).toLocaleString("en-US");
const ask = async (what, query = {}) => {
  const url = new URL(`/api/${what}`, location);
  for (const [key, value] of Object.entries(query)) if (value !== "" && value !== undefined && value !== null) url.searchParams.set(key, value);
  const answer = await fetch(url);
  if (answer.status === 404) return null;
  if (!answer.ok) throw new Error(`${what}: ${answer.status}`);
  return answer.json();
};
let facts;
const factsNow = async () => (facts ??= await ask("facts"));
function say(text) { note.textContent = text; note.classList.add("on"); clearTimeout(say.done); say.done = setTimeout(() => note.classList.remove("on"), 4500); }

const MODES = { none: "Normal", ironman: "Ironman", hardcore: "Hardcore Ironman", ultimate: "Ultimate Ironman", group: "Group Ironman", "group-hardcore": "Hardcore Group" };
const speed = (rate, prestige = 0) => { const one = facts?.rates.find(({ id }) => id === rate); return one ? `${one.times[Math.min(prestige, 3)]}x` : ""; };
const icon = (name) => (name ? h`<img src="/img/icons/${name}.png" alt="">` : h`<span class="ic"></span>`);
const player = (one) => h`<a class="nm" href="/player/${encodeURIComponent(one.name)}">${icon(one.icon)}${one.name}</a>`;
function ago(at) {
  const minutes = Math.floor((Date.now() - at) / 60_000);
  if (minutes < 1) return "just now";
  const [count, unit] = minutes < 60 ? [minutes, "minute"] : minutes < 1440 ? [Math.floor(minutes / 60), "hour"] : [Math.floor(minutes / 1440), "day"];
  return `${count} ${unit}${count === 1 ? "" : "s"} ago`;
}
const list = (rows, wide) => h`<table class="row"><tbody>${rows.map((one) => h`<tr data-to="/player/${encodeURIComponent(one.name)}"><td>${one.rank}</td><td>${player(one)}</td>${wide && h`<td class="soft w">${MODES[one.mode]}</td><td class="soft">${speed(one.rate)}</td>`}<td class="num">${n(one.value)}</td></tr>`)}</tbody></table>`;

/** What is said on the way down from the bosses to the square at home. The texts are in the order of the chapters. */
const story = (online) => h`<header class="story"><div class="film"><div class="shade"></div>
<div class="say" data-say="both"><h1>Your legend starts here</h1><p>25 skills, three raids and a home above the clouds.</p><p class="now" id="online">${playing(online)}</p><i class="cue" aria-hidden="true"></i></div>
<div class="say g" data-say="solgrim"><h2>Solgrim</h2><p>The dragon on the fallen throne. He has golden fire, falling stars and an eclipse for you.</p></div>
<div class="say r" data-say="skarn"><h2>Skarn</h2><p>The chained beast under the Wilderness. His cave is never in the same place twice.</p></div>
<div class="say" data-say="fight"><h2>Two world bosses</h2><p>Coming in a future update. Everyone who does enough damage has the same chance at the loot.</p></div>
<div class="say" data-say="above"><h2>This is home</h2><p>Islands above the clouds, joined by a ring of bridges.</p></div>
<div class="say" data-say="square"><h2>All within a few steps</h2><p>Shops, training, the upgrading station and the king's temple.</p><a class="go big" href="/signup">Make your character</a></div>
<div class="dots" role="group" aria-label="Parts of the film">${CHAPTERS.map(({ name }) => h`<button><span>${name}</span></button>`)}</div></div></header>`;
const moment = (one, fresh) => h`<li class="${one.side === "boss" ? "r" : "g"}${fresh ? " new" : ""}"><p><b><a href="/player/${encodeURIComponent(one.name)}">${one.name}</a></b> ${one.text}</p><small>${ago(one.at)}</small></li>`;
const playing = (online) => (online ? h`<span class="dot"></span>${online} playing now` : "Click or tap a boss.");

async function home() {
  const [now, skill, boss] = await Promise.all([ask("now"), ask("board", { side: "skill" }), ask("board", { side: "boss" }), factsNow()]);
  const top = (board, none) => (board.rows.length ? h`${list(board.rows.slice(0, 5))}<a class="nm more" href="/leaderboard">See the leaderboard</a>` : h`<p class="none">${none}</p>`);
  return { title: "DominionPS", html: h`
${story(now.online)}
<div id="from"><div class="edge"></div><section class="two">
<div class="g"><h2>Skilling</h2><p>Train at home on the islands, at your own speed.</p><dl><dt>25 skills</dt><dd>With Dungeoneering and Summoning, at 150x, 50x or 15x.</dd><dt>Relaxed training</dt><dd>The eternal tree, flame and rift keep going until you stop.</dd><dt>The upgrading station</dt><dd>Spin the wheel to take your gear from I to V.</dd><dt>Your own store</dt><dd>Sell what you make. Everybody can search it.</dd></dl></div>
<div class="r"><h2>Bossing</h2><p>Fight alone or with friends, for the best gear in the game.</p><dl><dt>Three raids</dt><dd>And the Gauntlet, when you're feeling sure of yourself.</dd><dt>Daemonheim</dt><dd>Every floor, with 30 bosses behind its doors.</dd><dt>The Wilderness</dt><dd>Bosses where other players can attack you too.</dd><dt>World bosses</dt><dd>Solgrim and Skarn are coming in a future update.</dd></dl></div></section>
<section class="wheel-on" data-turn><div class="back"></div><svg viewBox="-100 -100 200 200" aria-hidden="true"><circle r="98" fill="#1a0e08"/><circle r="70" fill="none" stroke="#a5140f" stroke-width="44"/><path d="M0 -70A70 70 0 1 1 -66.6 -21.6" fill="none" stroke="#2f9e4a" stroke-width="44"/>${Array.from({ length: 12 }, (_, i) => h`<path d="M0 -48V-92" stroke="#0006" stroke-width="1.5" transform="rotate(${i * 30})"/>`)}<circle r="94" fill="none" stroke="#c9952f" stroke-width="7"/><circle r="47" fill="#120906" stroke="#c9952f" stroke-width="4"/></svg><div class="box"><h2>Green or red?</h2><p>The wheel at home decides if your upgrade works. Try it here first.</p><a class="go big" href="/guides#wheel">Spin the wheel</a></div></section>
<section class="two"><div class="g"><h2>Top skillers</h2>${top(skill, "Nobody yet. The first name here can be yours.")}</div><div class="r"><h2>Top bossers</h2>${top(boss, "No boss has fallen yet. Somebody has to go first.")}</div></section>
<section id="lately" ${now.moments.length ? "" : "hidden"}><div class="mid"><h2>Happening now</h2></div><ol class="time">${now.moments.slice(0, 10).map((one) => moment(one))}</ol></section>
<section class="end"><div class="box"><h2>Ready to play?</h2><a class="go big" href="/signup">Make your character</a></div></section></div>`,
  after() {
    openStory(page.querySelector(".story"));
    heard = {
      online: ({ online }) => { page.querySelector("#online").innerHTML = show(playing(online)); },
      moment: (one) => { const there = page.querySelector(".time"); page.querySelector("#lately").hidden = false; there.insertAdjacentHTML("afterbegin", moment(one, true)); while (there.children.length > 10) there.lastElementChild.remove(); split.draw(); },
    };
  } };
}

/** The leaderboard. What is chosen stands in the address, so a list can be sent to somebody. */
async function leaderboard(query) {
  await factsNow();
  const now = { skill: query.get("skill") ?? "", boss: query.get("boss") ?? "", mode: query.get("mode") ?? "", rate: query.get("rate") ?? "" };
  const pick = (id, label, first, options, value) => h`<select id="${id}" aria-label="${label}"><option value="">${first}</option>${options.map(([key, name]) => h`<option value="${key}"${key === value && new Html(" selected")}>${name}</option>`)}</select>`;
  const tab = (side, value, name) => h`<button data-side="${side}" data-by="${value}" aria-pressed="${now[side] === value}">${name}</button>`;
  const skills = facts.skills.map((one) => [one, one]), bosses = [...facts.raids, ...facts.bosses.filter((one) => !facts.raids.some((raid) => one.startsWith(raid)))].map((one) => [one, one]);
  const inList = (options, value) => options.some(([key]) => key === value);
  return { title: "Leaderboard", html: h`<div class="bar">${pick("mode", "Game mode", "Every game mode", Object.entries(MODES), now.mode)}${pick("rate", "XP speed", "Every XP speed", facts.rates.map(({ id, name, times }) => [id, `${name}, ${times[0]}x`]), now.rate)}
<div class="seek"><input id="seek" type="search" placeholder="Find a player" aria-label="Find a player" autocomplete="off" maxlength="12"><ul class="hits" hidden></ul></div></div>
<section class="two after2"><div class="g"><h1>Highest level</h1><div class="tabs">${tab("skill", "", "Overall")}<span class="${inList(skills, now.skill) ? "on" : ""}">${pick("skill", "One skill", "One skill", skills, now.skill)}</span>${tab("skill", "achievements", "Achievements")}</div><div id="skill-list"></div></div>
<div class="r"><h1>Most bosses</h1><div class="tabs">${tab("boss", "", "All bosses")}${tab("boss", "raids", "Raids")}${tab("boss", "world", "World bosses")}<span class="${inList(bosses, now.boss) ? "on" : ""}">${pick("boss", "One boss", "One boss", bosses, now.boss)}</span></div><div id="boss-list"></div></div></section>`,
  after() {
    const pages = { skill: 0, boss: 0 };
    async function fill(side, more) {
      const at = page.querySelector(`#${side}-list`), by = now[side], board = await ask("board", { side, by, mode: now.mode, rate: now.rate, page: pages[side] });
      if (by !== now[side] || !at.isConnected) return;
      const what = side === "boss" ? (by === "world" ? "Times in the best three" : "Kills") : by === "achievements" ? "Points" : "Level";
      if (!more) at.innerHTML = show(board.rows.length ? h`${list(board.rows, true)}` : h`<p class="none">Nobody yet. The first name here can be yours.</p>`);
      else at.querySelector("tbody").insertAdjacentHTML("beforeend", new DOMParser().parseFromString(show(list(board.rows, true)), "text/html").querySelector("tbody").innerHTML);
      at.querySelector(".more")?.remove();
      if (board.rows.length && !more) at.querySelector("table").insertAdjacentHTML("afterbegin", `<thead><tr><th scope="col">Rank<th scope="col">Player<th scope="col" class="w soft">Mode<th scope="col">Speed<th scope="col" class="num">${what}</tr></thead>`);
      if ((board.page + 1) * board.size < board.all) { at.insertAdjacentHTML("beforeend", `<button class="more">Show more</button>`); at.querySelector(".more").onclick = () => { pages[side]++; fill(side, true); }; }
      split.draw();
    }
    function set(change) {
      Object.assign(now, change);
      pages.skill = pages.boss = 0;
      const to = new URLSearchParams(Object.entries(now).filter(([, value]) => value));
      history.replaceState(null, "", `/leaderboard${to.size ? `?${to}` : ""}`);
      for (const button of page.querySelectorAll("[data-side]")) button.setAttribute("aria-pressed", now[button.dataset.side] === button.dataset.by);
      for (const [side, options] of [["skill", skills], ["boss", bosses]]) { const one = page.querySelector(`#${side}`), on = inList(options, now[side]); if (!on) one.value = ""; one.parentElement.className = on ? "on" : ""; }
      for (const side of ["skill", "boss"]) if (side in change || "mode" in change || "rate" in change) fill(side);
    }
    for (const button of page.querySelectorAll("[data-side]")) button.onclick = () => set({ [button.dataset.side]: button.dataset.by });
    for (const id of ["skill", "boss", "mode", "rate"]) page.querySelector(`#${id}`).onchange = ({ target }) => set({ [id]: target.value });
    fill("skill"); fill("boss");
    seek(page.querySelector(".seek"), (name) => go(`/player/${encodeURIComponent(name)}`));
  } };
}
/** A field that finds players as you type. */
function seek(box, chosen) {
  const field = box.querySelector("input"), hits = box.querySelector(".hits");
  let turn = 0, at = -1;
  const mark = () => [...hits.children].forEach((one, i) => one.classList.toggle("on", i === at));
  field.oninput = async () => {
    const mine = ++turn, found = field.value.trim() ? await ask("find", { q: field.value }) : [];
    if (mine !== turn) return;
    at = -1;
    hits.innerHTML = show(found.length ? found.map((one) => h`<li><a href="/player/${encodeURIComponent(one.name)}" data-name="${one.name}">${icon(one.icon)}${one.name}</a></li>`) : field.value.trim() ? h`<li><a>No player has that name.</a></li>` : "");
    hits.hidden = !field.value.trim();
  };
  field.onkeydown = (event) => {
    const names = [...hits.querySelectorAll("[data-name]")];
    if (event.key === "ArrowDown" || event.key === "ArrowUp") { event.preventDefault(); at = (at + (event.key === "ArrowDown" ? 1 : names.length - (at < 0 ? 0 : 1))) % (names.length || 1); mark(); }
    else if (event.key === "Enter" && names.length) { event.preventDefault(); chosen(names[Math.max(0, at)].dataset.name); }
    else if (event.key === "Escape") hits.hidden = true;
  };
  hits.onclick = (event) => { const one = event.target.closest("[data-name]"); if (one) { event.preventDefault(); event.stopPropagation(); chosen(one.dataset.name); } };
  field.onblur = () => setTimeout(() => { hits.hidden = true; }, 200);
}

const XP = [0, 0]; for (let level = 1, sum = 0; level < 99; level++) { sum += Math.floor(level + 300 * 2 ** (level / 7)); XP.push(Math.floor(sum / 4)); }
const far = (level, xp) => (level >= 99 ? 100 : Math.max(0, Math.min(100, 100 * (xp - XP[level]) / (XP[level + 1] - XP[level]))));
const PLACE = (rank) => (rank ? `Rank ${n(rank)}` : "");
async function profile(query, name) {
  const [one] = await Promise.all([ask("player", { name }), factsNow()]);
  if (!one) return lost("No player has that name.", "Look for somebody else on the leaderboard.", "/leaderboard", "Open the leaderboard");
  const other = query.get("with") ? await ask("player", { name: query.get("with") }) : null;
  const relics = facts.relics.flatMap(({ relics: some }, i) => some.filter(({ key }) => key === one.relics[i])), bosses = Object.entries(one.bosses).sort((a, b) => b[1] - a[1]);
  const about = (who) => h`<div class="who">${who.icon && h`<img src="/img/icons/${who.icon}.png" alt="">`}<h1>${who.name}</h1></div>`;
  const is = (who) => h`<p class="is">${MODES[who.mode]}, ${speed(who.rate, who.prestige)} XP${who.prestige ? h`, prestige ${who.prestige}` : ""}${who.online ? h`<br><span class="dot"></span>Playing now` : ""}</p>`;
  const field = h`<div class="seek"><input type="search" placeholder="Compare with a player" aria-label="Compare with a player" autocomplete="off" maxlength="12"><ul class="hits" hidden></ul></div>`;
  const after = () => seek(page.querySelector(".seek"), (against) => go(`/player/${encodeURIComponent(one.name)}?with=${encodeURIComponent(against)}`));
  if (other) {
    const line = (what, a, b) => h`<tr><td class="num ${a > b && "a"}">${n(a)}</td><td>${what}</td><td class="num ${b > a && "b"}">${n(b)}</td></tr>`;
    const theirs = [...new Set([...Object.keys(one.bosses), ...Object.keys(other.bosses)])].sort((a, b) => (other.bosses[b] ?? 0) + (one.bosses[b] ?? 0) - (other.bosses[a] ?? 0) - (one.bosses[a] ?? 0)).slice(0, 15);
    return { title: `${one.name} and ${other.name}`, html: h`<section class="two top"><div class="g">${about(one)}${is(one)}</div><div class="r">${about(other)}${is(other)}</div></section>
<section class="vs"><table><tbody>${line("Total level", one.total, other.total)}${line("Total XP", one.allXp, other.allXp)}${line("Bosses", one.kills, other.kills)}${line("Achievement points", one.points, other.points)}${line("Hours played", one.hours, other.hours)}${facts.skills.map((skill, i) => line(skill, one.levels[i], other.levels[i]))}${theirs.map((boss) => line(boss, one.bosses[boss] ?? 0, other.bosses[boss] ?? 0))}</tbody></table><br>${field}</section>`, after };
  }
  return { title: one.name, html: h`<section class="two top"><div class="g">${about(one)}${is(one)}</div><div class="aside">${field}</div></section>
<section class="two after"><div class="g"><h2>Skills</h2><p class="sum">Total level ${n(one.total)}<small>${PLACE(one.ranks.total)}</small></p><div class="sk">${facts.skills.map((skill, i) => h`<div title="${n(one.xp[i])} XP" style="--far:${far(one.levels[i], one.xp[i]).toFixed(1)}%"><span>${skill}</span><span class="num${one.levels[i] >= 99 ? " full" : ""}">${one.levels[i]}</span></div>`)}</div>
<div class="part"><h2>Relics</h2>${relics.length ? h`<ul class="has">${relics.map((relic) => h`<li><b>${relic.name}</b><span class="soft">${relic.does}</span></li>`)}</ul>` : h`<p class="none">None yet. The first one opens at ${facts.relics[0].points} achievement points.</p>`}</div></div>
<div class="r"><h2>Bosses</h2><p class="sum">${n(one.kills)} killed<small>${PLACE(one.ranks.kills)}</small></p>${bosses.length ? h`<ul class="has">${bosses.slice(0, 14).map(([boss, times]) => h`<li><span>${boss}</span><b class="num">${n(times)}</b></li>`)}</ul>` : h`<p class="none">No boss has fallen to ${one.name} yet.</p>`}
<div class="part"><h2>Achievements</h2><p class="sum">${n(one.achievements)} of ${facts.achievements.all}<small>${n(one.points)} points${one.ranks.points ? `, rank ${n(one.ranks.points)}` : ""}</small></p></div>
<div class="part"><h2>Played for</h2><p class="sum">${n(one.hours)} hour${one.hours === 1 ? "" : "s"}</p></div></div></section>`, after };
}

/** Signing up makes a real account in the game. */
async function signup(query) {
  await factsNow();
  const choice = (name, one, on, inside) => h`<label><input type="radio" name="${name}" value="${one.id}"${on && new Html(" checked")}>${inside}</label>`;
  const field = (name, label, type, more, hint) => h`<label class="f" id="f-${name}">${label}<input name="${name}" type="${type}" ${new Html(more)} aria-describedby="h-${name}"><small id="h-${name}">${hint}</small></label>`;
  return { title: "Sign up", html: h`<form novalidate><section class="two top" style="padding-top:130px"><div class="g"><h1>Who are you?</h1>
${field("name", "Character name", "text", `maxlength="12" autocomplete="username" autocapitalize="words" spellcheck="false"`, "Up to 12 letters and numbers.")}${field("password", "Password", "password", `maxlength="64" autocomplete="new-password"`, "At least 6 characters. Don't use one you have elsewhere.")}${field("again", "Password again", "password", `maxlength="64" autocomplete="new-password"`, "")}${field("code", "Invite code", "text", `maxlength="12" autocomplete="off" spellcheck="false" autocapitalize="characters"`, "From whoever runs the server.")}
<fieldset><legend>XP speed</legend><div class="sp">${facts.rates.map((one) => choice("rate", one, one.id === "normal", h`<b>${one.times[0]}x</b><span>${one.name}</span>`))}</div></fieldset><p class="err" id="rate-line" style="color:var(--ash)"></p></div>
<div class="r"><h1>How brave?</h1><fieldset class="md"><legend class="skip">Game mode</legend>${facts.modes.map((one, i) => choice("mode", one, !i, h`<b>${one.name}</b><span>${one.line}</span>`))}</fieldset><p class="err" id="mode-line" style="color:var(--ash)"></p></div></section>
<div class="send"><p class="err" id="wrong" role="alert"></p><button class="go big">Make your character</button></div></form>`,
  after() {
    const form = page.querySelector("form"), value = (name) => form.elements[name].value, hints = Object.fromEntries(["name", "password", "again", "code"].map((name) => [name, page.querySelector(`#h-${name}`).textContent]));
    const mark = (name, kind, text) => { const box = page.querySelector(`#f-${name}`); if (!box) return void (page.querySelector("#wrong").textContent = text ?? ""); box.classList.toggle("bad", kind === "bad"); box.classList.toggle("good", kind === "good"); box.querySelector("small").textContent = text ?? hints[name]; form.elements[name].setAttribute("aria-invalid", kind === "bad"); };
    const lines = () => { page.querySelector("#rate-line").textContent = facts.rates.find(({ id }) => id === value("rate")).line; page.querySelector("#mode-line").textContent = facts.modes.find(({ id }) => id === value("mode")).more; };
    form.elements.code.value = query.get("code") ?? "";
    lines();
    form.onchange = lines;
    let wait;
    form.elements.name.oninput = () => { clearTimeout(wait); mark("name"); const name = value("name").trim(); if (name) wait = setTimeout(async () => { const { no } = await ask("free", { name }); if (value("name").trim() === name) mark("name", no ? "bad" : no === null ? "good" : "", no ?? `${name} is free.`); }, 350); };
    for (const name of ["password", "again", "code"]) form.elements[name].oninput = () => mark(name);
    form.onsubmit = async (event) => {
      event.preventDefault();
      const button = form.querySelector("button");
      button.disabled = true; button.textContent = "Making your character"; mark("wrong");
      let said;
      try { said = await (await fetch("/api/signup", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(Object.fromEntries(new FormData(form))) })).json(); } catch { said = { error: "The world can't be reached. Is it running?" }; }
      button.disabled = false; button.textContent = "Make your character";
      if (said.error) { mark(said.field ?? "wrong", "bad", said.error); form.elements[said.field]?.focus?.(); return; }
      const { game } = await ask("now"), rate = facts.rates.find(({ id }) => id === value("rate"));
      page.innerHTML = show(h`<div class="plain"><h1>${said.name} is ready</h1><p>${MODES[value("mode")]}, ${rate.times[0]}x XP. Log in with your name and password, and choose how you look.</p><a class="go big" href="${`${location.protocol}//${location.hostname}:${game}/`}" data-out>Open the game</a></div>`);
      page.focus(); scrollTo(0, 0); split.draw();
    };
  } };
}

/** News: the update posts, newest first. Text of ours has **bold** and numbered lines. */
const bold = (text) => new Html(show(text).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>"));
const prose = (text) => text.split(/\n\n/).map((part) => { const lines = part.split("\n"); return lines.map((line) => { const [, number, rest] = line.match(/^(\d+)\. (.*)$/) ?? []; return number ? h`<ol start="${number}"><li>${bold(rest)}</li></ol>` : /^\*\*[^*]+\*\*$/.test(line) && lines.length > 1 ? h`<h3>${line.slice(2, -2)}</h3>` : h`<p>${bold(line)}</p>`; }); });
async function news() {
  const posts = await (await fetch("/news.json")).json(), some = (title, lines) => lines && h`<h3>${title}</h3><ul>${lines.map((line) => h`<li>${line}</li>`)}</ul>`;
  const post = (one) => h`<article class="post" id="${one.id}">${one.picture && h`<img src="/img/${one.picture}.jpg" alt="" loading="lazy">`}<h2>${one.title}</h2><p class="kind">${one.kind}</p>${one.text && prose(one.text)}${some("New", one.new)}${some("Changed", one.changed)}${some("Fixed", one.fixed)}</article>`;
  // On a phone they stay in order, one under the other.
  if (narrow.matches) return { title: "News", html: h`<section class="two top">${posts.map((one, i) => h`<div class="${i % 2 ? "r" : "g"}">${post(one)}</div>`)}</section>` };
  return { title: "News", html: h`<section class="two top"><div class="g">${posts.filter((_, i) => i % 2 === 0).map(post)}</div><div class="r">${posts.filter((_, i) => i % 2).map(post)}</div></section>` };
}
async function rules() {
  const { text } = await (await fetch("/rules.json")).json(), parts = text.split(/\n\n(?=\*\*)/), side = (part) => h`<article class="post">${prose(part).map((one) => one)}</article>`;
  const named = (part) => { const [first, ...rest] = part.split("\n"); return h`<article class="post"><h2>${first.replace(/\*\*/g, "")}</h2>${prose(rest.join("\n"))}</article>`; };
  return { title: "Rules", html: h`<section class="two top"><div class="g">${named(parts[0])}</div><div class="r">${named(parts[1])}${parts.slice(2).map(named)}</div></section>` };
}
/** What comes into view opens out from the crack, once. The wheel turns as far as the page is scrolled. */
const watch = new IntersectionObserver((some) => { for (const { target, isIntersecting } of some) if (isIntersecting) { target.classList.add("in"); watch.unobserve(target); } }, { rootMargin: "0px 0px -14% 0px" });
function wake() {
  watch.disconnect();
  if (calm) return;
  for (const one of page.querySelectorAll(".two:not(.top)>*,.wheel-on .box,.end .box,.time li")) { if (one.getBoundingClientRect().top > innerHeight * 0.9) { one.classList.add("shut"); watch.observe(one); } }
}
let turning = 0, last = 0;
const nav = document.querySelector("nav");
function scrolled() {
  turning = 0;
  for (const one of page.querySelectorAll("[data-turn]")) { const { top, height } = one.getBoundingClientRect(); if (top < innerHeight && top > -height) one.style.setProperty("--turn", ((innerHeight - top) / (innerHeight + height)).toFixed(4)); }
  // The menu makes room on the way down and is back at the first move up.
  if (Math.abs(scrollY - last) > 6) { nav.classList.toggle("away", scrollY > last && scrollY > 120); last = scrollY; }
  nav.classList.toggle("over", scrollY > 40);
}
addEventListener("scroll", () => { turning ||= requestAnimationFrame(scrolled); }, { passive: true });
nav.addEventListener("focusin", () => nav.classList.remove("away"));
const lost = (title, text, to, button) => ({ title, status: 404, html: h`<div class="plain"><div class="box"><h1>${title}</h1><p>${text}</p><a class="go" href="${to}">${button}</a></div></div>` });

const ROUTES = [
  [/^\/$/, home], [/^\/leaderboard$/, leaderboard], [/^\/player\/([^/]+)$/, profile], [/^\/signup$/, signup], [/^\/news$/, news], [/^\/rules$/, rules],
  [/^\/guides$/, async () => (await import("/guides.js")).guides({ h, n, show, facts: await factsNow(), page, say, XP })],
];
let turn = 0, heard = {};
async function open({ keep = false } = {}) {
  const mine = ++turn, at = decodeURIComponent(location.pathname), query = new URLSearchParams(location.search), [match, make] = ROUTES.map(([like, one]) => [at.match(like), one]).find(([found]) => found) ?? [];
  let made;
  try { made = match ? await make(query, match[1]) : lost("There's nothing here", "The page you want isn't on this server.", "/", "Go home"); }
  catch (error) { console.error(error); made = lost("The world can't be reached", "It may be starting up. Try again in a moment.", at, "Try again"); }
  if (mine !== turn) return;
  heard = {};
  const put = () => {
    page.innerHTML = show(made.html);
    document.title = made.title === "DominionPS" ? "DominionPS" : `${made.title} | DominionPS`;
    for (const link of document.querySelectorAll("nav .links a")) link.toggleAttribute("aria-current", link.pathname === location.pathname);
    made.after?.();
    split.draw();
    wake(); nav.classList.remove("away"); last = 0; scrolled();
    const spot = location.hash.length > 1 && !location.hash.includes("=") ? document.getElementById(location.hash.slice(1)) : null;
    if (spot) spot.scrollIntoView(); else if (!keep) scrollTo(0, 0);
  };
  if (document.startViewTransition && !calm && page.dataset.on) await document.startViewTransition(put).updateCallbackDone; else put();
  page.dataset.on = "1";
}
function go(to) { history.pushState(null, "", to); open().then(() => page.focus({ preventScroll: true })); }
addEventListener("click", (event) => {
  if (event.defaultPrevented || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  const link = event.target.closest("a[href]"), row = event.target.closest("tr[data-to]");
  if (link) {
    if (link.origin !== location.origin || link.hasAttribute("data-out") || (link.pathname === location.pathname && link.hash && link.search === location.search)) return;
    event.preventDefault();
    go(link.href);
  } else if (row) go(row.dataset.to);
});
addEventListener("popstate", () => open({ keep: true }));
narrow.addEventListener("change", () => { if (location.pathname === "/news") open({ keep: true }); });
if (new URLSearchParams(location.search).get("discord") === "soon") { history.replaceState(null, "", "/"); say("The Discord link is coming soon."); }
const live = new EventSource("/api/live");
for (const name of ["moment", "online"]) live.addEventListener(name, ({ data }) => heard[name]?.(JSON.parse(data)));
open();
