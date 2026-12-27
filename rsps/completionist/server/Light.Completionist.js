/** The Keeper of Light. His tomb lies in a court under the desert, behind three seals that only the sun can break. The mirrors still turn. */
const Common = require("../dungeoneering/Common.Dungeoneering");
const Place = require("./Place.Completionist");
const Folk = require("./Folk.Completionist");
const Area = require("./Area.Completionist");
const { MIRRORS, START, ROUNDS, TOMB, shine } = require("./Mirrors.Completionist");
const { runeOf } = require("./Rules.Completionist");

const KEY = "light", { keeper: NAME } = runeOf(KEY), { COURT } = Place, TILES = 64;
const HOME = [3484, 3096], SEES = 15, LOST = 24, BURST = 157, MOVES = 4;
const MEETING = [
  "Is it day up there? I can't tell. I haven't seen the sun since they closed the lid on me.",
  ["me", "You're the Keeper of Light. I need your rune."],
  "It lies with me, in my tomb, in the court under your feet. I had it sealed three times, so that nobody could ever ask me that question.",
  "Only the sun breaks the seals. The old mirrors still turn. Lead its light through every crystal and onto the tomb, three times, for the sun moves on.",
];
const THANKS = ["Oh... there it is. It's warmer than I remember.", "I put light into the spring, and saw everything I had done, all at once. That is why I wanted it dark.", ["me", "And who stands at the spring?"], "You'll see it when all three runes are lit. I did. It's the light that hurts, not the dark."];
/** Which way the sun comes in, as somebody in the court would say it. */
const SAID = ["The sun falls in from the south.", "The sun moves on: now it falls in from the north, and there are two crystals.", "The sun sinks. It falls in from the west, and there are three crystals."];

let story, Court = null;
const ghosts = new Map();

const areaClass = () => Court ??= class SunCourt extends Area.base() {
  constructor(player) {
    super([COURT.square.x * TILES, COURT.square.y * TILES], HOME);
    Object.assign(this, { player, round: 0, leans: [...START], beams: new Set() });
  }
  getName() { return "Sun court"; }
  isMulti() { return false; }
  begin() {
    MIRRORS.forEach((_, i) => this.lean(i));
    this.tomb();
    this.sun();
    this.player.sendMessage(`<col=a06a00>${SAID[0]} Turn the mirrors, and lead it through the crystal onto the tomb.</col>`);
  }
  lean(i) { this.put(`mirror:${i}`, this.leans[i] ? Place.TURNED : Place.MIRROR, Place.inCourt(MIRRORS[i])); }
  tomb() { this.put("tomb", Place.tomb(this.round), [Place.inCourt(TOMB)[0] + 1, Place.inCourt(TOMB)[1]], Place.TOMB_SIZE); }
  /** The sun's dish, this round's crystals and its light. */
  sun() {
    const round = ROUNDS[this.round];
    for (const name of [...this.things.keys()]) if (name.startsWith("crystal")) this.put(name);
    this.put("sun", round && Place.SUN, round && Place.inCourt(round.from));
    this.draw();
  }
  /** Draws the light as the mirrors stand now, changing only what is different. */
  draw() {
    const round = ROUNDS[this.round], wanted = new Map();
    const { path, lit, solved } = round ? shine(round, MIRRORS, this.leans) : { path: [], lit: [], solved: false };
    for (let i = 0; i + 1 < path.length; i++) {
      const [a, b] = [path[i], path[i + 1]].sort((p, q) => p[0] - q[0] || p[1] - q[1]), north = a[0] === b[0], [x, y] = Place.inCourt(a);
      wanted.set(`beam:${a}:${north}`, [north ? Place.BEAM_NORTH : Place.BEAM, north ? [x, y + 1] : [x + 1, y]]);
    }
    for (const name of this.beams) if (!wanted.has(name)) { this.put(name); this.beams.delete(name); }
    for (const [name, [id, at]] of wanted) if (!this.beams.has(name)) { this.put(name, id, at); this.beams.add(name); }
    round?.crystals.forEach((at, i) => { const id = lit[i] ? Place.BRIGHT : Place.DARK; if (this.things.get(`crystal:${i}`)?.getId() !== id) this.put(`crystal:${i}`, id, Place.inCourt(at)); });
    if (solved) this.seal();
  }
  turn(object) {
    const i = MIRRORS.findIndex((_, at) => this.things.get(`mirror:${at}`) === object);
    if (i < 0 || this.busy || this.round >= ROUNDS.length) return;
    this.player.performAnimation(new Common.core.Animation(834));
    this.leans[i] = !this.leans[i];
    this.lean(i);
    this.draw();
  }
  /** The light has reached the tomb. */
  seal() {
    this.busy = true;
    const at = Place.inCourt(TOMB), burst = () => this.player.getPacketSender().sendGraphic(new Common.core.Graphic(BURST), this.at(...at));
    burst();
    Common.later(MOVES, () => {
      if (this.finished) return;
      burst();
      this.round++;
      this.tomb();
      this.sun();
      this.busy = false;
      if (this.round < ROUNDS.length) return void this.player.sendMessage(`<col=a06a00>A seal burns away. ${SAID[this.round]}</col>`);
      this.player.sendMessage("<col=a06a00>The last seal burns away, and the lid slides off the tomb!</col>");
      this.keeper = this.spawn(Place.LIGHT, [at[0] - 1, at[1]]);
      this.keeper.fade(0, { from: 255, endCycles: 30 });
      this.keeper.setPositionToFace(this.player.getLocation());
      Common.later(3, () => { if (!this.finished) this.thank(); });
    });
  }
  thank() {
    const { player } = this;
    Folk.talk(player, Place.LIGHT, NAME, [...THANKS, ...Folk.lesson(runeOf(KEY))], () => { if (Area.areaOf(player) === this) { Area.leave(player); story.found(player, KEY); } });
  }
  hint() {
    const left = ROUNDS.length - this.round;
    this.player.sendMessage(left ? `${["", "One seal is", "Two seals are", "Three seals are"][left]} left. Lead the light through ${ROUNDS[this.round].crystals.length > 1 ? "every crystal" : "the crystal"} and onto the tomb.` : "The tomb is open.");
  }
};
const courtOf = (player) => { const area = Area.areaOf(player); return Court && area instanceof Court ? area : null; };

const near = (player, far) => player.getLocation().getZ() === 0 && !player.getPrivateArea() && Folk.steps(player.getLocation(), HOME) <= far;
function leave(player) { Folk.vanish(ghosts.get(player)); ghosts.delete(player); }
function tick(player) {
  if (ghosts.has(player)) { if (!near(player, LOST)) leave(player); } else if (near(player, SEES)) ghosts.set(player, Folk.appear(player, Place.LIGHT, HOME));
}
function click(player, npc) {
  const court = courtOf(player);
  if (court?.keeper === npc) return void court.thank();
  if (ghosts.get(player) !== npc) return;
  Folk.talk(player, Place.LIGHT, NAME, player.metLight ? ["The mirrors are waiting. Shall I open the way down?"] : MEETING, () => {
    player.metLight = true;
    Common.api.sendMultiChatboxPrompt(player, "Climb down into the sun court?", "Yes.", () => {
      if (ghosts.get(player) !== npc || !near(player, LOST)) return;
      const area = new (areaClass())(player);
      leave(player);
      if (Area.enter(player, area, COURT.arrival)) area.begin();
    }, "Not yet.", () => {});
  });
}
/** Something used in the court. Answers whether it was ours. */
function use(player, object) {
  const court = courtOf(player), id = object.getId();
  if (!court) return false;
  if (id === Place.MIRROR || id === Place.TURNED) court.turn(object);
  else if (id <= Place.tomb(0) && id >= Place.tomb(3)) court.hint();
  else return false;
  return true;
}

function attach(api, given) {
  story = given;
  api.onPlayerLogout(({ player }) => leave(player));
}

module.exports = { KEY, HOME, NAME, MEETING, THANKS, tick, click, use, courtOf, leave, attach, areaClass };
