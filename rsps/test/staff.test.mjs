import assert from "node:assert/strict";
import { createRequire } from "node:module";
import test from "node:test";

const { may, refused } = createRequire(import.meta.url)("../staff/server/Rules.Staff.js");

test("only somebody of a lower rank, never yourself", () => {
  assert.equal(may(1, 0, false), true);
  assert.equal(may(1, 1, false), false);
  assert.equal(may(2, 1, false), true);
  assert.equal(may(2, 3, false), false);
  assert.equal(may(4, 0, true), false);
});

test("the rank counts offline, and for every character of the account", (t) => {
  t.mock.method(console, "info", () => {});
  const ranks = { mod: 1, boss: 3, alt: 0, bob: 0 }, said = [];
  const core = {
    DisplayNames: { key: (name) => name.toLowerCase() },
    Accounts: { accountOf: (name) => (["boss", "alt"].includes(name.toLowerCase()) ? "boss" : undefined), charactersOf: () => [{ name: "Boss" }, { name: "Alt" }] },
    World: { getPlayerByName: () => undefined },
    GameConstants: { PLAYER_PERSISTENCE: { exists: (name) => name.toLowerCase() in ranks, load: (name) => ({ rights: { id: ranks[name.toLowerCase()] } }) } },
  };
  const mod = { getUsername: () => "Mod", getRights: () => ({ getId: () => 1 }), sendMessage: (line) => said.push(line) };
  assert.equal(refused(core, mod, "Bob", "mute"), false);
  assert.equal(refused(core, mod, "Alt", "mute"), true);
  assert.equal(refused(core, mod, "mod", "unmute"), true);
  assert.equal(said.length, 2);
});

test("a mute spares clan chat, a permamute doesn't, and ::unmute lifts both", async () => {
  const { STAFF_EDITS } = await import("../staff/edits.mjs");
  const of = (end) => STAFF_EDITS.find(([file]) => file.endsWith(end))[1].map(([, to]) => to).join("\n");
  assert.match(of("FriendsChatManager.js"), /clan \? "permamuted" : "muted"/);
  for (const file of ["Clans.plugin.js", "Chat.GroupIronman.js"]) assert.match(of(file), /allowChat\(player, text, true\)/);
  const list = of("PlayerPunishment.ts");
  assert.match(list, /if \(!this\.muted\(p\)\) this\.mute\(p\);/);
  assert.match(list, /AccountsPermamuted = this\.AccountsPermamuted\.filter/);
});
