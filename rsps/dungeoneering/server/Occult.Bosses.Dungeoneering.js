/** The bosses of the Occult floors, 36 to 47. */
const { range } = require("./Monsters.Dungeoneering");

const steps = (from, to, step) => range(from, to).filter((id) => (id - from) % step === 0);

module.exports = {
  trio: { ids: steps(11940, 11984, 3), anims: [390, 424, 836], attacks: [{ style: "melee", anim: 390 }] },
  runebound: {
    ids: range(11812, 11826), anims: [14423, 14422, 14425],
    attacks: [{ style: "melee", anim: 14423 }, { style: "magic", anim: 14427, flies: 2414, lands: 2417 }, { style: "ranged", anim: 14424, starts: 2394, flies: 2395, lands: 2396 }],
  },
  gravecreeper: { ids: range(11708, 11720), anims: [14503, 14507, 14500], attacks: [{ style: "melee", anim: 14503 }, { style: "ranged", anim: 14504, flies: 2753 }] },
  necrolord: { ids: range(11737, 11751), anims: [14209, 424, 836], exit: [15, 3, 0], attacks: [{ style: "magic", anim: 14209, starts: 2716, flies: 2721, lands: 2726 }] },
  fleshSpoiler: { ids: range(11925, 11939), others: range(11895, 11909), anims: [14463, 14471, 14468], attacks: [{ style: "melee", anim: 14463 }, { style: "magic", anim: 14467, starts: 2765, lands: 2775 }] },
  thunderous: { ids: range(11872, 11886), anims: [14392, 14371, 14378], attacks: [{ style: "melee", anim: 14392 }, { style: "magic", anim: 14525, starts: 2754, flies: 2733, lands: 2755 }] },
};
