/**
 * What each familiar's scroll does. A power either hurts what the familiar fights or helps its owner.
 * `xp` for using one, `cost` out of a familiar's strength, `looks`: [animation, starts, flies, lands].
 * One that hurts has a `style` and its hardest blow (`most`), and may land several times (`hits`), on
 * several monsters (`area`), and do something `after`(familiar, target, damage).
 * One that helps has `use`(familiar, player), which answers false when there was no need for it.
 */
const dungeons = require("./Dungeons.Summoning");
const Common = dungeons("Common"), Work = dungeons("Work");
const Things = require("./Things.Summoning");
const { COCKATRICE_EGGS } = require("./Creatures.Summoning");

const skillsOf = (player) => player.getSkillManager();
/** Raises a level for a while, once: a second scroll doesn't stack on the first. */
function raise(player, name, by) {
  const skills = skillsOf(player), skill = Common.skill(name), top = skills.getMaxLevel(skill) + by;
  if (skills.getCurrentLevel(skill) >= top) return false;
  skills.increaseCurrentLevel(skill, by, top);
  return true;
}
/** Raises some levels, or says that they are raised already. */
function raiseAll(player, raises) {
  const raised = raises.map(([name, by]) => raise(player, name, by)).some(Boolean);
  if (!raised) Common.message(player, "You already have the good of this.");
  return raised;
}
/** Takes some of a monster's level in a skill: one of the five it fights with. */
const drain = (name, share) => (familiar, target, damage) => {
  if (damage <= 0) return;
  const skill = Common.skill(name), now = target.getCurrentLevel(skill);
  target.setCurrentLevels(skill, Math.max(0, now - Math.max(1, Math.floor(now * share))));
};
const hold = (ticks) => (familiar, target, damage) => { if (damage > 0) Common.core.CombatFactory.freezeTicks(target, ticks, null, familiar.npc); };
const poison = (severity) => (familiar, target, damage) => { if (damage > 0) Common.core.CombatFactory.poisonEntity(target, severity); };
/** Sends a monster off, with its mind on something else. */
function scare(familiar, target) {
  const { npc } = familiar, away = (a, b) => Math.sign(a - b);
  target.getCombat().reset();
  Common.walk(target, away(target.getLocation().getX(), npc.getLocation().getX()), away(target.getLocation().getY(), npc.getLocation().getY()), 4);
}
const refresh = (share) => (familiar, player) => {
  if (player.getRunEnergy() >= 100) { Common.message(player, "You aren't tired."); return false; }
  player.setRunEnergy(Math.min(100, player.getRunEnergy() + Math.floor(Common.level(player, "AGILITY") * share)));
  player.getPacketSender().sendRunEnergy?.();
  return true;
};
function heal(player, share) {
  const before = player.getHitpoints(), full = Common.fullHealth(player);
  if (before < full) player.heal(Math.max(1, Math.floor(full * share)));
  return player.getHitpoints() > before;
}
/** Leaves a few things on the ground around a player. */
const scatter = (most, choose) => (familiar, player) => {
  for (let left = Common.between(1, most); left > 0; left--) Things.drop(player, choose(player), 1, familiar.floor.randomTile(null, 1, { near: player.getLocation() }));
  return true;
};
const giveOne = (choose) => (familiar, player) => { Things.give(player, choose(player)); return true; };

const HERBS = [199, 201, 203, 205, 207, 209, 211, 213, 215, 217, 219];
const FRUIT = [5504, 5982, 2114, 5972, 5974, 1963, 2108, 2102, 2120];
const LOW_FISH = [317, 321, 327, 345, 335, 349, 331, 359];
/** Trees a beaver knows: [level, logs]. */
const TREES = [[1, 1511], [15, 1521], [30, 1519], [45, 1517], [60, 1515]];
const logsFor = (player) => Common.pick(TREES.filter(([level]) => Common.levelNow(player, "WOODCUTTING") >= level))[1];
/** Raw fish a bunyip swallows for its owner: what each heals, and the Cooking level it takes. */
const RAW_FISH = [[317, 3, 1], [327, 4, 1], [345, 5, 5], [353, 6, 10], [335, 7, 15], [341, 7, 18], [349, 8, 20], [331, 9, 25], [359, 10, 30], [377, 12, 40], [363, 13, 43], [371, 14, 45], [7944, 16, 62], [383, 20, 80], [395, 21, 82], [389, 22, 91]];
/** Gold jewellery a pyrelord can help make: [what, level, experience, gem]. */
const JEWELLERY = [[1635, 5, 15], [1654, 6, 20], [1673, 8, 30], [1637, 20, 40, 1607], [1639, 27, 55, 1605], [1641, 34, 70, 1603], [1643, 43, 85, 1601]];
const GOLD_BAR = 2357, EGG = 1944, BUCKET = 1925, COMPOST = 6032, SUPERCOMPOST = 6034, CHEESE = 1985, SPIDER_EGGS = 223;
const ESSENCE = [1436, 7936];

const bull = (most, xp) => ({ xp, cost: 6, looks: [8026, 1496, 1497, 0], style: "magic", most, says: `A magic charge that hits up to ${most}.` });
const callToArms = (looks) => ({ xp: 0.7, cost: 3, looks, says: "Takes you to the Void Knights' landers.", use: (familiar, player) => Things.teleport(player, 2662, 2654) });

/** By name of the familiar, where one power looks different on each. */
const VOID_LOOKS = { "void ravager": [8097, 1506], "void spinner": [8181, 1506], "void torcher": [8243, 1506], "void shifter": [8139, 1506] };

const POWERS = {
  "howl": { xp: 0.1, cost: 3, looks: [8294, 1334, 1333, 0], style: "magic", most: 2, after: scare, says: "Scares a monster off for a moment." },
  "dreadfowl strike": { xp: 0.1, cost: 3, looks: [7810, 1523, 1318, 0], style: "magic", most: 4, says: "A magic blow from far off, up to 4." },
  "egg spawn": { xp: 0.2, cost: 6, looks: [8164, 0], use: scatter(5, () => SPIDER_EGGS), says: "Lays up to 5 red spiders' eggs around you." },
  "slime spray": { xp: 0.2, cost: 3, looks: [8148, 1385, 1386, 1387], style: "ranged", most: 8, says: "A ranged blow of up to 8." },
  "stony shell": { xp: 0.2, cost: 12, looks: [8109, 1326], use: (familiar, player) => raiseAll(player, [["DEFENCE", 4]]), says: "4 Defence levels for a while." },
  "pester": { xp: 0.5, cost: 3, looks: [8040, 1440, 0, 0], style: "melee", most: 9, says: "A bite of up to 9." },
  "electric lash": { xp: 0.4, cost: 6, looks: [7803, 1410, 1411, 1413], style: "magic", most: 5, after: hold(4), says: "Up to 5, and holds what it hits." },
  "venom shot": { xp: 0.9, cost: 6, looks: [8124, 1403, 0, 1404], style: "ranged", most: 5, after: poison(3), says: "Up to 5, and poisons." },
  "fireball": { xp: 1.1, cost: 6, looks: [7871, 1396, 1392, 1390], style: "magic", most: 8, area: 5, says: "Fire on up to 5 monsters, up to 8 each." },
  "cheese feast": { xp: 2.3, cost: 6, looks: [7907, 1384], use: (familiar, player) => { Things.give(player, CHEESE, 4); return true; }, says: "Four pieces of cheese." },
  "sandstorm": { xp: 2.5, cost: 6, looks: [8517, 1349, 1350, 0], style: "magic", most: 9, area: 5, says: "Sand on up to 5 monsters, up to 9 each." },
  "compost generate": {
    xp: 0.6, cost: 12, looks: [7775, 1461], says: "Fills your empty buckets with compost.",
    use(familiar, player) {
      const amount = Math.min(15, Things.count(player, BUCKET));
      if (!amount) { Common.message(player, "You need empty buckets for the compost."); return false; }
      Things.take(player, BUCKET, amount);
      Things.give(player, Common.oneIn(10) ? SUPERCOMPOST : COMPOST, amount);
      return true;
    },
  },
  "explode": { xp: 2.9, cost: 3, looks: [7758, 1364, 0, 0], style: "ranged", most: 12, area: 9, after: (familiar) => familiar.leaveSoon(), says: "Blows up on everything around, up to 12, and is gone." },
  "vampyre touch": { xp: 1.5, cost: 4, looks: [8277, 1323, 1324, 1325], style: "magic", most: 18, after: (familiar, target, damage) => familiar.mend(Math.floor(damage / 2)), says: "Up to 18, and half of it heals you." },
  "insane ferocity": {
    xp: 1.6, cost: 12, looks: [7930, 1397], says: "Attack and Strength up; Defence, Ranged and Magic down.",
    use(familiar, player) {
      if (!raiseAll(player, ["ATTACK", "STRENGTH"].map((name) => [name, 3 + Math.floor(Common.level(player, name) * 0.12)]))) return false;
      for (const name of ["DEFENCE", "RANGED", "MAGIC"]) skillsOf(player).decreaseCurrentLevel(Common.skill(name), 1 + Math.floor(Common.level(player, name) * 0.08), 1);
      return true;
    },
  },
  "multichop": { xp: 0.7, cost: 3, looks: [7722, 1457], use: (familiar, player) => { for (let left = Common.between(1, 3); left > 0; left--) Things.give(player, logsFor(player)); return true; }, says: "Up to 3 logs of kinds you can chop." },
  "call to arms": callToArms([8097, 1506]),
  "bronze bull": bull(8, 3.6), "iron bull": bull(10, 4.6), "steel bull": bull(12, 5.6), "mithril bull": bull(16, 6.6), "adamant bull": bull(20, 7.6), "rune bull": bull(24, 8.6),
  "unburden": { xp: 0.6, cost: 12, looks: [7903, 1382], use: refresh(0.5), says: "Run energy, half as much as your Agility level." },
  "herbcall": { xp: 0.8, cost: 12, looks: [8013, 1321], use: giveOne(() => Common.pick(HERBS)), says: "Fetches a herb." },
  "evil flames": { xp: 2.1, cost: 6, looks: [8251, 1328, 1330, 1329], style: "magic", most: 12, after: drain("MAGIC", 0.05), says: "Up to 12, and weakens Magic." },
  "petrifying gaze": { xp: 0.9, cost: 3, looks: [7766, 1467, 1468, 0], style: "magic", most: 1, after: (familiar, target, damage) => drain(GAZES[familiar.name] ?? "DEFENCE", 0.05)(familiar, target, Math.max(1, damage)), says: "Weakens a monster; each kind takes something else." },
  "immense heat": {
    xp: 2.3, cost: 6, looks: [8082, 1394], says: "Makes gold jewellery without a furnace.",
    use(familiar, player) {
      if (!Things.count(player, GOLD_BAR)) { Common.message(player, "You need a gold bar for this."); return false; }
      const able = JEWELLERY.filter(([, level, , gem]) => Common.levelNow(player, "CRAFTING") >= level && (!gem || Things.count(player, gem)));
      if (!able.length) { Common.message(player, "You need a Crafting level of 5 for this."); return false; }
      Things.choose(player, "What would you like to make?", able.map(([id]) => id), (id) => {
        const [, , xp, gem] = able.find(([one]) => one === id);
        if (!Things.count(player, GOLD_BAR) || (gem && !Things.count(player, gem)) || !familiar.pay()) return;
        Things.take(player, GOLD_BAR);
        if (gem) Things.take(player, gem);
        Things.give(player, id);
        Common.xp(player, "CRAFTING", xp);
      });
      return false; // it is paid for once something is chosen
    },
  },
  "thieving fingers": { xp: 0.9, cost: 12, looks: [8020, 1336], use: (familiar, player) => raiseAll(player, [["THIEVING", 2]]), says: "2 Thieving levels for a while." },
  "blood drain": {
    xp: 2.4, cost: 6, looks: [7715, 1419], says: "Restores your lowered levels and cures poison, for a little blood.",
    use(familiar, player) {
      const skills = skillsOf(player), { Skill } = Common.core;
      const low = Skill.values().filter((skill) => ![Skill.HITPOINTS, Skill.PRAYER, Skill.SUMMONING].includes(skill) && skills.getCurrentLevel(skill) < skills.getMaxLevel(skill));
      if (!low.length && !Things.poisoned(player)) { Common.message(player, "There is nothing wrong with you."); return false; }
      for (const skill of low) skills.increaseCurrentLevel(skill, 2 + Math.floor(skills.getMaxLevel(skill) * 0.2), skills.getMaxLevel(skill));
      Things.cure(player);
      Common.hurt(player, Math.min(2, player.getHitpoints() - 1));
      return true;
    },
  },
  "tireless run": { xp: 0.8, cost: 8, looks: [8229, 1521], use: (familiar, player) => { const raised = raise(player, "AGILITY", 2); return refresh(0.5)(familiar, player) || raised; }, says: "Run energy, and 2 Agility levels." },
  "abyssal drain": { xp: 1.1, cost: 6, looks: [7675, 1422, 1423, 0], style: "magic", most: 10, after(familiar, target, damage) { drain("MAGIC", 0.05)(familiar, target, damage); const prayer = Common.skill("PRAYER"), skills = skillsOf(familiar.player); if (damage > 0) skills.increaseCurrentLevel(prayer, Math.ceil(damage / 2), skills.getMaxLevel(prayer)); }, says: "Up to 10, and gives you prayer points." },
  "dissolve": { xp: 5.5, cost: 6, looks: [8514, 1361, 1359, 0], style: "magic", most: 12, after: drain("ATTACK", 0.05), says: "Up to 12, and weakens Attack." },
  "fish rain": { xp: 1.1, cost: 12, looks: [8199, 1337], use: scatter(2, () => Common.pick(LOW_FISH)), says: "Fish fall out of the sky." },
  "ambush": { xp: 5.7, cost: 3, looks: [7914, 1366, 0, 0], style: "melee", most: 22, says: "Pounces for up to 22." },
  "rending": { xp: 5.7, cost: 3, looks: [7919, 1370, 1371, 0], style: "magic", most: 12, after: drain("STRENGTH", 0.05), says: "Up to 12, and weakens Strength." },
  "goad": { xp: 5.7, cost: 6, looks: [7915, 0, 0, 0], style: "melee", most: 12, hits: 2, says: "Gores twice, up to 12 each." },
  "doomsphere": { xp: 5.8, cost: 3, looks: [7974, 1478, 1479, 0], style: "magic", most: 16, after: drain("MAGIC", 0.05), says: "Water, up to 16, and weakens Magic." },
  "dust cloud": { xp: 3, cost: 6, looks: [7820, 1375, 1376, 1377], style: "magic", most: 16, area: 6, says: "Dust on up to 6 monsters, up to 16 each." },
  "abyssal stealth": { xp: 1.9, cost: 20, looks: [7682, 1339], use: (familiar, player) => raiseAll(player, [["AGILITY", 4], ["THIEVING", 4]]), says: "4 Agility and 4 Thieving levels." },
  "ophidian incubation": {
    xp: 3.1, cost: 3, looks: [8159, 1388], says: "Turns an egg into a cockatrice's.",
    use(familiar, player) {
      if (!Things.count(player, EGG)) { Common.message(player, "You need an egg for this."); return false; }
      Things.take(player, EGG);
      Things.give(player, Common.pick(COCKATRICE_EGGS));
      return true;
    },
  },
  "poisonous blast": { xp: 3.2, cost: 6, looks: [8214, 0, 1508, 0], style: "magic", most: 12, after: poison(6), says: "Up to 12, and poisons." },
  "toad bark": { xp: 1, cost: 6, looks: [7703, 1401, 1402, 0], style: "ranged", most: 18, says: "Spits a cannonball, up to 18." },
  "testudo": { xp: 0.7, cost: 20, looks: [8288, 1414], use: (familiar, player) => raiseAll(player, [["DEFENCE", 8]]), says: "8 Defence levels for a while." },
  "swallow whole": {
    xp: 1.4, cost: 3, looks: [7747, 1481], says: "Lets you eat a raw fish that you could cook.",
    use(familiar, player) {
      if (player.getHitpoints() >= Common.fullHealth(player)) { Common.message(player, "You aren't hungry."); return false; }
      const fish = RAW_FISH.filter(([id, , level]) => Things.count(player, id) && Common.levelNow(player, "COOKING") >= level).at(-1);
      if (!fish) { Common.message(player, "You need a raw fish that you know how to cook."); return false; }
      Things.take(player, fish[0]);
      familiar.mend(fish[1]);
      return true;
    },
  },
  "fruitfall": { xp: 1.4, cost: 6, looks: [8277, 1331], use: scatter(5, () => Common.pick(FRUIT)), says: "Up to 5 fruit fall around you." },
  "famine": { xp: 1.5, cost: 12, looks: [7998, 1346, 1347, 1348], style: "magic", most: 12, after: drain("STRENGTH", 0.1), says: "Up to 12, and leaves a monster weak with hunger." },
  "arctic blast": { xp: 1.1, cost: 6, looks: [8523, 1405, 1406, 0], style: "magic", most: 13, after: (familiar, target, damage) => { if (Common.oneIn(3)) hold(5)(familiar, target, damage); }, says: "Up to 13, and may freeze." },
  "rise from the ashes": { xp: 8, cost: 5, looks: [11093, 0, 0, 0], style: "magic", most: 20, area: 5, after: (familiar, target, damage) => familiar.mend(Math.floor(damage / 4)), says: "Burns up to 5 monsters, up to 20 each, and heals you a little." },
  "volcanic strength": { xp: 7.3, cost: 12, looks: [8053, 1465], use: (familiar, player) => raiseAll(player, [["STRENGTH", 9]]), says: "9 Strength levels for a while." },
  "mantis strike": { xp: 3.7, cost: 6, looks: [8071, 1379, 1380, 0], style: "magic", most: 10, after: hold(5), says: "Up to 10, and binds." },
  "crushing claw": { xp: 3.7, cost: 6, looks: [8118, 1351, 1352, 0], style: "magic", most: 12, after: drain("DEFENCE", 0.05), says: "Up to 12, and weakens Defence." },
  "inferno": { xp: 1.5, cost: 6, looks: [7871, 1328, 1330, 0], style: "magic", most: 12, after: drain("ATTACK", 0.1), says: "Up to 12, and weakens Attack." },
  "deadly claw": { xp: 11.4, cost: 6, looks: [8043, 1519, 0, 0], style: "magic", most: 10, hits: 3, says: "Three magic blows, up to 10 each." },
  "acorn missile": { xp: 1.6, cost: 6, looks: [7858, 0, 1362, 1363], style: "ranged", most: 12, area: 9, says: "Acorns on everything around, up to 12." },
  "titans constitution": {
    xp: 7.9, cost: 20, looks: [7837, 1512], says: "Defence up by an eighth, and heals you.",
    use(familiar, player) {
      const raised = raise(player, "DEFENCE", Math.floor(Common.level(player, "DEFENCE") * 0.125));
      const healed = heal(player, 0.1);
      if (!raised && !healed) Common.message(player, "You already have the good of this.");
      return raised || healed;
    },
  },
  "regrowth": { xp: 1.6, cost: 6, looks: [7945, 1487], use: (familiar, player) => { Things.give(player, logsFor(player), 2); return true; }, says: "Grows wood back: two logs of a kind you can chop." },
  "spike shot": { xp: 4.1, cost: 6, looks: [7787, 0, 1426, 1428], style: "magic", most: 17, says: "A spike of up to 17." },
  "ebon thunder": { xp: 8.3, cost: 4, looks: [7986, 1492, 1493, 1494], style: "magic", most: 14, after: drain("DEFENCE", 0.1), says: "Up to 14, and weakens Defence." },
  "swamp plague": { xp: 4.1, cost: 6, looks: [8223, 0, 1462, 0], style: "magic", most: 11, after: poison(8), says: "Up to 11, and poisons badly." },
  "healing aura": { xp: 1.8, cost: 20, looks: [8267, 1356], use: (familiar, player) => heal(player, 0.15) || (Common.message(player, "You aren't hurt."), false), says: "Heals you by 15% of your full health." },
  "boil": { xp: 8.9, cost: 6, looks: [7883, 1373, 1376, 1377], style: "magic", most: 24, says: "Boils a monster in its armour, up to 24." },
  "magic focus": { xp: 4.6, cost: 20, looks: [8308, 1464], use: (familiar, player) => raiseAll(player, [["MAGIC", 7]]), says: "7 Magic levels for a while." },
  "essence shipment": {
    xp: 1.9, cost: 6, looks: [7698, 1457], says: "Sends all the essence you and it carry to your bank.",
    use(familiar, player) {
      if (!Things.hasBank(player)) return false;
      const held = familiar.pack.filter(({ id }) => ESSENCE.includes(id));
      if (!held.length && !ESSENCE.some((id) => Things.count(player, id))) { Common.message(player, "Neither of you carries any essence."); return false; }
      let sent = 0;
      for (const id of ESSENCE) {
        const own = Things.count(player, id), theirs = familiar.pack.filter((one) => one.id === id).length;
        if (!own && !theirs || !Things.bank(player, id, own + theirs)) continue;
        if (own) Things.take(player, id, own);
        familiar.pack = familiar.pack.filter((one) => one.id !== id);
        sent += own + theirs;
      }
      familiar.changed();
      Common.message(player, sent ? `${sent} essence went to your bank.` : "Your bank is full.");
      return sent > 0;
    },
  },
  "iron within": { xp: 4.7, cost: 12, looks: [7954, 1450, 0, 0], style: "melee", most: 23, hits: 3, says: "Three blows of up to 23." },
  "winter storage": {
    xp: 4.8, cost: 12, looks: [8058, 1316], says: "Sends one item from your pack to your bank.",
    use(familiar, player) {
      if (!Things.hasBank(player)) return false;
      const carried = [...new Set(player.getInventory().getValidItems().map((item) => item.getId()))].filter((id) => id !== Things.item(familiar.kind.scroll));
      if (!carried.length) { Common.message(player, "You carry nothing to send."); return false; }
      Things.choose(player, "What should go to your bank?", carried.slice(0, 18), (id) => {
        const stacks = Common.core.ItemDefinition.forId(id).isStackable(), amount = stacks ? player.getInventory().getAmount(id) : 1;
        if (player.getInventory().getAmount(id) < 1) return;
        if (!Things.mayBank(player, id)) return Common.message(player, "That can't go to your bank.");
        if (!Things.bank(player, id, amount)) return Common.message(player, "Your bank is full.");
        // Paid for only now that it went, and never left in both places.
        player.getInventory().delete(id, amount);
        familiar.pay();
      }, true);
      return false;
    },
  },
  "steel of legends": { xp: 4.9, cost: 12, looks: [8190, 1449, 0, 1449], style: "ranged", most: 24, hits: 4, says: "Four blows of up to 24." },
};
/** What each cockatrice's stare takes. Monsters have no Prayer or Summoning, so two of them take something else. */
const GAZES = {
  "spirit cockatrice": "DEFENCE", "spirit guthatrice": "ATTACK", "spirit saratrice": "MAGIC", "spirit zamatrice": "STRENGTH", "spirit pengatrice": "MAGIC", "spirit coraxatrice": "DEFENCE", "spirit vulatrice": "RANGED",
};
/** The three big titans do the same thing, each in its own way. */
const TITAN_LOOKS = { "ice titan": [7837, 1512], "fire titan": [7835, 1514], "moss titan": [7837, 1513] };
const looksOf = (name, power) => VOID_LOOKS[name] ?? TITAN_LOOKS[name] ?? POWERS[power].looks;

/** What some do by themselves: every `every` ticks, once in `oneIn` times, `finds` something for their pack. */
const FINDS = {
  "beaver": [6, () => Common.pick([1511, 1521, 1519, 1517, 1515, 8778, 960])],
  "compost mound": [9, () => COMPOST],
  "evil turnip": [12, () => 12136],
  "fruit bat": [12, () => Common.pick([5504, 5982, 2114, 5972, 5974])],
  "giant ent": [7, () => 1521],
  "granite crab": [5, () => Common.pick([341, 349, 401, 407])],
  "granite lobster": [9, () => Common.pick([371, 383])],
  "ibis": [9, () => Common.pick([359, 371])],
  "macaw": [20, () => Common.pick(HERBS)],
  "magpie": [9, () => Common.pick([1617, 1619, 1621, 1623, 1625, 1627, 1629, 1635, 1637, 1639, 1641, 1643])],
  "spirit spider": [6, () => SPIDER_EGGS],
  "stranger plant": [12, () => 464],
  "void ravager": [6, () => Common.pick([434, 440, 442, 444, 447, 453])],
  "spirit cockatrice": [12, () => COCKATRICE_EGGS[0]], "spirit guthatrice": [12, () => COCKATRICE_EGGS[1]], "spirit saratrice": [12, () => COCKATRICE_EGGS[2]], "spirit zamatrice": [12, () => COCKATRICE_EGGS[3]],
  "spirit pengatrice": [12, () => COCKATRICE_EGGS[4]], "spirit coraxatrice": [12, () => COCKATRICE_EGGS[5]], "spirit vulatrice": [12, () => COCKATRICE_EGGS[6]],
};
/** Those that heal their owner as they go: [every how many ticks, how much, how it moves]. */
const MENDS = { "void spinner": [25, () => 1, 8179], "bunyip": [25, (player) => Math.max(1, Math.floor(Common.fullHealth(player) * 0.02)), 7747] };

const everyLook = () => [...Object.values(POWERS).map(({ looks }) => looks), ...Object.values(VOID_LOOKS), ...Object.values(TITAN_LOOKS), ...Object.values(MENDS).map(([, , anim]) => [anim])];
module.exports = { POWERS, FINDS, MENDS, looksOf, everyLook };
