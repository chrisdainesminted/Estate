/**
 * The rune ring at home makes weapons and armour stronger and tools faster, three or five times at most, for upgrade tokens, rune shards and
 * supplies. The Dark mage beside it gives the tokens for what players sacrifice, and most of them back for making something
 * plain again. Bosses have the shards. Raids and top bosses have cores too: one of them ascends a weapon at (V), for good.
 * What is ascended has room for two perks: see Perks.Upgrade.js.
 */
const Rules = require("./Rules.Upgrade");
const Levels = require("./Levels.Upgrade");
const Tools = require("./Tools.Upgrade");
const { make } = require("./Window.Upgrade");
const Perks = require("./Perks.Upgrade");
const Islands = require("../home/Islands.Home");
const { makeOwed } = require("../prestige/Owed.Prestige");
const { everyTick } = require("../dungeoneering/Common.Dungeoneering");

const MAGE = 2583, STATION = Islands.world(Islands.STATION.at), CLOSE = 7, CHANNEL = "upgrade2010:levels", WHEEL = "upgrade2010:wheel";
/** How long the wheel turns, and how long what came of it stays, both in milliseconds. */
const TURNS = 4000, STAYS = 1800;
const OWED = "upgrade2010:shards", BANKED = "upgrade2010:dungeon-shards", TOKEN = Rules.TOKEN.item, SHARD = Rules.SHARD.item;
/** What the fourteen bonuses are called, and where some of them begin. */
const ATTACK = 0, DEFENCE = 5, STRENGTH = 10, PRAYER = 13;
const WORDS = ["Stab attack", "Slash attack", "Crush attack", "Magic attack", "Ranged attack", "Stab defence", "Slash defence", "Crush defence", "Magic defence", "Ranged defence", "Strength", "Ranged strength", "Magic damage", "Prayer"];
const TRAIL = 199, FIZZLE = 85;
let api, core, window, shards, banked, cores, stones, perks, chance, now;
/** Which item each player has chosen, and what the game last heard of their levels. */
const chosen = new WeakMap(), sent = new WeakMap();
/** The tries whose wheel still turns, and those that just came to an end. */
const turning = new WeakMap(), ended = new WeakMap();

const near = (player) => {
  const at = player.getLocation();
  return at.getZ() === 0 && !player.getPrivateArea() && Math.max(Math.abs(at.getX() - STATION[0]), Math.abs(at.getY() - STATION[1])) <= CLOSE;
};
const nameOf = (item) => Rules.named(core.ItemDefinition.forId(Levels.plainId(item.getId())).getName(), Levels.levelOf(item));
const isNote = (item) => Levels.plainId(item.getId()) !== item.getId();
/** What somebody wears and carries that the ring does something for, best first. Notes and lent things don't count. */
const thingsOf = (player) => [player.getEquipment(), player.getInventory()].flatMap(Levels.held)
  .filter((item) => !isNote(item) && !item.isPresetItem?.() && Levels.kindOf(item.getId()))
  .sort((a, b) => Levels.kindOf(b.getId()).group - Levels.kindOf(a.getId()).group);

/** How many of something are in the pack, as they are or as bank notes. */
const idsOf = (id) => { const note = core.ItemDefinition.forId(id).getNoteId(); return note > 0 && note !== id && Levels.plainId(note) === id ? [note, id] : [id]; };
const has = (player, id) => idsOf(id).reduce((sum, one) => sum + player.getInventory().getAmount(one), 0);
function take(player, id, count) {
  for (const one of idsOf(id)) {
    const some = Math.min(count, player.getInventory().getAmount(one));
    if (some > 0) player.getInventory().deleteNumber(one, some);
    count -= some;
  }
}

const shown = (bonus, at) => { const tenths = Math.round(bonus * 10) / 10; return at === 12 ? `${tenths}%` : `${tenths}`; };
/** The four bonuses that matter most: its best attack, its strengths, its best defence and prayer. Of a tool, its speed. */
function linesOf(item, level) {
  const kind = Levels.kindOf(item.getId()), more = level < Rules.mostFor(kind) || Boolean(Rules.ascensionOf(kind, level));
  if (Rules.isTool(kind)) return [["Speed", ...(more ? [level, level + 1] : [level]).map((one) => `${Math.round((Rules.speedOf(one) - 1) * 100)}%`)]];
  const bonuses = item.getDefinition().getBonuses(), now = Rules.extra(bonuses, level), flat = Rules.flat(Levels.perksOf(item)), then = Rules.extra(bonuses, level + 1);
  const best = (from, to) => { let at = from; for (let i = from; i < to; i++) if (bonuses[i] > bonuses[at]) at = i; return at; };
  const picks = [best(ATTACK, DEFENCE), 10, 11, 12, best(DEFENCE, STRENGTH), PRAYER].filter((at) => bonuses[at] + flat[at] > 0).slice(0, 4);
  return picks.map((at) => [WORDS[at], shown(bonuses[at] + now[at] + flat[at], at), ...(more ? [shown(bonuses[at] + then[at], at)] : [])]);
}
function viewOf(player) {
  const things = thingsOf(player), which = Math.max(0, things.indexOf(chosen.get(player))), item = things[which];
  const view = { things: things.map((one) => ({ id: one.getId() })), which };
  if (!item) return view;
  const level = Levels.levelOf(item), kind = Levels.kindOf(item.getId()), next = Rules.tryFor(kind, level), rises = Rules.ascensionOf(kind, level);
  return {
    ...view, name: nameOf(item), level, most: Math.max(Math.min(level, Rules.MOST), Rules.mostFor(kind)), full: !next && !rises, rises: Boolean(rises), room: level > Rules.MOST && Levels.perksOf(item).length < Rules.PLACES, lines: linesOf(item, level), chance: next?.chance,
    note: next ? "If it fails,<br>you keep the item." : "", costs: (next?.costs ?? rises)?.map(({ id, short, need }) => ({ id, short, need, have: has(player, id) })),
  };
}
function show(player) {
  ended.delete(player);
  window.show(player, viewOf(player));
  wheel(player, { turn: "back" });
  tell(player);
}
/** What the wheel in a player's own game does: `Upgrade2010Plugin.ts` turns it. */
const wheel = (player, what) => player.getSession()?.sendClientPacket?.(core.encodePluginMessage(WHEEL, { ...what, ...window.wheel }));
function choose(player, which) {
  if (turning.has(player)) stop(player);
  const item = thingsOf(player)[which];
  if (item) chosen.set(player, item);
  show(player);
}

/** Shard Finder: more shards, and a failed try costs less. */
const MORE = 1.5, SAVED = 0.25;
const finds = (player) => { const query = { player, relic: "shard-finder", has: false }; api.emitCustomEvent("relics2010:has", query); return query.has; };
/** A whole number that comes to this over a while. */
const fair = (exact) => Math.floor(exact) + (chance() < exact % 1 ? 1 : 0);
/** Tells the achievements what somebody did. */
const did = (player, kind, amount = 1) => api.emitCustomEvent("relics2010:did", { player, kind, amount });
function found(player, boss) {
  const some = Rules.shardsFrom(boss, chance), more = { player, times: some && finds(player) ? MORE : 1 };
  // Whatever else gives more shards multiplies `times` here. All of it together never more than doubles them.
  api.emitCustomEvent("upgrade2010:shard-times", more);
  (boss ? shards : banked).add(player, some && more.times > 1 ? fair(some * Math.min(2, more.times)) : some);
  const which = Rules.coreFrom(boss, chance), stone = Rules.stoneFrom(boss, chance);
  if (which) cores[which].add(player, 1);
  if (stone) stones.add(player, 1);
  if (which || stone) save(player);
  for (const thing of [which && aCore(which), stone && `a ${Rules.STONE.name}`]) if (thing) everybody(`${player.getDisplayName()} found ${thing} at ${boss}!`);
}
/** So that not even a crash takes something this rare away. */
const save = (player) => api.emitCustomEvent("persistence:save", { player, reason: "ascension" });
const aCore = (which) => { const { name } = Rules.CORES[which]; return name.includes("'s ") ? name : `a ${name}`; };
function everybody(text) { for (const player of core.World.getPlayers()) player?.getPacketSender().sendTypedMessage(core.ChatType.BROADCAST, text); }

/** Whether something is missing for what it takes, and says what. */
function lacks(player, costs, count = (one) => has(player, one.id)) {
  const missing = costs.filter((one) => count(one) < one.need);
  if (missing.length) player.sendMessage(`You still need ${missing.map((one) => `${(one.need - count(one)).toLocaleString("en-US")} x ${one.name}`).join(", ")}.`);
  return missing.length > 0;
}
/** An ascension always works and is for good, so it asks first. */
function ask(player, item) {
  const costs = Rules.ascensionOf(Levels.kindOf(item.getId()), Levels.levelOf(item));
  if (lacks(player, costs)) return;
  chosen.set(player, item);
  window.panel.close(player);
  const again = () => { if (near(player)) show(player); };
  api.sendMultiChatboxPrompt(player, `Ascend your ${nameOf(item)}? This can't be undone.`, `Yes, use my ${costs[0].name} on it.`, () => ascend(player, item), "No, not now.", again);
}
function ascend(player, item) {
  if (turning.has(player)) stop(player);
  const costs = thingsOf(player).includes(item) && near(player) && Rules.ascensionOf(Levels.kindOf(item.getId()), Levels.levelOf(item));
  if (!costs || lacks(player, costs)) return;
  for (const { id, need } of costs) take(player, id, need);
  Levels.setLevel(item, Rules.ASCENDED);
  core.BonusManager.update(player);
  save(player);
  player.performGraphic(new core.Graphic(TRAIL, core.GraphicHeight.HIGH));
  player.sendMessage(`<col=6a1fa0>The core melts into your weapon. It is ${/^[aeiou]/i.test(nameOf(item)) ? "an" : "a"} ${nameOf(item)} now, for good!</col>`);
  show(player);
  ended.set(player, now() + STAYS);
  window.show(player, { ...viewOf(player), state: "risen" });
  wheel(player, { turn: "still", won: true });
}

/** One try. What comes of it is settled at once; the wheel only shows it, and a second click makes it stand still. */
function go(player) {
  if (turning.has(player)) return stop(player);
  const things = thingsOf(player), item = things[Math.max(0, things.indexOf(chosen.get(player)))];
  if (!item) return void player.sendMessage("Wear or carry Barrows, dragon gear, a dragon tool, or something as good as an abyssal whip.");
  if (!near(player)) return void player.sendMessage("You're too far from the rune ring.");
  const level = Levels.levelOf(item), next = Rules.tryFor(Levels.kindOf(item.getId()), level);
  if (level > Rules.MOST) return perks.show(player, item);
  if (!next) return Rules.ascensionOf(Levels.kindOf(item.getId()), level) ? ask(player, item) : void player.sendMessage(`Your ${nameOf(item)} is at max level.`);
  if (lacks(player, next.costs)) return;
  chosen.set(player, item);
  const name = item.getDefinition().getName(), before = viewOf(player), at = chance(), works = at * 100 < next.chance, less = !works && finds(player);
  for (const { id, need } of next.costs) take(player, id, less ? fair(need * (1 - SAVED)) : need);
  if (works) {
    Levels.setLevel(item, level + 1);
    core.BonusManager.update(player);
  }
  const view = { ...before, costs: before.costs.map((cost) => ({ ...cost, have: has(player, cost.id) })) };
  ended.delete(player);
  turning.set(player, { until: now() + TURNS, view, name, level, works, less });
  window.show(player, { ...view, state: "turning" });
  // The wheel stops right where the chance fell, green or red.
  wheel(player, { turn: "round", at, time: TURNS });
}
/** The wheel stands still: now everybody sees what came of it. */
function stop(player) {
  const { view, name, level, works, less } = turning.get(player);
  turning.delete(player);
  if (works) {
    did(player, "upgrade", level + 1);
    player.performGraphic(new core.Graphic(TRAIL, core.GraphicHeight.HIGH));
    player.sendMessage(`<col=6a1fa0>The runes sink into your ${name}. It is ${/^[aeiou]/i.test(name) ? "an" : "a"} ${Rules.named(name, level + 1)} now!</col>`);
  } else {
    player.performGraphic(new core.Graphic(FIZZLE, core.GraphicHeight.HIGH));
    player.sendMessage(`The runes go dark. ${less ? "Most of what you gave" : "What you gave"} is gone, but your ${Rules.named(name, level)} is unharmed.`);
  }
  tell(player);
  if (!window.panel.isOpen(player)) return;
  ended.set(player, now() + STAYS);
  window.show(player, { ...view, name: Rules.named(name, level + (works ? 1 : 0)), level: level + (works ? 1 : 0), state: works ? "won" : "lost" });
  wheel(player, { turn: "still", won: works });
}
/** Stops the wheel in time, or when its window is gone, and then shows the next try. */
function watch(player) {
  const open = window.panel.isOpen(player), spin = turning.get(player);
  if (spin && (!open || now() >= spin.until)) stop(player);
  else if (ended.has(player) && !open) ended.delete(player);
  else if (now() >= ended.get(player)) show(player);
}

/** What the mage gives for an item, or 0. He takes what players may trade, so nobody gives him what they can't get again. */
function payFor(item) {
  if (!item || item.isPresetItem?.() || item.isUntradeable?.() || Levels.levelOf(item)) return 0;
  const thing = core.ItemDefinition.forId(Levels.plainId(item.getId()));
  return thing.isPlayerTradeable() ? Rules.paysFor(Levels.kindOf(item.getId()), thing.getGuidePrice()) : 0;
}
function sacrifice(player, item, count) {
  const pack = player.getInventory(), slot = pack.getItems().indexOf(item), each = payFor(item);
  if (slot < 0 || !each || !near(player)) return;
  const some = Math.min(count, item.getAmount()), name = nameOf(item);
  if (some < item.getAmount() && !pack.getFreeSlots() && !pack.contains(TOKEN)) return void player.sendMessage("You have no room for the tokens.");
  pack.deleteAtSlot(slot, some);
  pack.add(new core.Item(TOKEN, each * some), true);
  did(player, "sacrifice");
  did(player, "markTokens", each * some);
  player.sendMessage(`The Dark mage takes your ${some > 1 ? `${some} x ` : ""}${name} and gives you <col=6a1fa0>${(each * some).toLocaleString("en-US")} upgrade tokens</col>.`);
}
/** What he gives for making an item plain again, or 0 when it is, or when it is ascended: nothing undoes that. */
const backFor = (item) => { const level = Levels.levelOf(item), kind = level && Levels.kindOf(item.getId()); return kind && level <= Rules.MOST ? Rules.givesBack(kind, level) : 0; };
function downgrade(player, item) {
  const pack = player.getInventory(), tokens = backFor(item), name = nameOf(item);
  if (!tokens || !pack.getItems().includes(item) || !near(player)) return;
  if (!pack.getFreeSlots() && !pack.contains(TOKEN)) return void player.sendMessage("You have no room for the tokens.");
  Levels.clear(player, item);
  pack.add(new core.Item(TOKEN, tokens), true);
  player.sendMessage(`The Dark mage draws the runes out of your ${name} and gives you <col=6a1fa0>${tokens.toLocaleString("en-US")} upgrade tokens</col>.`);
}
/** What the mage says, one window after the other. */
function speak(player, ...lines) {
  const { DialogueChainBuilder, NpcDialogue, EndDialogue } = core, chain = new DialogueChainBuilder();
  lines.forEach((line, i) => chain.add(new NpcDialogue(i, MAGE, line)));
  player.getDialogueManager().startDialogues(chain.add(new EndDialogue(lines.length)));
}
const WANTS = "Bring me weapons and armour, as good as an abyssal whip or better, that players can trade.";
function offer(player, item) {
  if (Levels.levelOf(item) > Rules.MOST) return void speak(player, "That one is ascended. Nobody can undo that, not even me.");
  const back = backFor(item);
  if (back) return void api.sendMultiChatboxPrompt(player, `Downgrade your ${nameOf(item)}? Shards and supplies stay gone.`, `Yes, make it plain for ${back.toLocaleString("en-US")} tokens.`, () => downgrade(player, item), "No.", () => {});
  const each = payFor(item), count = item.getAmount(), name = nameOf(item);
  if (!each) return void speak(player, `I have no use for that. ${WANTS}`);
  const rest = count > 1 ? [`Yes, all ${count}, for ${(each * count).toLocaleString("en-US")} tokens.`, () => sacrifice(player, item, count)] : [];
  api.sendMultiChatboxPrompt(player, `Sacrifice your ${name} for good?`, `Yes, ${count > 1 ? "one, " : ""}for ${each} tokens.`, () => sacrifice(player, item, 1), ...rest, "No.", () => {});
}
/** At most this many answers fit in the chat box, with the one that ends it. */
const ANSWERS = 4;
function talk(event) {
  if (!event.npc?.homeUpgrade || event.clickType !== 1) return;
  event.handled = true;
  const { player } = event, seen = new Set(), items = Levels.held(player.getInventory()).filter((item) => (backFor(item) || payFor(item)) && !seen.has(nameOf(item)) && seen.add(nameOf(item)));
  if (!items.length) return void speak(player, WANTS, "I pay in upgrade tokens, and the rune ring takes those.", "I can also make an upgraded item plain again, for most of its tokens.");
  api.sendMultiChatboxPrompt(player, items.length > ANSWERS ? "What do you bring me? Use anything else on me." : "What do you bring me?",
    ...items.slice(0, ANSWERS).flatMap((item) => [backFor(item) ? `Downgrade ${nameOf(item)} (${backFor(item).toLocaleString("en-US")} tokens)` : `Sacrifice ${nameOf(item)} (${payFor(item)} tokens)`, () => offer(player, item)]), "Nothing.", () => {});
}
function hold(event) {
  if (!event.target?.homeUpgrade) return;
  event.handled = true;
  const item = event.player.getInventory().getItems()[event.slot];
  if (item?.getId() === event.itemId) offer(event.player, item);
}

/** Somebody who kills another player gets the item, but plain. Told right as it changes hands: see `edits.mjs`. */
function lost({ player, item }) {
  if (!Levels.levelOf(item)) return;
  const name = nameOf(item);
  Levels.clear(player, item);
  player.sendMessage(`The runes left your ${name} as you died.`);
}

/** Some weapons can be taken apart for what's in them. An ascended one can't. */
function spare(event) {
  if (!(Levels.levelOf(event.item) > Rules.MOST)) return;
  const option = `${event.option ?? ""}`.toLowerCase();
  if (option !== "revert" && !(option === "dismantle" && /^eye of ayak/i.test(event.item.getDefinition().getName()))) return;
  event.handled = true;
  event.player.sendMessage("You can't take an ascended weapon apart.");
}

/** Tells a player's game which of its items have a level, for their names. */
function tell(player) {
  // Not before the wheel stands still.
  if (turning.has(player)) return;
  const bank = player.getInterfaceId() === 12 ? core.Bank.layout(player).map(({ item }) => item) : [], trade = player.getTrading?.();
  const trading = trade && trade.getState() >= core.TradeState.TRADE_SCREEN, offers = (one) => (trading && one ? one.getTrading().getContainer().getItems() : []);
  const places = { pack: player.getInventory().getItems(), worn: player.getEquipment().getItems(), bank, mine: offers(player), theirs: offers(trade?.getInteract?.()) };
  const levels = Object.fromEntries(Object.entries(places).map(([place, items]) => [place, Levels.listOf(items)]));
  const more = { player, places, more: {} };
  api.emitCustomEvent("upgrade2010:shown", more);
  Object.assign(levels, more.more);
  const words = JSON.stringify(levels);
  if (sent.get(player) === words) return;
  sent.set(player, words);
  player.getSession()?.sendClientPacket?.(core.encodePluginMessage(CHANNEL, levels));
}
function look() {
  for (const player of core.World.getPlayers()) {
    if (!player?.isRegistered() || player.isPlayerBot?.()) continue;
    Levels.look(player);
    watch(player);
    shards.hand(player);
    for (const one of [...Object.values(cores), stones]) one.hand(player);
    banked.hand(player);
    tell(player);
  }
}

module.exports = {
  name: "Upgrade",
  description: "The rune ring at home makes weapons and armour stronger and tools faster, for tokens from the Dark mage, shards from bosses and supplies.",
  register(given, { roll = Math.random, locked, clock = Date.now } = {}) {
    api = given;
    core = api.core;
    chance = roll;
    now = clock;
    Levels.init(core);
    window = make({ choose, go });
    window.panel.register(api);
    const owed = {
      api, item: SHARD, locked, together: true,
      full: () => "You found rune shards! You get them as soon as you have room for them.",
      got: (count, inBank) => `<col=6a1fa0>You find ${count > 1 ? `${count} rune shards` : "a rune shard"}.</col>${inBank ? ` ${count > 1 ? "They're" : "It's"} in your bank.` : ""}`,
    };
    shards = makeOwed({ ...owed, key: OWED });
    banked = makeOwed({ ...owed, key: BANKED, banked: true });
    cores = Object.fromEntries(Object.entries(Rules.CORES).map(([id, { item, name }]) => [id, makeOwed({
      api, item, locked, together: true, key: `upgrade2010:core-${id}`,
      full: () => `You found ${aCore(id)}! You get it as soon as you have room for it.`,
      got: (count, inBank) => `<col=6a1fa0>You find ${count > 1 ? `${count} x ${name}` : aCore(id)}!</col> ${inBank ? "It's in your bank." : "The rune ring at home can ascend a weapon with it."}`,
    })]));
    // Shards from elsewhere, such as a chest: the same ones, handed over the same way.
    api.onCustomEvent("upgrade2010:find-shards", ({ player, count }) => { shards.add(player, count); shards.hand(player); });
    stones = makeOwed({
      api, item: Rules.STONE.item, locked, together: true, key: "upgrade2010:perk-stones",
      full: () => `You found a ${Rules.STONE.name}! You get it as soon as you have room for it.`,
      got: (count, inBank) => `<col=6a1fa0>You find ${count > 1 ? `${count} x` : "a"} ${Rules.STONE.name}!</col> ${inBank ? "It's in your bank." : "The rune ring at home can put a perk on an ascended weapon with it."}`,
    });
    perks = Perks.make({ api, near, nameOf, has, take, lacks, save, thingsOf, shine: (player) => player.performGraphic(new core.Graphic(TRAIL, core.GraphicHeight.HIGH)) });
    api.registerBonusProvider({ apply: Levels.strengthen });
    api.onCustomEvent("upgrade2010:perks-worn", (query) => { query.bonuses = Levels.perksWorn(query.player); });
    Tools.register(api, chance);
    api.onCustomEvent("prestige2010:killed", ({ player, boss }) => found(player, boss));
    api.onCustomEvent("upgrade2010:open", ({ player }) => show(player));
    api.onServerStartup(() => {
      const [x, y] = Islands.world(Islands.MAGE), npc = api.spawnNpc({ id: MAGE, x, y, z: 0, wanderRadius: 0, direction: Islands.FACING.E.person });
      if (npc) npc.homeUpgrade = true;
    });
    api.onPlayerLogin(({ player }) => sent.delete(player));
    api.onPlayerLogout(({ player }) => { if (turning.has(player)) stop(player); });
    api.onBeforeNpcInteraction(talk);
    api.onItemOnNpc(hold);
    api.onCustomEvent("upgrade2010:taken", lost);
    api.onItemAction(spare);
    // A save right after something was made anew has its level too.
    api.onCustomEvent("persistence:window-items", ({ player }) => { if (!player.isPlayerBot?.()) Levels.look(player); });
    everyTick(look);
  },
};
