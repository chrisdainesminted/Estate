/**
 * The imp, a pet its owner names. While it follows its owner it sends what they gather to their bank, so a full
 * pack never stops them, and keeps their tools for them. An Ultimate Ironman has no bank, and gets bank
 * notes. The second prestige makes it stronger: now and then it gathers one more.
 */
const path = require("path");
const { IMP, RANKS } = require("./Ranks.Prestige");
const Tools = require("./Tools.Prestige");

const GROUP = 30120, OFF = "prestige2010:imp-rests", CALLED = "prestige2010:imp-name", LONGEST = 12, STRONGER = 2, ONE_MORE = 1 / 10, NEAR = 24, NOT_HERE = "Your imp can't help you here.";
/** Itself as a creature: the game's imp, with a pet's options. */
const CREATURE = { kind: "npc", id: 51001, baseId: 3134, fields: { name: RANKS[0].name, actions: ["Tools", "Name", "Pick-up", "Banking", null], combatLevel: 0, drawMapDot: false } };
/** What a hunter gets back with a catch and lays again: that stays with them. */
const LAID_AGAIN = ["BIRD_SNARE", "BOX_TRAP", "RABBIT_SNARE", "NET_TRAP", "GUAM_TAR", "MARRENTILL_TAR", "TARROMIN_TAR", "HARRALANDER_TAR", "IRIT_TAR"];

let api, core, kept, panel, rankOf, chance = Math.random, pets = null, later;
/** player -> what was last sent on, so each new thing is told once. */
const told = new WeakMap();

/** Somebody's imp, when it's out and with them. Where pets can't go, it's no help. */
function impOf(player) {
  const query = { player, pet: null };
  api.emitCustomEvent("pets:current", query);
  const { pet } = query;
  if (!pet || pet.getId() !== CREATURE.id || pet.getPrivateArea() !== player.getPrivateArea() || player.getArea()?.allowSummonPet?.(player) === false) return null;
  return pet.getLocation().isWithinDistance(player.getLocation(), NEAR) ? pet : null;
}
const helps = (player) => impOf(player) !== null;
const isBanking = (player) => player.getAttribute(OFF) !== true;
const holds = (player) => pets?.holdsPetItem(player, IMP) ?? player.getInventory().contains(IMP);

// ---- its name ----

const nameOf = (player) => player.getAttribute(CALLED) || null;
const itself = (player) => nameOf(player) ?? "Your imp";
/** What somebody typed as a name, or null when it won't do. */
function named(words) {
  const name = String(words ?? "").trim().replace(/ +/g, " ");
  return name.length > 0 && name.length <= LONGEST && /^[a-z0-9 '-]+$/i.test(name) ? name[0].toUpperCase() + name.slice(1) : null;
}
/** Everybody sees the name over it. */
const wear = (player, npc) => { if (nameOf(player)) npc.setTypeCustomisation({ name: nameOf(player) }); };
function askName(player) {
  player.setEnteredSyntaxAction({ execute(words) {
    const name = named(words);
    if (!name) return void player.sendMessage(`A name is up to ${LONGEST} letters, numbers and spaces.`);
    player.setAttribute(CALLED, name);
    const pet = impOf(player);
    if (pet) wear(player, pet);
    player.sendMessage(`Your imp is now called ${name}.`);
  } });
  player.getPacketSender().sendEnterInputPrompt("What will you call your imp?");
}
/** It comes out: with its name on, and the very first time asking for one. */
function arrives({ npc }) {
  if (npc?.getId() !== CREATURE.id) return;
  const player = npc.getOwner?.();
  if (!player) return;
  wear(player, npc);
  if (player.getAttribute(CALLED) !== null) return;
  player.setAttribute(CALLED, "");
  later(1, () => askName(player));
}

// ---- what's gathered ----

const bankOf = (player, item) => player.getBank(core.Bank.getTabForItem(player, item));
function hasNoBank(player) {
  const query = { player, mode: "none" };
  api.emitCustomEvent("ironman:mode", query);
  return query.mode === "ultimate";
}
/** Where some of an item would go, `{ to, id, words }`, or null when there's nowhere for it. */
function place(player, item) {
  if (!isBanking(player) || kept.has(item) || !helps(player)) return null;
  const { note, noteTemplate, stackability } = core.CacheDefinitions.getItem(item);
  const notes = hasNoBank(player), id = notes ? note : item;
  if (notes && (stackability === 1 || noteTemplate >= 0 || !(note > 0))) return null;
  const to = notes ? player.getInventory() : bankOf(player, item);
  return to.getFreeSlots() > 0 || to.contains(id) ? { to, id, words: notes ? "turns the %s into bank notes" : "takes the %s to your bank" } : null;
}
/** Sends it on; false when it stays with whoever gathered it. */
function send(player, item, amount, later) {
  const spot = amount > 0 ? place(player, item) : null;
  if (!spot) return false;
  const more = rankOf(player) >= STRONGER && chance() < ONE_MORE, name = core.CacheDefinitions.getItem(item).name.toLowerCase();
  spot.to.add(new core.Item(spot.id, amount + (more ? 1 : 0)), true);
  const lines = [];
  if (told.get(player) !== item) lines.push(`${itself(player)} ${spot.words.replace("%s", name)}.`);
  if (more) lines.push(`${itself(player)} found one more: ${name}.`);
  told.set(player, item);
  const say = () => lines.forEach((line) => player.sendMessage(line));
  // After the skill's own line about it, where it takes one.
  if (Array.isArray(later)) later.push(say); else say();
  return true;
}
/** The game tells of all that's gathered before it's handed over, and takes off what somebody `stored`. Gems come with `announce`; planks and tree bark with neither. */
function gathered(request) {
  if ((request.skill || request.announce) && send(request.player, request.itemId, request.amount - request.stored, request.after)) request.stored = request.amount;
}
function picked(request) {
  if (send(request.player, request.itemId, request.amount - (request.stored || 0))) request.stored = request.amount;
}
function stolen(request) {
  if (!request.handled && send(request.player, request.itemId, request.amount)) request.handled = true;
}
/** Whether there's somewhere for one more, asked when the pack is full. */
function room(request) {
  if (!request.room && request.skill && place(request.player, request.itemId)) request.room = true;
}
function toggle(player) {
  const rests = isBanking(player);
  player.setAttribute(OFF, rests);
  told.delete(player);
  player.sendMessage(`${itself(player)} ${rests ? "leaves what you gather with you" : hasNoBank(player) ? "turns what you gather into bank notes" : "takes what you gather to your bank"}.`);
}

// ---- its tools ----

const tell = (player, no) => { if (no) player.sendMessage(no); };
function build(p) {
  const { GOLD, DIM } = require(path.join(__dirname, "../dungeoneering/Panels.Dungeoneering"));
  const title = p.text([18, 36, 230, 20], "", { textColor: GOLD });
  p.text([276, 36, 150, 20], "Your pack", { textColor: GOLD });
  const act = (press) => (player, i, every) => { if (helps(player)) press(player, i, every); draw(player); };
  const theirs = p.slots(18, 62, 6, Tools.ROOM, "Take", act((player, i) => { const id = Tools.kept(player)[i]; if (id) tell(player, Tools.take(player, id, core.Item)); }));
  const ours = p.slots(276, 62, 5, 28, "Store", act((player, i) => { if (player.getInventory().getItems()[i]?.getId() > 0) tell(player, Tools.store(player, i)); }));
  p.button([18, 266, 110, 28], "Take everything", act((player) => { for (const id of [...Tools.kept(player)]) { const no = Tools.take(player, id, core.Item); if (no) return void tell(player, no); } }), "Take");
  p.button([276, 266, 110, 28], "Store all tools", act((player) => { for (let i = 0; i < 28; i++) if (!Tools.refuses(player, player.getInventory().getItems()[i]?.getId() ?? -1)) Tools.store(player, i); }), "Store");
  const banking = p.button([134, 266, 112, 28], "", act(toggle), "Banking");
  p.text([18, 234, 232, 28], "Skills use the tools your imp keeps.", { fontId: 494, textColor: DIM });
  return { title, theirs, ours, banking };
}
function draw(player) {
  if (!panel.isOpen(player)) return;
  const { packOf } = require(path.join(__dirname, "../dungeoneering/Panels.Dungeoneering")), { title, theirs, ours, banking } = panel.parts, tools = Tools.kept(player);
  panel.say(player, title, `${itself(player)}: ${tools.length} of ${Tools.ROOM} tools`).say(player, banking, `Banking: ${isBanking(player) ? "on" : "off"}`);
  panel.fill(player, theirs, tools.map((id) => ({ id, amount: 1 }))).fill(player, ours, packOf(player));
}
function open(player) {
  panel.open(player);
  draw(player);
}

/** Uses one of its tools on something in the pack, as if the two had been put together there. */
function use(player, item, slot, tool) {
  if (!helps(player) || player.getInventory().getItems()[slot] !== item) return false;
  const event = { player, usedItem: new core.Item(tool, 1), usedItemId: tool, usedItemSlot: -1, usedWithItem: item, usedWithItemId: item.getId(), usedWithItemSlot: slot, handled: false };
  return core.PluginManager.emitItemOnItem(event);
}
function hand(event) {
  const { player, target, item, itemId, slot } = event;
  if (target?.getId() !== CREATURE.id || target.getOwner() !== player) return;
  event.handled = true;
  if (!helps(player)) return void player.sendMessage(NOT_HERE);
  if (Tools.isTool(itemId)) {
    const no = Tools.store(player, slot);
    return void player.sendMessage(no ?? `${itself(player)} keeps the ${item.getDefinition().getName().toLowerCase()} for you.`);
  }
  const nameOf = (id) => core.CacheDefinitions.getItem(id).name, logs = / logs$|^logs$/i.test(nameOf(itemId)), tools = Tools.toolsInHand(player);
  // Logs are the one thing that two of its tools are for.
  const both = logs ? tools.filter((id) => ["Knife", "Tinderbox"].includes(nameOf(id))) : [];
  if (both.length > 1) return void api.sendMultiChatboxPrompt(player, "Which tool?", ...both.flatMap((id) => [nameOf(id), () => { player.getPacketSender().sendInterfaceRemoval(); use(player, item, slot, id); }]));
  if (!tools.some((id) => use(player, item, slot, id))) player.sendMessage(`${itself(player)} has no tool for that.`);
}

function click(event) {
  const { player, npc, clickType } = event;
  if (npc?.getId() !== CREATURE.id || ![1, 2, 4].includes(clickType)) return;
  event.handled = true;
  if (npc.getOwner() !== player) return void player.sendMessage("This isn't your imp.");
  if (!helps(player)) return void player.sendMessage(NOT_HERE);
  [open, askName, null, toggle][clickType - 1](player);
}

/** `rank(player)`: how often somebody has prestiged. */
function register(given, { rank, roll = Math.random }) {
  api = given;
  core = api.core;
  rankOf = rank;
  chance = roll;
  kept = new Set(LAID_AGAIN.map((name) => core.ItemIdentifiers[name]));
  api.persistAttribute(OFF, false);
  api.persistAttribute(CALLED, null);
  api.persistAttribute(Tools.TOOLS, null);
  api.onCustomEvent("storage:gather", gathered);
  api.onCustomEvent("storage:room", room);
  api.onCustomEvent("farming:pick", picked);
  api.onCustomEvent("thieving:stall-reward", stolen);
}
/** The part that needs the game itself: the creature, its window and its tools. */
function appear() {
  const { Panel } = require(path.join(__dirname, "../dungeoneering/Panels.Dungeoneering"));
  later = require(path.join(__dirname, "../dungeoneering/Common.Dungeoneering")).later;
  core.CacheDefinitions.registerCustomDefinitions([CREATURE], "dominion-imp");
  const numbers = new Map();
  for (let id = core.CacheDefinitions.getBaseCounts().items - 1; id >= 0; id--) { const thing = core.CacheDefinitions.getItem(id); if (thing?.name && thing.noteTemplate < 0 && thing.placeholderTemplate < 0) numbers.set(thing.name, id); }
  Tools.learn((name) => numbers.get(name));
  panel = new Panel(GROUP, "Imp's Tools", build, "brown");
  panel.register(api);
  api.onCustomEvent("pets:extensions", (request) => { pets = request.services; request.pets.push({ petId: CREATURE.id, itemId: IMP, enumName: "DOMINION_IMP", reclaimable: false }); });
  api.onCustomEvent("npc:added", arrives);
  api.onBeforeNpcInteraction(click);
  api.onItemOnNpc(hand);
  api.onPlayerLogin(({ player }) => Tools.lend(player, helps));
}

module.exports = { register, appear, hasNoBank, holds, helps, open, named, CREATURE, ONE_MORE };
