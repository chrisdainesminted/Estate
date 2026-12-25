/** The bosses of the Furnished floors, 18 to 29. */
const { range } = require("./Monsters.Dungeoneering");

module.exports = {
  rammernaut: { ids: range(9767, 9780), anims: [13703, 13701, 13702], attacks: [{ style: "melee", anim: 13703 }] },
  stomp: {
    ids: range(9782, 9796), others: [9781], anims: [13449, 13451, 13460], still: true, exit: [14, 3, 0],
    attacks: [{ style: "ranged", anim: 13449, starts: 2401, flies: 2402, lands: 2403 }, { style: "magic", anim: 13450, starts: 2404, flies: 2405, lands: 2406 }],
  },
  riftsplitter: { ids: range(9898, 9911), anims: [14375, 14371, 14378], attacks: [{ style: "melee", anim: 14375 }, { style: "magic", anim: 14398, flies: 2579, lands: 2580 }] },
  lexicus: {
    ids: range(9842, 9855), others: [9856, 9857, 9858], anims: [13469, 13468, 13472],
    attacks: [{ style: "melee", anim: 13469 }, { style: "ranged", anim: 13470, starts: 2408, flies: 2409, lands: 2410 }, { style: "magic", anim: 13470, starts: 2424, flies: 2425, lands: 2426 }],
  },
  sagittare: { ids: range(9753, 9766), anims: [13271, 424, 836], attacks: [{ style: "ranged", anim: 13271, starts: 2532, flies: 2533 }, { style: "magic", anim: 13271, starts: 2534, flies: 2535 }] },
  nightGazer: { ids: range(9725, 9738), others: range(9739, 9752), anims: [13422, 13420, 13764], attacks: [{ style: "magic", anim: 13425, flies: 2385, lands: 2386 }, { style: "melee", anim: 13422 }] },
};
