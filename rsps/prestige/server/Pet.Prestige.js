/**
 * The first prestige's pet, which its owner names: a monkey, an imp or a gargoyle, by the XP rate they play. It
 * keeps their tools for every skill to use, and carries a bag that it brings to the bank when they tell it to.
 */
const path = require("path");
const { PETS, petFor } = require("./Ranks.Prestige");
const Bag = require("./Bag.Prestige");
const Tools = require("./Tools.Prestige");

const TOOLS_WINDOW = 30120, BAG_WINDOW = 30123, PACK = 28, CALLED = "prestige2010:imp-name", LONGEST = 12, NEAR = 24, AGAIN = 5, NOT_HERE = "Your pet can't help you here.";
const ALL = Object.values(PETS);
/** What makes one of the game's monsters small enough to follow somebody. Most need nothing. */
const SMALLER = { 412: { size: 1, widthScale: 60, heightScale: 60 } };
/** The game draws one creature a square: a pet is the last to be picked, so it never hides a monster. */
const DRAWN_LAST = 2;
/** They as creatures: the game's own, with a pet's options. */
const CREATURES = ALL.map(({ npc, base, name }) => ({ kind: "npc", id: npc, baseId: base, fields: { name, actions: ["Bag", "Bank", "Pick-up", "Tools", "Name"], combatLevel: 0, drawMapDot: false, drawPriority: DRAWN_LAST, ...SMALLER[base] } }));

let api, core, bag, box, rateOf, pets = null, later;
/** player -> the last time they opened the bag, so only that one keeps its clock going. */
const turns = new WeakMap();

const isOurs = (npc) => ALL.some((pet) => pet.npc === npc?.getId());
const kindOf = (player) => petFor(rateOf(player));
const following = (player) => { const query = { player, pet: null }; api.emitCustomEvent("pets:current", query); return query.pet; };
/** Somebody's pet, when it's out and with them. Where pets can't go, it's no help. */
function petOf(player) {
  const pet = following(player);
  if (!isOurs(pet) || pet.getPrivateArea() !== player.getPrivateArea() || player.getArea()?.allowSummonPet?.(player) === false) return null;
  return pet.getLocation().isWithinDistance(player.getLocation(), NEAR) ? pet : null;
}
const helps = (player) => petOf(player) !== null;
const holds = (player) => ALL.some(({ item }) => pets?.holdsPetItem(player, item) ?? player.getInventory().contains(item));

// ---- its name ----

const nameOf = (player) => player.getAttribute(CALLED) || null;
const itself = (player) => nameOf(player) ?? `Your ${kindOf(player).name.toLowerCase()}`;
/** What somebody typed as a name, or null when it won't do. */
function named(words) {
  const name = String(words ?? "").trim().replace(/ +/g, " ");
  return name.length > 0 && name.length <= LONGEST && /^[a-z0-9 '-]+$/i.test(name) ? name[0].toUpperCase() + name.slice(1) : null;
}
/** Everybody sees the name over it. */
const wear = (player, npc) => { if (nameOf(player)) npc.setTypeCustomisation({ name: nameOf(player) }); };
function askName(player) {
  const kind = kindOf(player).name.toLowerCase();
  player.setEnteredSyntaxAction({ execute(words) {
    const name = named(words);
    if (!name) return void player.sendMessage(`A name is up to ${LONGEST} letters, numbers and spaces.`);
    player.setAttribute(CALLED, name);
    const pet = petOf(player);
    if (pet) wear(player, pet);
    player.sendMessage(`Your ${kind} is now called ${name}.`);
  } });
  player.getPacketSender().sendEnterInputPrompt(`What will you call your ${kind}?`);
}
/** One that's out turns into the one for the rate its owner plays. The bag, the tools and the name are the owner's, so nothing is lost. */
function match(player) {
  const npc = following(player), { item, npc: right } = kindOf(player);
  if (!isOurs(npc) || npc.getId() === right) return;
  const leaves = { player, npc, released: false };
  api.emitCustomEvent("pets:release", leaves);
  if (leaves.released) api.emitCustomEvent("pets:summon", { player, itemId: item });
}
/** It comes out: with its name on, and the very first time asking for one. */
function arrives({ npc }) {
  if (!isOurs(npc)) return;
  const player = npc.getOwner?.();
  if (!player) return;
  wear(player, npc);
  if (npc.getId() !== kindOf(player).npc) later(1, () => { if (player.isRegistered()) match(player); });
  if (player.getAttribute(CALLED) !== null) return;
  player.setAttribute(CALLED, "");
  later(1, () => askName(player));
}

// ---- its bag ----

const tell = (player, no) => { if (no) player.sendMessage(no); };
const ids = (player) => player.getInventory().getItems().map((item) => item?.getId() ?? -1);
/** Puts in one slot of the pack, or everything of the same kind. */
function put(player, i, every) {
  const wanted = ids(player)[i];
  if (!(wanted > 0)) return;
  for (const slot of every ? ids(player).flatMap((id, at) => (id === wanted ? [at] : [])) : [i]) {
    const no = Bag.put(player, slot, kindOf(player));
    if (no) return void tell(player, no);
  }
}
function putAll(player) {
  const kind = kindOf(player);
  let full = null;
  // What can't be banked just stays, and a pile may still fit in a full bag.
  for (let i = 0; i < PACK; i++) { const no = Bag.put(player, i, kind); if (no?.startsWith("The bag")) full = no; }
  tell(player, full);
}
/** Takes one out, or everything of the same kind. */
function take(player, i, every) {
  const wanted = Bag.inside(player)[i]?.id;
  for (let at = i; at >= 0; at = every ? Bag.inside(player).findIndex(({ id }) => id === wanted) : -1) {
    const no = Bag.take(player, at);
    if (no) return void tell(player, no);
  }
}
const takeAll = (player) => { while (Bag.inside(player).length) { const no = Bag.take(player, 0); if (no) return void tell(player, no); } };
function toBank(player) {
  const { no, rests, sent, stayed, notes } = Bag.send(player, kindOf(player));
  if (no) return void player.sendMessage(rests ? `${itself(player)} ${no}` : no);
  player.sendMessage(`${itself(player)} ${notes ? "turns the bag into bank notes" : "empties the bag into your bank"}, and rests for ${kindOf(player).rest} minutes.`);
  if (stayed) player.sendMessage(notes ? `${stayed} of ${sent + stayed} stay in the bag: no bank note, or no room.` : `Your bank is full, so ${stayed} of ${sent + stayed} stay in the bag.`);
}

/** Has a press do its work only while the pet is there, and shows what came of it. */
const act = (press, draw) => (player, i, every) => { if (helps(player)) press(player, i, every); else player.sendMessage(NOT_HERE); draw(player); };
const toolkit = () => require(path.join(__dirname, "../dungeoneering/Panels.Dungeoneering"));
function buildBag(p) {
  const { GOLD, DIM } = toolkit();
  const title = p.text([16, 36, 156, 20], "", { textColor: GOLD });
  p.text([326, 36, 152, 20], "Your pack", { textColor: GOLD });
  const theirs = p.slots(16, 60, 4, PACK, "Take", act(take, drawBag)), ours = p.slots(326, 60, 4, PACK, "Put in", act(put, drawBag));
  p.well([180, 40, 134, 104]);
  const bodies = ALL.map(({ npc, base }) => p.beast([186, 44, 122, 96], npc, core.CacheDefinitions.getNpc(base)?.idleSeqId ?? -1));
  const state = p.text([180, 148, 134, 32], "", { xTextAlignment: 1, fontId: 494, lineHeight: 14 });
  p.button([180, 184, 134, 28], "Send to the bank", act(toBank, drawBag), "Bank");
  p.button([180, 216, 134, 24], "Put everything in", act(putAll, drawBag), "Put in");
  p.button([180, 244, 134, 24], "Take everything", act(takeAll, drawBag), "Take");
  p.button([180, 272, 134, 24], "Tools", (player) => openTools(player), "Open");
  p.text([16, 298, 462, 16], "You lose everything in the bag when you die.", { fontId: 494, textColor: DIM, xTextAlignment: 1 });
  return { title, theirs, ours, bodies, state };
}
function drawBag(player) {
  if (!bag.isOpen(player)) return;
  const { title, theirs, ours, state } = bag.parts, things = Bag.inside(player), kind = kindOf(player), left = Bag.resting(player, kind);
  bag.say(player, title, `Bag: ${things.length} of ${kind.room}`).say(player, state, left ? `Resting for<br>${Bag.inWords(left)}` : "Ready to go");
  bag.room(player, theirs, Math.max(kind.room, things.length)).fill(player, theirs, things).fill(player, ours, toolkit().packOf(player));
}
/** The time it still rests runs on while the window is open. */
function watch(player, turn) {
  if (turns.get(player) !== turn || !player.isRegistered() || !bag.isOpen(player)) return;
  drawBag(player);
  later(AGAIN, () => watch(player, turn));
}
function openBag(player) {
  bag.open(player);
  bag.parts.bodies.forEach((body, i) => bag.show(player, body, ALL[i] === kindOf(player)));
  const turn = {};
  turns.set(player, turn);
  watch(player, turn);
}

// ---- its tools ----

function buildTools(p) {
  const { GOLD, DIM } = toolkit();
  const title = p.text([18, 36, 230, 20], "", { textColor: GOLD });
  p.text([276, 36, 150, 20], "Your pack", { textColor: GOLD });
  const theirs = p.slots(18, 62, 6, Tools.ROOM, "Take", act((player, i) => { const id = Tools.kept(player)[i]; if (id) tell(player, Tools.take(player, id, core.Item)); }, drawTools));
  const ours = p.slots(276, 62, 5, PACK, "Store", act((player, i) => { if (ids(player)[i] > 0) tell(player, Tools.store(player, i)); }, drawTools));
  p.text([18, 234, 232, 28], "Skills use the tools your pet keeps.", { fontId: 494, textColor: DIM });
  p.button([18, 266, 110, 28], "Take everything", act((player) => { for (const id of [...Tools.kept(player)]) { const no = Tools.take(player, id, core.Item); if (no) return void tell(player, no); } }, drawTools), "Take");
  p.button([134, 266, 112, 28], "Bag", (player) => openBag(player), "Open");
  p.button([276, 266, 110, 28], "Store all tools", act((player) => { for (let i = 0; i < PACK; i++) if (!Tools.refuses(player, ids(player)[i])) Tools.store(player, i); }, drawTools), "Store");
  return { title, theirs, ours };
}
function drawTools(player) {
  if (!box.isOpen(player)) return;
  const { title, theirs, ours } = box.parts, tools = Tools.kept(player);
  box.say(player, title, `${itself(player)}: ${tools.length} of ${Tools.ROOM} tools`);
  box.fill(player, theirs, tools.map((id) => ({ id, amount: 1 }))).fill(player, ours, toolkit().packOf(player));
}
function openTools(player) {
  box.open(player);
  drawTools(player);
}

/** Uses one of its tools on something in the pack, as if the two had been put together there. */
function use(player, item, slot, tool) {
  if (!helps(player) || player.getInventory().getItems()[slot] !== item) return false;
  const event = { player, usedItem: new core.Item(tool, 1), usedItemId: tool, usedItemSlot: -1, usedWithItem: item, usedWithItemId: item.getId(), usedWithItemSlot: slot, handled: false };
  return core.PluginManager.emitItemOnItem(event);
}
/** Something held out to it: a tool to keep, something for one of its tools, or else for the bag. */
function hand(event) {
  const { player, target, item, itemId, slot } = event;
  if (!isOurs(target) || target.getOwner() !== player) return;
  event.handled = true;
  if (!helps(player)) return void player.sendMessage(NOT_HERE);
  if (Tools.isTool(itemId)) {
    const no = Tools.store(player, slot);
    return void player.sendMessage(no ?? `${itself(player)} keeps the ${item.getDefinition().getName().toLowerCase()} for you.`);
  }
  const name = (id) => core.CacheDefinitions.getItem(id).name, logs = / logs$|^logs$/i.test(name(itemId)), tools = Tools.toolsInHand(player);
  const bagIt = () => {
    if (!helps(player) || player.getInventory().getItems()[slot] !== item) return;
    player.sendMessage(Bag.put(player, slot, kindOf(player)) ?? `You put the ${name(itemId).toLowerCase()} in the bag.`);
  };
  // Logs are the one thing that two of its tools are for.
  const both = logs ? tools.filter((id) => ["Knife", "Tinderbox"].includes(name(id))) : [];
  if (both.length > 1) return void api.sendMultiChatboxPrompt(player, "Which tool?", ...both.flatMap((id) => [name(id), () => { player.getPacketSender().sendInterfaceRemoval(); use(player, item, slot, id); }]), "None, into the bag.", () => { player.getPacketSender().sendInterfaceRemoval(); bagIt(); });
  if (!tools.some((id) => use(player, item, slot, id))) bagIt();
}

const PICK_UP = 3, OPTIONS = { 1: openBag, 2: toBank, 4: openTools, 5: askName };
function click(event) {
  const { player, npc, clickType } = event;
  if (!isOurs(npc) || clickType === PICK_UP || !(clickType in OPTIONS)) return;
  event.handled = true;
  if (npc.getOwner() !== player) return void player.sendMessage("This isn't your pet.");
  if (!helps(player)) return void player.sendMessage(NOT_HERE);
  OPTIONS[clickType](player);
}

/** `rateOf(player)`: the rate they play, which says which pet is theirs. */
function register(given, rules) {
  api = given;
  core = api.core;
  rateOf = rules.rateOf;
  Bag.register(api, rules.clock);
  api.persistAttribute(CALLED, null);
  api.persistAttribute(Tools.TOOLS, null);
}
/** The part that needs the game itself: the creatures, their windows and their tools. */
function appear() {
  const { Panel } = toolkit();
  later = require(path.join(__dirname, "../dungeoneering/Common.Dungeoneering")).later;
  core.CacheDefinitions.registerCustomDefinitions(CREATURES, "dominion-pets");
  const numbers = new Map();
  for (let id = core.CacheDefinitions.getBaseCounts().items - 1; id >= 0; id--) { const thing = core.CacheDefinitions.getItem(id); if (thing?.name && thing.noteTemplate < 0 && thing.placeholderTemplate < 0) numbers.set(thing.name, id); }
  Tools.learn((name) => numbers.get(name));
  bag = new Panel(BAG_WINDOW, "Pet's Bag", buildBag, "brown");
  box = new Panel(TOOLS_WINDOW, "Pet's Tools", buildTools, "brown");
  for (const panel of [bag, box]) panel.register(api);
  api.onCustomEvent("pets:extensions", (request) => { pets = request.services; for (const { npc, item, name } of ALL) request.pets.push({ petId: npc, itemId: item, enumName: `DOMINION_${name.toUpperCase()}`, reclaimable: false }); });
  api.onCustomEvent("npc:added", arrives);
  api.onBeforeNpcInteraction(click);
  api.onItemOnNpc(hand);
  api.onPlayerLogin(({ player }) => Tools.lend(player, helps));
}

module.exports = { register, appear, holds, helps, match, toBank, put, take, named, CREATURES };
