/**
 * Every familiar, by its 2010 numbers. A row is: name, level, pouch, monster, how it arrives,
 * charm, spirit shards, what else the pouch takes, experience for making it and for summoning it,
 * minutes it stays, points it costs, room in its pack, its power, that power's scroll, and how it
 * fights: [style, attack, defence, strength, health, hardest blow, starts, flies].
 */
const ROWS = [
  ["spirit wolf", 1, 12047, 6829, 8298, "gold", 7, [2859], 4.8, 0.1, 16, 1, 0, "howl", 12425, ["melee", 8292, 6557, 10, 15, 4, 0, 0]],
  ["dreadfowl", 4, 12043, 6825, 7807, "gold", 8, [2138], 9.3, 0.1, 16, 1, 0, "dreadfowl strike", 12445, ["melee", 7810, 5388, 15, 16, 4, 0, 1318]],
  ["spirit spider", 10, 12059, 6841, 8163, "gold", 8, [6291], 12.6, 0.2, 16, 2, 0, "egg spawn", 12428, ["melee", 5327, 5328, 15, 18, 3, 0, 0]],
  ["thorny snail", 13, 12019, 6806, 8141, "gold", 9, [3363], 12.6, 0.2, 16, 2, 3, "slime spray", 12459, ["ranged", 8143, 8145, 15, 28, 4, 1379, 1380]],
  ["granite crab", 16, 12009, 6796, 8108, "gold", 7, [440], 21.6, 0.2, 16, 2, 0, "stony shell", 12533, ["melee", 8104, 8105, 15, 16, 4, 0, 0]],
  ["spirit mosquito", 17, 12778, 7331, 8037, "gold", 1, [6319], 46.5, 0.2, 16, 2, 0, "pester", 12838, ["melee", 8032, 8034, 45, 43, 4, 0, 0]],
  ["desert wyrm", 18, 12049, 6831, 7794, "green", 45, [1783], 31.2, 0.4, 16, 1, 0, "electric lash", 12460, ["melee", 7795, 7796, 20, 47, 4, 0, 0]],
  ["spirit scorpion", 19, 12055, 6837, 8127, "crimson", 57, [3095], 83.2, 0.9, 16, 2, 0, "venom shot", 12432, ["melee", 6254, 6255, 20, 67, 6, 0, 0]],
  ["spirit tz-kih", 22, 12808, 7361, 8260, "crimson", 64, [12168], 96.8, 1.1, 16, 3, 0, "fireball", 12839, ["magic", 8257, 8256, 20, 63, 5, 0, 0]],
  ["albino rat", 23, 12067, 6847, 7907, "blue", 75, [2134], 202.4, 2.3, 16, 3, 0, "cheese feast", 12430, ["melee", 14859, 14861, 22, 68, 5, 0, 0]],
  ["spirit kalphite", 25, 12063, 6994, 8516, "blue", 51, [3138], 220, 2.5, 16, 3, 6, "sandstorm", 12446, ["melee", 8519, 8518, 25, 77, 5, 0, 0]],
  ["compost mound", 28, 12091, 6871, 7773, "green", 47, [6032], 49.8, 0.6, 32, 6, 0, "compost generate", 12440, ["melee", 7769, 7771, 25, 93, 4, 0, 0]],
  ["giant chinchompa", 29, 12800, 7353, 7754, "blue", 84, [10033], 255.2, 2.5, 32, 1, 0, "explode", 12834, ["ranged", 7755, 7753, 25, 97, 4, 0, 0]],
  ["vampyre bat", 31, 12053, 6835, 8279, "crimson", 81, [3325], 136, 1.6, 32, 4, 0, "vampyre touch", 12447, ["melee", 4915, 4916, 30, 105, 4, 0, 0]],
  ["honey badger", 32, 12065, 6845, 7929, "crimson", 84, [12156], 140.8, 1.6, 32, 4, 0, "insane ferocity", 12433, ["melee", 7928, 7927, 30, 110, 4, 0, 0]],
  ["beaver", 33, 12021, 6808, 7721, "green", 72, [1519], 57.6, 0.7, 32, 4, 0, "multichop", 12429, null],
  ["void ravager", 34, 12818, 7370, 8091, "green", 74, [12164], 59.6, 0.7, 32, 4, 0, "call to arms", 12443, ["melee", 8086, 8088, 31, 121, 4, 0, 0]],
  ["void spinner", 34, 12780, 7333, 8174, "blue", 74, [12166], 59.6, 0.7, 32, 4, 0, "call to arms", 12443, ["melee", 8172, 8173, 31, 59, 4, 0, 0]],
  ["void torcher", 34, 12798, 7351, 8238, "blue", 74, [12167], 59.6, 0.7, 32, 4, 0, "call to arms", 12443, ["melee", 8235, 8237, 31, 121, 4, 0, 0]],
  ["void shifter", 34, 12814, 7367, 8134, "blue", 74, [12165], 59.6, 0.7, 32, 4, 0, "call to arms", 12443, ["melee", 8131, 8132, 31, 121, 4, 0, 0]],
  ["bronze minotaur", 36, 12073, 6853, 8029, "blue", 102, [2349], 316.8, 2.4, 32, 9, 0, "bronze bull", 12461, ["melee", 8024, 8023, 33, 133, 5, 0, 0]],
  ["bull ant", 40, 12087, 6867, 7894, "gold", 11, [6010], 52.8, 0.6, 32, 5, 9, "unburden", 12431, ["melee", 7896, 7900, 36, 154, 5, 0, 0]],
  ["macaw", 41, 12071, 6851, 8005, "green", 78, [249], 72.4, 0.8, 32, 5, 0, "herbcall", 12422, null],
  ["evil turnip", 42, 12051, 6833, 8252, "crimson", 104, [12153], 184.8, 2.1, 32, 5, 0, "evil flames", 12448, ["melee", 8248, 8249, 38, 167, 6, 0, 0]],
  ["spirit cockatrice", 43, 12095, 6875, 7765, "green", 88, [12109], 75.2, 0.9, 32, 5, 0, "petrifying gaze", 12458, ["melee", 7762, 7761, 39, 173, 6, 0, 0]],
  ["spirit guthatrice", 43, 12097, 6877, 7765, "green", 88, [12111], 75.2, 0.9, 32, 5, 0, "petrifying gaze", 12458, ["melee", 7762, 7761, 39, 173, 6, 0, 0]],
  ["spirit saratrice", 43, 12099, 6879, 7765, "green", 88, [12113], 75.2, 0.9, 32, 5, 0, "petrifying gaze", 12458, ["melee", 7762, 7761, 39, 173, 6, 0, 0]],
  ["spirit zamatrice", 43, 12101, 6881, 7765, "green", 88, [12115], 75.2, 0.9, 32, 5, 0, "petrifying gaze", 12458, ["melee", 7762, 7761, 39, 173, 6, 0, 0]],
  ["spirit pengatrice", 43, 12103, 6883, 7765, "green", 88, [12117], 75.2, 0.9, 32, 5, 0, "petrifying gaze", 12458, ["melee", 7762, 7761, 39, 173, 6, 0, 0]],
  ["spirit coraxatrice", 43, 12105, 6885, 7765, "green", 88, [12119], 75.2, 0.9, 32, 5, 0, "petrifying gaze", 12458, ["melee", 7762, 7761, 39, 173, 6, 0, 0]],
  ["spirit vulatrice", 43, 12107, 6887, 7765, "green", 88, [12121], 75.2, 0.9, 32, 5, 0, "petrifying gaze", 12458, ["melee", 7762, 7761, 39, 173, 6, 0, 0]],
  ["iron minotaur", 46, 12075, 6855, 8029, "blue", 125, [2351], 404.8, 4.6, 32, 9, 0, "iron bull", 12462, ["melee", 8024, 8023, 42, 193, 6, 0, 0]],
  ["pyrelord", 46, 12816, 7377, 8081, "crimson", 111, [590], 202.4, 2.3, 32, 5, 0, "immense heat", 12829, ["melee", 8080, 8079, 60, 193, 6, 0, 0]],
  ["magpie", 47, 12041, 6824, 8005, "green", 88, [1635], 83.2, 0.9, 32, 5, 0, "thieving fingers", 12426, null],
  ["bloated leech", 49, 12061, 6843, 7711, "crimson", 117, [2132], 215.2, 2.4, 32, 5, 0, "blood drain", 12444, ["melee", 7657, 7655, 45, 211, 6, 0, 0]],
  ["spirit terrorbird", 52, 12007, 6794, 8231, "gold", 12, [9978], 68.4, 0.7, 32, 6, 12, "tireless run", 12441, ["melee", 1010, 1012, 47, 233, 7, 0, 0]],
  ["abyssal parasite", 54, 12035, 6818, 7669, "green", 106, [12161], 94.8, 1.1, 32, 6, 7, "abyssal drain", 12454, ["melee", 7672, 7675, 49, 234, 7, 0, 0]],
  ["spirit jelly", 55, 12027, 6992, 8513, "blue", 151, [1937], 484, 5.5, 48, 6, 0, "dissolve", 12453, ["melee", 8569, 8571, 50, 255, 7, 0, 0]],
  ["steel minotaur", 56, 12077, 6857, 8029, "blue", 141, [2353], 492.8, 5.6, 48, 9, 0, "steel bull", 12463, ["melee", 8024, 8023, 51, 260, 7, 0, 0]],
  ["ibis", 56, 12531, 6991, 8202, "green", 109, [311], 98.8, 1.1, 32, 6, 0, "fish rain", 12424, null],
  ["spirit kyatt", 57, 12812, 7365, 7909, "blue", 153, [10103], 501.6, 5.7, 48, 6, 0, "ambush", 12836, ["melee", 5229, 5227, 52, 268, 8, 0, 0]],
  ["spirit larupia", 57, 12784, 7337, 7909, "blue", 155, [10095], 501.6, 5.7, 48, 6, 0, "rending", 12840, ["melee", 7018, 7017, 52, 268, 8, 0, 0]],
  ["spirit graahk", 57, 12810, 7363, 7909, "blue", 154, [10099], 501.6, 5.6, 48, 6, 0, "goad", 12835, ["melee", 5229, 5227, 52, 268, 8, 0, 0]],
  ["karamthulhu overlord", 58, 12023, 6809, 7969, "blue", 144, [6667], 510.4, 5.8, 48, 6, 0, "doomsphere", 12455, ["ranged", 7963, 7962, 53, 276, 8, 0, 0]],
  ["smoke devil", 61, 12085, 6865, 7819, "crimson", 141, [9736], 268, 3.1, 48, 7, 0, "dust cloud", 12468, ["magic", 7816, 7817, 55, 300, 15, 0, 1376]],
  ["abyssal lurker", 62, 12037, 6820, 7683, "green", 119, [12161], 109.6, 1.9, 48, 7, 12, "abyssal stealth", 12427, ["melee", 2019, 2020, 56, 308, 8, 0, 0]],
  ["spirit cobra", 63, 12015, 6802, 8157, "crimson", 116, [6287], 276.8, 3.1, 48, 7, 0, "ophidian incubation", 12436, ["melee", 8152, 8154, 57, 314, 8, 0, 0]],
  ["stranger plant", 64, 12045, 6827, 8216, "crimson", 128, [8431], 281.6, 3.2, 48, 7, 0, "poisonous blast", 12467, ["melee", 8212, 8208, 72, 322, 10, 0, 0]],
  ["mithril minotaur", 66, 12079, 6859, 8029, "blue", 152, [2359], 580.8, 6.6, 48, 9, 0, "mithril bull", 12464, ["melee", 8024, 8023, 60, 340, 11, 0, 0]],
  ["barker toad", 66, 12123, 6889, 7702, "gold", 11, [2150], 87, 1, 48, 7, 0, "toad bark", 12452, ["melee", 7260, 7257, 60, 340, 9, 0, 0]],
  ["war tortoise", 67, 12031, 6815, 8282, "gold", 1, [7939], 58.6, 0.7, 48, 7, 18, "testudo", 12439, ["melee", 8286, 8287, 72, 348, 9, 0, 0]],
  ["bunyip", 68, 12029, 6813, 7736, "green", 110, [383], 119.2, 1.4, 48, 7, 0, "swallow whole", 12438, ["melee", 7741, 7739, 72, 40, 9, 0, 0]],
  ["fruit bat", 69, 12033, 6817, 8279, "green", 130, [1963], 121.2, 1.4, 48, 7, 0, "fruitfall", 12423, null],
  ["ravenous locust", 70, 12820, 7372, 7997, "crimson", 79, [1933], 132, 1.5, 48, 4, 0, "famine", 12830, ["melee", 7994, 7995, 72, 370, 9, 0, 0]],
  ["arctic bear", 71, 12057, 6839, 8522, "gold", 14, [10117], 93.2, 1.1, 48, 8, 0, "arctic blast", 12451, ["melee", 4925, 4926, 72, 381, 9, 0, 0]],
  ["phoenix", 72, 14623, 8575, 11095, "crimson", 165, [14616], 301, 3, 48, 8, 0, "rise from the ashes", 14622, ["magic", 11093, 11107, 72, 153, 16, 0, 0]],
  ["obsidian golem", 73, 12792, 7345, 8049, "blue", 195, [12168], 642.4, 7.3, 64, 8, 0, "volcanic strength", 12826, ["melee", 8050, 8051, 72, 406, 12, 0, 0]],
  ["granite lobster", 74, 12069, 6849, 8122, "crimson", 166, [6979], 325.6, 3.7, 64, 8, 0, "crushing claw", 12449, ["melee", 8112, 8114, 72, 418, 10, 0, 0]],
  ["praying mantis", 75, 12011, 6798, 8075, "crimson", 168, [2466], 329.6, 3.6, 64, 8, 0, "mantis strike", 12450, ["melee", 8069, 8066, 72, 428, 12, 0, 0]],
  ["adamant minotaur", 76, 12081, 6861, 8029, "blue", 144, [2361], 668.8, 8.6, 64, 9, 0, "adamant bull", 12465, ["melee", 8024, 8023, 72, 441, 16, 0, 0]],
  ["forge regent", 76, 12782, 7335, 7870, "green", 141, [10020], 134, 1.5, 64, 9, 0, "inferno", 12841, ["melee", 7866, 7865, 72, 441, 10, 0, 1330]],
  ["talon beast", 77, 12794, 7347, 8045, "crimson", 174, [12162], 1015.2, 3.8, 64, 9, 0, "deadly claw", 12831, ["melee", 5989, 5988, 72, 454, 10, 0, 0]],
  ["giant ent", 78, 12013, 6800, 7850, "green", 124, [5933], 136.8, 1.6, 64, 8, 0, "acorn missile", 12457, ["melee", 7853, 7852, 72, 467, 10, 0, 0]],
  ["fire titan", 79, 12802, 7355, 7829, "blue", 198, [1442], 695.2, 7.9, 64, 9, 0, "titans constitution", 12824, ["melee", 7834, 7832, 72, 476, 15, 0, 0]],
  ["moss titan", 79, 12804, 7357, 8188, "blue", 202, [1440], 695.2, 7.9, 64, 9, 0, "titans constitution", 12824, ["melee", 7844, 7842, 72, 476, 15, 0, 0]],
  ["ice titan", 79, 12806, 7359, 8188, "blue", 198, [1438, 1444], 695.2, 7.9, 64, 9, 0, "titans constitution", 12824, ["melee", 8183, 8185, 72, 476, 15, 0, 0]],
  ["hydra", 80, 12025, 6811, 7940, "green", 128, [571], 140.8, 1.6, 64, 8, 0, "regrowth", 12442, ["ranged", 7935, 7936, 72, 490, 10, 0, 1488]],
  ["spirit dagannoth", 83, 12017, 6804, 7783, "crimson", 1, [6155], 364.8, 4.1, 64, 9, 0, "spike shot", 12456, ["melee", 7786, 7785, 75, 528, 11, 0, 0]],
  ["lava titan", 83, 12788, 7341, 7987, "blue", 219, [12168], 730.4, 8.3, 64, 9, 0, "ebon thunder", 12837, ["melee", 7980, 7981, 75, 528, 14, 0, 0]],
  ["swamp titan", 85, 12776, 7329, 8225, "crimson", 150, [10149], 373.6, 4.2, 64, 9, 0, "swamp plague", 12832, ["melee", 8222, 8224, 77, 566, 16, 0, 0]],
  ["rune minotaur", 86, 12083, 6863, 8029, "blue", 1, [2363], 756.8, 8.6, 64, 9, 0, "rune bull", 12466, ["melee", 8024, 8023, 80, 570, 18, 0, 0]],
  ["unicorn stallion", 88, 12039, 6822, 8266, "green", 140, [237], 154.4, 1.8, 64, 9, 0, "healing aura", 12434, ["melee", 6376, 6375, 80, 100, 12, 0, 0]],
  ["geyser titan", 89, 12786, 7339, 7881, "blue", 222, [1444], 783.2, 8.9, 64, 10, 0, "boil", 12833, ["ranged", 7883, 7878, 85, 610, 19, 0, 0]],
  ["wolpertinger", 92, 12089, 6869, 8309, "crimson", 203, [2859, 3226], 404.8, 4.6, 64, 10, 0, "magic focus", 12437, ["magic", 8303, 8304, 85, 651, 22, 0, 2733]],
  ["abyssal titan", 93, 12796, 7349, 8188, "green", 113, [12161], 163.2, 1.9, 64, 10, 20, "essence shipment", 12827, ["melee", 7693, 7691, 100, 667, 23, 0, 0]],
  ["iron titan", 95, 12822, 7375, 8188, "crimson", 198, [1115], 417.6, 8.6, 64, 10, 0, "iron within", 12828, ["melee", 7946, 7948, 120, 694, 24, 0, 0]],
  ["pack yak", 96, 12093, 6873, 8058, "crimson", 211, [10818], 422.2, 4.8, 64, 10, 30, "winter storage", 12435, ["melee", 5782, 5783, 87, 710, 12, 0, 0]],
  ["steel titan", 99, 12790, 7343, 8188, "crimson", 178, [1119], 435.2, 4.9, 64, 10, 0, "steel of legends", 12825, ["ranged", 8183, 8185, 130, 754, 24, 0, 0]],
];

const CHARMS = { gold: 12158, green: 12159, crimson: 12160, blue: 12163 };
const POUCH = 12155, SHARDS = 12183;
const COCKATRICE_EGGS = [12109, 12111, 12113, 12115, 12117, 12119, 12121];
/** Things only Summoning has a use for. Nothing in this world drops them, so its shop sells them. */
const ODDITIES = [12156, 12161, 12162, 12164, 12165, 12166, 12167, 12168, 12153, 14616, ...COCKATRICE_EGGS];

const CREATURES = ROWS.map(([name, level, pouch, npc, rises, charm, shards, extra, xpMade, xpSummoned, minutes, cost, room, power, scroll, fights]) => ({
  name, level, pouch, npc, rises, charm, extra, xpMade, xpSummoned, minutes, cost, room, power, scroll,
  needs: [[SHARDS, shards], [CHARMS[charm], 1], [POUCH, 1], ...extra.map((id) => [id, 1])],
  fights: fights && { style: fights[0], anims: [fights[1], fights[2]], level: fights[3], health: fights[4], most: fights[5], starts: fights[6], flies: fights[7] },
}));
const BY_POUCH = new Map(CREATURES.map((one) => [one.pouch, one]));
/** Several familiars can share a scroll, so this has a list for each. */
const BY_SCROLL = new Map();
for (const one of CREATURES) BY_SCROLL.set(one.scroll, [...(BY_SCROLL.get(one.scroll) ?? []), one]);

module.exports = { CREATURES, BY_POUCH, BY_SCROLL, CHARMS, POUCH, SHARDS, ODDITIES, COCKATRICE_EGGS };
