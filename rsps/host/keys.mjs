/** The keys that open the door. Only what a secret hashes to is kept, so the list itself opens nothing. */
import { createHash, randomBytes } from "node:crypto";
import { existsSync, readFileSync, renameSync, writeFileSync } from "node:fs";

const hash = (secret) => createHash("sha256").update(secret).digest("hex"), same = (one, name) => one.name.toLowerCase() === name.toLowerCase();
export const readKeys = (file) => (existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : []);
function save(file, keys) { writeFileSync(`${file}.new`, JSON.stringify(keys, null, 1), { mode: 0o600 }); renameSync(`${file}.new`, file); }
/** Gives a name a secret. A name has one key: a new one takes the old one's place. */
export function addKey(file, name, owner = false) {
  if (!/^[\p{L}\p{N}][\p{L}\p{N} _-]{0,23}$/u.test(name)) throw new Error("A key needs a name of up to 24 letters, numbers and spaces.");
  const secret = randomBytes(24).toString("base64url"), was = readKeys(file);
  save(file, [...was.filter((one) => !same(one, name)), { name, hash: hash(secret), owner, since: new Date().toISOString().slice(0, 10) }]);
  return { secret, replaced: was.some((one) => same(one, name)) };
}
export function removeKey(file, name) {
  const was = readKeys(file), left = was.filter((one) => !same(one, name));
  if (left.length === was.length) return false;
  save(file, left);
  return true;
}
export const whose = (keys, secret) => { const want = typeof secret === "string" && secret.length === 32 ? hash(secret) : ""; return want ? keys.find((one) => one.hash === want) : undefined; };
