/**
 * Raids without the paperwork. A party for the Chambers of Xeric belongs to a chat-channel, which a player
 * has to name, switch on and join first. Here whoever is in none gets into their own, and walking in alone
 * makes the party too. Raiding with friends works as it always did: they join the leader's channel.
 */
const BOARD = 29776, ENTRANCE = 29777;
const COX = "../../minigames/cox/";

let api, Channels, Parties, Shared;

const channelOf = (player) => Channels.channelOf(player);
const owns = (player, channel) => channel.rankOf(player) >= channel.ranks.Owner && channel.ownerName.toLowerCase() === player.getUsername().toLowerCase();

/** Puts a player who is in no channel in their own, and switches that on if it never was. */
function ownChannel(player) {
  if (channelOf(player)) return;
  const relations = player.getRelations();
  if (!relations.getFriendsChatChannelName()) relations.setFriendsChatChannelName(player.getDisplayName?.() ?? player.getUsername());
  api.emitCustomEvent("friends-chat:join", { player, owner: player.getUsername(), notify: false });
}

function atEntrance(player) {
  ownChannel(player);
  const channel = Shared.channelOf(player);
  if (channel && !Parties.partyForChannel(channel.key) && owns(player, channel)) Parties.create(player, channel);
}

/** Somebody alone in their own channel, without a party, came to look for one: they can join it at once. */
function atBoard(player) {
  const channel = Shared.channelOf(player);
  if (channel && owns(player, channel) && channel.members.length === 1 && !Parties.partyForChannel(channel.key)) api.emitCustomEvent("friends-chat:leave", { player, notify: false });
}

module.exports = {
  name: "Raids",
  description: "Lets a player make a raiding party for the Chambers of Xeric, or walk in alone, without setting up a chat-channel first.",
  register(given) {
    api = given;
    Channels = require("../../interface/FriendsChatManager").FriendsChatManager;
    Parties = require(`${COX}Parties.ChambersOfXeric`);
    Shared = require(`${COX}Shared.ChambersOfXeric`);
    api.onBeforeObjectInteraction(({ player, object }) => {
      if (object.getId() === ENTRANCE) atEntrance(player);
      else if (object.getId() === BOARD) atBoard(player);
    });
    api.onCustomEvent("raids2010:channel", ({ player }) => ownChannel(player));
  },
};
