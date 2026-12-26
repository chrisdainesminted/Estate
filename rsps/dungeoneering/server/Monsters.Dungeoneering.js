/**
 * The ordinary monsters of the dungeons. Every species comes in many strengths, each with a number
 * of its own; the store knows the level of each. Numbers here are the 2010 ones.
 */
const { FROZEN, ABANDONED, FURNISHED, OCCULT, WARPED } = require("./Rooms.Dungeoneering");

const EVERY = [FROZEN, ABANDONED, FURNISHED, OCCULT, WARPED];
const range = (from, to) => Array.from({ length: to - from + 1 }, (_, i) => from + i);
const ids = (...spans) => spans.flatMap(([from, to]) => range(from, to));

/** Spells: [animation, what shows on the caster, what flies, what lands]. */
const WEAKEN = [
  { skill: "ATTACK", by: 0.05, spell: [711, 102, 103, 104] }, { skill: "STRENGTH", by: 0.05, spell: [716, 105, 106, 107] }, { skill: "DEFENCE", by: 0.05, spell: [724, 108, 109, 110] },
];
const STUN = [
  { hold: 5, spell: [710, 177, 178, 181] }, { hold: 10, spell: [710, 177, 178, 180] }, { hold: 15, spell: [710, 177, 178, 179] },
];
/** From the simplest strike to the surges, weakest first. */
const SPELLS = [
  [14221, 0, 2699, 2700], [14220, 2701, 2703, 2708], [14222, 2713, 2718, 2723], [14223, 2728, 2729, 2737],
  [14221, 0, 2699, 2700], [14220, 2707, 2704, 2710], [14222, 2714, 2719, 2724], [14223, 2728, 2731, 2738],
  [14221, 0, 2699, 2700], [14220, 2701, 2705, 2710], [14222, 2715, 2720, 2725], [14223, 2728, 2733, 2739],
  [14221, 0, 2699, 2700], [14220, 2702, 2706, 2711], [14222, 2716, 2721, 2726], [14223, 2728, 2735, 2740],
];

/**
 * `anims`: attack, block, death. `shoots`: what shows on the monster, what flies, what lands.
 * `also`: other ways to attack from afar, picked half of the time. `person`: fooled by a shadow silk hood.
 */
const SPECIES = {
  forgottenWarrior: { ids: ids([10397, 10459], [10246, 10308], [10843, 10905], [10507, 10548]), themes: EVERY, anims: [401, 13038, 836], person: true, armed: true },
  forgottenRanger: { ids: ids([10320, 10363]), themes: EVERY, style: "ranged", anims: [426, 424, 836], shoots: [2466, 2467, 0], person: true, armed: true },
  forgottenMage: { ids: ids([10560, 10603]), themes: EVERY, style: "magic", anims: [14221, 1156, 836], casts: true, person: true, armed: true },
  mysteriousShade: { ids: ids([10831, 10842]), themes: EVERY, style: "magic", anims: [13398, 13406, 13407], shoots: [0, 2699, 2700], bones: false },

  giantRat: { ids: ids([10480, 10486]), themes: [FROZEN, ABANDONED, FURNISHED, OCCULT], anims: [14859, 14861, 14860] },
  spider: { ids: ids([10496, 10499], [10501, 10505]), themes: [ABANDONED, FURNISHED, OCCULT], anims: [5327, 5328, 5329], poison: true },
  bat: { ids: ids([10906, 10909]), themes: [ABANDONED, FURNISHED, OCCULT], anims: [4915, 4916, 4918], bones: "bat" },
  giantBat: { ids: ids([10910, 10914]), themes: [ABANDONED, FURNISHED, OCCULT], anims: [4915, 4916, 4917], bones: "bat" },
  skeleton: { ids: ids([10629, 10669]), themes: [ABANDONED, OCCULT, WARPED], anims: [5485, 5489, 5491], person: true },
  skeletonArcher: { ids: ids([10670, 10681]), themes: [ABANDONED, OCCULT, WARPED], style: "ranged", anims: [9398, 5489, 5491], shoots: [2267, 2268, 0], person: true },
  skeletonMage: { ids: ids([10682, 10693]), themes: [ABANDONED, OCCULT, WARPED], style: "magic", anims: [9402, 5489, 5491], shoots: [1650, 1651, 0], person: true },
  zombie: { ids: ids([10364, 10374]), themes: [ABANDONED, OCCULT, WARPED], anims: [5571, 5574, 5575], person: true },
  zombieArcher: { ids: ids([10375, 10385]), themes: [ABANDONED, OCCULT, WARPED], style: "ranged", anims: [5581, 5574, 5575], shoots: [0, 1832, 0], person: true },
  animatedPickaxe: { ids: ids([10168, 10177]), themes: [ABANDONED, WARPED], anims: [185, 186, 188], bones: false },
  animatedBook: { ids: ids([10744, 10753]), themes: [OCCULT, WARPED], anims: [13479, 13478, 13481], also: { style: "magic", anim: 13480, shoots: [2728, 2731, 2738] }, bones: false },
  lesserDemon: { ids: ids([10492, 10495]), themes: [OCCULT, WARPED], anims: [64, 65, 67], bones: "ashes" },
  greaterDemon: { ids: ids([10718, 10721]), themes: [OCCULT, WARPED], anims: [64, 65, 67], bones: "ashes" },
  blackDemon: { ids: ids([10722, 10725]), themes: [OCCULT, WARPED], anims: [64, 65, 67], bones: "ashes" },

  iceWarrior: { ids: ids([10225, 10235]), themes: [FROZEN], anims: [391, 389, 843], person: true },
  iceSpider: { ids: ids([10157, 10167]), themes: [FROZEN], anims: [5327, 5328, 5329], poison: true },
  iceTroll: { ids: ids([10782, 10790]), themes: [FROZEN], anims: [13786, 13787, 13785] },
  iceGiant: { ids: ids([10762, 10769]), themes: [FROZEN], anims: [4672, 4671, 4673] },
  iceElemental: { ids: ids([10460, 10468]), themes: [FROZEN], anims: [11639, 11640, 11642], bones: false },
  throwerTroll: { ids: ids([10791, 10796]), themes: [FROZEN], style: "ranged", anims: [13790, 13789, 13785], shoots: [0, 1889, 0] },
  hydra: { ids: ids([10610, 10618]), themes: [FROZEN], style: "ranged", anims: [7935, 7936, 7937], shoots: [0, 1489, 0] },
  frostDragon: { ids: ids([10770, 10775]), themes: [FROZEN], anims: [13151, 13154, 13153], breath: { anim: 13155, close: [13152, 2465], flies: 393 }, also: { style: "magic", anim: 13155, shoots: [0, 2705, 2711] }, bones: "dragon" },

  earthWarrior: { ids: ids([10178, 10187]), themes: [ABANDONED], anims: [401, 403, 836], person: true },
  greenDragon: { ids: ids([10604, 10609]), themes: [ABANDONED], anims: [13151, 13154, 13153], breath: { anim: 13155, close: [13152, 2465], flies: 393 }, bones: "dragon" },
  hillGiant: { ids: ids([10706, 10717]), themes: [ABANDONED], anims: [4652, 4651, 4653], person: true },
  giantSkeleton: { ids: ids([10469, 10479]), themes: [ABANDONED], anims: [5485, 5489, 5514], person: true },
  hobgoblin: { ids: ids([10236, 10245]), themes: [ABANDONED], anims: [12405, 12406, 2958], person: true },

  guardDog: { ids: ids([10726, 10735]), themes: [FURNISHED], anims: [6562, 6563, 6564] },
  brute: { ids: ids([10797, 10814]), themes: [FURNISHED], anims: [13061, 13060, 13062] },
  ironDragon: { ids: ids([10776, 10781]), themes: [FURNISHED], anims: [13158, 13163, 13159], breath: { anim: 13160, flies: 393 }, bones: "dragon" },

  redDragon: { ids: ids([10815, 10820]), themes: [OCCULT], anims: [13151, 13154, 13153], breath: { anim: 13155, close: [13152, 2465], flies: 393 }, bones: "dragon" },
  fireGiant: { ids: ids([10754, 10761]), themes: [OCCULT], anims: [4666, 4664, 4668] },
  hellhound: { ids: ids([10188, 10195]), themes: [OCCULT], anims: [6562, 6563, 6564] },
  necromancer: { ids: ids([10196, 10206]), themes: [OCCULT], style: "magic", anims: [2791, 425, 836], shoots: [2728, 2735, 2740], raises: true, person: true },
  ghost: { ids: [10822, 10823, 10824, 10825, 10826, 10827, 10828, 10830], themes: [OCCULT], anims: [5535, 5533, 5534], bones: false },
  mistyGhost: { ids: [10821, 10829], themes: [OCCULT], anims: [5540, 13406, 13407], bones: false },

  warpedRat: { ids: ids([12914, 12920]), themes: [WARPED], anims: [14859, 14861, 14860] },
  warpedDog: { ids: ids([12922, 12931]), themes: [WARPED], anims: [6562, 6563, 6564] },
  warpedBrute: { ids: ids([12932, 12940]), themes: [WARPED], anims: [13061, 13060, 13062] },
  blackDragon: { ids: ids([10219, 10224]), themes: [WARPED], anims: [13151, 13154, 13153], breath: { anim: 13155, close: [13152, 2465], flies: 393 }, bones: "dragon" },
  rebornMage: { ids: ids([12903, 12913]), themes: [WARPED], style: "magic", anims: [11121, 11123, 11112], shoots: [2728, 2735, 2740], person: true },
  rebornWarrior: { ids: ids([12941, 12951]), themes: [WARPED], anims: [11116, 11117, 11120], person: true },
  ankou: { ids: ids([10736, 10743]), themes: [WARPED], anims: [422, 425, 836], person: true },
};

/** Creatures that take a Slayer level to hurt. `share`: how often each turns up. `drops`: [item, one in]. */
const SLAYER = {
  crawlingHand: { ids: [10694], slayer: 5, share: 20, themes: EVERY, anims: [9125, 9127, 9126], drops: [[17261, 3], [17263, 10]] },
  caveCrawler: { ids: [10695], slayer: 10, share: 20, themes: [ABANDONED, FURNISHED], anims: [266, 267, 265], poison: true, drops: [[17265, 10], [17267, 10]] },
  caveSlime: { ids: [10696], slayer: 17, share: 20, themes: EVERY, anims: [1789, 1791, 1792], poison: true, bones: false, drops: [[17269, 10], [17271, 10]] },
  pyrefiend: { ids: [10697], slayer: 30, share: 18, themes: EVERY, anims: [8080, 8081, 8078], bones: "ashes", drops: [[17273, 10]] },
  nightSpider: { ids: [10698], slayer: 41, share: 20, themes: EVERY, anims: [5319, 5320, 5321], drops: [[17279, 30]] },
  jelly: { ids: [10699], slayer: 52, share: 15, themes: EVERY, anims: [8569, 8571, 8570], bones: false, drops: [[17281, 10], [17283, 10]] },
  spiritualGuardian: { ids: [10700], slayer: 63, share: 15, themes: EVERY, anims: [390, 387, 4200], person: true, drops: [[17285, 10], [17287, 10]] },
  seeker: { ids: [10701], slayer: 71, share: 10, themes: [ABANDONED, OCCULT, WARPED], style: "magic", anims: [13771, 13769, 13773], shoots: [0, 2595, 2576], bones: false, drops: [[17289, 10]] },
  nechryael: { ids: [10702], slayer: 80, share: 15, themes: [ABANDONED, OCCULT, WARPED], anims: [9487, 9489, 9488], spawns: 10703, bones: "ashes", drops: [[17283, 30]] },
  edimmu: { ids: [10704], slayer: 90, share: 5, themes: [OCCULT, WARPED], anims: [13734, 13732, 13733], drains: true, bones: false, drops: [[17291, 20]] },
  soulgazer: { ids: [10705], slayer: 99, share: 5, themes: [OCCULT, WARPED], style: "magic", anims: [13771, 13769, 13774], shoots: [0, 2595, 2576], bones: false, drops: [[17295, 20], [17293, 20]] },
};
const DEATH_SPAWN = { ids: [10703], themes: [], anims: [9459, 9464, 9461], bones: false };

/** Only in certain challenge rooms. */
const GUESTS = {
  restlessGhost: { ids: range(10981, 11000), themes: [], anims: [5540, 13406, 13407], bones: false },
  mercenaryLeader: { ids: range(12973, 12983), themes: [], style: "ranged", anims: [426, 424, 836], shoots: [2466, 2467, 0], person: true },
  ramokeeDeathslinger: { ids: range(12984, 12993), themes: [], style: "ranged", anims: [13203, 13618, 13619], shoots: [0, 2448, 0], bones: false },
  ramokeeStormbringer: { ids: range(12994, 13003), themes: [], style: "magic", anims: [13620, 13674, 13675], shoots: [2591, 2592, 2593], bones: false },
  ramokeeSkinweaver: { ids: range(13004, 13013), themes: [], anims: [13678, 13674, 13675], bones: false },
  ramokeeBloodrager: { ids: range(13014, 13023), themes: [], anims: [13617, 13618, 13619], bones: false },
};

/** Creatures to hunt rather than fight: the monster, its body and the trap that catches it, by tier. */
const MASTYX = range(0, 9).map((tier) => ({ id: 11086 + tier, body: 11096 + tier, trap: 11076 + tier, hide: 17424 + 2 * tier, anims: [13259, 13255, 13261] }));

const everyone = { ...SPECIES, ...SLAYER, ...GUESTS, deathSpawn: DEATH_SPAWN };
/** 2010 number -> its species. */
const speciesOf = new Map(Object.entries(everyone).flatMap(([name, species]) => species.ids.map((id) => [id, { name, style: "melee", ...species }])));

module.exports = { SPECIES, SLAYER, GUESTS, MASTYX, SPELLS, WEAKEN, STUN, DEATH_SPAWN, speciesOf, range };
