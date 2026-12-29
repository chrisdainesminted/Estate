/** Hands out what a world boss leaves behind, to everybody who helped, and brings its pet into the game. */
const Common = require("../dungeoneering/Common.Dungeoneering");
const Bank = require("../prestige/Bank.Prestige");
const { inside } = require("./Solgrim.WorldBoss");
const { GEAR, PET, COINS, COMMON, helpers, lootFor } = require("./Rules.WorldBoss");

let api, core;
const numbers = new Map();
const noted = (id) => { const { note, noteTemplate, stackability } = core.CacheDefinitions.getItem(id); return stackability !== 1 && !(noteTemplate >= 0) && note > 0 ? note : id; };

/** Under their feet on the island, where only they see it. Whoever has left gets it in the bank. */
function give(player, id, count) {
  if (inside(player) && player.getHitpoints() > 0) return void core.ItemOnGroundManager.registerNonGlobals(player, new core.Item(noted(id), count), player.getLocation().clone());
  const spot = Bank.spotFor(api, player, id, { any: true });
  if (spot) spot.to.add(new core.Item(spot.id, count), true);
  else core.ItemOnGroundManager.registerNonGlobals(player, new core.Item(noted(id), count), player.getLocation().clone());
}
/** Everybody's loot. Answers the names of the best. */
function share(fight, random = Math.random) {
  const shares = helpers(fight.damage), special = [];
  for (const one of shares) {
    const player = core.World.getPlayerByName(one.name);
    if (!player?.isRegistered()) continue;
    const { coins, things, gear, pet } = lootFor(one, random), away = !inside(player);
    give(player, COINS, coins);
    for (const [name, count] of things) { const id = numbers.get(name); if (id) give(player, id, count); }
    if (gear) { give(player, gear.item, 1); special.push(`${player.getDisplayName()} found ${gear.name}!`); }
    if (pet) api.emitCustomEvent("pets:award", { player, itemId: PET.item });
    player.sendMessage(`<col=b08000>You did ${one.damage.toLocaleString("en")} damage to Solgrim${one.top ? ", one of the best three" : ""}. Your loot is ${away ? "in your bank" : "at your feet"}.</col>`);
    api.emitCustomEvent("relics2010:did", { player, kind: "boss", name: "Solgrim" });
  }
  for (const text of special) for (const player of core.World.getPlayers()) player?.getPacketSender().sendTypedMessage(core.ChatType.BROADCAST, text);
  return shares.slice(0, 3).map(({ name }) => core.World.getPlayerByName(name)?.getDisplayName?.() ?? name);
}

function attach(given) {
  api = given;
  core = api.core;
  api.onCustomEvent("pets:extensions", (request) => request.pets.push({ petId: PET.npc, itemId: PET.item, enumName: "DOMINION_SOLGRIM", reclaimable: false }));
  api.onServerStartup(() => {
    const wanted = new Set(COMMON.things.map(([name]) => name));
    for (let id = 0; id < 30_000 && numbers.size < wanted.size; id++) {
      const thing = core.CacheDefinitions.getItem(id);
      if (thing && wanted.has(thing.name) && !numbers.has(thing.name) && !(thing.noteTemplate >= 0) && !(thing.placeholderTemplate >= 0)) numbers.set(thing.name, id);
    }
    const missing = [...wanted].filter((name) => !numbers.has(name));
    if (missing.length) console.warn(`[worldboss] nothing is called: ${missing.join(", ")}`);
  });
}

module.exports = { attach, share, GEAR };
