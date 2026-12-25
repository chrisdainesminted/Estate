/** The bosses of the Warped floors, 48 to 60. */
const { range } = require("./Monsters.Dungeoneering");

module.exports = {
  gulega: { ids: range(12737, 12751), anims: [15004, 15000, 15003], attacks: [{ style: "melee", anim: 15004, lands: 2878 }, { style: "ranged", anim: 15001, starts: 2882, flies: 2883, lands: 2884 }, { style: "magic", anim: 15007, flies: 2880, lands: 2881 }] },
  dreadnaut: { ids: range(12848, 12862), anims: [14982, 14973, 14974], attacks: [{ style: "melee", anim: 14982, starts: 2865, lands: 2866 }, { style: "magic", anim: 14973, starts: 2856, flies: 2857, lands: 2858 }] },
  hopeDevourer: { ids: range(12886, 12900), anims: [14457, 14456, 14455], attacks: [{ style: "melee", anim: 14457 }] },
  worldGorger: { ids: range(12478, 12492), anims: [14892, 14889, 14891], exit: [11, 15, 3], attacks: [{ style: "melee", anim: 14892 }, { style: "magic", anim: 14893, starts: 2846, lands: 2848 }] },
  warmonger: { ids: range(12752, 12766), anims: [14416, 14965, 14964], exit: [15, 3, 0], attacks: [{ style: "melee", anim: 14416 }, { style: "ranged", anim: 14537, starts: 2885, flies: 2886 }] },
  blink: { ids: range(12865, 12878), anims: [12310, 14946, 836], exit: [7, 14, 3], attacks: [{ style: "melee", anim: 12310 }, { style: "magic", anim: 14956, starts: 2854 }, { style: "ranged", anim: 14949, flies: 2853 }] },
};
