/**
 * Slayer contracts: one in three new tasks from a master comes with a challenge. The master offers it once the talk
 * is over, and it pays when the task is finished without breaking it. The numbers and words are in Rules.Contracts.js.
 */
const path = require("path");
const Rules = require("./Rules.Contracts");

/** The contract with the task it is for, the shards still owed, whether a task is under way, and no rolling until one is finished. */
const CONTRACT = "contracts2010:contract", OWED = "contracts2010:owed", OPEN = "contracts2010:open", DRY = "contracts2010:dry";
let api, core;
/** Who has an offer to hear, when each clock was last read, and what a finishing task has paid. */
const waiting = new Set(), seen = new WeakMap(), paying = new WeakMap();

const slayer = (name) => require(path.join(__dirname, "../../skills/slayer", `${name}.Slayer`));
const isReal = (player) => Boolean(player?.isPlayer?.()) && !player.isPlayerBot?.();
const tell = (player, words) => player.sendMessage(`<col=a05a00>${words}</col>`);
const get = (player) => player.getAttribute(CONTRACT) ?? null;
const keep = (player, contract) => player.setAttribute(CONTRACT, contract);
const drop = (player) => { waiting.delete(player); keep(player, null); };
const sameTask = (contract, task) => Boolean(task) && task.taskId === contract.task && task.bossId === contract.boss
  && task.masterId === contract.master && task.original === contract.original;

/** The contract while it is still for the task in hand. Otherwise it is over: the task was given up or changed. */
function standing(player) {
  const contract = get(player);
  if (!contract) return null;
  const task = slayer("Tasks").current(player);
  // An offer nobody answered lapses with the first kill.
  if (sameTask(contract, task) && (contract.accepted || task.count === contract.count)) return contract;
  drop(player);
  if (contract.accepted && !contract.broken && !sameTask(contract, task)) tell(player, "Your contract is over: that task is gone.");
  return null;
}

// ---- a new task ----

let toughness = new Map();
/** The middle hitpoints of the monsters that count for a task, read once. */
function hitpointsOf(taskId, bossId) {
  const key = `${taskId}:${bossId}`;
  if (!toughness.has(key)) {
    const Data = slayer("Data"), found = [];
    for (let id = 0, total = core.CacheDefinitions.getCounts().npcs; id < total; id++) {
      const type = core.CacheDefinitions.getNpc(id);
      if (!type?.name || !(type.actions ?? []).includes("Attack")) continue;
      if (taskId === Data.BOSS_TASK_ID ? !Data.isBossNpc(bossId, type.name) : Data.isBoss(id) || !Data.npcCountsFor(taskId, id, type.name)) continue;
      const hitpoints = core.NpcDefinition.forId(id)?.getHitpoints?.();
      if (hitpoints > 0) found.push(hitpoints);
    }
    found.sort((a, b) => a - b);
    toughness.set(key, found[found.length >> 1] ?? 100);
  }
  return toughness.get(key);
}

function assigned({ player, master }) {
  if (!isReal(player)) return;
  const masterData = slayer("Data").get().masters.get(master);
  // Turael's free swap of an unfinished task rolls nothing, so nobody fishes for a contract.
  if (masterData?.replacesTasks && player.getAttribute(OPEN)) player.setAttribute(DRY, true);
  player.setAttribute(OPEN, true);
  drop(player);
  // A task picked with the Slayer gem is nobody's offer.
  if (player.fromGem || player.getAttribute(DRY)) return;
  const task = slayer("Tasks").current(player);
  if (!task) return;
  const boss = task.bossId > 0;
  const rolled = Rules.roll({ taskId: task.taskId, name: task.task?.displayName ?? "", boss, count: task.count,
    get hitpoints() { return hitpointsOf(task.taskId, task.bossId); } });
  if (!rolled) return;
  keep(player, { ...rolled, task: task.taskId, boss: task.bossId, master: task.masterId, original: task.original, count: task.count, accepted: false, broken: false });
  waiting.add(player);
}

const heads = new Map();
/** The master's own head for the talk. */
function headOf(master) {
  if (!heads.has(master.id)) {
    let found = null;
    for (let id = 0, total = core.CacheDefinitions.getCounts().npcs; id < total && found === null; id++) {
      const type = core.CacheDefinitions.getNpc(id);
      if (master.names.includes(type?.name) && (type.actions ?? []).includes("Assignment")) found = id;
    }
    heads.set(master.id, found);
  }
  return heads.get(master.id);
}

function answer(player, yes) {
  player.getPacketSender().sendInterfaceRemoval();
  const contract = standing(player);
  if (!contract || contract.accepted) return;
  if (!yes) return void drop(player);
  contract.accepted = true;
  if (contract.kind === "time") { contract.left = contract.minutes * 60000; seen.set(player, Date.now()); }
  keep(player, contract);
  tell(player, `You took the contract: ${Rules.short(contract)}.`);
}

function offer(player) {
  const contract = standing(player);
  if (!contract || contract.accepted) return;
  // A shared task is left alone: a partner's kills are not yours to answer for.
  if (slayer("Tasks").partnerTask(player)) return drop(player);
  const master = slayer("Data").get().masters.get(contract.master), head = headOf(master);
  const { DialogueChainBuilder, NpcDialogue, OptionDialogue } = core;
  // Mortimer only pays points for a task that has them on it.
  const Data = slayer("Data"), modifier = slayer("Tasks").current(player).modifier;
  const words = Rules.offerLine(contract, master.points > 0 || (master.id === Data.MORTIMER && modifier?.id === Data.MODIFIER.POINTS));
  const options = new OptionDialogue(head === null ? 0 : 1, { executeOption: (option) => answer(player, Number(option) === 1) }, "Yes, I'll take it", "No, just the task");
  const chain = new DialogueChainBuilder();
  if (head === null) tell(player, words);
  else chain.add(new NpcDialogue(0, head, words));
  player.getDialogueManager().startDialogues(chain.add(options));
}

// ---- keeping to it ----

function broken(player, contract, used) {
  contract.broken = true;
  keep(player, contract);
  tell(player, Rules.brokenLine(contract, used));
}

/** A hit between a player and a monster: one of the task's monsters can break the contract. */
function fought(player, npc, hit, fromPlayer) {
  const contract = isReal(player) ? get(player) : null;
  if (!contract?.accepted || contract.broken || contract.kind === "time" || !npc?.isNpc?.()) return;
  const Tasks = slayer("Tasks"), task = Tasks.current(player);
  if (!sameTask(contract, task) || !Tasks.countsFor(task, npc, player)) return;
  if (contract.kind === "prayer") {
    if (player.getPrayerActive().some(Boolean)) broken(player, contract);
  } else if (fromPlayer) {
    const used = Rules.STYLES[[core.CombatType.MELEE, core.CombatType.RANGED, core.CombatType.MAGIC].indexOf(hit?.getCombatType?.())];
    if (used && used !== contract.style) broken(player, contract, used);
  }
}

/** Takes the time played off a timed contract. Time logged out does not count. */
function clock(player, now = Date.now()) {
  const contract = get(player);
  if (!contract?.accepted || contract.broken || contract.kind !== "time") return;
  const since = seen.get(player);
  seen.set(player, now);
  if (since === undefined) return;
  contract.left -= now - since;
  if (contract.left <= 0) { contract.left = 0; broken(player, contract); } else keep(player, contract);
}

// ---- the reward ----

/** Hands over owed shards: to the pack, else the bank. What fits nowhere stays owed. */
function hand(player) {
  const owed = Number(player.getAttribute(OWED)) || 0;
  if (owed <= 0) return;
  const pack = player.getInventory();
  const spot = pack.getAddableAmount(new core.Item(Rules.SHARD, owed)) >= owed ? { to: pack, id: Rules.SHARD }
    : require("../prestige/Bank.Prestige").spotFor(api, player, Rules.SHARD);
  if (!spot) return;
  player.setAttribute(OWED, 0);
  spot.to.add(new core.Item(spot.id, owed), true);
  if (spot.to !== pack) tell(player, "Your pack is full, so your rune shards went to your bank.");
}

function finished({ player, master }) {
  if (!isReal(player)) return;
  player.setAttribute(OPEN, false);
  player.setAttribute(DRY, false);
  clock(player);
  const contract = get(player);
  drop(player);
  if (!contract?.accepted || contract.broken || contract.master !== master) return;
  const paid = { points: 0, multiplier: 1 };
  paying.set(player, paid);
  // The task's points are worked out right after this, so the bonus waits for them.
  queueMicrotask(() => {
    paying.delete(player);
    const bonus = paid.points ? Rules.bonusPoints(paid.points, paid.reward?.multiplier ?? paid.multiplier) : 0;
    player.setAttribute(OWED, (Number(player.getAttribute(OWED)) || 0) + Rules.SHARDS);
    if (bonus > 0) slayer("Tasks").grantPoints(player, bonus);
    // After the game's own lines about the task, which come a tick later.
    core.TaskManager.submit(new (class extends core.Task {
      constructor() { super(1, false); }
      execute() {
        this.stop();
        tell(player, `Contract done! ${bonus > 0 ? `${bonus} more Slayer points and ` : ""}${Rules.SHARDS} rune shards.`);
        hand(player);
      }
    })());
  });
}

/** Checking the task says how the contract stands, or asks again while nothing is killed yet. */
function checked({ player }) {
  if (!isReal(player)) return;
  clock(player);
  const contract = standing(player);
  if (!contract) return;
  if (contract.accepted) tell(player, Rules.statusLine(contract));
  else waiting.add(player);
}

function register(given) {
  api = given;
  core = api.core;
  api.persistAttribute(CONTRACT, null);
  for (const key of [OWED, OPEN, DRY]) api.persistAttribute(key, null);
  const on = (event, act) => api.onCustomEvent(event, act);
  on("slayer:task-assigned", assigned);
  on("slayer:partner-task-assigned", ({ player, partner }) => { for (const one of [player, partner]) if (one) drop(one); });
  on("slayer:on-task-kill", ({ player }) => { if (isReal(player)) standing(player); });
  on("slayer:task-completed", finished);
  on("slayer:task-reward", (reward) => { const paid = paying.get(reward.player); if (paid) paid.reward = reward; });
  on("slayer:points-earned", ({ player, points }) => { const paid = paying.get(player); if (paid) paid.points = points; });
  // The Slayer gem's free skip: nothing is rolled again until a task is finished.
  on("contracts2010:gave-up", ({ player }) => { player.setAttribute(DRY, true); standing(player); });
  on("contracts2010:checked", checked);
  on("npc-dialogue:choice", ({ player, option }) => { if (option === "I need another assignment.") checked({ player }); });
  // Prayer is looked at as a hit is rolled and again as it lands.
  api.onCombatHitDamage(({ attacker, target, hit }) => {
    if (hit?.isStatusDamage?.()) return;
    if (attacker?.isPlayer?.()) fought(attacker.getAsPlayer(), target, hit, true);
    else if (target?.isPlayer?.()) fought(target.getAsPlayer(), attacker, hit, false);
  });
  api.onNpcHitModify(({ npc, hit }) => {
    const by = hit?.getAttacker?.();
    if (by?.isPlayer?.() && !hit.isStatusDamage?.()) fought(by.getAsPlayer(), npc, hit, true);
  });
  api.onPlayerHitModify(({ player, hit }) => fought(player, hit?.getAttacker?.(), hit, false));
  api.onPlayerLogin(({ player }) => {
    if (!isReal(player)) return;
    seen.set(player, Date.now());
    const contract = get(player);
    if (contract && !contract.accepted) waiting.add(player);
    hand(player);
  });
  api.onPlayerLogout(({ player }) => { if (!isReal(player)) return; clock(player); seen.delete(player); waiting.delete(player); });
  api.onServerStartup(() => {
    let ticks = 0;
    core.TaskManager.submit(new (class extends core.Task {
      constructor() { super(1, false); }
      execute() {
        // The master speaks once whatever is on the screen has closed.
        for (const player of waiting) {
          if (!player.isRegistered()) waiting.delete(player);
          else if (!player.getDialogueManager().isActive() && !(player.getInterfaceId() > 0)) { waiting.delete(player); offer(player); }
        }
        if (++ticks % 5) return;
        for (const player of core.World.getPlayers()) {
          if (!player?.isRegistered?.() || !isReal(player)) continue;
          hand(player);
          if (!get(player)) continue;
          clock(player);
          if (get(player).accepted) standing(player);
        }
      }
    })());
  });
}

module.exports = { name: "Contracts", description: "Slayer contracts: a challenge with some tasks, for more points and rune shards.", register, OWED, CONTRACT };
