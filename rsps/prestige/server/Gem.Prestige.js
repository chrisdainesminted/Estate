/**
 * The Slayer gem: it goes straight to the monster. The one for Normal gives a task up for nothing too, a few
 * times until its owner finishes one, and the one for Hard as often as they like, with the choice of any task. A task counts as given by the best Slayer master who'd give it to them, with that master's
 * number of kills and points. What no master would give them yet is dark.
 */
const path = require("path");
const Boons = require("./Boons.Prestige");
const { BOONS, tierName } = require("./Ranks.Prestige");
const { HAUNTS, BOSSES, BOSS_TASK, hauntOf } = require("./Haunts.Prestige");

const GROUP = 30121, SLAYER = "../../skills/slayer/";
/** The masters, best first. Konar sends people to one place of hers and Krystilia into the Wilderness: neither is the gem's. */
const MASTERS = [5, 6, 4, 3, 2, 1];
/** How many tasks can be skipped before one has to be finished, and who has skipped how many. */
const SKIPS = { easy: 0, normal: 3, hard: Infinity }, SKIPPED = "prestige2010:skips";
const CARD = { width: 112, height: 114, gap: 4 }, COLUMNS = 4, HEADING = 24;
const LIST = { x: 7, y: 78, width: 482, height: 230 };
let api, core, panel, free = false;

const slayer = (name) => require(path.join(__dirname, SLAYER, `${name}.Slayer`));
const teleports = () => require(path.join(__dirname, "../teleports/MagicTeleports.plugin"));
const has = (player) => Boons.has(player, "gem", player.getInventory());
const chooses = (player) => has(player) && Boons.tierOf(player) === "hard";
const skipsLeft = (player) => SKIPS[Boons.tierOf(player)] - (player.getAttribute(SKIPPED) ?? 0);
const currentOf = (player) => slayer("Tasks").current(player);
const nameOf = ({ taskId, bossId, task }) => hauntOf(taskId, bossId)?.name ?? task?.displayName ?? "monsters";
const inWords = (task) => `${task.count} ${nameOf(task)}`;

/** The best master who'd give somebody a task, with the master's line for it, or null. */
function giverOf(player, { task = BOSS_TASK, boss = 0 }) {
  const Tasks = slayer("Tasks"), { masters } = slayer("Data").get();
  for (const id of MASTERS) {
    const master = masters.get(id), entry = master.tasks.find((one) => one.task.id === task);
    if (!entry || !Tasks.meetsMaster(player, master) || !Tasks.eligible(player, master, entry, Tasks.blockedTaskIds(player, master))) continue;
    if (boss && !Tasks.bossChoices(player, master).some(([one]) => one === boss)) continue;
    return { master, entry };
  }
  return null;
}
/** Why somebody can't have a task yet. */
function refusal(player, { name, level = 1, boss }) {
  if (boss) return `No Slayer master would send you after ${name} yet. It takes the levels for it, and Like a Boss from their rewards.`;
  if (player.getSkillManager().getMaxLevel(core.Skill.SLAYER) < level) return `You need level ${level} Slayer for ${name}.`;
  return `No Slayer master would give you ${name} yet. A higher combat level, a quest or one of their rewards may change that.`;
}

function giveUp(player) {
  const request = { player, quiet: true, cancelled: false };
  free = true;
  try { api.emitCustomEvent("slayer:cancel-task", request); } finally { free = false; }
  if (request.cancelled) api.emitCustomEvent("contracts2010:gave-up", { player });
  return request.cancelled;
}
function take(player, wanted) {
  const giver = giverOf(player, wanted);
  if (!chooses(player) || !giver || (currentOf(player) && !giveUp(player))) return;
  player.fromGem = true;
  try { slayer("Tasks").assignPicked(player, giver.master, giver.entry, wanted.boss ?? 0, null); } finally { player.fromGem = false; }
  player.sendMessage(`Your new task is to kill <col=a05a00>${inWords(currentOf(player))}</col>, as if ${giver.master.names[0]} had given it to you.`);
}
const shut = (player) => player.getPacketSender().sendInterfaceRemoval();
/** Asks first where a task under way would be lost. */
function ask(player, words, act) {
  api.sendMultiChatboxPrompt(player, words, "Yes.", () => { shut(player); act(); }, "No.", () => shut(player));
}
function choose(player, wanted) {
  if (!chooses(player)) return;
  if (!giverOf(player, wanted)) return void player.sendMessage(refusal(player, wanted));
  const now = currentOf(player);
  if (!now) { take(player, wanted); return void draw(player); }
  panel.close(player);
  ask(player, `Give up your ${inWords(now)} for ${wanted.name}?`, () => { take(player, wanted); open(player); });
}
function skip(player) {
  const now = currentOf(player);
  if (!has(player)) return;
  if (!now) return void player.sendMessage("You have no Slayer task to skip.");
  const left = skipsLeft(player), counts = left < Infinity;
  if (left <= 0) return void player.sendMessage(`You have skipped ${SKIPS.normal} tasks. Finish one and you can skip again.`);
  panel.close(player);
  ask(player, `Skip your ${inWords(now)}? ${counts ? `Skips left: ${left}.` : "It costs you nothing."}`, () => {
    if (!has(player) || skipsLeft(player) <= 0 || !giveUp(player)) return;
    if (counts) player.setAttribute(SKIPPED, (player.getAttribute(SKIPPED) ?? 0) + 1);
    player.sendMessage(`You skip your Slayer task.${counts ? ` ${left > 1 ? `Skips left: ${left - 1}.` : "That was your last skip until you finish a task."}` : ""}`);
  });
}
/** Where a task's monsters are: `{ place }` for our teleports, or `{ no }` with why the gem can't go. */
function placeOf(task, lists) {
  if (!task) return { no: "You have no Slayer task to go to." };
  if (task.area) return { no: `This task only counts ${task.area.text}, so you'll have to go there yourself.` };
  if (slayer("Data").get().masters.get(task.masterId)?.wilderness) return { no: "This task only counts in the Wilderness, so you'll have to go there yourself." };
  const haunt = hauntOf(task.taskId, task.bossId);
  if (!haunt) return { no: `Your gem doesn't know the way to ${nameOf(task)}.` };
  const place = haunt.place ? lists().flatMap(({ places }) => places).find(({ key, name }) => key === haunt.place || name === haunt.place) : { name: haunt.name, tile: haunt.tile };
  return place ? { place } : { no: `Your gem doesn't know the way to ${haunt.name}.` };
}
function travel(player) {
  if (!has(player)) return;
  const { place, no } = placeOf(currentOf(player), () => teleports().lists);
  if (no) return void player.sendMessage(no);
  teleports().go(player, place);
}

// ---- its window ----

function build(p) {
  const { ART, PALE, DIM, GOLD, DARK, BUTTON, LIT } = require(path.join(__dirname, "../dungeoneering/Panels.Dungeoneering"));
  const { beastOf } = require("../teleports/Beasts.Teleports");
  p.plate([3, 30, 488, 40]);
  const now = p.text([14, 30, 270, 40], "", { textColor: GOLD });
  p.button([292, 36, 94, 28], "Teleport", travel);
  p.button([391, 36, 94, 28], "Skip task", skip);
  p.well([3, 74, 488, 238]);
  const across = CARD.width + CARD.gap, down = CARD.height + CARD.gap, rows = Math.ceil(HAUNTS.length / COLUMNS), below = rows * down;
  const view = p.list([LIST.x, LIST.y, LIST.width, LIST.height], below + HEADING + Math.ceil(BOSSES.length / COLUMNS) * down);
  p.text([4, below, COLUMNS * across - 12, HEADING], "Bosses", { textColor: GOLD, fontId: 496 }, view);
  const middle = { xTextAlignment: 1, fontId: 494 };
  const card = (wanted, i, top) => {
    const at = [(i % COLUMNS) * across, top + Math.floor(i / COLUMNS) * down, CARD.width, CARD.height], [x, y, width, height] = at;
    const npc = wanted.npc ?? beastOf({ key: wanted.place, name: wanted.name })?.npc ?? BARROWS, idle = core.CacheDefinitions.getNpc(npc)?.idleSeqId ?? -1;
    p.presses.set(p.box(at, { color: BUTTON, mouseOverColor: LIT, actions: [`Choose <col=ff9040>${wanted.name}</col>`], flags: 2 }, view), (player) => choose(player, wanted));
    p.picture(at, ART.card, view);
    p.beast([x + 6, y + 4, width - 12, height - 38], npc, idle, view);
    p.text([x + 2, y + height - 31, width - 4, 16], wanted.name, { ...middle, textColor: PALE }, view);
    p.text([x + 2, y + height - 17, width - 4, 14], wanted.level ? `Slayer level ${wanted.level}` : "Boss", { ...middle, textColor: DIM }, view);
    const cover = p.box(at, { color: DARK, mouseOverColor: DARK, opacity: 95, isHidden: true, hidden: true }, view);
    return { wanted, cover };
  };
  return { now, cards: [...HAUNTS.map((one, i) => card(one, i, 0)), ...BOSSES.map((one, i) => card(one, i, below + HEADING))] };
}
/** One of the Barrows brothers stands for them all. */
const BARROWS = 1673;
function draw(player) {
  if (!panel.isOpen(player)) return;
  const { now, cards } = panel.parts, task = currentOf(player);
  panel.say(player, now, task ? `Your task: ${inWords(task)}` : "You have no task. Choose one below.");
  for (const { wanted, cover } of cards) panel.show(player, cover, !giverOf(player, wanted));
}
function open(player) {
  if (!chooses(player)) return;
  panel.open(player);
  draw(player);
}

function register(given) {
  api = given;
  core = api.core;
  const { Panel } = require(path.join(__dirname, "../dungeoneering/Panels.Dungeoneering")), { name, items } = BOONS.find(({ id }) => id === "gem");
  panel = new Panel(GROUP, "Slayer Gem", build);
  panel.register(api);
  const on = (act) => ({ player }) => { act(player); };
  for (const rate of Object.keys(items)) api.onItemAction(tierName(name, rate), { Tasks: on(open), Teleport: on(travel), "Skip task": on(skip) });
  api.persistAttribute(SKIPPED, null);
  api.onCustomEvent("slayer:task-completed", ({ player }) => player.setAttribute(SKIPPED, null));
  // Its own skips are free. Those asked of a master still cost what they do.
  api.onCustomEvent("slayer:reward-cost", (request) => { if (free && request.kind === "cancel") request.cost = 0; });
}

module.exports = { register, open, placeOf, MASTERS, GROUP };
