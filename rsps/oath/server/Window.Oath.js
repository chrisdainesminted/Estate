/** The window of the Daily Oath: today's three tasks with a bar each, the week's below them, what they give and the time left. */
const path = require("path");
const { TOKENS, WEEK, words, hintOf } = require("./Rules.Oath");

const GROUP = 30140, TOKEN = 51024, SHARD = 51025;
const GOLDEN = 0xffcf5e, GREEN = 0x9fdc6a, QUIET = 0x9fb39b, DONE = 0x1d3a1e, FILL = 0xb4741a, LIGHT = 0xe8b04a, FULL = 0x3f8a2e, FULL_LIGHT = 0x6cbc4c;
/** Where things go, in pixels. */
const ROW = { x: 6, width: 482, height: 52, ys: [58, 113, 168], big: 240 }, BAR = { width: 300, height: 13 };

const colour = (hex, text) => `<col=${hex.toString(16).padStart(6, "0")}>${text}</col>`;

/** `see(player)` gives { state, left }. */
function make(see) {
  const { Panel, DIM, DARK, EDGE } = require(path.join(__dirname, "../dungeoneering/Panels.Dungeoneering"));
  const hidden = { isHidden: true, hidden: true };
  /** A bar of one colour, which slides in from the left. */
  const meter = (p, [x, y], [body, light], more) => {
    const inside = p.put(0, [-BAR.width, 0, BAR.width, BAR.height], {}, p.put(0, [x, y, BAR.width, BAR.height], more));
    p.box([0, 0, BAR.width, BAR.height], { color: body, mouseOverColor: body }, inside);
    p.box([0, 0, BAR.width, 4], { color: light, mouseOverColor: light }, inside);
    return inside;
  };
  const panel = new Panel(GROUP, "The Daily Oath", (p) => {
    const row = (y, pays) => {
      const at = [ROW.x, y, ROW.width, ROW.height];
      p.box(at, { color: 0x0a0c0f, opacity: 90 });
      const lit = [p.box(at, { color: DONE, opacity: 90, ...hidden })];
      p.rim(at, undefined, { color: EDGE, opacity: 0 });
      lit.push(p.rim(at, undefined, { color: 0x3d6a34, opacity: 0, ...hidden }));
      const name = p.text([ROW.x + 10, y + 3, 310, 17], "", { fontId: 496 }), hint = p.text([ROW.x + 10, y + 19, 300, 14], "", { textColor: DIM, fontId: 494 });
      const barAt = [ROW.x + 10, y + 35];
      p.box([barAt[0] - 1, barAt[1] - 1, BAR.width + 2, BAR.height + 2], { color: EDGE });
      p.box([...barAt, BAR.width, BAR.height], { color: DARK });
      const bar = meter(p, barAt, [FILL, LIGHT]), full = meter(p, barAt, [FULL, FULL_LIGHT]);
      const count = p.text([ROW.x + 318, y + 33, 80, 16], "");
      const icons = pays.map(([id, amount], i) => ({ id, amount, at: p.icon([ROW.x + ROW.width - 40 - (pays.length - 1 - i) * 40, y + 10, 36, 32], undefined, true) }));
      return { lit, name, hint, bar, full, count, icons };
    };
    p.text([10, 38, 200, 18], "Today", { textColor: GOLDEN, fontId: 496 });
    const today = p.text([200, 38, 284, 18], "", { textColor: DIM, xTextAlignment: 2 });
    const rows = ROW.ys.map((y) => row(y, [[TOKEN, TOKENS]]));
    p.text([10, 221, 200, 18], "This week", { textColor: GOLDEN, fontId: 496 });
    const week = p.text([200, 221, 284, 18], "", { textColor: DIM, xTextAlignment: 2 });
    rows.push(row(ROW.big, [[TOKEN, WEEK.tokens], [SHARD, WEEK.shards]]));
    p.text([6, 295, 482, 16], "Rewards come by themselves. Missing a day costs nothing.", { textColor: DIM, xTextAlignment: 1 });
    return { today, week, rows };
  });
  const draw = (player) => {
    const { state, left } = see(player), { today, week, rows } = panel.parts, sender = player.getPacketSender();
    panel.say(player, today, `New tasks in ${left.today}`).say(player, week, `Ends in ${left.week}`);
    [...state.tasks, state.big].forEach((task, i) => {
      const row = rows[i], done = task.n >= task.need, part = task.n / task.need;
      // Any progress shows, and only all of it fills the bar.
      const x = done ? 0 : Math.min(-1, Math.max(part > 0 ? 1 : 0, Math.floor(BAR.width * part)) - BAR.width);
      sender.sendInterfacePosition(row.bar, done ? -BAR.width : x, 0);
      sender.sendInterfacePosition(row.full, done ? 0 : -BAR.width, 0);
      panel.show(player, row.lit, done).say(player, row.name, colour(done ? QUIET : GOLDEN, words(task))).say(player, row.hint, hintOf(task));
      panel.say(player, row.count, done ? colour(GREEN, "Done") : `${task.n.toLocaleString("en-US")} / ${task.need.toLocaleString("en-US")}`);
      for (const { id, amount, at } of row.icons) panel.fill(player, [at], [{ id, amount }]);
    });
  };
  return { panel, draw, open(player) { panel.open(player); draw(player); } };
}

module.exports = { make, GROUP };
