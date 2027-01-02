/**
 * The Hollow Oak: a dead giant tree that one to three players bring down with axe and fire. Through the hollow trunk in the Ent Dungeon each
 * group gets a clearing of its own. It is a skilling boss: it pays in experience, logs, seeds and nests, and counts as no boss kill.
 */
const path = require("path");
const Common = require("../dungeoneering/Common.Dungeoneering");
const Area = require("./Area.Oak");
const Board = require("./Board.Oak");
const { Owed, put, HAD, PET: OWN_PET } = require("./Owed.Oak");
const Place = require("./Place.Oak");
const Rules = require("./Rules.Oak");

const fileOf = () => process.env.OAK2010_FILE || path.join(process.cwd(), "data/saves/hollow-oak.json");
/** How often what still waits for somebody is tried again, in ticks, and how far from the trunk one can still go in. */
const RETRY = 25, NEAR = 8;
const GOLD = "a87800", { NPCS, PET } = Place, NAMES = { WOODCUTTING: "Woodcutting", FIREMAKING: "Firemaking" };

let api, core, owed, ticks = 0;
/** Every clearing there is. And who was told that there is no room. */
const areas = new Set(), told = new WeakSet();
const isReal = (player) => Boolean(player?.isRegistered?.()) && !player.isPlayerBot?.();

// ---- what it pays ----

/** Hands over what somebody is owed. What they get, and that they had it, go into their save together (Owed.Oak.js). */
function hand(player) {
  if (!isReal(player) || player.getHitpoints() <= 0) return;
  const had = player.getAttribute(HAD) ?? [], waiting = owed.waiting(player.getUsername(), had);
  if (!waiting.length) return;
  const safe = !require("../prestige/Owed.Prestige").lockedIn(player), gave = [], got = [], where = new Set();
  for (const { n, item, count } of waiting) {
    if (item === OWN_PET) {
      // It walks beside its owner or goes into their pack: with no room for it, it waits.
      const query = { player, pet: null };
      api.emitCustomEvent("pets:current", query);
      if (!safe || Area.areaOf(player)?.fight.over === false || (query.pet && player.getInventory().getFreeSlots() < 1)) continue;
      gave.push(n);
      player.setAttribute(HAD, [...had, ...gave]);
      api.emitCustomEvent("pets:award", { player, itemId: PET.item });
      continue;
    }
    const to = put(api, player, item, count, safe);
    if (!to) continue;
    gave.push(n);
    got.push(`${count} x ${core.CacheDefinitions.getItem(item).name}`);
    where.add(to);
  }
  if (gave.length) {
    player.setAttribute(HAD, [...had, ...gave]);
    api.emitCustomEvent("persistence:save", { player, reason: "hollow oak" });
    told.delete(player);
  }
  if (got.length) player.sendMessage(`<col=${GOLD}>From the Hollow Oak, ${where.size > 1 ? "in your pack and your bank" : where.has("bank") ? "in your bank" : "in your pack"}: ${got.join(", ")}.</col>`);
  if (gave.length < waiting.length && !told.has(player)) {
    told.add(player);
    player.sendMessage("<col=b03000>There is no room for all that the Hollow Oak left you. The rest waits until there is.</col>");
  }
}
/** It is down: everybody is owed for their own work, and that is written down before anything is handed over. */
function pay(tally, random = Math.random) {
  owed.add([...tally].map(([name, work]) => ({ name, ...Rules.reward(work, random) })));
  for (const [name, work] of tally) {
    const player = core.World.getPlayerByName(name);
    if (!isReal(player)) continue;
    if (work < Rules.FAIR * Rules.LEAST) player.sendMessage("You did too little of the work for a share of the oak.");
    hand(player);
  }
}

// ---- the way in ----

/** Why somebody can't go in, or null. */
function refuses(player) {
  const { Fight, axeOf, hasFire } = require("./Fight.Oak"), short = Object.entries(Rules.NEEDS).filter(([skill, level]) => Common.level(player, skill) < level);
  if (short.length) return `You need level ${Object.entries(Rules.NEEDS).map(([skill, level]) => `${level} ${NAMES[skill]}`).join(" and ")} to go in.`;
  if (!axeOf(player)) return "You need an axe that you can use.";
  return hasFire(player) ? null : "You need a tinderbox to burn its roots.";
}
function enter(player) {
  const no = refuses(player);
  if (no) return void player.sendMessage(no);
  if (player.getPrivateArea()) return;
  const { Fight } = require("./Fight.Oak"), area = new (Area.base())();
  area.fight = new Fight(area, (tally) => pay(tally));
  areas.add(area);
  Common.everyTick(() => {
    if (area.isDestroyed()) { areas.delete(area); return false; }
    area.fight.tick();
    return true;
  });
  Area.enter(player, area);
  player.sendMessage(`<col=${GOLD}>The oak sleeps. Chop it to wake it, and step out of the dark circles when branches fall.</col>`);
  player.sendMessage("Until you wake it, two friends can join: they click Join at the trunk and type your name.");
}
/** Goes in with somebody, by their name, while their oak still sleeps. */
function join(player, words) {
  const at = player.getLocation(), [x, y] = Place.OUTSIDE, name = String(words ?? "").trim().toLowerCase();
  if (!player.isRegistered() || player.getHitpoints() <= 0 || player.getPrivateArea() || at.getZ() !== 0 || Math.max(Math.abs(at.getX() - x), Math.abs(at.getY() - y)) > NEAR) return;
  const no = refuses(player);
  if (no) return void player.sendMessage(no);
  const area = [...areas].find((one) => !one.isDestroyed() && one.everybody().some((other) => [other.getUsername(), other.getDisplayName()].some((called) => called?.toLowerCase() === name)));
  if (!area) return void player.sendMessage("Nobody with that name is at the oak.");
  if (!area.fight.asleep) return void player.sendMessage("Their oak is awake already. You can join them at the next one.");
  if (area.everybody().length >= Rules.MOST) return void player.sendMessage("There are three of them already.");
  for (const other of area.everybody()) other.sendMessage(`${player.getDisplayName()} comes to help you.`);
  Area.enter(player, area);
  player.sendMessage(`<col=${GOLD}>The oak sleeps. Chop it to wake it, and step out of the dark circles when branches fall.</col>`);
}
function askName(player) {
  const no = refuses(player);
  if (no) return void player.sendMessage(no);
  player.setEnteredSyntaxAction({ execute: (words) => join(player, words) });
  player.getPacketSender().sendEnterInputPrompt("Whose oak do you want to join?");
}

const JOIN = 3, WORK = new Set([NPCS.asleep, ...NPCS.tree, NPCS.root]);
/** Somebody clicked something of ours. */
function click(event) {
  const { player, npc, clickType } = event, id = npc?.getId();
  if (id === NPCS.trunk) { event.handled = true; if (isReal(player)) (clickType === JOIN ? askName : enter)(player); }
  else if (id === NPCS.wayOut) { event.handled = true; Area.leave(player); }
  else if (WORK.has(id)) { event.handled = true; Area.areaOf(player)?.fight.click(player, npc); }
}

module.exports = {
  /** For trying it in the running game. */
  _test: { areas, enter, join, hand, pay, refuses, get owed() { return owed; } },
  name: "HollowOak",
  description: "A dead giant tree that one to three players bring down with axe and fire.",
  register(given) {
    api = given;
    core = api.core;
    owed = new Owed(fileOf());
    api.persistAttribute(HAD, null);
    Board.makeWindow(api);
    Area.attach(api);
    api.onCustomEvent("pets:extensions", (request) => request.pets.push({ petId: PET.npc, itemId: PET.item, enumName: PET.called, reclaimable: false }));
    api.onServerStartup(() => {
      for (const id of [NPCS.asleep, ...NPCS.tree, NPCS.fallen, NPCS.root, NPCS.trunk, NPCS.wayOut]) Object.assign(core.NpcDefinition.forId(id), { hitpoints: 100, attackable: false, aggressive: false, respawn: -1, combatLevel: 0 });
      api.spawnNpc({ id: NPCS.trunk, x: Place.TRUNK[0], y: Place.TRUNK[1], z: 0, wanderRadius: 0 }).setScriptedMovement?.(true);
    });
    api.onBeforeNpcInteraction(click);
    api.onCustomEvent("player:interaction-cleared", ({ player }) => Area.areaOf(player)?.fight?.stop(player));
    api.onPlayerLogin(({ player }) => {
      Board.forget(player);
      queueMicrotask(() => {
        if (!isReal(player)) return;
        const had = player.getAttribute(HAD) ?? [];
        // All they had is in the save they come from, so it can go from the file, and then from their list.
        if (had.length) { owed.clear(player.getUsername(), had); player.setAttribute(HAD, null); }
        hand(player);
      });
    });
    Common.everyTick(() => { if (++ticks % RETRY === 0) for (const player of core.World.getPlayers()) hand(player); });
  },
};
