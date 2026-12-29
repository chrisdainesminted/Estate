/**
 * The icon before a player's name in the chat: they earn some, and choose one in the journal. An Ironman's helmet and
 * the staff's crowns are the game's own, and always show before it.
 */
const { ICONS, BY_KEY, NONE, stepOf, shownOf, frameOf, isOurs } = require("./List.Icons");
const { ROWS } = require("./Pictures.Icons");
const { makePage, PAGE } = require("./Window.Icons");

const CHOICE = "icons2010:choice", TOLD = (icon) => `icons2010:${icon.key}`;
/** The journal's fourth tab, which it shares with the relics. */
const TAB = 3, HOUR = 3_600_000;
const RATE = "modes2010:rate";
/** How often the hours are looked at, in ticks: every half a minute. */
const OFTEN = 50;
/** What somebody reads when they get an icon, by how much it took. Prestige says so itself. */
const NEWS = {
  veteran: ({ need, name }) => [`You have played for ${need.toLocaleString("en-US")} hours!`, `The Veteran's ${name.toLowerCase()} wings are yours`],
  bosses: ({ need }) => [`You have killed ${need.toLocaleString("en-US")} bosses!`, "The Boss Slayer's icon is yours"],
  achievements: ({ need }) => [`You have done all ${need} achievements!`, "The Achiever's icon is yours"],
};
const EARNED = ICONS.filter(({ key }) => NEWS[key]);
let api, core, page;

const isReal = (player) => Boolean(player?.isPlayer?.()) && !player.isPlayerBot?.();
/** Hours online in all, as the journal counts them. */
function hoursOf(player) {
  const asked = { player, milliseconds: 0 };
  api.emitCustomEvent("account:play-time", asked);
  return asked.milliseconds / HOUR;
}
function amountsOf(player) {
  const standing = { player, done: 0, bosses: 0 };
  api.emitCustomEvent("relics2010:standing", standing);
  return { veteran: hoursOf(player), prestige: require("../modes/Choices.Modes").prestigeOf(player), bosses: standing.bosses, achievements: standing.done, rate: player.getAttribute(RATE) };
}
/** The title from the world bosses, and how far somebody is with it: { name, colour, done, kills, has, shows }. */
function titleOf(player) { const query = { player }; api.emitCustomEvent("worldboss2010:title", query); return query; }
const see = (player) => ({ title: titleOf(player), choice: player.getAttribute(CHOICE), amounts: amountsOf(player), name: player.getDisplayName(), frames: player.getChatIcons() });

/** Puts their icon after what the game itself has before their name. */
function dress(player) {
  const { choice, amounts } = see(player), icon = shownOf(choice, amounts);
  const frames = [...player.getChatIcons().filter((frame) => !isOurs(frame)), ...(icon ? [frameOf(icon, stepOf(icon, amounts), amounts.rate)] : [])];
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
/** Says so when somebody has done enough for an icon, or for its next step. */
function look(player) {
  const amounts = amountsOf(player);
  for (const icon of EARNED) {
    const step = stepOf(icon, amounts);
    if (step <= (player.getAttribute(TOLD(icon)) ?? 0)) continue;
    player.setAttribute(TOLD(icon), step);
    const [did, yours] = NEWS[icon.key](icon.steps[step - 1]), wears = player.getAttribute(CHOICE) === icon.key;
    player.sendMessage(`<col=a05a00>${did}</col> ${yours}${wears ? "." : `: choose ${icon.key === "veteran" ? "them" : "it"} in your journal, under Icons.`}`);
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
    for (const icon of EARNED) api.persistAttribute(TOLD(icon), null);
    page = makePage({ choose, title: (player) => api.emitCustomEvent("worldboss2010:switch-title", { player }), relics: (player) => api.emitCustomEvent("relics2010:tab", { player }) }, see);
    page.panel.register(api);
    api.onCustomEvent("icons2010:open", ({ player }) => open(player));
    api.onCustomEvent("side-journal:mounted", ({ player, groupId }) => { if (groupId === PAGE) page.draw(player); });
    api.onPlayerLogin(({ player }) => after(player, () => { sendPictures(player); dress(player); }));
    for (const change of ["account:refresh-chat-icons", "modes2010:chosen"]) api.onCustomEvent(change, ({ player }) => after(player, () => { dress(player); if (page.panel.isOpen(player)) page.draw(player); }));
    let ticks = 0;
    require("../dungeoneering/Common.Dungeoneering").everyTick(() => {
      if (++ticks % OFTEN) return;
      for (const player of core.World.getPlayers()) if (isReal(player) && player.isRegistered()) look(player);
    });
  },
  choose, look, dress, ICONS,
};
