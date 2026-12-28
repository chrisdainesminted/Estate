/** The windows of a dungeon party: who and where to, the map, and what a floor was worth. */
const Common = require("./Common.Dungeoneering");
const Record = require("./Record.Dungeoneering");
const Things = require("./Things.Dungeoneering");
const { Panel, thousands, GOLD, DIM, INK } = require("./Panels.Dungeoneering");
const party = () => require("./Party.Dungeoneering");

const PARTY = 30110, MAP = 30111, RESULTS = 30112;
const SIZE_NAMES = { small: "Small", medium: "Medium", large: "Large" };
let windows = null;

// ---- the party ----

function change(what, by) {
  return (player) => {
    const now = party().partyOf(player);
    if (!now) return;
    const at = what === "difficulty" ? party().difficultyOf(now) : now[what];
    party().choose(player, { [what]: Math.min({ floor: Record.FLOORS, complexity: 6, difficulty: 5 }[what], Math.max(1, at + by)) });
  };
}
const buildParty = (panel) => {
  panel.text([18, 34, 220, 18], "Party", { fontId: 496, textColor: GOLD });
  const members = Array.from({ length: 5 }, (_, i) => {
    panel.plate([18, 56 + i * 30, 220, 26]);
    return [panel.text([26, 56 + i * 30, 120, 26]), panel.text([146, 56 + i * 30, 86, 26], "", { textColor: DIM, xTextAlignment: 2, fontId: 494 })];
  });
  const hint = panel.text([18, 208, 220, 44], "", { textColor: DIM, fontId: 494, yTextAlignment: 0, lineHeight: 14 });
  const line = (y, title, what, less, more) => {
    panel.plate([254, y, 222, 31]);
    panel.text([264, y, 90, 31], title);
    panel.button([344, y + 5, 24, 21], "-", change(what, -1), less);
    panel.button([444, y + 5, 24, 21], "+", change(what, 1), more);
    return panel.text([368, y, 76, 31], "", { xTextAlignment: 1 });
  };
  const floor = line(48, "Floor", "floor", "Shallower", "Deeper"), complexity = line(83, "Complexity", "complexity", "Simpler", "Harder"), difficulty = line(118, "Difficulty", "difficulty", "Easier", "Harder");
  panel.plate([254, 153, 222, 31]);
  const sizes = Object.fromEntries(Object.keys(SIZE_NAMES).map((size, i) => [size, panel.button([260 + i * 71, 158, 68, 21], SIZE_NAMES[size], (player) => party().choose(player, { size }))]));
  const theme = panel.text([254, 188, 222, 16], "", { textColor: GOLD, xTextAlignment: 1 });
  const about = panel.text([254, 205, 222, 50], "", { textColor: DIM, fontId: 494, xTextAlignment: 1, yTextAlignment: 0 });
  const start = panel.button([254, 262, 222, 34], "Enter the dungeon", (player) => party().start(player));
  panel.button([18, 262, 106, 34], "Leave party", (player) => { party().leave(player); }, "Leave");
  panel.button([132, 262, 106, 34], "Reset progress", askToReset, "Reset");
  return { members, hint, floor, complexity, difficulty, sizes, theme, about, start };
};
const COMPLEXITY = ["", "Only fighting; armour is handed out", "Adds fishing, cooking, woodcutting and more", "Adds mining, smithing and runecrafting", "Adds crafting, hunting and tougher doors", "Adds farming, herblore and summoning", "Every skill, skill doors and challenge rooms"];

function drawParty(player) {
  const { Party: panel } = windows, now = party().partyOf(player), { members, hint, floor, complexity, difficulty, sizes, theme, about } = panel.parts;
  if (!now) return panel.close(player);
  members.forEach(([name, level], i) => {
    const one = now.members[i];
    panel.say(player, name, one ? `${i ? "" : `<col=${INK.gold}>`}${one.getUsername()}` : `<col=${INK.faint}>Empty`).say(player, level, one ? `Level ${Record.level(one)}` : "");
  });
  const record = Record.recordOf(player);
  panel.say(player, hint, `Right-click a player here to invite them.<br>Floors done: ${record.done.length}   Last run: ${record.previous}<br>Tokens: ${thousands(record.tokens)}`);
  panel.say(player, floor, `${now.floor} / ${party().deepest(now)}`).say(player, complexity, now.complexity).say(player, difficulty, `${party().difficultyOf(now)} / ${now.members.length}`);
  for (const [size, id] of Object.entries(sizes)) panel.say(player, id, size === now.size ? `<col=${INK.gold}>${SIZE_NAMES[size]}` : SIZE_NAMES[size]);
  panel.say(player, theme, `${party().themeName(now.floor)} floor${record.done.includes(now.floor) ? ` <col=${INK.green}>(done)` : ""}`).say(player, about, COMPLEXITY[now.complexity]);
}
function openParty(player) {
  if (require("./Floor.Dungeoneering").floorOf(player)) return openMap(player);
  if (!party().partyOf(player)) party().create(player);
  windows.Party.open(player);
  drawParty(player);
}
function askToReset(player) {
  const record = Record.recordOf(player);
  player.getPacketSender().sendInterfaceRemoval();
  const shut = () => player.getPacketSender().sendInterfaceRemoval();
  if (!record.done.length) return Common.message(player, "You have no floors to reset yet.");
  Common.api.sendMultiChatboxPrompt(player, `Reset your ${record.done.length} finished floors? Floors are worth most once each.`, "Yes, reset them", () => {
    record.previous = record.done.length;
    record.done = [];
    shut();
    Common.message(player, "Your floors are reset. Your last run now counts towards what each floor is worth.");
  }, "No", shut);
}

// ---- the map ----

const CELL = 30, ACROSS = 8;
const LEFT = Math.round((494 - ACROSS * CELL) / 2) - 70, TOP = 46;
const ROOMS = { base: 0x4f7f4a, boss: 0x8c2f28, plain: 0x5a6875, unseen: 0x2a323a };
const buildMap = (panel) => {
  panel.well([LEFT - 6, TOP - 6, ACROSS * CELL + 12, ACROSS * CELL + 12]);
  // One of each colour per square: which one shows says what's there.
  const cells = Array.from({ length: ACROSS * ACROSS }, (_, i) => {
    const x = LEFT + (i % ACROSS) * CELL, y = TOP + (ACROSS - 1 - Math.floor(i / ACROSS)) * CELL;
    const east = panel.box([x + CELL - 5, y + 11, 10, 8], { color: ROOMS.plain, opacity: 0, hidden: true, isHidden: true });
    const north = panel.box([x + 11, y - 5, 8, 10], { color: ROOMS.plain, opacity: 0, hidden: true, isHidden: true });
    const kinds = Object.fromEntries(Object.entries(ROOMS).map(([kind, color]) => [kind, panel.box([x + 3, y + 3, CELL - 6, CELL - 6], { color, opacity: 0, hidden: true, isHidden: true })]));
    return { east, north, kinds, mark: panel.text([x, y, CELL, CELL], "", { xTextAlignment: 1 }) };
  });
  const info = panel.text([LEFT + ACROSS * CELL + 18, TOP, 190, 100], "", { yTextAlignment: 0, lineHeight: 18 });
  panel.text([LEFT + ACROSS * CELL + 18, TOP + 104, 190, 60], `<col=${INK.green}>Green</col>: start<br><col=${INK.red}>Red</col>: boss<br>?: a door you haven't opened<br>1-5: players`, { yTextAlignment: 0, lineHeight: 14, textColor: DIM, fontId: 494 });
  const keys = panel.text([LEFT + ACROSS * CELL + 18, TOP + 168, 190, 74], "", { yTextAlignment: 0, textColor: GOLD, fontId: 494 });
  return { cells, info, keys };
};
const clock = (ticks) => { const s = Math.floor(ticks * 0.6); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };
/** What a party has seen of a floor: rooms, and the doors between them. */
function seen(floor) {
  const cells = new Map(), key = (room) => room.y * ACROSS + room.x;
  const link = (a, b) => {
    const [west, east] = a.x < b.x ? [a, b] : [b, a], [south, north] = a.y < b.y ? [a, b] : [b, a];
    if (a.y === b.y) (cells.get(key(west)).east = true); else cells.get(key(south)).north = true;
  };
  for (const room of floor.opened) cells.set(key(room), { kind: room.boss ? "boss" : room === floor.plan.base ? "base" : "plain", mark: "" });
  for (const room of floor.opened) for (const { to } of room.doors) {
    if (!floor.opened.has(to)) cells.set(key(to), { ...cells.get(key(to)), kind: "unseen", mark: "?" });
  }
  for (const room of floor.opened) for (const { to } of room.doors) link(room, to);
  return cells;
}
function drawMap(player) {
  const floor = require("./Floor.Dungeoneering").floorOf(player), { Map: panel } = windows;
  if (!floor) return panel.close(player);
  const { cells, info, keys } = panel.parts, known = seen(floor);
  const marks = new Map();
  floor.party.members.forEach((one, i) => { const room = floor.roomOf(one); if (room) { const at = room.y * ACROSS + room.x; marks.set(at, `${marks.get(at) ?? ""}${i + 1}`); } });
  cells.forEach(({ east, north, kinds, mark }, i) => {
    const here = known.get(i);
    panel.show(player, east, !!here?.east).show(player, north, !!here?.north);
    for (const [kind, id] of Object.entries(kinds)) panel.show(player, id, here?.kind === kind);
    panel.say(player, mark, marks.get(i) ? `<col=ffffff>${marks.get(i)}` : here?.mark ?? "");
  });
  const { plan } = floor;
  panel.say(player, info, `<col=${INK.gold}>Floor ${plan.floor}</col> (${party().themeName(plan.floor)})<br>${SIZE_NAMES[plan.size]}, complexity ${plan.complexity}<br>Rooms opened: ${floor.opened.size}<br>Deaths: ${floor.deaths.get(player) ?? 0}<br>Time: ${clock(floor.ticks)}`);
  panel.say(player, keys, floor.keys.size ? `Keys:<br>${[...floor.keys].map(Things.keyName).join("<br>")}` : "");
}
function openMap(player) { windows.Map.open(player); drawMap(player); }

// ---- the end of a floor ----

const LINES = [
  ["Floor experience", (r) => thousands(r.worth)], ["Prestige experience", (r) => (r.again ? "0 (floor done before)" : thousands(r.prestige))], ["Average", (r) => thousands((r.worth + r.prestige) / 2)],
  ["Dungeon size", (r) => share(r.part.size)], ["Difficulty", (r) => share(r.part.team)], ["Bonus rooms", (r) => share(r.part.rooms)], ["Guardians", (r) => share(r.part.monsters)],
  ["Complexity", (r) => share(r.part.complexity)], ["Deaths", (r) => share(r.part.deaths)],
];
const share = (n) => `${n > 0 ? "+" : ""}${Math.round(n * 100)}%`;
const buildResults = (panel) => {
  const head = panel.text([18, 34, 458, 20], "", { fontId: 496, textColor: GOLD, xTextAlignment: 1 });
  const lines = LINES.map(([title], i) => {
    panel.plate([18, 58 + i * 21, 270, 19], {}, undefined, { cut: false });
    panel.text([26, 58 + i * 21, 150, 19], title, { textColor: DIM, fontId: 494 });
    return panel.text([160, 58 + i * 21, 120, 19], "", { xTextAlignment: 2, fontId: 494 });
  });
  panel.plate([302, 58, 174, 187]);
  const right = panel.text([310, 66, 158, 170], "", { xTextAlignment: 1, yTextAlignment: 0, lineHeight: 15 });
  panel.button([18, 262, 222, 34], "Next floor", (player) => openParty(player), "Go on");
  panel.button([254, 262, 222, 34], "Done", (player) => panel.close(player), "Close");
  return { head, lines, right };
};
function results(result) {
  const { player } = result, { Results: panel } = windows, { head, lines, right } = panel.parts;
  if (!player.isRegistered?.()) return;
  panel.open(player);
  panel.say(player, head, `Floor ${result.floor} finished in ${clock(result.ticks)}`);
  LINES.forEach(([, value], i) => panel.say(player, lines[i], value(result)));
  panel.say(player, right, `<col=${INK.gold}>Experience</col><br>${thousands(result.gained)}<br><br><col=${INK.gold}>Tokens</col><br>${thousands(result.tokens)}<br><br>${result.titles.map((title) => `<col=${INK.gold}>${title}</col>`).join("<br>")}`);
}

const isMember = (now) => (player) => windows.Party.isOpen(player) && party().partyOf(player) === now;
function attach(api) {
  windows = { Party: new Panel(PARTY, "Dungeon Party", buildParty, "brown"), Map: new Panel(MAP, "Dungeon Map", buildMap, "brown"), Results: new Panel(RESULTS, "Dungeon Complete", buildResults, "royal") };
  for (const panel of Object.values(windows)) panel.register(api);
}

module.exports = {
  attach, openParty, openMap, results, seen,
  partyChanged(now) { now.members.filter(isMember(now)).forEach(drawParty); },
  closeFor(player) { windows.Party.close(player); },
  /** The map keeps up with the doors as long as it's open. */
  floorStarted(floor) { floor.onChange = () => { for (const player of floor.players) if (windows.Map.isOpen(player)) drawMap(player); }; },
  leftFloor(player) { windows.Map.close(player); },
};
