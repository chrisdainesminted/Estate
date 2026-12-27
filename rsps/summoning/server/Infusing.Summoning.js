/** Obelisks: making pouches out of charms and shards, turning pouches into scrolls, and getting summoning points back. */
const dungeons = require("./Dungeons.Summoning");
const Common = dungeons("Common"), Work = dungeons("Work"), { Panel, INK, PALE, DIM, DARK, BUTTON, LIT } = dungeons("Panels");
const Things = require("./Things.Summoning");
const { CREATURES, BY_SCROLL } = require("./Creatures.Summoning");
const { POWERS } = require("./Powers.Summoning");

const OBELISK = 28716, SMALL_OBELISK = 29938, SCROLLS_A_POUCH = 10;
const GROUP = 30116, OPS = [1, 5, 10, Infinity], ALL_OPS = 2 | 4 | 8 | 16 | 32;
const LIST = { x: 12, y: 74, width: 470, height: 230 }, ROW = 40;
const READY = INK.gold, LOCKED = INK.faint, MISSING = INK.pale;

/** Every scroll once: [its creatures, the first of them]. */
const SCROLLS = [...BY_SCROLL.values()];

/** How many pouches of a kind somebody's pack is enough for. */
const mostPouches = (player, { needs }) => Math.min(...needs.map(([id, amount]) => Math.floor(Things.count(player, id) / amount)));
const pouchFor = (player, creatures) => creatures.find(({ pouch, level }) => Things.count(player, pouch) && Common.level(player, "SUMMONING") >= level);

function work(player) {
  Common.animate(player, 725);
  Common.show(player, 1207);
}
function infuse(player, creature, wanted) {
  if (Common.level(player, "SUMMONING") < creature.level) return Common.message(player, `You need a Summoning level of ${creature.level} to make this pouch.`);
  const amount = Math.min(wanted, mostPouches(player, creature));
  if (amount < 1) return Common.message(player, `You need ${needsOf(creature)}.`);
  for (const [id, each] of creature.needs) Things.take(player, id, each * amount);
  Things.give(player, creature.pouch, amount);
  Common.xp(player, "SUMMONING", creature.xpMade * amount);
  Common.did(player, "pouches", { amount });
  work(player);
  Common.message(player, `You infuse ${amount === 1 ? Work.an(`${creature.name} pouch`) : `${amount} ${creature.name} pouches`}.`);
  draw(player);
}
function transform(player, creatures, wanted) {
  const [{ scroll, power, level }] = creatures;
  if (Common.level(player, "SUMMONING") < level) return Common.message(player, `You need a Summoning level of ${level} to make these scrolls.`);
  let made = 0;
  for (let creature; made < wanted && (creature = pouchFor(player, creatures)); made++) Things.take(player, creature.pouch);
  if (!made) return Common.message(player, `You need ${creatures.length > 2 ? "a pouch that knows this" : creatures.map(({ name }) => `${Work.an(name)} pouch`).join(" or ")}.`);
  Things.give(player, scroll, made * SCROLLS_A_POUCH);
  Common.xp(player, "SUMMONING", POWERS[power].xp * made);
  work(player);
  draw(player);
}
const needsOf = ({ needs }) => needs.map(([id, amount]) => `${amount} x ${Things.nameOf(id).toLowerCase()}`).join(", ");

function renew(player, object) {
  const skills = player.getSkillManager(), skill = Common.skill("SUMMONING");
  if (skills.getCurrentLevel(skill) >= skills.getMaxLevel(skill)) return Common.message(player, "You already have full summoning points.");
  skills.setCurrentLevel(skill, skills.getMaxLevel(skill), true);
  Work.move(player, 645);
  player.getPacketSender().sendGraphic(new Common.core.Graphic(Things.gfx(1308)), object.getLocation());
  Common.message(player, "You renew your summoning points.");
}

// ---- the window ----

const amounts = (event) => OPS[(event?.opId ?? 1) - 1];
let panel = null;
const tabs = [];
function build(p) {
  const actions = (word) => [word, `${word} 5`, `${word} 10`, `${word} all`];
  const tab = (i, words) => {
    const at = [LIST.x + i * 116, 40, 110, 26];
    p.button(at, words, (player) => show(player, i));
    tabs[i] = { mark: [...p.chosen(at, undefined, i > 0), p.text(at, words, { xTextAlignment: 1, isHidden: i > 0, hidden: i > 0 })] };
  };
  tab(0, "Pouches");
  tab(1, "Scrolls");
  p.text([LIST.x + 240, 40, 230, 26], "Right-click a row to make more at once.", { textColor: DIM, fontId: 494, xTextAlignment: 2 });
  p.well([LIST.x - 4, LIST.y - 4, LIST.width + 8, LIST.height + 8]);
  const list = (i, rows, word, draw, press) => {
    const view = p.list([LIST.x, LIST.y, LIST.width, LIST.height], rows.length * ROW);
    const names = rows.map((row, n) => {
      const y = n * ROW, button = p.plate([0, y, LIST.width - 20, ROW - 4], { color: DARK, mouseOverColor: LIT, actions: actions(word), flags: ALL_OPS }, view, { cut: false });
      p.presses.set(button, (player, event) => press(player, row, amounts(event)));
      return draw(row, y, view);
    });
    Object.assign(tabs[i], { view, bar: p.uid(p.scroll.at(-1).scrollbarComponent), names, rows });
  };
  const picture = (id, amount, [x, y], view) => p.put(5, [x, y + 2, 36, 32], { itemId: Things.item(id), itemQuantity: amount, itemQuantityMode: amount > 1 ? 1 : 0 }, view);
  list(0, CREATURES, "Infuse", (creature, y, view) => {
    picture(creature.pouch, 1, [2, y], view);
    const name = p.text([42, y + 2, 170, 17], "", { textColor: PALE }, view);
    p.text([42, y + 18, 170, 15], `Level ${creature.level}, ${creature.minutes} minutes`, { textColor: DIM, fontId: 494 }, view);
    creature.needs.filter(([id]) => id !== 12155).forEach(([id, amount], i) => picture(id, amount, [220 + i * 44, y], view));
    p.text([356, y + 2, 90, 32], `${creature.xpMade} xp`, { textColor: DIM, fontId: 494, xTextAlignment: 2 }, view);
    return name;
  }, infuse);
  list(1, SCROLLS, "Transform", (creatures, y, view) => {
    const [{ scroll, power, level }] = creatures;
    picture(scroll, 1, [2, y], view);
    const name = p.text([42, y + 2, 400, 17], "", { textColor: PALE }, view);
    p.text([42, y + 18, 404, 15], `Level ${level}. ${POWERS[power].says}`, { textColor: DIM, fontId: 494 }, view);
    return name;
  }, transform);
  for (const widget of p.widgets) if (widget.uid === tabs[1].view || widget.uid === tabs[1].bar) Object.assign(widget, { isHidden: true, hidden: true });
}
const SHOWN = "summoning2010:tab";
function show(player, wanted) {
  player.setAttribute(SHOWN, wanted);
  tabs.forEach(({ view, bar, mark }, i) => panel.show(player, view, i === wanted).show(player, bar, i === wanted).show(player, mark, i === wanted));
  draw(player);
}
const coloured = (words, able, ready) => `<col=${!able ? LOCKED : ready ? READY : MISSING}>${words}${ready && able ? ` (${ready})` : ""}</col>`;
/** Names what can be made in orange, with how many, and what is still too hard in grey. */
function draw(player) {
  if (!panel?.isOpen(player)) return;
  const level = Common.level(player, "SUMMONING"), tab = player.getAttribute(SHOWN) ?? 0;
  tabs[tab].rows.forEach((row, i) => {
    if (tab === 0) panel.say(player, tabs[0].names[i], coloured(Common.capital(row.name), level >= row.level, mostPouches(player, row)));
    else panel.say(player, tabs[1].names[i], coloured(Common.capital(row[0].power), level >= row[0].level, row.reduce((sum, { pouch }) => sum + Things.count(player, pouch), 0)));
  });
}
function open(player, tab = 0) { panel.open(player); show(player, tab); }

/** A click on an obelisk. Answers whether it was one. */
function click(player, object, id, option) {
  if (id !== OBELISK && id !== SMALL_OBELISK) return false;
  if (/infuse/i.test(option ?? "")) open(player);
  else renew(player, object);
  return true;
}
function attach(api) {
  panel = new Panel(GROUP, "Obelisk", build);
  panel.register(api);
}

module.exports = { OBELISK, SMALL_OBELISK, SCROLLS_A_POUCH, mostPouches, infuse, transform, renew, click, open, attach };
