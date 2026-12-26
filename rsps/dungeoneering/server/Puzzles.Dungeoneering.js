/** Challenge rooms: the doors on open once the room's puzzle is solved. */
const { hold } = require("./Challenge.Dungeoneering");

const { drawChannel, ...tasks } = require("./TaskChallenges.Dungeoneering");
const { RIDDLES, FOUND, ...creatures } = require("./CreatureChallenges.Dungeoneering");
const { OBSTACLES, ...stones } = require("./StoneChallenges.Dungeoneering");
const { themed } = require("./ThemedChallenges.Dungeoneering");
const KINDS = {
  ...require("./TileChallenges.Dungeoneering"), ...tasks, ...creatures, themed,
  ...require("./BridgeChallenges.Dungeoneering"), ...stones,
};
/** Floors only get rooms from this list. */
const READY = Object.keys(KINDS);

const arrive = (floor, room) => hold(floor, room, KINDS[room.from.puzzle]);

/** Emotes mean something to some statues. */
function attach(api) {
  api.onCustomEvent("player:emote", ({ player, sequence }) => {
    const floor = require("./Floor.Dungeoneering").floorOf(player);
    floor?.roomOf(player)?.challenge?.emoted?.(player, sequence);
  });
}

module.exports = { attach, READY, KINDS, arrive };
