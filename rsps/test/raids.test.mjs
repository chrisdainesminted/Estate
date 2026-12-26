import test from "node:test";
import assert from "node:assert/strict";
import Module, { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const ENTRANCE = 29777, BOARD = 29776;

/** The plugin beside a pretend game: one player, and chat-channels by owner. */
function game() {
  const channels = new Map(), parties = new Map(), on = {}, events = {};
  const named = { ada: null };
  const player = { getUsername: () => "ada", getRelations: () => ({ getFriendsChatChannelName: () => named.ada, setFriendsChatChannelName: (name) => { named.ada = name; } }) };
  const channelOf = (who) => [...channels.values()].find((channel) => channel.members.includes(who));
  const join = (who, owner) => {
    if (!channels.has(owner)) channels.set(owner, { key: owner, ownerName: owner, members: [], ranks: { Owner: 7 }, rankOf: (one) => (one.getUsername() === owner ? 7 : 0) });
    channels.get(owner).members.push(who);
  };
  const parts = {
    FriendsChatManager: { FriendsChatManager: { channelOf } },
    "Parties.ChambersOfXeric": { partyForChannel: (key) => parties.get(key), create: (who, channel) => parties.set(channel.key, who) },
    "Shared.ChambersOfXeric": { channelOf },
  };
  const load = Module._load;
  Module._load = function (name, ...rest) { return parts[name.split("/").at(-1)] ?? load.call(this, name, ...rest); };
  try {
    require("../raids/server/Raids.plugin.js").register({
      onBeforeObjectInteraction: (handler) => { on.object = handler; },
      onCustomEvent: (name, handler) => { events[name] = handler; },
      emitCustomEvent: (name, { player: who, owner }) => {
        if (name === "friends-chat:join") join(who, owner);
        if (name === "friends-chat:leave") { const channel = channelOf(who); channel.members.splice(channel.members.indexOf(who), 1); }
      },
    });
  } finally { Module._load = load; }
  return { player, parties, named, channelOf, join, events, use: (id) => on.object({ player, object: { getId: () => id } }) };
}

test("walking into the Chambers alone makes the channel and the party", () => {
  const { player, parties, named, channelOf, use } = game();
  use(ENTRANCE);
  assert.equal(named.ada, "ada");
  assert.equal(channelOf(player).key, "ada");
  assert.equal(parties.get("ada"), player);
});

test("in a friend's channel nothing is made, and nobody is taken out of it", () => {
  const { player, parties, channelOf, join, events, use } = game();
  join(player, "bo");
  for (const id of [ENTRANCE, BOARD]) use(id);
  events["raids2010:channel"]({ player });
  assert.equal(channelOf(player).key, "bo");
  assert.equal(parties.size, 0);
});

test("at the board, somebody alone leaves their empty channel, but not one that has a party", () => {
  const { player, parties, channelOf, events, use } = game();
  events["raids2010:channel"]({ player });
  use(BOARD);
  assert.equal(channelOf(player), undefined);
  use(ENTRANCE);
  use(BOARD);
  assert.equal(channelOf(player).key, "ada");
  assert.equal(parties.size, 1);
});
