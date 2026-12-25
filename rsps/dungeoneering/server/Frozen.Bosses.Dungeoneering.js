/** The bosses of the Frozen floors, 1 to 11. */
const { range } = require("./Monsters.Dungeoneering");

const steps = (from, to, step) => range(from, to).filter((id) => (id - from) % step === 0);

module.exports = {
  astea: {
    ids: steps(9965, 10021, 3), others: range(9965, 10021).filter((id) => (id - 9965) % 3), anims: [1979, 383, 2696], exit: [7, 15, 3],
    attacks: [{ style: "magic", anim: 1979, lands: 369, all: true }],
  },
  behemoth: {
    ids: range(9948, 9964), anims: [13718, 13716, 13715],
    attacks: [{ style: "melee", anim: 13718 }, { style: "magic", anim: 13719, flies: 2612, lands: 2613 }, { style: "ranged", anim: 13721, flies: 2610, lands: 2611 }],
  },
  icyBones: {
    ids: range(10040, 10057), anims: [13786, 13789, 10815],
    attacks: [{ style: "melee", anim: 13786, all: true }, { style: "ranged", anim: 13791, starts: 2594, flies: 2595 }],
  },
  icefiend: {
    ids: range(9912, 9928), anims: [13335, 13337, 13336],
    attacks: [{ style: "melee", anim: 13335 }, { style: "magic", anim: 13352, flies: 2529 }, { style: "ranged", anim: 13337, flies: 2530, lands: 2531 }],
  },
  planeFreezer: {
    ids: range(9929, 9947), anims: [13770, 13769, 13772],
    attacks: [{ style: "melee", anim: 13770 }, { style: "ranged", anim: 13775, starts: 2574, flies: 2595, lands: 2576 }, { style: "magic", anim: 13775, starts: 2574, flies: 2577, lands: 2578, all: true }],
  },
  bloodchiller: {
    ids: range(10024, 10039), anims: [14392, 14371, 14378],
    attacks: [{ style: "melee", anim: 14392 }, { style: "magic", anim: 14398, flies: 2546 }],
  },
};
