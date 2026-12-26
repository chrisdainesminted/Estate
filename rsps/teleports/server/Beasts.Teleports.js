/** The monster shown for each place, by the place's key or name: numbers of the game's own monsters. */

/** What you meet there. The window writes its combat level under the name. */
const BEASTS = {
  obor: 7416, bryophyta: 8195, scurrius: 7221, "giant-mole": 5779, "count-draynor": 3481, elvarg: 6349, "royal-titans": 12596, sarachnis: 8713, "gemstone-crab": 14779, Brutus: 15626, "Deranged Archaeologist": 7806,
  "the-mimic": 8633, skotizo: 7286, amoxliatl: 13685, hueycoatl: 14009,
  "dagannoth-kings": 2267, "kalphite-queen": 963, "corporeal-beast": 319, zulrah: 2042, vorkath: 8061, "phantom-muspah": 12077, nightmare: 9425, "phosanis-nightmare": 9416, "tormented-demons": 13599, "mad-angel": 16305,
  Zalcano: 9049, "Shellbane Gryphon": 14860, "Maggot King": 15742,
  "gwd-bandos": 2215, "gwd-saradomin": 2205, "gwd-zamorak": 3129, "gwd-armadyl": 3162, "gwd-nex": 11278,
  "duke-sucellus": 12166, "the-leviathan": 12214, vardorvis: 12223, "the-whisperer": 12204, "doom-of-mokhaiotl": 14707, yama: 14176,
  "abyssal-sire": 5890, araxxor: 13668, kraken: 494, "thermonuclear-smoke-devil": 499, Cerberus: 5862, "Alchemical Hydra": 8615, "Grotesque Guardians": 7851,
  "king-black-dragon": 239, callisto: 6609, artio: 11992, venenatis: 6610, spindel: 11998, vetion: 6611, calvarion: 11993, "chaos-elemental": 2054, "chaos-fanatic": 6619, "crazy-archaeologist": 6618, scorpia: 6615,

  Chickens: 1174, Cows: 2791, Goblins: 3033, Men: 3108, "Giant Frogs": 8700, "Al Kharid Warriors": 3292, Barbarians: 3060, "Rock Crabs": 100, "Sand Crabs": 5935, "Ammonite Crabs": 7799, "Swamp Crabs": 8297, Yaks: 5816,
  Experiments: 1273, "Dark Wizards": 5089, "Varrock Guards": 11917, "White Knights": 1799, Minotaurs: 2483, "Flesh Crawlers": 2499, "Hill Giants": 2101, "Desert Bandits": 695,
  "Moss Giants": 2092, "Ice Giants": 2089, Ogres: 2095, Kalphites: 958, Dagannoths: 970, "Waterbirth Dungeon": 2259, Ankous: 2516, "Fire Giants": 2080, "Lesser Demons": 7247, "Greater Demons": 7246, "Black Demons": 2048,
  Hellhounds: 7256, "Blue Dragons": 268, "Red Dragons": 250, "Metal Dragons": 275,
  "Lizardman Shamans": 6767, "Skeletal Wyverns": 465, Waterfiends: 2917, "Mithril Dragons": 2919, "Brutal Black Dragons": 7275, "Demonic Gorillas": 7149, "Rune Dragons": 8031, "Adamant Dragons": 8030,
  "Slayer Tower": 414, "Slayer Tower, floor 2": 2, "Slayer Tower, floor 3": 415, "Fremennik Dungeon": 419, "Stronghold Slayer Cave": 486, Wyrms: 8610, Drakes: 8612, Hydras: 8609, "Smoke Devils": 498, "Smoke Dungeon": 423,
  "Cave Horrors": 1047, "Dark Beasts": 4005,

  "Lava Dragons": 6593, "Green Dragons, east": 260, "Green Dragons, west": 264, "Black Chinchompas": 2912, Mammoths: 6604, "Elder Chaos Druids": 6607, "Ice Warriors": 2841, "Rogues' Castle": 526, "Pirates' Hideout": 523,
  "revenant-caves-south": 7939, "revenant-caves-middle": 7936, "revenant-caves-north": 7940,
};

/** Places where one of many stands in for the rest, so its own level would mislead. */
const STAND_INS = {
  "chambers-of-xeric": 7519, "theatre-of-blood": 8372, "tombs-of-amascut": 11756, "fractured-archive": 16659, "moons-of-peril": 13011, "gwd-entrance": 3171,
  "the-gauntlet": 9021, "tzhaar-fight-caves": 3127, "the-inferno": 7706, "fortis-colosseum": 12821, "tzhaar-fight-pits": 2173, tempoross: 10572, wintertodt: 7371,
  "catacombs-of-kourend": 7241, "Slayer Cave": 6594, "mage-arena": 1612, "Resource Area": 6600, "Graveyard of Shadows": 63, "Bone Yard": 78, "Lava Maze": 3027, "wilderness-agility-course": 13495,
  "slayer-turael": 13618, "slayer-mazchna": 13620, "slayer-vannaka": 403, "slayer-chaeldar": 404, "slayer-konar-quo-maten": 8623, "slayer-nieve": 6797, "slayer-duradel": 13622, "Master Farmers": 5730,
};

/** `{ npc, itself }` for a place, or nothing where there is no monster to show. */
function beastOf({ key, name }) {
  for (const id of [key, name]) {
    if (id in BEASTS) return { npc: BEASTS[id], itself: true };
    if (id in STAND_INS) return { npc: STAND_INS[id], itself: false };
  }
}

module.exports = { BEASTS, STAND_INS, beastOf };
