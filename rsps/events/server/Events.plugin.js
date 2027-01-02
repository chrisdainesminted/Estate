/**
 * Golden Rush and the Blood Moon: two events of 30 minutes for the whole server, which take turns every 3 hours.
 * Other plugins ask what an event changes for them, and hear nothing when none is on.
 */
const fs = require("fs");
const path = require("path");
const Rules = require("./Rules.Events");
const Timer = require("./Timer.Events");
const { everyTick } = require("../dungeoneering/Common.Dungeoneering");

const fileOf = () => process.env.EVENTS2010_FILE || path.join(process.cwd(), "data/saves/events.json");
let api, state, now;

const load = () => (fs.existsSync(fileOf()) ? JSON.parse(fs.readFileSync(fileOf(), "utf8")) : {});
function save() {
  fs.mkdirSync(path.dirname(fileOf()), { recursive: true });
  fs.writeFileSync(`${fileOf()}.new`, JSON.stringify(state));
  fs.renameSync(`${fileOf()}.new`, fileOf());
}
const isReal = (player) => Boolean(player?.isRegistered?.()) && !player.isPlayerBot?.();
const players = () => [...api.core.World.getPlayers()].filter(isReal);
const on = () => Rules.running(state, now());

const news = (key) => `<col=${Rules.EVENTS[key].chat}>${Rules.EVENTS[key].name}</col> has begun! For 30 minutes: ${Rules.EVENTS[key].does}`;
/** Tells everybody, and puts up or takes down the sky over home. */
function announce(words) {
  for (const player of players()) {
    player.getPacketSender().sendTypedMessage(api.core.ChatType.BROADCAST, words);
    api.emitCustomEvent("home2010:sky-changed", { player });
  }
}
/** One look at the clock, and the timer for everybody. */
function tick() {
  const what = Rules.look(state, now(), players().length);
  if (what) {
    save();
    announce(what === "start" ? news(state.on) : Rules.EVENTS[state.ended].over);
  }
  const key = on();
  for (const player of players()) {
    if (key) Timer.show(player, key, Rules.left(state, now()));
    else Timer.hide(player);
  }
}
/** The owner's way to try one: it takes the place of one that is on, and the turns stay as they are. */
function begin(player, key) {
  if (on() === key) return void player.sendMessage(`${Rules.EVENTS[key].name} is on already.`);
  Rules.start(state, now(), key);
  save();
  announce(news(key));
}

module.exports = {
  name: "Events",
  description: "Golden Rush for skilling and the Blood Moon for bosses, 30 minutes each, taking turns every 3 hours.",
  register(given, { clock = Date.now } = {}) {
    api = given;
    now = clock;
    state = load();
    Timer.makeWindow(api, Rules.EVENTS);
    everyTick(tick);
    api.onPlayerLogin(({ player }) => {
      Timer.forget(player);
      const key = on();
      if (key && !player.isPlayerBot?.()) player.sendMessage(`<col=${Rules.EVENTS[key].chat}>${Rules.EVENTS[key].name}</col> is on: ${Rules.EVENTS[key].does}`);
    });
    api.onCustomEvent("home2010:sky", (query) => { const key = on(); if (key) query.sky = Rules.EVENTS[key].sky; });
    api.onCustomEvent("relics2010:double-chance", (query) => { if (on() === "rush" && isReal(query.player)) query.chance = Rules.DOUBLE; });
    for (const event of ["upgrade2010:shard-times", "worldboss2010:kill-times"]) {
      api.onCustomEvent(event, (query) => { if (on() === "moon") query.times *= Rules.TIMES; });
    }
    for (const [command, key] of [["goldenrush", "rush"], ["bloodmoon", "moon"]]) {
      api.registerCommand(command, ({ player }) => { begin(player, key); return true; }, api.core.PlayerRights.OWNER, `Starts ${Rules.EVENTS[key].name} now.`);
    }
  },
};
