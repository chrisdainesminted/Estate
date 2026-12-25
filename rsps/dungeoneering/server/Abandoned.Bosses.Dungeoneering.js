/** The bosses of the Abandoned floors, 12 to 17 and 30 to 35. */
const { range } = require("./Monsters.Dungeoneering");

module.exports = {
  skinweaver: { ids: [10058], anims: [13678, 13678, 13678], attacks: [] },
  geomancer: {
    ids: range(10059, 10072), anims: [12989, 12986, 12987],
    attacks: [{ style: "melee", anim: 12989 }, { style: "magic", anim: 12990, starts: 2715, flies: 2720, lands: 2726 }],
  },
  bulwark: {
    ids: range(10073, 10106).filter((id) => id % 2), others: range(10073, 10106).filter((id) => id % 2 === 0), anims: [13001, 13000, 13005],
    attacks: [{ style: "melee", anim: 13001 }, { style: "magic", anim: 13004, starts: 2397, flies: 2398, lands: 2399 }, { style: "ranged", anim: 13006, starts: 2394, flies: 2395, lands: 2396 }],
  },
  cursebearer: {
    ids: range(10111, 10127), anims: [13169, 13170, 13171], exit: [7, 11, 3],
    attacks: [{ style: "melee", anim: 13169 }, { style: "magic", anim: 13175, starts: 2441 }, { style: "magic", anim: 13176, starts: 2441, all: true }],
  },
  shadowForger: {
    ids: range(10143, 10156), anims: [13025, 13016, 13017],
    attacks: [{ style: "melee", anim: 13025 }, { style: "ranged", anim: 13025, starts: 2375, flies: 2376, lands: 2377 }],
  },
  pummeller: {
    ids: range(10128, 10141), anims: [14384, 14371, 14378],
    attacks: [{ style: "melee", anim: 14384 }, { style: "magic", anim: 14380, starts: 2441, flies: 2872 }],
  },
};
