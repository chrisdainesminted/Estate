/** The icons a player can choose for their name in the chat: what each one counts, its steps, and its pictures. */
const { DOTS } = require("./Pictures.Icons");

/** `steps`: how much each step takes. The highest one somebody has is the one that shows. */
const ICONS = [
  { key: "veteran", name: "Veteran", counts: "Hours played", steps: [{ need: 1000, name: "Silver" }, { need: 2500, name: "Gold" }], first: 203, large: 210 },
  { key: "prestige", name: "Prestige", counts: "Times prestiged", steps: [{ need: 1, name: "Bronze" }, { need: 2, name: "Silver" }, { need: 3, name: "Gold" }], first: DOTS, large: 213 },
];
const BY_KEY = new Map(ICONS.map((icon) => [icon.key, icon]));
/** What somebody has who wants none, and what shows before they ever chose. */
const NONE = "none", USUAL = "prestige";

/** How many steps of an icon somebody has, with `amounts`: { veteran: hours, prestige: times }. */
const stepOf = (icon, amounts) => icon.steps.filter(({ need }) => (amounts[icon.key] ?? 0) >= need).length;
/** The icon somebody shows, or null. */
function shownOf(choice, amounts) {
  const icon = BY_KEY.get(choice ?? USUAL);
  return icon && stepOf(icon, amounts) ? icon : null;
}
/** The number of its picture before a name, for `<img=…>`. */
const frameOf = (icon, step) => icon.first + step - 1;
/** The number of its large picture for the page: the first one is for somebody who doesn't have it yet. */
const largeOf = (icon, step) => icon.large + step;
const isOurs = (frame) => ICONS.some(({ first, steps }) => frame >= first && frame < first + steps.length);

module.exports = { ICONS, BY_KEY, NONE, stepOf, shownOf, frameOf, largeOf, isOurs };
