/** What `dominion` does on the rented server; `install.sh` puts that command there. */
import { execFileSync } from "node:child_process";
import { X509Certificate } from "node:crypto";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { fileURLToPath } from "node:url";
import { makeKey } from "../launcher/key.mjs";
import { place, update } from "../launcher/setup.mjs";
import { backups } from "./door.mjs";
import { addKey, readKeys, removeKey } from "./keys.mjs";

const KEEP = 14;
/** What the page is built with. "localhost" stands for whatever address the page itself came from, here on the door's own port. */
export const PAGE = { PUBLIC_URL: "/", CI: "false", REACT_APP_DEFAULT_SERVER_NAME: "DominionPS", REACT_APP_DEFAULT_SERVER_ADDRESS: "localhost", REACT_APP_DEFAULT_SERVER_SECURE: "true", REACT_APP_DEFAULT_WS_URL: "wss://localhost" };
/** Gets the newest game and builds it. Says true when it has to be started again, because this very file is new. */
export async function get(home, say) {
  const at = place(home, () => {}), yarn = [...at.npm.slice(1), "exec", "--yes", "--package", "@yarnpkg/cli-dist@4.12.0", "--", "yarn"], built = join(home, "built.txt");
  if (await update(at, (_, __, words) => say(words))) return true;
  const now = readFileSync(at.note, "utf8");
  if (existsSync(built) && readFileSync(built, "utf8") === now) { say("It's the newest already"); return false; }
  say("Building the world");
  await at.run("Building the world", at.npm[0], [...yarn, "--cwd", "server", "build"], { cwd: at.game });
  say("Building the page. This takes a few minutes");
  await at.run("Building the page", at.npm[0], [...yarn, "--cwd", "client", "build"], { cwd: at.game, more: PAGE });
  await at.run("Packing the page", "node", ["client/scripts/serve-build.mjs", "--precompress"], { cwd: at.game });
  writeFileSync(built, now);
  return false;
}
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
    execFileSync("tar", ["-czf", join(to, name), "-C", work, "."]);
  } finally { rmSync(work, { recursive: true, force: true }); }
  for (const old of backups(home).slice(KEEP)) rmSync(join(to, old));
  return name;
}
export function keyFor(home, name, owner) {
  const { secret, replaced } = addKey(join(home, "keys.json"), name, owner);
  return { key: makeKey({ host: readFileSync(join(home, "address.txt"), "utf8").trim(), print: Buffer.from(new X509Certificate(readFileSync(join(home, "cert.pem"))).fingerprint256.replaceAll(":", ""), "hex").toString("base64url"), secret }), replaced };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const home = process.env.DOMINION_HOME ?? "/opt/dominion", [what, ...rest] = process.argv.slice(2), name = rest.filter((one) => one !== "--owner").join(" ").trim(), say = (words) => console.log(`  ${words}`);
  try {
    if (what === "get") process.exitCode = (await get(home, say)) ? 75 : 0;
    else if (what === "backup") say(backup(home) ?? "There are no players yet");
    else if (what === "key") { const { key, replaced } = keyFor(home, name, rest.includes("--owner")); console.log(`\n${key}\n`); say(`This is the key for ${name}. Send it only to them.${replaced ? " Their old key doesn't work any more." : ""}`); }
    else if (what === "remove") say(removeKey(join(home, "keys.json"), name) ? `${name} can't get in any more` : `There is no key for ${name}`);
    else if (what === "keys") { const all = readKeys(join(home, "keys.json")); for (const one of all) say(`${one.name}${one.owner ? " (owner)" : ""}, since ${one.since}`); if (!all.length) say("There are no keys yet"); }
    else throw new Error("It knows: key, keys, remove, update, backup, status, log");
  } catch (error) { console.error(`  ${error.message}`); process.exitCode = 1; }
}
