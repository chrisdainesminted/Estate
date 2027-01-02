/**
 * Makes a copy of the website to look at without the game: the same pages with made-up players and nothing that saves. It runs from any folder, and which page shows stands after the #.
 *
 *   node website/make/preview.mjs <tsps> <folder> [Discord invite]
 */
import { copyFileSync, cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { makeSetup } from "../../setup/make.mjs";

const [tsps, out, discord = ""] = process.argv.slice(2);
if (!out) { console.error("Usage: node website/make/preview.mjs <tsps> <folder> [Discord invite]"); process.exit(1); }
const require = createRequire(import.meta.url), ours = (name) => require(resolve(tsps, "server/plugins/imported", name)), here = (name) => fileURLToPath(new URL(name, import.meta.url));
const Boards = ours("website/Boards.Website.js"), Facts = ours("website/Facts.Website.js"), Progress = ours("relics/Progress.Relics.js");

const SKILLS = "Attack,Defence,Strength,Hitpoints,Ranged,Prayer,Magic,Cooking,Woodcutting,Fletching,Fishing,Firemaking,Crafting,Smithing,Mining,Herblore,Agility,Thieving,Slayer,Farming,Runecrafting,Construction,Hunter,Summoning,Dungeoneering".split(",");
const facts = Facts.make({ Skill: { values: () => SKILLS.map((name) => ({ getName: () => name })) } });
const NAMES = "Ashwick,Old Tarn,Mirefoot,Pell,Quillon,Bramble,Sunder,Wren Hollow,Kestrin,Dovemark,Fennel,Grix,Marrow,Lantern Jo,Tidewell,Ossian,Birch,Copperlid,Nettle,Vane,Harrow,Pip Stone,Rookery,Salt,Thimble,Umber,Wicker,Yarrow,Zeal Moss,Corvane,Flint Ada,Hob".split(",");
const MODES = ["none", "ironman", "none", "none", "hardcore", "none", "ultimate", "none", "group", "ironman", "none", "group-hardcore"], RATES = ["hard", "normal", "hard", "normal", "hard", "easy", "hard", "easy", "normal", "hard"], ICONS = ["prestige", "veteran", "bosses", "prestige", "veteran", "prestige"];
const RELICS = { 0: "double-haul", 1: "light-feet", 2: "slayer-lord", 3: "lucky-star", 4: "not-today", 5: "keen-eye", 6: "boss-hunter" };
let seed = 9;
const chance = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const XP = [0, 0];
for (let level = 1, sum = 0; level < 99; level++) { sum += Math.floor(level + 300 * 2 ** (level / 7)); XP.push(Math.floor(sum / 4)); }
/** Somebody who doesn't exist, as the game would save them. The first are the furthest. */
function madeUp(name, i) {
  const good = Math.max(0.15, 1 - i * 0.026), bosses = {};
  const levels = SKILLS.map(() => Math.min(99, Math.round(99 * (i < 2 ? 1 : Math.min(1, good + chance() * 0.12 - 0.05)))));
  for (const boss of [...facts.bosses].sort(() => chance() - 0.5).slice(0, Math.round(24 * good))) bosses[`boss name=${boss}`] = Math.ceil(chance() * chance() * 420 * good);
  const boss = Object.values(bosses).reduce((a, b) => a + b, 0) + (i === 2 ? 4000 : 0);
  const experience = levels.map((level) => (level >= 99 ? 13_034_431 + Math.floor(chance() * 2e7) : XP[level] + Math.floor(chance() * (XP[level + 1] - XP[level]))));
  return Boards.playerOf(name.toLowerCase(), { displayName: name, rights: { id: 0 }, skills: { level: levels, maxLevel: levels, experience }, attributes: {
    "modes2010:rate": RATES[i % 10], "ironman:mode": MODES[i % 12], "prestige2010:rank": i < 1 ? 3 : i < 4 ? 2 : i < 9 ? 1 : 0, "relics2010:chosen": RELICS, "icons2010:choice": ICONS[i % 6],
    "relics2010:progress": { counts: { boss, ...bosses }, done: Progress.ACHIEVEMENTS.slice(0, Math.round(330 * good)).map(({ key }) => key) }, "account-summary:play-time": 3.6e6 * Math.round(2600 * good * good),
  } });
}

const page = resolve(tsps, "server/data/website/page");
mkdirSync(out, { recursive: true });
for (const name of ["f", "img", "news.json", "rules.json"]) cpSync(join(page, name), join(out, name), { recursive: true });
copyFileSync(here("preview-world.js"), join(out, "world.js"));
copyFileSync(here("preview-play.js"), join(out, "play.js"));
const setup = (friend) => { const file = join(out, "DominionSetup.exe"), made = makeSetup(file, { friend }).toString("base64"); rmSync(file); return made; };
writeFileSync(join(out, "play-file.js"), `export const FILE = "${setup(false)}", FRIEND = "${setup(true)}";\n`);
writeFileSync(join(out, "data.json"), JSON.stringify({ facts, players: NAMES.map(madeUp), discord }));

/** Text of ours with some of it changed. What should change has to be there, or the pages have moved on. */
function changed(text, changes) {
  for (const [from, to] of changes) { if (!text.includes(from)) throw new Error(`Not on the page any more: ${from}`); text = text.replaceAll(from, to); }
  return text;
}
const read = (name) => readFileSync(join(page, name), "utf8");
// The lists are sorted by the same lines the server goes by.
const boards = readFileSync(resolve(tsps, "server/plugins/imported/website/Boards.Website.js"), "utf8"), line = (start) => boards.split("\n").find((one) => one.startsWith(start));
writeFileSync(join(out, "boards.js"), [line("const RAIDS"), line("const sum"), line("const raidOf"), boards.slice(boards.indexOf("/** How a list is sorted"), boards.indexOf("module.exports")), "export { board, ranks };", ""].join("\n"));

/** The owner's own download stands only here, never on the real pages. */
const PLAY = `<div class="box early play"><h2>Play on your PC</h2><p>Open this page on your Windows PC and download the setup. It puts the launcher on your desktop. The first start takes a while, because it gets the whole game.</p><button class="go big" data-play>Download the setup</button><p class="play-friend"><button data-play="friend">Download it for a friend</button></p><p class="play-line" role="status"></p></div>`;
const PLACE = [["location.pathname", "place.pathname"], ["location.search", "place.search"], ["location.hash", "place.hash"], ["history.replaceState(null, \"\", ", "place.replace("]];
writeFileSync(join(out, "guides.js"), `import { place } from "./world.js";\n${changed(read("guides.js"), [["location.hash", "place.hash"], ["history.replaceState(null, \"\", ", "place.replace("], ["navigator.clipboard.writeText(location.href)", "Promise.reject()"], ["Copy the address at the top of your browser.", "Sharing a plan works on the real website."]])}`);
writeFileSync(join(out, "split.js"), read("split.js"));
writeFileSync(join(out, "hero.js"), read("hero.js"));
writeFileSync(join(out, "site.js"), changed(read("site.js"), [
  ["import { split } from \"/split.js\";", "import { split } from \"./split.js\";\nimport { place, fetch, EventSource } from \"./world.js\";"],
  ["<section class=\"end\">", `<section class="end">${PLAY}</section><section class="end" style="padding-top:0">`],
  ["import(\"/guides.js\")", "import(\"./guides.js\")"], ["fetch(\"/news.json\")", "fetch(\"news.json\")"], ["fetch(\"/rules.json\")", "fetch(\"rules.json\")"], ["src=\"/img/", "src=\"img/"],
  ["href=\"/discord\" data-out", `href="${discord || "#"}" target="_blank" rel="noopener" data-out`], ["\"/hero.js\"", "\"./hero.js\""], ["=\"/img/bosses", "=\"img/bosses"], ["`/api/${what}`, location", "`/api/${what}`, place.home"],
  ["history.pushState(null, \"\", ", "place.push("], ["addEventListener(\"popstate\", ", "place.onBack("],
  ...PLACE,
]));
writeFileSync(join(out, "site.css"), changed(read("site.css"), [["url(/f/", "url(f/"]]) + "\n.go{border:0;cursor:pointer;font:600 inherit}.play-friend{margin:18px auto 0!important}.play-friend button{border:0;background:none;color:#ffc95a;font:inherit;text-decoration:underline;text-underline-offset:4px;cursor:pointer}.play-line{min-height:1.4em;margin:18px auto 0!important;font-size:18px!important}\n");
writeFileSync(join(out, "index.html"), changed(read("index.html"), [
  ["<title>DominionPS</title>", "<title>DominionPS website preview</title>\n<meta name=\"claude:search\" content=\"A preview of the website of DominionPS, a private fan game server, with made-up players. It has a leaderboard, player pages, news, guides with an upgrade wheel, and rules. Dark, split between gold for skilling and red for bossing by a glowing lava crack.\">"],
  ["\"/img/", "\"img/"], ["\"/f/", "\"f/"], ["\"/site.", "\"site."], ["href=\"/discord\" data-out", `href="${discord || "#"}" target="_blank" rel="noopener" data-out`],
  ["</div>\n</nav>", "<button class=\"go\" data-play>Download</button></div>\n</nav>"], ["</body>", "<script type=\"module\" src=\"play.js\"></script>\n</body>"],
  ["It isn't made or approved by Jagex.</span>", "It isn't made or approved by Jagex. This is a preview with made-up players.</span>"],
]));
console.log(`The preview is in ${out}`);
