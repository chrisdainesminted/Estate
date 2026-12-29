/** Reads the saved players for the lists. A save that hasn't changed isn't read twice. */
const { DatabaseSync } = require("node:sqlite");
const { playerOf } = require("./Boards.Website");

const EVERY = 15_000;
function open(path) {
  const base = new DatabaseSync(path, { readOnly: true });
  base.exec("PRAGMA busy_timeout = 2000");
  const times = base.prepare("SELECT username, updated_at AS at FROM player_saves"), one = base.prepare("SELECT save_json AS json FROM player_saves WHERE username = ?");
  const known = new Map();
  let players = [], read = 0;
  function look(now = Date.now()) {
    if (read && now - read < EVERY) return players;
    read = now;
    const rows = times.all(), there = new Set(rows.map(({ username }) => username));
    for (const key of known.keys()) if (!there.has(key)) known.delete(key);
    for (const { username, at } of rows) {
      if (known.get(username)?.at === at) continue;
      let player = null;
      try { player = playerOf(username, JSON.parse(one.get(username)?.json ?? "null")); } catch (error) { console.error(`[website] Could not read ${username}`, error.message); }
      known.set(username, { at, player });
    }
    return players = [...known.values()].flatMap(({ player }) => player ?? []);
  }
  return { players: look, close: () => base.close() };
}
module.exports = { open };
