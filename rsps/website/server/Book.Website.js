/** What the website remembers between restarts: the invite code, the Discord link, what new players chose, and what happened lately. */
const fs = require("fs");
const { randomInt } = require("crypto");

const LETTERS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789", MOST = 40;
const newCode = () => Array.from({ length: 8 }, () => LETTERS[randomInt(LETTERS.length)]).join("").replace(/^(.{4})/, "$1-");
const INVITE = /^https:\/\/(discord\.gg|discord\.com\/invite)\/[A-Za-z0-9-]+$/;

function open(path) {
  let kept = {};
  try { kept = JSON.parse(fs.readFileSync(path, "utf8")); } catch (error) { if (error.code !== "ENOENT") console.error("[website] Could not read what was kept", error.message); }
  kept = { code: kept.code ?? newCode(), discord: kept.discord ?? null, chosen: kept.chosen ?? {}, moments: kept.moments ?? [] };
  const write = () => { fs.writeFileSync(`${path}.new`, JSON.stringify(kept, null, 1)); fs.renameSync(`${path}.new`, path); };
  write();
  return {
    code: () => kept.code,
    renew() { kept.code = newCode(); write(); return kept.code; },
    discord: () => kept.discord,
    /** Whether it was a Discord invite. */
    setDiscord(link) { if (!INVITE.test(link)) return false; kept.discord = link; write(); return true; },
    choose(key, what) { kept.chosen[key] = what; write(); },
    chosen: (key) => (Object.hasOwn(kept.chosen, key) ? kept.chosen[key] : null),
    forget(key) { if (Object.hasOwn(kept.chosen, key)) { delete kept.chosen[key]; write(); } },
    moments: () => kept.moments,
    add(moment) { kept.moments = [moment, ...kept.moments].slice(0, MOST); write(); },
  };
}
module.exports = { open, INVITE };
