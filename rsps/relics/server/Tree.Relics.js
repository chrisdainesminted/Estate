/** The relic tree: eight columns that open at so many achievement points, with one relic to pick in each. */
const COLUMNS = [
  [250, "How do you skill?", [
    ["double-haul", "Double Haul", "1 in 3 wood, ore and fish comes double.", "haul"],
    ["fast-maker", "Fast Maker", "You cook, smith, craft and brew twice as fast.", "fast"],
    ["green-thumb", "Green Thumb", "What you plant grows twice as fast and never dies.", "thumb"]]],
  [750, "What lasts longer?", [
    ["light-feet", "Light Feet", "Running never drains your run energy.", "feet"],
    ["deep-quiver", "Deep Quiver", "3 in 4 arrows, bolts and darts are never used up.", "quiver"],
    ["rune-well", "Rune Well", "Half of all your spells cost no runes.", "well"]]],
  [1500, "Where do you go?", [
    ["clue-master", "Clue Master", "Clue scrolls finish themselves: open one and get the casket.", "clue"],
    ["slayer-lord", "Slayer Lord", "50% more Slayer points, and 5% more damage on your task.", "due"],
    ["deep-delver", "Deep Delver", "50% more dungeon tokens, and you can bind 1 more item.", "delver"]]],
  [3000, "What loot do you want?", [
    ["double-drop", "Double Drop", "1 in 10 monsters drops its loot twice. Bosses don't.", "twice"],
    ["lucky-star", "Lucky Star", "Rare drops from bosses and raids are 5% more common.", "star"],
    ["shard-finder", "Shard Finder", "50% more rune shards, and failed upgrades cost 25% less.", "shard"]]],
  [5000, "What keeps you alive?", [
    ["long-brew", "Long Brew", "What potions add to your levels fades half as fast.", "brew"],
    ["calm-prayer", "Calm Prayer", "Your prayers drain 25% slower.", "calm"],
    ["not-today", "Not Today", "You survive a killing blow, once every 15 minutes.", "stand"]]],
  [7500, "How do you fight?", [
    ["sharp-blade", "Sharp Blade", "5% more melee damage, and you take 5% less from melee.", "blade"],
    ["keen-eye", "Keen Eye", "5% more ranged damage, and you hit from 1 square further.", "eye"],
    ["bright-mind", "Bright Mind", "5% more magic damage, and 1 in 20 spells hits its maximum.", "mind"]]],
  [10000, "What are you best at?", [
    ["second-wind", "Second Wind", "Your special attack comes back 50% faster.", "wind"],
    ["boss-hunter", "Boss Hunter", "You hit bosses 10% harder, and God Wars doors ask half the kills.", "hunter"],
    ["golden-hands", "Golden Hands", "10% more XP in all skills, and skilling pets are 50% more common.", "hands"]]],
  [12500, "What do your weapons keep?", [
    ["soul-steal", "Soul Steal", "Everybody gets this one: your Dominion weapon takes souls.", "soul"]]],
].map(([points, question, relics]) => ({ points, question, relics: relics.map(([key, name, does, badge]) => ({ key, name, does, badge })) }));
const RELICS = new Map(COLUMNS.flatMap(({ relics }, column) => relics.map((relic) => [relic.key, { ...relic, column }])));
const MOST = COLUMNS.at(-1).points;

const isOpen = (column, points) => points >= COLUMNS[column].points;
/** The relic somebody has in a column, or undefined. The last one comes by itself. */
function picked(column, points, chosen) {
  if (!isOpen(column, points)) return undefined;
  const { relics } = COLUMNS[column];
  return relics.length === 1 ? relics[0] : relics.find(({ key }) => key === chosen[column]);
}
const has = (relic, points, chosen) => { const one = RELICS.get(relic); return Boolean(one) && picked(one.column, points, chosen)?.key === relic; };
/** How many columns are open with nothing picked yet. */
const waiting = (points, chosen) => COLUMNS.filter((_, i) => isOpen(i, points) && !picked(i, points, chosen)).length;

module.exports = { COLUMNS, RELICS, MOST, isOpen, picked, has, waiting };
