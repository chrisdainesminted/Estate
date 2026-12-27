/** The rewards trader: what tokens buy. */
const Common = require("./Common.Dungeoneering");
const Things = require("./Things.Dungeoneering");
const Record = require("./Record.Dungeoneering");
const { Panel, thousands, GOLD, DIM, INK } = require("./Panels.Dungeoneering");

const SHOP = 30113, ROW = 34;
/**
 * [item, Dungeoneering level, tokens, what it does]. Dungeon items go by their 2010 number; where
 * this world has the same thing already, working, it sells that one: { ours: number }.
 */
const REWARDS = [
  [18349, 80, 200000, "Fast stabbing sword"], [18351, 80, 200000, "Strong slashing sword"], [18353, 80, 200000, "Heavy two-handed maul"], [18355, 80, 200000, "Staff for strong spells"], [18357, 80, 200000, "One-handed crossbow"],
  [18359, 80, 200000, "Shield against weapons"], [18361, 80, 200000, "Shield for archers"], [18363, 80, 200000, "Shield for mages"],
  [18365, 45, 40000, "Fast stabbing sword"], [18367, 45, 40000, "Slashing sword"], [18369, 45, 40000, "Two-handed sword"], [18371, 45, 40000, "Staff"], [18373, 45, 40000, "Fast bow"],
  [18333, 30, 6500, "Spells hit 5% harder"], [18334, 50, 15500, "Spells hit 7% harder"], [18335, 70, 30500, "Spells hit 10% harder"],
  [18346, 48, 43000, "Held in the off hand, for mages"], [18347, 73, 48500, "Gloves for archers"], [18330, 45, 10000, "Put it on a maple or magic longbow"],
  [18340, 60, 44000, "Held in the off hand, stops poison"], [19886, 30, 8500, "Burying bones gives back prayer"], [19887, 60, 17000, "Burying bones gives back more prayer"], [19888, 90, 35000, "Burying bones gives back most prayer"],
  [{ ours: 13116 }, 21, 34000, "Buries the bones of what you kill"], [{ ours: 12020 }, 25, 2000, "Holds uncut gems"], [{ ours: 12019 }, 35, 4000, "Holds coal"],
  [{ ours: 21034 }, 74, 140000, "Teaches the Rigour prayer"], [{ ours: 21079 }, 77, 153000, "Teaches the Augury prayer"],
  [18508, 99, 0, "For masters of Dungeoneering"], [18510, 99, 0, "Its hood"],
];
const XP_FOR_TOKENS = [1000, 10000, 100000];
let panel = null;
const itemId = (item) => item.ours ?? Things.item(item);
const nameOf = (item) => Common.core.CacheDefinitions.getItem(itemId(item))?.name ?? "";

const build = (window) => {
  const tokens = window.text([18, 34, 300, 20], "", { textColor: GOLD });
  window.well([14, 54, 466, 204]);
  const view = window.list([18, 58, 458, 196], REWARDS.length * ROW);
  const rows = REWARDS.map((reward, i) => {
    window.plate([0, i * ROW, 440, ROW - 2], {}, view, { cut: false });
    const icon = window.icon([6, i * ROW, 36, 32], view);
    const name = window.text([48, i * ROW, 250, 17], "", {}, view);
    window.text([48, i * ROW + 16, 250, 14], reward[3], { fontId: 494, textColor: DIM }, view);
    const price = window.text([260, i * ROW, 116, ROW - 2], "", { fontId: 494, xTextAlignment: 2 }, view);
    window.button([384, i * ROW + 5, 50, 22], "Buy", (player) => ask(player, i), "Buy", view);
    return { icon, name, price };
  });
  XP_FOR_TOKENS.forEach((amount, i) => window.button([18 + i * 154, 266, 148, 28], `${thousands(amount)} tokens to xp`, (player) => experience(player, amount), "Trade"));
  return { tokens, rows };
};

function open(player) { panel.open(player); draw(player); }
function draw(player) {
  const { tokens, rows } = panel.parts, record = Record.recordOf(player), level = Record.level(player);
  panel.say(player, tokens, `Your tokens: ${thousands(record.tokens)}`);
  REWARDS.forEach(([item, needed, price], i) => {
    const can = level >= needed;
    player.getPacketSender().sendItemOnInterface(rows[i].icon, itemId(item), 0, 1);
    panel.say(player, rows[i].name, nameOf(item)).say(player, rows[i].price, `<col=${can ? INK.green : INK.red}>Level ${needed}</col><br><col=${record.tokens >= price ? INK.gold : INK.red}>${thousands(price)}</col>`);
  });
}
/** Why somebody can't have a reward, or nothing. */
function refusal(player, [, needed, price]) {
  if (Record.level(player) < needed) return `You need a Dungeoneering level of ${needed} to buy that.`;
  if (Record.recordOf(player).tokens < price) return "You don't have enough tokens for that.";
  return player.getInventory().getFreeSlots() ? null : "Your pack is full.";
}
function ask(player, i) {
  const reward = REWARDS[i], why = refusal(player, reward);
  if (why) return Common.message(player, why);
  const back = () => open(player);
  player.getPacketSender().sendInterfaceRemoval();
  Common.api.sendMultiChatboxPrompt(player, `Buy ${nameOf(reward[0])} for ${thousands(reward[2])} tokens?`, "Yes", () => { buy(player, reward); back(); }, "No", back);
}
function buy(player, reward) {
  const why = refusal(player, reward);
  if (why) return Common.message(player, why);
  Record.recordOf(player).tokens -= reward[2];
  player.getInventory().addItem(new Common.core.Item(itemId(reward[0]), 1));
  Common.did(player, "dungeonBuy");
  Common.message(player, `You buy ${nameOf(reward[0])}.`);
}
function experience(player, amount) {
  const record = Record.recordOf(player);
  if (record.tokens < amount) return Common.message(player, "You don't have enough tokens for that.");
  record.tokens -= amount;
  Common.xp(player, "DUNGEONEERING", amount);
  draw(player);
}

// ---- rewards that do something ----

/** Longbows the sight fits on, and what they turn into. */
const SIGHT = 18330, SIGHTED = new Map([[851, 18331], [859, 18332]]);
/** The share of a bone's own experience that comes back as prayer, for each necklace. */
const NECKLACES = new Map([[19886, 0.5], [19887, 0.7], [19888, 1]]);

function putSight({ player, usedItemId, usedWithItemId }) {
  const pair = [usedItemId, usedWithItemId], sight = Things.item(SIGHT);
  if (!pair.includes(sight)) return false;
  const bow = pair.find((id) => SIGHTED.has(id));
  if (!bow) return false;
  player.getInventory().delete(sight, 1);
  player.getInventory().delete(bow, 1);
  player.getInventory().addItem(Common.newItem(SIGHTED.get(bow)));
  Common.message(player, "You fix the sight to the bow.");
  return true;
}
function takeSightOff(event) {
  if (event.handled || event.option !== "Dismantle") return;
  const found = [...SIGHTED].find(([, bow]) => Things.item(bow) === event.itemId);
  if (!found) return;
  event.handled = true;
  const pack = event.player.getInventory();
  if (!pack.getFreeSlots()) return Common.message(event.player, "You need a free space in your pack.");
  pack.delete(event.itemId, 1);
  pack.addItem(new Common.core.Item(found[0], 1));
  pack.addItem(Common.newItem(SIGHT));
}
function buried(event) {
  if (event.option !== "Bury") return;
  const worn = event.player.getEquipment().getItems()[2]?.getId(), share = NECKLACES.get(Things.oldItem(worn ?? -1));
  if (!share) return;
  const { PRAYER } = Common.core.Skill, skills = event.player.getSkillManager(), before = event.player.getInventory().getAmount(event.itemId);
  // Only once the bones are really gone.
  Common.later(2, () => {
    if (event.player.getInventory().getAmount(event.itemId) >= before) return;
    skills.increaseCurrentLevel(PRAYER, Math.ceil((/dragon|dagannoth|wyvern/i.test(Common.core.CacheDefinitions.getItem(event.itemId)?.name ?? "") ? 7 : 3) * share), skills.getMaxLevel(PRAYER));
  });
}

function attach(api) {
  panel = new Panel(SHOP, "Dungeoneering Rewards", build, "brown");
  panel.register(api);
  api.onItemOnItem((event) => { if (!event.handled && putSight(event)) event.handled = true; });
  api.onItemAction(takeSightOff);
  api.onItemAction(buried);
}

module.exports = { attach, open, REWARDS };
