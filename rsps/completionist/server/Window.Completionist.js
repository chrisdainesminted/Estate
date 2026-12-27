/** King Roald's window for the Completionist cape: its five colours, what it takes, and how far the quest for the trimmed one is. */
const path = require("path");
const { NAME, TRIMMED, QUEST, COLOURS, itemOf, needs, steps } = require("./Rules.Completionist");

const GROUP = 30130, LEFT = 12, WIDE = 204, RIGHT = 226, REST = 256, SWATCH = 38;
const STATE = { done: "Done", now: "Next", later: "" };

/** `see(player)`: { colour, cape, quest, standing, near, main, second }, the last two being what the buttons say, or null. `press`: what the parts do. */
function make({ see, press }) {
  // The dungeons' own building blocks, which sit next to us once installed.
  const { Panel, INK, GOLD, DIM, thousands } = require(path.join(__dirname, "../dungeoneering/Panels.Dungeoneering"));
  const panel = new Panel(GROUP, "Completionist Cape", (p) => {
    p.plate([LEFT, 38, WIDE, 116]);
    const icon = p.icon([LEFT + 60, 46, 84, 76]);
    const name = p.text([LEFT, 128, WIDE, 20], "", { textColor: GOLD, fontId: 496, xTextAlignment: 1 });
    p.text([LEFT, 160, WIDE, 18], "Colour", { fontId: 495, xTextAlignment: 1 });
    const swatches = COLOURS.map(({ name: colour }, i) => {
      const at = [LEFT + i * 41 + 1, 180, SWATCH, SWATCH];
      p.presses.set(p.box(at, { color: 0x4a4334, mouseOverColor: 0x6b5a34, actions: [colour], flags: 2 }), (player) => press.colour(player, i));
      p.rim(at);
      const next = p.rim(at, undefined, { color: 0xe8b030, mouseOverColor: 0xe8b030, opacity: 0, isHidden: true, hidden: true }), inner = p.rim([at[0] + 1, at[1] + 1, SWATCH - 2, SWATCH - 2], undefined, { color: 0xe8b030, mouseOverColor: 0xe8b030, opacity: 0, isHidden: true, hidden: true });
      return { icon: p.icon([at[0] + 2, at[1] + 3, 36, 32]), chosen: [next, inner] };
    });
    const note = p.text([LEFT, 222, WIDE, 34], "", { textColor: DIM, fontId: 494, xTextAlignment: 1, lineHeight: 14 });
    p.text([RIGHT, 38, REST, 18], "What it takes", { textColor: GOLD, fontId: 496 });
    const takes = [0, 1, 2].map((i) => {
      const y = 58 + i * 20;
      return [p.text([RIGHT, y, 150, 18], ""), p.text([RIGHT + 150, y, REST - 150, 18], "", { xTextAlignment: 2 })];
    });
    p.text([RIGHT, 126, REST, 18], `Trimmed: ${QUEST}`, { textColor: GOLD, fontId: 496 });
    const rows = [0, 1, 2, 3].map((i) => {
      const y = 146 + i * 30;
      return { what: p.text([RIGHT, y, 200, 16], ""), state: p.text([RIGHT + 200, y, REST - 200, 16], "", { fontId: 494, xTextAlignment: 2 }), far: p.text([RIGHT, y + 14, REST, 14], "", { textColor: DIM, fontId: 494 }) };
    });
    return { icon, name, swatches, note, takes, rows, main: p.button([LEFT, 272, WIDE, 32], "", press.main, "Take"), second: p.button([RIGHT, 272, REST, 32], "", press.second, "Go on") };
  }, "marble");

  function open(player) {
    if (!panel.isOpen(player)) panel.open(player);
    const view = see(player), { icon, name, swatches, note, takes, rows, main, second } = panel.parts, gold = Boolean(view.cape?.trimmed);
    const put = (part, item) => player.getPacketSender().sendItemOnInterface(part, item, 0, 1);
    put(icon, itemOf(view.colour, gold));
    panel.say(player, name, gold ? TRIMMED : NAME).say(player, note, view.note).say(player, main, view.main).say(player, second, view.second);
    swatches.forEach((one, i) => { put(one.icon, itemOf(i, gold)); panel.show(player, one.chosen, i === view.colour); });
    needs(view.standing).forEach(([what, has, all], i) => panel.say(player, takes[i][0], what).say(player, takes[i][1], `<col=${has >= all ? INK.green : INK.red}>${thousands(has)} / ${thousands(all)}</col>`));
    steps(view.quest).forEach(([what, far, state], i) => panel.say(player, rows[i].what, what).say(player, rows[i].far, far).say(player, rows[i].state, state === "done" ? `<col=${INK.green}>${STATE.done}</col>` : view.quest ? STATE[state] : ""));
  }
  return { panel, open };
}

module.exports = { make, GROUP };
