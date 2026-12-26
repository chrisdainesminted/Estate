/** The prestige window: the three times and what each brings, how far somebody is, and the button to begin again. */
const path = require("path");
const { RANKS, WEAPONS, NEEDED, rewardOf, short } = require("./Ranks.Prestige");
const { timesOf } = require("../modes/Choices.Modes");

const GROUP = 30118, ROW = 88;
const GREEN = "9fdc6a", RED = "ff7b70";
const LISTED = 8;

/** `see(player)` says how somebody stands; `go(player)` is the button to prestige, `replace(player)` the one for lost items. */
function make({ see, go, replace }) {
  // The dungeons' own building blocks, which sit next to us once installed.
  const { Panel, GOLD, PALE, DIM, DARK, LIT } = require(path.join(__dirname, "../dungeoneering/Panels.Dungeoneering"));

  const panel = new Panel(GROUP, "Prestige", (p) => {
    const rows = RANKS.map(({ times, name, line }, i) => {
      const y = 40 + i * ROW, height = ROW - 4;
      p.box([12, y, 262, height], { color: DARK, opacity: 60 });
      const next = p.box([12, y, 262, height], { color: LIT, mouseOverColor: LIT, opacity: 60, isHidden: true, hidden: true });
      const mark = p.box([12, y, 3, height], { color: GOLD, mouseOverColor: GOLD, opacity: 0, isHidden: true, hidden: true });
      const icon = p.icon([22, y + 26, 36, 32]);
      p.text([68, y + 5, 130, 20], `${times} prestige`, { textColor: GOLD, fontId: 496 });
      const state = p.text([170, y + 5, 94, 20], "", { fontId: 494, xTextAlignment: 2 });
      const title = p.text([68, y + 24, 200, 18], name, { textColor: PALE });
      const words = p.text([68, y + 41, 200, 18], line, { textColor: PALE, fontId: 494 });
      const rate = p.text([68, y + 60, 200, 18], "", { textColor: DIM, fontId: 494 });
      return { next, mark, icon, title, words, state, rate };
    });
    const count = p.text([286, 38, 196, 20], "", { textColor: GOLD, fontId: 496 });
    const left = p.text([286, 60, 196, 126], "", { textColor: PALE, yTextAlignment: 0, lineHeight: 14 });
    p.text([286, 188, 196, 46], `Every skill starts over from level 1.<br>You keep your bank, your things,<br>your quests and all you've unlocked.`, { textColor: DIM, fontId: 494, yTextAlignment: 0, lineHeight: 14 });
    p.button([286, 236, 196, 32], "Prestige", go, "Prestige");
    p.button([286, 272, 196, 28], "Replace a lost item", replace, "Replace");
    return { rows, count, left };
  });

  function open(player) {
    panel.open(player);
    const { rank, levels, rate, weapon } = see(player), { rows, count, left } = panel.parts;
    rows.forEach((row, i) => {
      const reward = rewardOf(RANKS[i], { rate, weapon }), state = i < rank ? `<col=${GREEN}>Done</col>` : i === rank ? "Next" : "";
      player.getPacketSender().sendItemOnInterface(row.icon, reward.item ?? WEAPONS[0].items[rate], 0, 1);
      panel.say(player, row.title, reward.name).say(player, row.words, reward.line).say(player, row.state, state).say(player, row.rate, `XP rate after it: ${timesOf(rate, i + 1)} x`).show(player, row.next, i === rank).show(player, row.mark, i === rank);
    });
    const missing = short(levels), rest = missing.length - LISTED;
    panel.say(player, count, rank >= RANKS.length ? "All three done" : `${levels.length - missing.length} of ${levels.length} skills at ${NEEDED}`);
    const lines = missing.slice(0, rest > 0 ? LISTED - 1 : LISTED).map(([name, level]) => `${name} <col=${RED}>${level}</col>`);
    if (rest > 0) lines.push(`and ${rest + 1} more`);
    panel.say(player, left, rank >= RANKS.length ? "There is nothing left to prestige." : lines.length ? lines.join("<br>") : `<col=${GREEN}>You are ready.</col>`);
  }
  return { panel, open };
}

module.exports = { make, GROUP };
