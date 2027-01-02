/** The Dominion Guide at home, and the six first steps: both there for who wants them, and easy to walk past. */
const path = require("path");
const Steps = require("./Steps.Guide");
const Window = require("./Window.Guide");
const Talk = require("./Talk.Guide");

const GUIDE = 40013, TALK = 1, SAVED = "guide2010:steps", RATE = "modes2010:rate";
/** The Collection Log's two windows. */
const LOG = new Set([621, 908]);
/** How long after choosing how to play the Guide speaks up, so that the other window is gone. */
const WAIT = 1200;
const ORANGE = "c04000", GREEN = "006000";

let core, api, window, talk, Islands;
const stepsOf = (player) => Steps.read(player.getAttribute(SAVED));
const save = (player, steps) => player.setAttribute(SAVED, steps);
const hasNoBank = (player) => { const query = { player, mode: "none" }; api.emitCustomEvent("ironman:mode", query); return query.mode === "ultimate"; };
const atHome = (player) => {
  const at = player.getLocation(), { minX, maxX, minY, maxY } = Islands.ZONE;
  return at.getX() >= minX && at.getX() <= maxX && at.getY() >= minY && at.getY() <= maxY && !player.getPrivateArea?.();
};
const stacks = (id) => core.ItemDefinition.forId(id).isStackable();

/** Puts all of these things in somebody's pack, or none. */
function toPack(player, things) {
  const pack = player.getInventory();
  if (Steps.placesFor(things, (id) => pack.getAmount(id), stacks) > pack.getFreeSlots()) return false;
  for (const [id, count] of things) pack.add(new core.Item(id, count), true);
  return true;
}
/** The same for their bank, which keeps things as they are and not as notes. */
function toBank(player, things) {
  const { Bank, Item, ItemDefinition } = core;
  const spots = things.map(([id, count]) => { const item = new Item(ItemDefinition.unnotedId(id), count); return { item, tab: player.getBank(Bank.getTabForItem(player, item.getId())) }; });
  if (!spots.every(({ item, tab }) => (tab.contains(item.getId()) ? tab.getAddableAmount(item) >= item.getAmount() : tab.getFreeSlots() >= things.length))) return false;
  for (const { item, tab } of spots) tab.add(item, true);
  return true;
}
/**
 * Hands over what somebody has earned: into their pack at home, and into their bank anywhere else, where the pack
 * may not be their own (a dungeon or a minigame lends one). What fits nowhere waits for them.
 */
function handOver(player, quiet = false) {
  const steps = stepsOf(player);
  if (!steps.owed.length) return;
  const waiting = [], home = atHome(player), noBank = hasNoBank(player);
  for (const id of steps.owed) {
    const things = Steps.givesOf(id), names = Steps.listed(things.map(([, , name]) => name));
    if (home && toPack(player, things)) player.sendMessage(`The Dominion Guide gives you <col=${GREEN}>${names}</col>.`);
    else if (!noBank && toBank(player, things)) player.sendMessage(`The Dominion Guide puts <col=${GREEN}>${names}</col> in your bank.`);
    else {
      waiting.push(id);
      if (!quiet) player.sendMessage(home ? `You have no room for ${names}. Make some, and talk to the Dominion Guide.` : `The Dominion Guide at home keeps ${names} for you.`);
    }
  }
  save(player, { ...steps, owed: waiting });
}

function done(player, id) {
  if (!player?.isRegistered?.() || player.isPlayerBot?.()) return;
  const steps = Steps.finish(stepsOf(player), id);
  if (!steps) return;
  save(player, steps);
  const step = Steps.wordsFor(Steps.STEPS.find((one) => one.id === id), hasNoBank(player));
  player.sendMessage(`<col=${ORANGE}>First steps: ${step.name}. Done, ${steps.done.length} of ${Steps.STEPS.length}!</col>${Steps.allDone(steps) ? " The Dominion Guide at home has one more reward for you." : ""}`);
  handOver(player);
  if (window.panel.isOpen(player)) window.draw(player);
}
/** Turael's number among the masters. Slayer knows it once the whole game is loaded. */
const turael = () => require(path.join(__dirname, "../../skills/slayer/Data.Slayer")).masterForNpcName("Turael")?.id;
/** Who has every skill at its highest can't gain a level any more. */
function spare(player) {
  const skills = player.getSkillManager();
  if (core.Skill.values().every((skill) => skill === core.Skill.SAILING || skills.getMaxLevel(skill) >= 99)) done(player, "level");
}

function openSteps(player) {
  spare(player);
  handOver(player);
  window.open(player);
}
/** The reward for all six: they pick a skill first, in the game's own window for that. */
function claim(player) {
  if (!Steps.claim(stepsOf(player))) return;
  const { xp } = Steps.LAST, skills = player.getSkillManager();
  api.emitCustomEvent("xpreward:open", {
    player, title: `Pick a skill for your ${xp.toLocaleString("en-US")} XP`, skills: core.Skill.values().filter((skill) => skill !== core.Skill.SAILING),
    onConfirm(skill, name) {
      const steps = Steps.claim(stepsOf(player));
      if (!steps) return null;
      if (!skills.canGainExperience(skill, xp, false)) { player.sendMessage(`You can't gain experience in ${name} right now.`); return null; }
      save(player, steps);
      skills.addExperience(skill, xp, false);
      handOver(player);
      const coins = stepsOf(player).owed.includes("all") ? "" : `, and ${Steps.LAST.gives[0][2]}`;
      return `You gain ${xp.toLocaleString("en-US")} XP in ${name}${coins}. Those were your first steps. Enjoy Dominion!`;
    },
  });
}

/** Once for everybody: somebody new is spoken to, somebody who already plays gets a line in the chat. */
function greet(player, isNew) {
  const steps = stepsOf(player);
  if (steps.greeted) return;
  save(player, { ...steps, greeted: true });
  if (isNew) talk.greet(player);
  else player.sendMessage(`<col=${ORANGE}>New: the Dominion Guide at home has six first steps for you, each with a reward. Type ::guide to see them.</col>`);
}

module.exports = {
  name: "Guide",
  description: "The Dominion Guide at home: shows new players around if they like, and has six first steps with a reward each.",
  register(given) {
    api = given;
    core = api.core;
    Islands = require(path.join(__dirname, "../home/Islands.Home"));
    window = Window.make(GUIDE, (player) => ({ steps: stepsOf(player), noBank: hasNoBank(player) }), claim);
    window.panel.register(api);
    talk = Talk.make(core, GUIDE, Islands, { atHome, open: openSteps });
    api.persistAttribute(SAVED, null);

    api.onServerStartup(() => {
      const [x, y] = Islands.world(Islands.GUIDE), npc = api.spawnNpc({ id: GUIDE, x, y, z: 0, wanderRadius: 0, direction: Islands.FACING.S.person });
      if (npc) npc.homeGuide = true;
    });
    api.onBeforeNpcInteraction((event) => {
      if (!event.npc?.homeGuide || event.clickType !== TALK) return;
      event.handled = true;
      handOver(event.player);
      talk.greet(event.player);
    });
    api.registerCommand("guide", ({ player }) => { openSteps(player); return true; }, core.PlayerRights.NONE, "See your first steps");
    api.onPlayerLogin(({ player }) => { if (player.getAttribute(RATE)) setTimeout(() => { if (player.isRegistered()) greet(player, false); }, WAIT); });
    api.onCustomEvent("modes2010:chosen", ({ player }) => { setTimeout(() => { if (player.isRegistered()) greet(player, true); }, WAIT); });
    api.onZoneEnter(Islands.ZONE, ({ player }) => { handOver(player, true); });
    api.onZoneExit(Islands.ZONE, ({ player }) => talk.stop(player));
    api.onPlayerLogout(({ player }) => talk.stop(player));

    api.onCustomEvent("bank:opened", ({ player }) => done(player, "bank"));
    api.onCustomEvent("home2010:drunk", ({ player }) => { if (hasNoBank(player)) done(player, "bank"); });
    api.onPlayerLevelUp(({ player }) => done(player, "level"));
    api.onNpcDeath(({ killer }) => { if (killer?.isPlayer?.()) done(killer, "monster"); });
    api.onCustomEvent("slayer:task-assigned", ({ player, master }) => { if (master === turael()) done(player, "slayer"); });
    api.onCustomEvent("dungeoneering:entering", ({ player }) => done(player, "dungeon"));
    api.onCustomEvent("interface:opened", ({ player, groupId }) => { if (LOG.has(groupId)) done(player, "log"); });
  },
  _test: { stepsOf },
};
