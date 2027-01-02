/**
 * What wakes a world boss: boss kills, by everybody together. The more players there are, the more it takes.
 * The count is kept in a file, so a restart of the server doesn't lose it, and one that was awake wakes again.
 */
const fs = require("fs");
const path = require("path");

/** For each boss: so many kills, and `each` more for every player online. */
const NEEDED = { solgrim: { base: 25, each: 10 }, skarn: { base: 10, each: 5 } };
const needed = (name, online) => NEEDED[name].base + online * NEEDED[name].each;
/** Everybody hears of it when so much of it is done. */
const TOLD = [0.5, 0.9];

const fileOf = () => process.env.WORLDBOSS2010_FILE || path.join(process.cwd(), "data/saves/world-bosses.json");
function load(file = fileOf()) { return fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf8")) : {}; }
function save(all, file = fileOf()) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(`${file}.new`, JSON.stringify(all));
  fs.renameSync(`${file}.new`, file);
}

/** One boss's sleep. `online()` answers how many play, `wake()` wakes it, `tell(left)` says how many kills are left. */
class Sleep {
  constructor(name, { online, wake, tell, all = load(), keep = save }) {
    Object.assign(this, { name, online, wake, tell, all, keep });
    this.state = all[name] = { kills: 0, awake: false, told: 0, ...all[name] };
  }
  get awake() { return this.state.awake; }
  get kills() { return this.state.kills; }
  get needed() { return needed(this.name, this.online()); }
  /** Somebody killed a boss. It may count for more than one. */
  kill(count = 1) {
    if (this.awake) return;
    this.state.kills += count;
    const { needed: need, state } = this;
    if (state.kills >= need) this.rouse();
    else {
      const steps = TOLD.filter((part) => state.kills >= need * part).length;
      if (steps > state.told) { state.told = steps; this.tell(need - state.kills); }
    }
    this.keep(this.all);
  }
  rouse() {
    Object.assign(this.state, { awake: true, kills: 0, told: 0 });
    this.keep(this.all);
    this.wake();
  }
  /** It is beaten, or has gone: it takes as many again. */
  rest() {
    Object.assign(this.state, { awake: false, kills: 0, told: 0 });
    this.keep(this.all);
  }
}

module.exports = { Sleep, needed, NEEDED, load, save };
