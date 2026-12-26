/** The page between logging in and playing, in our own colours: the world's name, our picture, and how the player plays. */
const { modeOf, rateOf, timesOf, prestigeOf } = require("../modes/Choices.Modes");

const GROUP = 378;
const part = (child) => (GROUP << 16) | child;
const PAGE = { heading: part(60), right: part(66), left: part(71), play: part(72), banner: part(76) };
/** The game's own script that puts a picture in the banner: [the banner's settings, picture, what a click says]. */
const SHOW_PICTURE = 1207, BANNER = 781, PICTURE = 30106;

let api, core;

const online = () => [...core.World.getPlayers()].filter(Boolean).length;

/** What the two boxes beside the Play button say. */
function words(rate, mode, players, prestige = 0) {
  const chosen = rateOf(rate);
  return {
    left: chosen ? `You play as<br><col=ffffff>${modeOf(mode)?.name ?? "Group Ironman"}</col><br>${chosen.name} XP (${timesOf(rate, prestige)} x)` : "Choose how you<br>want to play<br>in a moment.",
    right: `<col=ffffff>${players}</col> ${players === 1 ? "player" : "players"}<br>online now.`,
  };
}

function dress({ player }) {
  const mode = { player, mode: "none" };
  api.emitCustomEvent("ironman:mode", mode);
  const { left, right } = words(player.getAttribute("modes2010:rate"), mode.mode, online(), prestigeOf(player));
  player.getPacketSender()
    .sendString(`Welcome to ${core.WorldDefinition.getWorldDefinition().name}`, PAGE.heading)
    .sendString(left, PAGE.left)
    .sendString(right, PAGE.right)
    .sendClientScript(SHOW_PICTURE, BANNER, PICTURE, "Play", 0, 0);
}

/** A click on the picture plays, as one on the Play button does. */
function click({ packet }) {
  if (packet.widgetId !== PAGE.banner || packet.buttonNum !== 1) return;
  packet.widgetId = PAGE.play;
  packet.childId = PAGE.play & 0xffff;
}

module.exports = {
  name: "Title",
  description: "The welcome page after login with the world's own name and picture, the player's game mode and XP rate, and who is online.",
  words,
  register(given) {
    api = given;
    core = api.core;
    api.onCustomEvent("welcome-screen:shown", dress);
    api.onCustomEvent("player:widget-action", click);
  },
};
