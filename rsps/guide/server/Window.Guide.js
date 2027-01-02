/** The window "First steps": the Guide on the left, the six steps beside them, and the reward for all six below. */
const path = require("path");
const { STEPS, LAST, allDone, wordsFor } = require("./Steps.Guide");

const GROUP = 30135;
/** Our drawings (`windows/guide.mjs`): the light behind the Guide and the golden bar; the tick is that of the game modes. */
const STAGE = 31274, BAR = 31275, TICK = 31264;
const GOLDEN = 0xffcf5e, GREEN = 0x9fdc6a, QUIET = 0x9fb39b, DONE = 0x1d3a1e, LAMP = 2528;
/** Where things go, in pixels. */
const FIGURE = [5, 36, 118, 214], ROW = { x: 129, y: 36, width: 360, height: 34, step: 36 }, FOOT = [5, 256, 484, 54], CLAIM = [389, 269, 90, 28];

/** `see(player)` gives their steps and whether they have a bank; `npc` is the Guide; `claim(player)` is the button. */
function make(npc, see, claim) {
  const { Panel, DIM, DARK, EDGE, BUTTON, LIT } = require(path.join(__dirname, "../dungeoneering/Panels.Dungeoneering"));
  const hidden = { isHidden: true, hidden: true };
  const panel = new Panel(GROUP, "First steps", (p) => {
    p.picture(FIGURE, STAGE);
    p.beast([FIGURE[0] + 1, FIGURE[1] - 4, FIGURE[2] - 2, FIGURE[3]], npc, -1, undefined, { rotationX: 40, rotationY: 170 });
    const rows = STEPS.map((step, i) => {
      const y = ROW.y + i * ROW.step, at = [ROW.x, y, ROW.width, ROW.height];
      p.box(at, { color: 0x0a0c0f, opacity: 90 });
      const lit = [p.box(at, { color: DONE, opacity: 90, ...hidden })];
      p.rim(at, undefined, { color: EDGE, opacity: 0 });
      lit.push(p.rim(at, undefined, { color: 0x3d6a34, opacity: 0, ...hidden }));
      p.box([ROW.x + 7, y + 8, 18, 18], { color: DARK });
      p.rim([ROW.x + 7, y + 8, 18, 18], undefined, { opacity: 120 });
      lit.push(p.picture([ROW.x + 9, y + 11, 14, 13], TICK, undefined, hidden));
      const name = p.text([ROW.x + 33, y + 1, 220, 17], "", { fontId: 496 }), hint = p.text([ROW.x + 33, y + 16, 220, 16], "", { textColor: DIM });
      const icons = step.gives.map((_, k) => p.icon([ROW.x + ROW.width - 38 - (step.gives.length - 1 - k) * 32, y + 1, 36, 32], undefined, true));
      return { lit, name, hint, icons };
    });
    p.picture(FOOT, BAR);
    const icons = [14, 50].map((x) => p.icon([x, 267, 36, 32], undefined, true));
    p.text([92, 262, 290, 20], "When all six are done", { textColor: GOLDEN, fontId: 496 });
    p.text([92, 281, 290, 18], `${LAST.gives.map(([, , name]) => name).join(", ")}, and ${LAST.xp.toLocaleString("en-US")} XP in a skill you pick`);
    p.plate(CLAIM, { color: DARK });
    const ready = p.plate(CLAIM, { color: BUTTON, mouseOverColor: LIT, actions: ["Claim"], flags: 2, ...hidden }, undefined, { cut: false });
    p.presses.set(ready, claim);
    return { rows, icons, ready, count: p.text(CLAIM, "", { xTextAlignment: 1 }) };
  });
  const colour = (hex, words) => `<col=${hex.toString(16).padStart(6, "0")}>${words}</col>`;
  const draw = (player) => {
    const { steps, noBank } = see(player), { rows, icons, ready, count } = panel.parts;
    STEPS.forEach((step, i) => {
      const { name, hint } = wordsFor(step, noBank), done = steps.done.includes(step.id), row = rows[i];
      panel.show(player, row.lit, done).say(player, row.name, colour(done ? QUIET : GOLDEN, name)).say(player, row.hint, done ? colour(GREEN, "Done") : hint);
      panel.fill(player, row.icons, step.gives.map(([id, amount]) => ({ id, amount })));
    });
    const [[coins, amount]] = LAST.gives, all = allDone(steps);
    panel.fill(player, icons, [{ id: coins, amount }, { id: LAMP, amount: 1 }]).show(player, ready, all && !steps.claimed);
    panel.say(player, count, steps.claimed ? colour(GREEN, "Done") : all ? "Claim" : `${steps.done.length} of ${STEPS.length}`);
  };
  return { panel, draw, open(player) { panel.open(player); draw(player); } };
}

module.exports = { make, GROUP };
