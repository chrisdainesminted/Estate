/**
 * Every new player picks a game mode and an XP rate before they set off. The Ironman rules are
 * the game's own; the XP rates, and the window to choose in, are ours. Adventurer Jon, by the fountain
 * at home, opens the window again to change to something easier, and replaces an Ironman's armour.
 */
const { USUAL, modeOf, rateOf, timesOf, prestigeOf, refusal } = require("./Choices.Modes");
const Window = require("./Window.Modes");
const Islands = require("../home/Islands.Home");

const RATE = "modes2010:rate";
const JON = 293, JON_AT = Islands.world(Islands.JON), TALK = 1;
/** The game's own Ironman tutor, who hands out the armour. Only Ironmen can see him, so he isn't at home. */
const TUTOR = 311;

let api, core, window;
const opening = new WeakSet(), gone = new WeakSet();

function modeNow(player) {
  const query = { player, mode: "none" };
  api.emitCustomEvent("ironman:mode", query);
  return query.mode;
}
const chosen = (player) => rateOf(player.getAttribute(RATE)) !== null;
const current = (player) => (chosen(player) ? { mode: modeNow(player), rate: player.getAttribute(RATE) } : null);
const nameOf = (mode) => modeOf(mode)?.name ?? "Group Ironman";
const describe = (player, { mode, rate }) => `${nameOf(mode)}, ${rateOf(rate).name.toLowerCase()} XP (${timesOf(rate, prestigeOf(player))} x)`;

/** Group Ironmen begin on The Node, where groups are made. */
function toTheNode(player) {
  const trip = { player, location: null, welcome: null };
  api.emitCustomEvent("tutorial-island:destination", trip);
  if (!trip.location) return;
  player.moveTo(new core.Location(trip.location.x, trip.location.y, trip.location.z));
  if (trip.welcome) player.sendMessage(trip.welcome);
}

/** The armour of a player's own mode, as the Ironman tutor gives it. */
const giveArmour = (player) => api.emitCustomEvent("npc-dialogue:choice", { player, npcId: TUTOR, option: "Have you any armour for me, please?" });

function setMode(player, mode) {
  if (modeNow(player) === mode) return true;
  api.emitCustomEvent("ironman:set-mode", { player, mode, handled: false });
  return modeNow(player) === mode;
}

function choose(player, wanted) {
  const before = current(player), no = refusal(before, wanted);
  if (no) return void player.sendMessage(no);
  if (before && before.mode === wanted.mode && before.rate === wanted.rate) return void player.sendMessage("That's what you play already.");
  const settle = () => {
    if (refusal(current(player), wanted)) return;
    if (!setMode(player, wanted.mode)) return void player.sendMessage("You can't play that mode in this world.");
    player.setAttribute(RATE, wanted.rate);
    api.emitCustomEvent("modes2010:chosen", { player });
    window.panel.close(player);
    player.sendMessage(`You play as: <col=a00000>${describe(player, wanted)}</col>.`);
    if (before) return;
    if (wanted.mode.startsWith("group")) toTheNode(player);
    else if (wanted.mode !== "none") giveArmour(player);
  };
  if (!before) return settle();
  window.panel.close(player);
  api.sendMultiChatboxPrompt(player, `Change to ${describe(player, wanted)}? You can't go back.`, "Yes, change it.", settle, "No, leave it.", () => {});
}

/** Opens the window for somebody who hasn't chosen yet, once nothing else is in the way. */
function offer(player) {
  opening.delete(player);
  if (gone.has(player) || !player.isRegistered() || chosen(player) || player.getInterfaceId() >= 0) return;
  const creation = { player, pending: false };
  api.emitCustomEvent("account:creation-pending", creation);
  if (creation.pending) return;
  // Somebody who signed up on the website chose there already.
  const asked = { player, wanted: null };
  api.emitCustomEvent("modes2010:wanted", asked);
  if (asked.wanted) choose(player, asked.wanted);
  if (!chosen(player)) window.open(player);
}
function soon(player) {
  if (chosen(player) || opening.has(player)) return;
  opening.add(player);
  setTimeout(() => offer(player), 50);
}
/** Nothing else happens until they have chosen. */
function hold(event) { if (!chosen(event.player)) { event.handled = true; soon(event.player); } }

function talk(event) {
  const { player, npc, clickType } = event;
  if (!npc?.homeModes || clickType !== TALK) return;
  event.handled = true;
  const now = current(player);
  if (!now || now.mode === "none") return window.open(player);
  api.sendMultiChatboxPrompt(player, `You play as: ${describe(player, now)}.`, "I'd like to change that.", () => window.open(player), "I've lost my armour.", () => giveArmour(player), "Never mind.", () => {});
}

module.exports = {
  name: "Modes",
  description: "New players choose a game mode (normal or one of the Ironman modes) and an XP rate (easy, normal or hard).",
  register(given) {
    api = given;
    core = api.core;
    window = Window.make(core.ItemIdentifiers, current, choose);
    window.panel.register(api);
    api.persistAttribute(RATE, null);
    api.onCanGainExperience((event) => { event.multiplier *= timesOf(event.player.getAttribute(RATE), prestigeOf(event.player)); });
    api.onPlayerLogin(({ player }) => { gone.delete(player); soon(player); });
    api.onPlayerLogout(({ player }) => gone.add(player));
    api.onPlayerDisconnect(({ player }) => gone.add(player));
    api.onCustomEvent("interface:closed", ({ player }) => soon(player));
    api.onCustomEvent("account:creation-complete", ({ player }) => soon(player));
    api.onCustomEvent("player:world-input", hold);
    api.onCustomEvent("side-journal:shortcut", hold);
    api.onCommand(hold);
    // The game's own first-login window would ask for the mode a second time.
    api.onCustomEvent("ironman:can-open-setup", (query) => { if (!chosen(query.player)) query.allowed = false; });
    api.onCustomEvent("account:skip-onboarding", ({ player }) => { if (!chosen(player)) player.setAttribute(RATE, USUAL.rate); });
    api.onServerStartup(() => {
      const npc = api.spawnNpc({ id: JON, x: JON_AT[0], y: JON_AT[1], z: 0, wanderRadius: 0, face: core.Direction.SOUTH.getId() });
      if (npc) npc.homeModes = true;
    });
    api.onBeforeNpcInteraction(talk);
    api.registerCommand("mode", ({ player }) => { window.open(player); return true; }, core.PlayerRights.NONE, "See or change your game mode and XP rate");
  },
  _test: { RATE },
};
