/** Looks after a world without a window: what `dominion` does on a rented server (`install.sh` puts that command there). The launcher uses its copies of the players too. */
import { execFileSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { join, resolve } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { fileURLToPath } from "node:url";
import { openDoor } from "../launcher/door.mjs";
import { Friends, makeLink } from "../launcher/friends.mjs";
import { build, place, update } from "../launcher/setup.mjs";

const KEEP = 14, DAY = 86_400_000;
export const backups = (home) => { try { return readdirSync(join(home, "backups")).filter((name) => /^players-[\d-]+\.tar\.gz$/.test(name)).sort().reverse(); } catch { return []; } };
/** All players and what belongs to them, whole although the world goes on: the database is copied by itself. */
export function backup(home, now = new Date()) {
  const from = join(home, "tsps/server/data/saves"), to = join(home, "backups"), name = `players-${now.toISOString().slice(0, 19).replace(/[T:]/g, "-")}.tar.gz`;
  if (!existsSync(join(from, "players.sqlite"))) return undefined;
  mkdirSync(to, { recursive: true, mode: 0o700 });
  const work = mkdtempSync(join(to, "work-"));
  try {
    for (const one of readdirSync(from)) if (!/^players\.sqlite/.test(one)) cpSync(join(from, one), join(work, one), { recursive: true });
    const book = new DatabaseSync(join(from, "players.sqlite"), { readOnly: true });
    try { book.prepare("VACUUM INTO ?").run(join(work, "players.sqlite")); } finally { book.close(); }
    // Names without a folder: one kind of tar takes the C: of Windows for another computer.
    execFileSync("tar", ["-czf", `../${name}`, "."], { cwd: work });
  } finally { rmSync(work, { recursive: true, force: true }); }
  for (const old of backups(home).slice(KEEP)) rmSync(join(to, old));
  return name;
}
/** One a day is enough for a PC that starts the world often. */
export function daily(home, now = new Date()) {
  const [, day] = /^players-(\d{4}-\d\d-\d\d)/.exec(backups(home)[0]) ?? [];
  return day && now - Date.parse(day) < DAY ? undefined : backup(home, now);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const home = process.env.DOMINION_HOME ?? "/opt/dominion", [what, ...rest] = process.argv.slice(2), say = (words) => console.log(`  ${words}`), friends = new Friends(join(home, "friends.json"));
  const host = () => readFileSync(join(home, "address.txt"), "utf8").trim(), link = () => `${makeLink(host(), friends.link())}\n  Keep it between you and your friends: everyone with this link can get in.`;
  try {
    if (what === "get") { const at = place(home, () => {}), tell = (_, __, words) => say(words); if (await update(at, tell, true)) process.exitCode = 75; else await build(at, tell); }
    else if (what === "door") openDoor({ friends, host, setup: join(home, "ours/rsps/setup/DominionSetup.exe") });
    else if (what === "backup") say(backup(home) ?? "There are no players yet");
    else if (what === "daily") say(daily(home) ?? "Today's copy is there, or there are no players yet");
    else if (what === "link") say(link());
    else if (what === "new-link") { friends.newLink(); say(link()); }
    else if (what === "friends") { const all = friends.read().friends; for (const one of all) say(`${one.id}  ${one.names.join(", ") || "-"}  since ${one.since}`); if (!all.length) say("Nobody has joined yet"); }
    else if (what === "remove") say(friends.remove(Number(rest[0])) ? "They're out, and the link has changed" : "Nobody has that number. See: dominion friends");
    else throw new Error("It knows: link, new-link, friends, remove NUMBER, update, backup, status, log");
  } catch (error) { console.error(`  ${error.message}`); process.exitCode = 1; }
}
