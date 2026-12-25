/** Challenge rooms: the doors on open once the room's puzzle is solved. */
const { hold } = require("./Challenge.Dungeoneering");

const { drawChannel, ...tasks } = require("./TaskChallenges.Dungeoneering");
const KINDS = { ...require("./TileChallenges.Dungeoneering"), ...tasks };
/** Floors only get rooms from this list. */
const READY = Object.keys(KINDS);

const arrive = (floor, room) => hold(floor, room, KINDS[room.from.puzzle]);

module.exports = { READY, KINDS, arrive };
