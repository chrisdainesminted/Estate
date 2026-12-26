/** The prestige window: the three times, how far somebody is, and the button to begin again. And the shop. */
const path = require("path");
const { RANKS, REWARDS, NEEDED, short, cantBuy } = require("./Ranks.Prestige");
const { timesOf } = require("../modes/Choices.Modes");

const GROUP = 30118, SHOP = 30119, ROW = 36;
const GREEN = "9fdc6a", RED = "ff7b70";
const LISTED = 8;

/** `see(player)` says how somebody stands; `go(player)` is the button to prestige; `goods` are the rewards with their item numbers. */
function make({ see, go, goods, ask }) {
  // The dungeons' own building blocks, which sit next to us once installed.
  const { Panel, GOLD, PALE, DIM, DARK, LIT, BUTTON } = require(path.join(__dirname, "../dungeoneering/Panels.Dungeoneering"));

  const ranks = new Panel(GROUP, "Prestige", (p) => {
    const rows = RANKS.map((rank, i) => {
      const y = 40 + i * 74;
      p.box([12, y, 262, 70], { color: DARK, opacity: 60 });
      const next = p.box([12, y, 262, 70], { color: LIT, mouseOverColor: LIT, opacity: 60, isHidden: true, hidden: true });
      const mark = p.box([12, y, 3, 70], { color: GOLD, mouseOverColor: GOLD, opacity: 0, isHidden: true, hidden: true });
      const cape = p.icon([22, y + 19, 36, 32]);
      p.text([68, y + 6, 130, 20], `${rank.times} prestige`, { textColor: GOLD, fontId: 496 });
      const state = p.text([170, y + 6, 94, 20], "", { fontId: 494, xTextAlignment: 2 });
      p.text([68, y + 26, 196, 18], `${rank.points} points and a diamond`, { textColor: PALE });
      const rate = p.text([68, y + 44, 196, 18], "", { textColor: DIM });
      return { next, mark, cape, state, rate };
    });
    const count = p.text([286, 38, 196, 20], "", { textColor: GOLD, fontId: 496 });
    const left = p.text([286, 60, 196, 126], "", { textColor: PALE, yTextAlignment: 0, lineHeight: 14 });
    p.text([286, 190, 196, 72], `Every skill starts over from level 1.<br>You keep your bank, your things,<br>your quests and all you've unlocked.`, { textColor: DIM, fontId: 494, yTextAlignment: 0, lineHeight: 14 });
    p.button([286, 238, 196, 32], "Prestige", go, "Prestige");
    p.button([286, 276, 196, 28], "Rewards", (player) => openShop(player), "Open");
    const points = p.text([12, 268, 262, 34], "", { textColor: GOLD, xTextAlignment: 1 });
    return { rows, count, left, points };
  });

  function open(player) {
    ranks.open(player);
    const { rank, points, levels, rate } = see(player), { rows, count, left, points: purse } = ranks.parts;
    rows.forEach((row, i) => {
      const state = i < rank ? `<col=${GREEN}>Done</col>` : i === rank ? "Next" : "";
      player.getPacketSender().sendItemOnInterface(row.cape, RANKS[i].cape, 0, 1);
      ranks.say(player, row.state, state).say(player, row.rate, `XP rate after it: ${timesOf(rate, i + 1)} x`).show(player, row.next, i === rank).show(player, row.mark, i === rank);
    });
    const missing = short(levels), rest = missing.length - LISTED;
    ranks.say(player, count, rank >= RANKS.length ? "All three done" : `${levels.length - missing.length} of ${levels.length} skills at ${NEEDED}`);
    const lines = missing.slice(0, rest > 0 ? LISTED - 1 : LISTED).map(([name, level]) => `${name} <col=${RED}>${level}</col>`);
    if (rest > 0) lines.push(`and ${rest + 1} more`);
    ranks.say(player, left, rank >= RANKS.length ? "There is nothing left to prestige." : lines.length ? lines.join("<br>") : `<col=${GREEN}>You are ready.</col>`);
    ranks.say(player, purse, `You have ${points} prestige points`);
  }

  const shop = new Panel(SHOP, "Prestige Rewards", (p) => {
    const points = p.text([18, 37, 300, 20], "", { textColor: GOLD });
    p.button([396, 37, 80, 20], "Back", open, "Back");
    const view = p.list([18, 62, 458, 238], goods.length * ROW);
    const rows = goods.map((reward, i) => {
      p.box([0, i * ROW, 440, ROW - 2], {}, view);
      const icon = p.icon([6, i * ROW + 1, 36, 32], view);
      p.text([52, i * ROW, 210, ROW - 2], reward.amount > 1 ? `${reward.name} <col=b8ab94>x ${reward.amount}</col>` : reward.name, {}, view);
      const price = p.text([262, i * ROW, 112, ROW - 2], "", { fontId: 494, xTextAlignment: 2 }, view);
      p.button([384, i * ROW + 6, 50, 22], "Buy", (player) => ask(player, reward), "Buy", view);
      return { icon, price };
    });
    return { points, rows };
  });
  function openShop(player) {
    shop.open(player);
    const now = see(player);
    shop.say(player, shop.parts.points, `Your prestige points: ${now.points}`);
    goods.forEach((reward, i) => {
      const can = cantBuy({ ...now, room: true }, reward) === null, { icon, price } = shop.parts.rows[i];
      player.getPacketSender().sendItemOnInterface(icon, reward.shown, 0, 1);
      shop.say(player, price, `<col=${can ? "ffd27f" : RED}>${reward.price} points</col>`);
    });
  }
  return { ranks, shop, open, openShop };
}

module.exports = { make, GROUP, SHOP };
