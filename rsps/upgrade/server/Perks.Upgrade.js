/** Perks: small bonuses for an ascended weapon, two at most, which stay forever. Anybody can look at them anywhere; they go on at the rune ring at home. */
const Rules = require("./Rules.Upgrade");
const Levels = require("./Levels.Upgrade");
const PerkWindow = require("./PerkWindow.Upgrade");

/** What the rest of the upgrading station lends: `near`, `nameOf`, `thingsOf`, `has`, `take`, `lacks`, `save` and `shine`. */
function make({ api, near, nameOf, thingsOf, has, take, lacks, save, shine }) {
  const { core } = api, chosen = new WeakMap(), looking = new WeakMap();
  const Record = () => require("../dungeoneering/Record.Dungeoneering");
  let costs;
  /** What every perk takes. Dungeon tokens are a number of the player's and no item: they have a picture of their own. */
  const takes = () => (costs ??= (() => {
    const { stones, shards, charms, tokens } = Rules.PERK_TAKES, item = { summoning: require("../summoning/Things.Summoning").item, dungeons: require("../dungeoneering/Things.Dungeoneering").item };
    return [
      { id: Rules.STONE.item, name: Rules.STONE.name, need: stones }, { id: Rules.SHARD.item, name: "Rune shards", need: shards },
      { id: item.summoning(require("../summoning/Creatures.Summoning").CHARMS.crimson), name: "Crimson charms", need: charms }, { id: item.dungeons(KINSHIP), name: "Dungeon tokens", need: tokens, tokens: true },
    ];
  })());
  const count = (player) => ({ id, tokens }) => (tokens ? Record().recordOf(player).tokens : has(player, id));
  const weaponsOf = (player) => thingsOf(player).filter((item) => Levels.levelOf(item) > Rules.MOST);
  const styleOf = (item) => Rules.styleOf(Levels.kindOf(item.getId()));
  /** The perk by this name, if this weapon can still have it. */
  const freeFor = (item, key) => { const have = Levels.perksOf(item); return have.length < Rules.PLACES && !have.some((one) => one.key === key) && Rules.PERKS[styleOf(item)]?.find((one) => one.key === key); };

  function viewOf(player) {
    const weapons = weaponsOf(player), which = Math.max(0, weapons.indexOf(chosen.get(player))), item = weapons[which], own = item && styleOf(item), here = near(player);
    const style = looking.get(player) ?? own ?? "melee", have = item ? Levels.perksOf(item) : [];
    return {
      weapons: weapons.map((one) => one.getId()), which, name: item && nameOf(item), own, have, style,
      perks: Rules.PERKS[style].map((one) => ({ ...one, on: style === own && have.some(({ key }) => key === one.key), free: here && style === own && Boolean(freeFor(item, one.key)) })),
      costs: takes().map((one) => ({ ...one, have: count(player)(one) })),
      note: !here ? "You can look anywhere. Perks go on at the upgrading station at home." : !item ? "You need an ascended weapon. Wear or carry it." : have.length === Rules.PLACES ? "This weapon has both its perks." : "A perk stays forever. You can't remove or change it.",
    };
  }
  /** `item`: the weapon to begin with. */
  function show(player, item) {
    if (item) { chosen.set(player, item); looking.delete(player); }
    window.show(player, viewOf(player));
  }
  /** A window opens over nothing else somebody is doing. */
  function open(player) {
    if (!window.panel.isOpen(player) && player.busy()) return void player.sendMessage("Finish what you are doing first.");
    looking.delete(player);
    show(player);
  }

  /** It is for good, so it asks twice. The second time Yes is in another place, so that no double click gives both answers. */
  function ask(player, key) {
    const weapons = weaponsOf(player), item = weapons[Math.max(0, weapons.indexOf(chosen.get(player)))], perk = item && freeFor(item, key);
    if (!perk || (looking.get(player) ?? styleOf(item)) !== styleOf(item)) return;
    if (!near(player)) return void player.sendMessage("You're too far from the rune ring.");
    if (lacks(player, takes(), count(player))) return;
    chosen.set(player, item);
    window.panel.close(player);
    const back = () => show(player);
    api.sendMultiChatboxPrompt(player, `Put ${perk.name} on your ${nameOf(item)}? It stays forever.`, "Yes, put it on.", () => {
      api.sendMultiChatboxPrompt(player, "Are you sure? You can never remove or change it.", "No, go back.", back, `Yes, use my ${Rules.STONE.name}.`, () => put(player, item, key));
    }, "No, not now.", back);
  }
  /** Looks at everything again, then takes what it costs and writes the perk, all in one go. */
  function put(player, item, key) {
    if (!player.isRegistered()) return;
    if (!weaponsOf(player).includes(item)) return void player.sendMessage("You don't have that weapon with you any more. Nothing was used.");
    if (!near(player)) return void player.sendMessage("You're too far from the rune ring. Nothing was used.");
    const perk = freeFor(item, key);
    if (!perk || lacks(player, takes(), count(player)) || !Record().spend(player, Rules.PERK_TAKES.tokens)) return;
    for (const { id, need, tokens } of takes()) if (!tokens) take(player, id, need);
    Levels.addPerk(item, key);
    Levels.look(player);
    core.BonusManager.update(player);
    save(player);
    shine(player);
    player.sendMessage(`<col=6a1fa0>Your ${nameOf(item)} has ${perk.name} now: ${perk.gives}.</col>`);
    show(player, item);
  }

  const window = PerkWindow.make({
    choose(player, which) { const item = weaponsOf(player)[which]; if (item) show(player, item); },
    look(player, style) { looking.set(player, style); show(player); },
    ask,
  });
  window.panel.register(api);
  api.onCustomEvent("upgrade2010:perks", ({ player }) => open(player));
  api.registerCommand("perks", ({ player }) => { open(player); return true; }, core.PlayerRights.NONE, "Shows the perks for ascended weapons and what they cost");
  return { show };
}
/** The ring of kinship, which stands for the dungeons. */
const KINSHIP = 15707;

module.exports = { make };
