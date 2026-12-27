/**
 * Short films in the game: black bars, large words, a camera that moves, and nothing else on the screen. The client hides the rest while the
 * window below is up (frame/Frame2010Plugin.ts).
 */
const path = require("path");
const Common = require("../dungeoneering/Common.Dungeoneering");

const GROUP = 30131, SLOT = (161 << 16) | 1, BAR = 84, SHUT = "completionist2010:film";
/** A tick is so many of the client's own steps. */
const CYCLES = 30;
const BLACK = 0, FONT = 645, VOICE = 0xffe9b8, FIGURE = 0xc9b6ff;
/** The game sends a colour of words with five bits each for red, green and blue. */
const small = (colour) => (((colour >> 19) & 31) << 10) | (((colour >> 11) & 31) << 5) | ((colour >> 3) & 31);

let widgets = null, words = null, shade = null;
/** player -> the film they are in. */
const films = new Map();
/** Players whose window is up. One film that starts as another ends takes over its window. */
const showing = new Set();
const inFilm = (player) => films.has(player);

function makeWindow(api) {
  const { createWidgetGroup } = require(path.join(__dirname, "../../interface/widgetGroup")), group = createWidgetGroup(GROUP), { add } = group;
  // Every click lands on the film, and does nothing.
  const root = add(0, -1, { widthMode: 1, heightMode: 1, noClickThrough: true });
  const box = (id, more) => add(id, root, { type: 3, filled: true, color: BLACK, mouseOverColor: BLACK, opacity: 0, widthMode: 1, ...more });
  box(1, { rawHeight: BAR, height: BAR });
  box(2, { rawHeight: BAR, height: BAR, yPositionMode: 2 });
  words = add(3, root, { type: 4, widthMode: 1, rawWidth: 40, xPositionMode: 1, rawHeight: BAR, height: BAR, yPositionMode: 2, text: "", fontId: FONT, textColor: VOICE, textShadowed: true, xTextAlignment: 1, yTextAlignment: 1, lineHeight: 30 });
  shade = box(4, { heightMode: 1, isHidden: true, hidden: true });
  api.registerCustomInterface({ groupId: GROUP, widgets: group.widgets, scroll: [] });
}

/** One player's film. Steps are functions of the film, each at a tick counted from its start. */
class Film {
  constructor(player, area, end) {
    Object.assign(this, { player, area, end, over: false });
    this.send = player.getPacketSender();
  }
  get going() { return !this.over && this.player.isRegistered() && this.player.getPrivateArea?.() === this.area; }
  /** Runs `act` in so many ticks, unless the film ends before. */
  at(ticks, act) { if (ticks <= 0) act(this); else Common.later(ticks, () => { if (this.going) act(this); }); return this; }
  /** Large words at the bottom. Without a line they go: the game goes on showing the last ones if all it gets is a blank. */
  say(line, colour = VOICE) { this.send.sendInterfaceDisplayState(words, !line); if (line) { this.send.sendInterfaceColour(words, small(colour)); this.send.sendString(line, words); } return this; }
  black(on) { this.send.sendInterfaceDisplayState(shade, !on); return this; }
  /** The camera, at a place of the area (tiles, and how high), at once or over so many ticks. */
  stand([x, y, high]) { const at = this.area.at(x, y); this.send.sendCameraMoveTo(at.getX(), at.getY(), high, { rate: 100, rate2: 100 }); return this; }
  look([x, y, high]) { const at = this.area.at(x, y); this.send.sendCameraLookAt(at.getX(), at.getY(), high, { rate: 100, rate2: 100 }); return this; }
  glide([x, y, high], ticks, easing = "ease_in_out_sine") { const at = this.area.at(x, y); this.send.sendCameraMoveTo(at.getX(), at.getY(), high, { cycles: ticks * CYCLES, easing, ignoreTerrain: true }); return this; }
  turnTo([x, y, high], ticks, easing = "ease_in_out_sine") { const at = this.area.at(x, y); this.send.sendCameraRotateToCoordinate(at.getX(), at.getY(), high, ticks * CYCLES, easing); return this; }
  /** Turns the camera where it stands, by a share of a full turn. */
  turn(share, ticks) { this.send.sendCameraRotateBy(0, Math.round(share * 2048), ticks * CYCLES, "linear"); return this; }
  /** Swings the camera round a middle, `far` tiles from it, from one angle to another (degrees, 0 is south, against the clock), looking at it all the while. */
  round([x, y, high], far, up, from, to, ticks) {
    const parts = Math.max(1, Math.ceil(Math.abs(to - from) / 60)), step = Math.max(1, Math.round(ticks / parts));
    const place = (angle) => [x + far * Math.sin((angle * Math.PI) / 180), y - far * Math.cos((angle * Math.PI) / 180), up].map((n, i) => (i < 2 ? Math.round(n) : n));
    this.stand(place(from)).look([x, y, high]);
    const middle = this.area.at(x, y);
    for (let i = 0; i < parts; i++) this.at(i * step, () => {
      const [a, b] = place(from + ((to - from) * (i + 1)) / parts), there = this.area.at(a, b);
      this.send.sendCameraMoveArc(middle.getX(), middle.getY(), there.getX(), there.getY(), up, step * CYCLES, "linear", true);
    });
    return this;
  }
  /** Sends the player a few steps on, while nobody else can. */
  walk(dx, dy, steps) { Common.walk(this.player, dx, dy, steps); return this; }
  /** Gives the player everything back. `leave`: they are out of the area, or gone. */
  stop(leave = false) {
    if (this.over) return;
    this.over = true;
    films.delete(this.player);
    this.end?.(this.player, leave);
    if (inFilm(this.player)) return;
    showing.delete(this.player);
    if (!this.player.isRegistered()) return;
    this.send.closeSubInterface(SLOT);
    this.send.sendCameraReset();
    this.player.getMovementQueue().setBlockMovement(false);
    this.player.setUntargetable(false);
  }
}

/** Starts a film for somebody in an area of their own. `play(film)` sets its steps; `end(player, left)` is called once, however it ends. */
function start(player, area, play, end) {
  films.get(player)?.stop(true);
  const film = new Film(player, area, end);
  films.set(player, film);
  player.getMovementQueue().reset();
  player.getMovementQueue().setBlockMovement(true);
  player.getCombat().reset();
  player.setUntargetable(true);
  if (!showing.has(player)) {
    showing.add(player);
    film.send.sendInterfaceRemoval();
    film.send.sendSubInterface(SLOT, GROUP, 1);
  }
  film.send.sendCameraUnlock(true);
  play(film);
  return film;
}
/** For an area that goes, or a player who leaves it. */
const cut = (player) => films.get(player)?.stop(true);

function attach(api) {
  makeWindow(api);
  const hold = (event) => { if (event?.player && inFilm(event.player)) event.handled = true; };
  for (const what of ["interface:close", "player:world-input"]) api.onCustomEvent(what, hold);
  api.onPlayerLogout(({ player }) => cut(player));
}

module.exports = { GROUP, SLOT, CYCLES, VOICE, FIGURE, start, cut, inFilm, attach };
