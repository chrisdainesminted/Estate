/**
 * The icon before a player's name in the chat: they earn some, and choose one in the journal. An Ironman's helmet and
 * the staff's crowns are the game's own, and always show before it.
 */
const { ICONS, BY_KEY, NONE, stepOf, shownOf, frameOf, isOurs } = require("./List.Icons");
const { ROWS } = require("./Pictures.Icons");
const { makePage, PAGE } = require("./Window.Icons");

const CHOICE = "icons2010:choice", TOLD = "icons2010:veteran";
/** The journal's fourth tab, which it shares with the relics. */
const TAB = 3, HOUR = 3_600_000;
/** How often the hours are looked at, in ticks: every half a minute. */
const OFTEN = 50;
const VETERAN = BY_KEY.get("veteran");
let api, core, page;

const isReal = (player) => Boolean(player?.isPlayer?.()) && !player.isPlayerBot?.();
/** Hours online in all, as the journal counts them. */
function hoursOf(player) {
  const asked = { player, milliseconds: 0 };
  api.emitCustomEvent("account:play-time", asked);
  return asked.milliseconds / HOUR;
}
const amountsOf = (player) => ({ veteran: hoursOf(player), prestige: require("../modes/Choices.Modes").prestigeOf(player) });
const see = (player) => ({ choice: player.getAttribute(CHOICE), amounts: amountsOf(player), name: player.getDisplayName(), frames: player.getChatIcons() });

/** Puts their icon after what the game itself has before their name. */
function dress(player) {
  const { choice, amounts } = see(player), icon = shownOf(choice, amounts);
  const frames = [...player.getChatIcons().filter((frame) => !isOurs(frame)), ...(icon ? [frameOf(icon, stepOf(icon, amounts))] : [])];
  player.setChatIcons(frames);
  player.getSession()?.sendClientPacket?.(core.encodePluginMessage("account:chat-icons", { chatIcons: frames }));
}
/** The game sends its staff's crowns, which are all the pictures a player then has: ours go along with them. */
function sendPictures(player) {
  const Assets = require("../../tools/cache-editor/Assets.CacheEditor.cjs"), root = require("path").resolve(__dirname, "../../..");
  const rows = [...(core.PlayerRanks ? Assets.customModIcons(root, core.PlayerRanks.all()) : []), ...ROWS];
  player.getPacketSender().sendContentData("server", [{ key: "customModIcons", rows }]);
}
function choose(player, key) {
  if (key !== NONE && !(BY_KEY.has(key) && stepOf(BY_KEY.get(key), amountsOf(player)))) return;
  if (player.getAttribute(CHOICE) === key) return;
  player.setAttribute(CHOICE, key);
  dress(player);
  api.emitCustomEvent("persistence:save", { player, reason: "chat icon" });
}
/** Says so when somebody has played long enough for the next wings. */
function look(player) {
  const step = stepOf(VETERAN, amountsOf(player));
  if (step > (player.getAttribute(TOLD) ?? 0)) {
    player.setAttribute(TOLD, step);
    const { need, name } = VETERAN.steps[step - 1], wears = player.getAttribute(CHOICE) === VETERAN.key;
    player.sendMessage(`<col=a05a00>You have played for ${need.toLocaleString("en-US")} hours!</col> The Veteran's ${name.toLowerCase()} wings are yours${wears ? "." : ": choose them in your journal, under Icons."}`);
    if (wears) dress(player);
  }
  if (page.panel.isOpen(player)) page.draw(player);
}
const open = (player) => { page.forget(player); api.emitCustomEvent("side-journal:mount", { player, groupId: PAGE, tabIndex: TAB }); };
/** Once the game has done its own part of the same event. */
const after = (player, act) => queueMicrotask(() => { if (player.isRegistered()) act(player); });

module.exports = {
  name: "Icons",
  description: "Players earn icons for their name in the chat, and choose which one shows.",
  register(given) {
    api = given;
    core = api.core;
    api.persistAttribute(CHOICE, null);
    api.persistAttribute(TOLD, null);
    page = makePage({ choose, relics: (player) => api.emitCustomEvent("relics2010:tab", { player }) }, see);
    page.panel.register(api);
    api.onCustomEvent("icons2010:open", ({ player }) => open(player));
    api.onCustomEvent("side-journal:mounted", ({ player, groupId }) => { if (groupId === PAGE) page.draw(player); });
    api.onPlayerLogin(({ player }) => after(player, () => { sendPictures(player); dress(player); }));
    api.onCustomEvent("account:refresh-chat-icons", ({ player }) => after(player, () => { dress(player); if (page.panel.isOpen(player)) page.draw(player); }));
    let ticks = 0;
    require("../dungeoneering/Common.Dungeoneering").everyTick(() => {
      if (++ticks % OFTEN) return;
      for (const player of core.World.getPlayers()) if (isReal(player) && player.isRegistered()) look(player);
    });
  },
  choose, look, dress, ICONS,
};
