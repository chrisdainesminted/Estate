/** What the relics do. `has(player, relic)` says who has one; Has.Relics.js is how other files of the game ask. */
const path = require("path");
const { quicker } = require("../prestige/Boons.Prestige");
const Bank = require("../prestige/Bank.Prestige");
const { kindOf } = require("../prestige/Souls.Prestige");

const READY = "relics2010:not-today", REST = 15 * 60_000, LEFT = 10;
const MADE = ["Cooking", "Smithing", "Crafting", "Herblore"];
/** Half as fast: every loss of a boosted level waits for one more minute. The game's own clock, in milliseconds. */
const FADES = "potions:boost-cycle", FADE = 60_000, TICK = 600;
const FURTHEST = 10;
/** The game's marks: a boss, and the two parts of the collection log with what bosses and raids drop. */
const BOSS_PARAM = 1361, LOGS = [471, 472], CATEGORIES = 683, ITEMS = 690;
/** Loot that comes out of a chest or a crate instead of a boss itself. */
const CHESTS = new Set(["Chambers of Xeric", "Theatre of Blood", "Tombs of Amascut", "Barrows", "Moons of Peril", "The Gauntlet", "The Corrupted Gauntlet", "Fortis Colosseum", "Zalcano", "Tempoross", "Wintertodt", "Doom of Mokhaiotl"]);

function register(api, has, { roll = Math.random, now = Date.now } = {}) {
  const { core } = api;
  const own = (entity) => (entity?.isPlayer?.() ? entity.getAsPlayer?.() ?? entity : null);
  const holds = (entity, relic) => { const player = own(entity); return player && has(player, relic) ? player : null; };
  /** A number times something, and by chance one more for what is left over, so that small numbers gain as much. */
  const times = (number, by) => { const exact = number * by, whole = Math.floor(exact + 1e-9); return whole + (roll() < exact - whole - 1e-9 ? 1 : 0); };
  const spam = (player, words) => player.getPacketSender().sendTypedMessage?.(core.ChatType.SPAM, words);

  // ---- bosses ----
  let names;
  /** Every boss by its name: the game's own mark misses some of the newer ones, which are in the kill log or in our teleports. */
  function isBoss(npc) {
    const id = typeof npc === "number" ? npc : npc?.getId?.(), known = core.CacheDefinitions.getNpc(id);
    if (!known) return false;
    if (npc?.dungeonFight || Number.isInteger(known.params?.get?.(BOSS_PARAM))) return true;
    names ??= new Set([...require("../prestige/Seal.Prestige").names(), ...require("../prestige/Boons.Prestige").namesOfBosses(core)].map(kindOf));
    return names.has(kindOf(known.name ?? ""));
  }

  // ---- how you skill ----
  function doubles(player, itemId, amount = 1) {
    if (!(itemId > 0) || !(amount > 0)) return;
    // One roll with the better chance: the relic's, or what an event gives everybody (events/server).
    const relic = holds(player, "double-haul"), event = { player, chance: 0 };
    api.emitCustomEvent("relics2010:double-chance", event);
    const chance = Math.max(relic ? 1 / 3 : 0, event.chance);
    if (!chance || roll() >= chance) return;
    const who = relic ? "Your relic" : "Golden Rush";
    // Where something comes in another form, such as a bank note (ashen/server), so does its double.
    const form = { player, itemId };
    api.emitCustomEvent("relics2010:double-item", form);
    // What is found inside a game of its own stays in there.
    const pack = player.getInventory(), more = new core.Item(form.itemId, amount);
    const spot = pack.getAddableAmount(more) >= amount ? { to: pack, id: form.itemId } : player.getPrivateArea?.() ? null : Bank.spotFor(api, player, form.itemId, { any: true });
    if (!spot) return;
    spot.to.add(new core.Item(spot.id, amount), true);
    spam(player, `${who} gives you double.${spot.to === pack ? "" : " It went to your bank."}`);
  }
  api.onCustomEvent("woodcutting:success", ({ player, itemId, logAmount }) => doubles(player, itemId, logAmount || 1));
  for (const event of ["mining:success", "fishing:success"]) api.onCustomEvent(event, ({ player, itemId, amount }) => doubles(player, itemId, amount ?? 1));
  api.onCustomEvent("skills:action-interval", (request) => {
    if (request.skill && MADE.includes(request.skill.getName()) && holds(request.player, "fast-maker")) request.ticks = quicker(request.ticks, 2, roll);
  });
  api.onCustomEvent("farming:player-growth-rate", (own) => { if (holds(own.player, "green-thumb")) own.rate *= 2; });
  api.onCustomEvent("farming:plant-rules", (rules) => { if (holds(rules.player, "green-thumb")) rules.diseaseFree = rules.undying = true; });

  // ---- what lasts longer ----
  api.registerRunEnergyDrainModifier((entity, drain) => (holds(entity, "light-feet") ? 0 : drain));
  api.onCustomEvent("ranged:ammo-saving", (shot) => {
    if (!holds(shot.player, "deep-quiver") || /chinchompa/i.test(core.ItemDefinition.forId(shot.itemId)?.getName?.() ?? "")) return;
    for (let left = shot.amount - (shot.saved | 0); left > 0; left--) if (roll() < 3 / 4) shot.saved++;
  });
  api.onCustomEvent("magic:rune-saving", (cast) => { if (!cast.saved && holds(cast.player, "rune-well") && roll() < 1 / 2) cast.saved = true; });

  // ---- where you go (clues, bound items and tokens ask from their own files) ----
  api.onCustomEvent("slayer:task-reward", (reward) => { if (holds(reward.player, "slayer-lord")) reward.multiplier *= 1.5; });
  const onTask = (player, npc) => { const query = { player, npc, onTask: false }; api.emitCustomEvent("slayer:on-task", query); return query.onTask === true; };

  // ---- loot ----
  api.onCustomEvent("npc-drops:generated", (event) => {
    const { player, npc, npcId, drops } = event;
    if (event.handled || !drops.length || !holds(player, "double-drop") || isBoss(npc ?? npcId) || roll() >= 1 / 10) return;
    // Clue scrolls, keys and the like there can only be one of stay one.
    const again = drops.filter(({ itemId }) => itemId > 0 && core.ItemDefinition.forId(itemId).isPlayerTradeable()).map((drop) => ({ ...drop }));
    if (!again.length) return;
    drops.push(...again);
    player.sendMessage("<col=a05a00>Your relic makes it drop its loot twice!</col>");
  });
  let rare;
  /** What the collection log knows bosses and raids for. */
  const isRare = (name) => {
    rare ??= new Set(LOGS.flatMap((log) => {
      const { CacheDefinitions: cache } = core, parts = cache.getEnumValues(Number(cache.getStructParams(log).get(CATEGORIES)));
      return [...parts.values()].flatMap((part) => [...cache.getEnumValues(Number(cache.getStructParams(Number(part)).get(ITEMS))).values()]);
    }).map((id) => (cacheName(Number(id)) ?? "").toLowerCase()).filter(Boolean));
    return rare.has(String(name ?? "").toLowerCase());
  };
  const cacheName = (id) => core.ItemDefinition.forId(id)?.getName?.();
  const luck = (player, rules) => { if (holds(player, "lucky-star")) rules.push({ pattern: { test: isRare }, multiplier: 1.05 }); };
  api.onCustomEvent("npc-drops:chance", ({ player, npc, npcId, rules }) => { if (isBoss(npc ?? npcId)) luck(player, rules); });
  api.onCustomEvent("drops:chance", ({ player, source, rules }) => { if (CHESTS.has(source)) luck(player, rules); });

  // ---- what keeps you alive ----
  api.onCustomEvent("stats:boost-decay", (pause) => {
    const due = Number(pause.player.getAttribute(FADES));
    if (due > 0 && holds(pause.player, "long-brew") && core.World.getProcessCycle() * TICK < due + FADE) pause.allowed = false;
  });
  api.registerPrayerDrainRateModifier((entity, drain) => (holds(entity, "calm-prayer") ? drain * 0.75 : drain));
  api.persistAttribute(READY);
  api.onPlayerBeforeDeath((event) => {
    const { player } = event;
    if (event.preventDeath || !holds(player, "not-today") || now() < (Number(player.getAttribute(READY)) || 0)) return;
    event.preventDeath = true;
    player.setHitpoints(Math.min(LEFT, player.getSkillManager().getMaxLevel(core.Skill.HITPOINTS)));
    player.setAttribute(READY, now() + REST);
    player.sendMessage("<col=a31515>Not today! Your relic saves you from death. It can do that again in 15 minutes.</col>");
  });

  // ---- how you fight ----
  for (const [style, relic] of [["Melee", "sharp-blade"], ["Ranged", "keen-eye"], ["Magic", "bright-mind"]]) {
    api[`register${style}HitModifier`]((entity, base) => (holds(entity, relic) ? base * 1.05 : base));
  }
  api.registerIncomingDamageModifier((entity, hit, { type } = {}) => {
    if (type === core.CombatType.MELEE && hit.getDamage() > 0 && holds(entity, "sharp-blade")) hit.setDamage(times(hit.getDamage(), 0.95));
  }, { reducesRoll: true });
  api.onCombatAttackDistance((shot) => {
    if (shot.combatType === core.CombatType.RANGED && shot.distance < FURTHEST && holds(shot.attacker, "keen-eye")) shot.distance++;
  });
  api.onCombatHitRoll((hit) => {
    if (hit.combatType === core.CombatType.MAGIC && holds(hit.attacker, "bright-mind") && roll() < 1 / 20) hit.forceAccurate = hit.forceMaxHit = true;
  });

  // ---- what you are best at ----
  api.onCustomEvent("combat-special:regenerate", (back) => { if (holds(back.player, "second-wind")) back.amount = Math.round(back.amount * 1.5); });
  api.onCombatHitDamage(({ attacker, target, damage }) => {
    if (!(damage.getDamage() > 0) || !target?.isNpc?.()) return;
    const by = (holds(attacker, "boss-hunter") && isBoss(target) ? 1.1 : 1) * (holds(attacker, "slayer-lord") && onTask(own(attacker), target) ? 1.05 : 1);
    if (by > 1) damage.setDamage(times(damage.getDamage(), by));
  });
  api.onCanGainExperience((event) => { if (holds(event.player, "golden-hands")) event.multiplier *= 1.1; });
  return { isBoss, isRare };
}

module.exports = { register, CHESTS, READY };
