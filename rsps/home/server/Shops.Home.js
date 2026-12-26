/**
 * What the shops at home sell, by name. They have what somebody needs to get going and to train,
 * up to rune and the easier dragon weapons. What bosses, raids and long quests give isn't for sale.
 */
const METALS = ["Bronze", "Iron", "Steel", "Mithril", "Adamant", "Rune"];
const each = (...kinds) => METALS.flatMap((metal) => kinds.map((kind) => `${metal} ${kind}`));
/** An amount after a name is how many the shop holds; without one it is `USUAL`. */
const many = (names, amount) => names.map((name) => [name, amount]);
const USUAL = 100;

const SHOPS = [
  { id: 9001, name: "Horvik's Armour", stock: [...each("full helm", "platebody", "platelegs", "plateskirt", "kiteshield"), "Dragon med helm", "Dragon sq shield", "Dragon chainbody", "Anti-dragon shield"] },
  { id: 9002, name: "Scavvo's Weapons", stock: [...each("dagger", "scimitar", "longsword", "mace", "warhammer", "battleaxe", "2h sword"), "Dragon dagger", "Dragon longsword", "Dragon mace", "Dragon battleaxe", "Dragon scimitar", "Granite maul"] },
  {
    id: 9003, name: "Lowe's Archery", stock: [
      "Shortbow", "Longbow", "Oak shortbow", "Oak longbow", "Willow shortbow", "Willow longbow", "Maple shortbow", "Maple longbow", "Yew shortbow", "Yew longbow", "Magic shortbow", "Magic longbow",
      ...METALS.map((metal) => `${metal} crossbow`), ...many([...METALS.map((metal) => `${metal} arrow`), "Bronze bolts", "Iron bolts", "Steel bolts", "Mithril bolts", "Adamant bolts", "Runite bolts", ...METALS.map((metal) => `${metal} knife`)], 10000),
      "Leather body", "Leather chaps", "Leather vambraces", "Studded body", "Studded chaps", "Coif", ...["Green", "Blue", "Red", "Black"].flatMap((colour) => ["body", "chaps", "vambraces"].map((part) => `${colour} d'hide ${part}`)),
    ],
  },
  {
    id: 9004, name: "Aubury's Magic", stock: [
      ...many(["Air", "Water", "Earth", "Fire", "Mind", "Body", "Cosmic", "Chaos", "Astral", "Nature", "Law", "Death", "Blood", "Soul"].map((rune) => `${rune} rune`), 100000),
      "Staff of air", "Staff of water", "Staff of earth", "Staff of fire", "Air battlestaff", "Water battlestaff", "Earth battlestaff", "Fire battlestaff",
      "Blue wizard hat", "Blue wizard robe", "Amulet of magic", "Mystic hat", "Mystic robe top", "Mystic robe bottom", "Mystic gloves", "Mystic boots",
    ],
  },
  {
    id: 9005, name: "Wydin's Food and Potions", stock: many([
      "Shrimps", "Trout", "Salmon", "Lobster", "Swordfish", "Monkfish", "Shark", "Cake", "Plain pizza", "Attack potion(4)", "Strength potion(4)", "Defence potion(4)", "Combat potion(4)", "Prayer potion(4)",
      "Super attack(4)", "Super strength(4)", "Super defence(4)", "Ranging potion(4)", "Magic potion(4)", "Super restore(4)", "Energy potion(4)", "Stamina potion(4)", "Antipoison(4)", "Antifire potion(4)",
    ], 2000),
  },
  {
    id: 9006, name: "Grum's Jewellery", stock: [
      "Amulet of accuracy", "Amulet of strength", "Amulet of defence", "Amulet of power", "Amulet of glory(6)", "Holy symbol", "Games necklace(8)", "Ring of dueling(8)", "Combat bracelet(6)", "Skills necklace(6)", "Ring of recoil", "Ring of life",
      "Ring of forging", "Ring of wealth", "Black cape", "Red cape", "Blue cape", "Climbing boots",
    ],
  },
  {
    id: 9007, name: "Aemad's Tools", stock: [
      ...each("pickaxe", "axe"), "Hammer", "Chisel", "Knife", "Tinderbox", "Saw", "Needle", ...many(["Thread", "Feather", "Fishing bait", "Vial of water", "Bucket of sand", "Soda ash", "Rope", "Bird snare", "Box trap", "Pure essence", "Plank", "Oak plank", "Steel nails"], 10000),
      "Small fishing net", "Fishing rod", "Fly fishing rod", "Lobster pot", "Harpoon", "Insect net", "Pestle and mortar", "Glassblowing pipe", "Ring mould", "Amulet mould", "Necklace mould", "Ammo mould",
      "Rake", "Seed dibber", "Spade", "Secateurs", "Watering can(8)", "Gardening trowel", ...many(["Compost", "Supercompost", "Empty plant pot", "Potato seed", "Onion seed", "Tomato seed", "Guam seed", "Marrentill seed", "Ranarr seed", "Acorn", "Willow seed"], 2000),
      "Lockpick",
    ],
  },
];

module.exports = { SHOPS, USUAL };
