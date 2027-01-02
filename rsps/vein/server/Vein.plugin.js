/**
 * The Gilded Vein: every two hours gold breaks out of the ground at one of eight mines. Everybody who comes mines it,
 * smelts it and carves it together, and each is paid for the work they did. It is all kept in one file.
 */
const fs = require("fs");
const path = require("path");
const Rules = require("./Rules.Vein");
const Board = require("./Board.Vein");
const { everyTick } = require("../dungeoneering/Common.Dungeoneering");

const fileOf = () => process.env.VEIN2010_FILE || path.join(process.cwd(), "data/saves/gilded-vein.json");
/** From how many tiles away the bar is seen. How often what still waits for somebody is tried again. */
const SEEN = 24, RETRY = 25;
const GOLD = "a87800", BRONZE_SWING = 625, SMELTS = 899, CARVES = 888, CHISEL = 2586;

let api, core, state, now, random, standing = null, ticks = 0, dirty = false;
/** player -> what they are doing: { job, x, y, z, wait, made, idle }. */
const jobs = new Map();
const told = new WeakSet();

function save() {
  dirty = false;
  fs.mkdirSync(path.dirname(fileOf()), { recursive: true });
  fs.writeFileSync(`${fileOf()}.new`, JSON.stringify(state));
  fs.renameSync(`${fileOf()}.new`, fileOf());
}
const isReal = (player) => Boolean(player?.isRegistered?.()) && !player.isPlayerBot?.();
const players = () => [...core.World.getPlayers()].filter(isReal);
const everybody = (text) => { for (const player of players()) player.getPacketSender().sendTypedMessage(core.ChatType.BROADCAST, text); };
const site = () => Rules.SITES[state.vein.site];
/** Whether somebody is at the vein that is open. */
function near(player, far = SEEN) {
  if (!state.vein) return false;
  const at = player.getLocation(), [x, y] = site().vein;
  return at.getZ() === 0 && Math.abs(at.getX() - x) <= far && Math.abs(at.getY() - y) <= far;
}
const hint = () => `Gold has broken out of the ground ${site().hint}.`;
const news = () => `<col=${GOLD}>The Gilded Vein!</col> ${hint()} Mine it, smelt it and carve it together.`;

/** Puts up the rocks, the furnace and the table. Whoever stands where one comes up is moved aside. */
function raise() {
  const { GameObject, ObjectManager, Location } = core, things = Rules.things(site()), [sx, sy] = site().step;
  for (const player of players()) {
    const at = player.getLocation();
    if (at.getZ() === 0 && things.some(({ x, y, size }) => at.getX() >= x && at.getX() < x + size && at.getY() >= y && at.getY() < y + size)) player.moveTo(new Location(sx, sy, 0));
  }
  standing = things.map((thing) => ({ ...thing, object: new GameObject(thing.id, new Location(thing.x, thing.y, 0), 10, 0, null) }));
  for (const { object } of standing) ObjectManager.register(object, true);
}
function clear() {
  for (const { object } of standing) core.ObjectManager.deregister(object, true);
  standing = null;
  for (const player of [...jobs.keys()]) stop(player);
  for (const player of players()) Board.hide(player);
}

/** Puts things on somebody's list of what they are still owed. */
function owe(name, things) {
  const all = new Map(state.owed[name] ?? []);
  for (const [id, count] of things) all.set(id, (all.get(id) ?? 0) + count);
  if (all.size) state.owed[name] = [...all];
}
/** Into the pack, unless what is in it is lost where they are; else to the bank. Answers where it went, or null with no room anywhere. */
function give(player, id, count, safe) {
  const Bank = require("../prestige/Bank.Prestige"), { note, noteTemplate, stackability } = core.CacheDefinitions.getItem(id);
  const noted = stackability !== 1 && !(noteTemplate >= 0) && note > 0 ? note : id, piles = core.CacheDefinitions.getItem(noted).stackability === 1;
  const pack = player.getInventory(), fits = (pack.getFreeSlots() > 0 || (piles && pack.contains(noted))) && pack.getAmount(noted) + count <= 2 ** 31 - 1;
  if (safe && fits) { pack.add(new core.Item(noted, count), true); return "pack"; }
  const spot = Bank.spotFor(api, player, id, { any: true });
  if (!spot || spot.to.getAmount(spot.id) + count > 2 ** 31 - 1) return null;
  spot.to.add(new core.Item(spot.id, count), true);
  return spot.to === pack ? "pack" : "bank";
}
/** Hands over what somebody is owed. It is off the list, and saved so, before they get it. */
function hand(player) {
  if (!isReal(player)) return;
  const name = player.getUsername(), mine = state.owed[name];
  if (!mine) return;
  // Without a bank, what comes into a pack that is lost on the way out would be gone: it waits.
  if (require("../prestige/Bank.Prestige").hasNoBank(api, player) && require("../prestige/Owed.Prestige").lockedIn(player)) return;
  delete state.owed[name];
  save();
  const safe = !require("../prestige/Owed.Prestige").lockedIn(player), got = [], left = [], where = new Set();
  for (const [id, count] of mine) {
    const to = give(player, id, count, safe);
    if (to) { got.push(`${count.toLocaleString("en")} x ${core.CacheDefinitions.getItem(id).name}`); where.add(to); }
    else left.push([id, count]);
  }
  if (left.length) { owe(name, left); save(); }
  if (got.length) {
    const into = where.size > 1 ? "in your pack and your bank" : where.has("bank") ? "in your bank" : "in your pack";
    player.sendMessage(`<col=${GOLD}>For your work at the Gilded Vein, ${into}: ${got.join(", ")}.</col>`);
    api.emitCustomEvent("persistence:save", { player, reason: "gilded vein" });
    told.delete(player);
  }
  if (left.length && !told.has(player)) {
    told.add(player);
    player.sendMessage("<col=b03000>There is no room for all of your reward from the Gilded Vein. The rest waits until there is.</col>");
  }
}

/** It is over: everybody who worked is owed their share, and that is written down before anything is handed over. */
function end() {
  const vein = state.vein, emptied = Rules.empty(vein), all = Rules.workers(vein), found = [];
  for (const { name, pieces } of all) {
    const things = Rules.reward(pieces, random);
    owe(name, things);
    if (things.some(([id]) => Rules.OUTFIT.includes(id))) found.push(vein.names[name] ?? name);
  }
  state.vein = null;
  save();
  if (standing) clear();
  const best = all.slice(0, 3).map(({ name }) => vein.names[name] ?? name);
  everybody(`<col=${GOLD}>The Gilded Vein ${emptied ? "is empty" : "has sunk back into the ground"}.</col>${best.length ? ` The most work was done by ${best.join(", ")}.` : ""}`);
  for (const who of found) everybody(`${who} found a piece of the gold miner's outfit in the Gilded Vein!`);
  for (const player of players()) hand(player);
}
function begin() {
  Rules.start(state, now(), random);
  save();
  raise();
  everybody(news());
}

function stop(player, words) {
  if (!jobs.delete(player) || !player.isRegistered()) return;
  player.performAnimation(core.Animation.DEFAULT_RESET_ANIMATION);
  if (words) player.sendMessage(words);
}
const NOTHING = {
  mine: "There is no gold left in the rocks. Smelt and carve what is out.",
  smelt: "There is no gold to smelt yet. Mine some first.",
  carve: "There is nothing to carve yet. Smelt some gold first.",
};
const STARTS = { mine: "You swing at the gold.", smelt: "You put gold into the furnace.", carve: "You start to carve the gold." };
/** The movement and the sound of a job, with the game's own. */
function move(player, job) {
  if (job === "mine") {
    const query = { player, pickaxe: null };
    api.emitCustomEvent("mining:best-pickaxe", query);
    return void player.performAnimation(query.pickaxe?.animation ?? new core.Animation(BRONZE_SWING));
  }
  player.performAnimation(new core.Animation(job === "smelt" ? SMELTS : CARVES));
  core.Sounds.sendSound(player, job === "smelt" ? core.Sound.SMELTING : new core.Sound(CHISEL, 1, 0, 0));
}
/** Somebody clicked one of the three. */
function click(player, job) {
  if (!isReal(player) || !state.vein) return;
  if (!state.vein[Rules.JOBS[job][0]]) return void player.sendMessage(NOTHING[job]);
  const at = player.getLocation();
  jobs.set(player, { job, x: at.getX(), y: at.getY(), z: at.getZ(), wait: Rules.TICKS, made: 0, idle: 0 });
  player.sendMessage(STARTS[job]);
  move(player, job);
}
/** Everybody's work, one tick on. Whoever walks away, opens something or leaves has stopped. */
function toil() {
  for (const [player, mine] of jobs) {
    if (!state.vein) return;
    if (!player.isRegistered()) { jobs.delete(player); continue; }
    const at = player.getLocation();
    if (at.getX() !== mine.x || at.getY() !== mine.y || at.getZ() !== mine.z || player.busy()) { jobs.delete(player); continue; }
    if (--mine.wait > 0) continue;
    mine.wait = Rules.TICKS;
    const name = player.getUsername();
    if (!Rules.work(state.vein, name, mine.job)) {
      if (++mine.idle >= Rules.PATIENCE || Rules.empty(state.vein)) stop(player, NOTHING[mine.job]);
      else player.performAnimation(core.Animation.DEFAULT_RESET_ANIMATION);
      continue;
    }
    state.vein.names[name] = player.getDisplayName();
    dirty = true;
    mine.idle = 0;
    if (++mine.made >= Rules.RUN) stop(player, "Your arms need a rest. Click again to carry on.");
    else move(player, mine.job);
  }
}

/** Time left as minutes and seconds. */
function timeLeft() {
  const seconds = Math.max(0, Math.ceil((state.vein.until - now()) / 1000));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}
function tick() {
  ticks++;
  // One that was open as the server stopped comes up again, or pays if its time has run out since.
  if (state.vein && !standing && now() < state.vein.until) raise();
  if (state.vein) toil();
  const fresh = state.next === undefined, what = Rules.look(state, now(), players().length);
  if (what === "end") end();
  else if (what === "start") begin();
  else if (fresh || dirty) save();
  if (state.vein) {
    const best = Rules.workers(state.vein).slice(0, 5).map((one) => ({ ...one, name: state.vein.names[one.name] ?? one.name })), time = timeLeft();
    for (const player of players()) {
      if (near(player)) Board.show(player, state.vein, time, best);
      else Board.hide(player);
    }
  }
  if (ticks % RETRY === 0) for (const player of players()) hand(player);
}

module.exports = {
  /** For trying it in the running game. */
  _test: { get state() { return state; }, get standing() { return standing; }, jobs, click, end, hand },
  name: "GildedVein",
  description: "Every two hours gold breaks out of the ground somewhere, for everybody to mine, smelt and carve together.",
  register(given, { clock = Date.now, chance = Math.random } = {}) {
    api = given;
    core = api.core;
    now = clock;
    random = chance;
    standing = null;
    jobs.clear();
    state = { owed: {}, ...(fs.existsSync(fileOf()) ? JSON.parse(fs.readFileSync(fileOf(), "utf8")) : {}) };
    Board.makeWindow(api);
    everyTick(tick);
    api.onBeforeObjectInteraction((event) => {
      const { x, y, z } = event.location, thing = standing?.find((one) => one.id === event.objectId && one.x === x && one.y === y && z === 0);
      if (!thing) return;
      event.handled = true;
      if (event.option === "Prospect") event.player.sendMessage(`Gold still in the rocks: ${state.vein.left}.`);
      else if (thing.job) click(event.player, thing.job);
    });
    api.onCustomEvent("player:interaction-cleared", ({ player }) => stop(player));
    api.onPlayerLogin(({ player }) => {
      Board.forget(player);
      queueMicrotask(() => {
        if (!isReal(player)) return;
        if (state.vein) player.sendMessage(news());
        hand(player);
      });
    });
    api.registerCommand("gildedvein", ({ player }) => {
      if (state.vein) player.sendMessage(`The Gilded Vein is open already. ${hint()}`);
      else begin();
      return true;
    }, core.PlayerRights.OWNER, "Makes the Gilded Vein break out now.");
  },
};
