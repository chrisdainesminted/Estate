/** What upgrading changes in TSPS's own files: [file, [[from, to]…]]. */
export const UPGRADE_EDITS = [
  // The item in the middle of the wheel stands right in its middle.
  ["client/widgets/gl/texture-cache.ts", [[
    'import { getSpriteOverride, hasSpriteOverride } from "./spriteOverrides";', 'import { getSpriteOverride, hasSpriteOverride } from "./spriteOverrides";\nimport { centred } from "../../game/plugins/upgrade2010/centred";',
  ], [
    "const tex = this.glr.createTextureFromCanvas(key, can);\n                    this.touchItemIcon(key);", "const tex = this.glr.createTextureFromCanvas(key, sized ? centred(can) : can);\n                    this.touchItemIcon(key);",
  ]]],
  // Neither shops nor the exchange take something upgraded: they'd pay for a plain one.
  ["server/src/main/typescript/elvarg/game/model/container/shop/ShopManager.ts", [[
    "        if (!item || item.isUntradeable()) return false;", '        if (!item || item.isUntradeable() || item.getMetaValue("upgrade2010:level")) return false;',
  ]]],
  ["server/plugins/interface/GrandExchange.plugin.js", [[
    "  return item.isPresetItem() || item.isUntradeable() || item.isUnbankable();", '  return item.isPresetItem() || item.isUntradeable() || item.isUnbankable() || Boolean(item.getMetaValue("upgrade2010:level"));',
  ]]],
  // It stays with whoever upgraded it: not in a trade, not as a stake, and on the ground nobody else ever sees it.
  ["server/src/main/typescript/elvarg/game/content/Trading.ts", [[
    "    private static canOffer(item: Item): boolean {\n", '    private static canOffer(item: Item): boolean {\n        if (item.getMetaValue("upgrade2010:level")) return false;\n',
  ], [
    '            this.player.sendMessage("You cannot trade that item.");',
    '            this.player.sendMessage(offered.getMetaValue("upgrade2010:level") ? "Upgraded items can\'t be traded. The Dark mage at home can make it plain again." : "You cannot trade that item.");',
  ], [
    "        if (!Trading.canOffer(offered)) {", '        if (Number(offered.getMetaValue("upgrade2010:level")) > 5) return void this.player.sendMessage("Ascended weapons can\'t be traded.");\n        if (!Trading.canOffer(offered)) {',
  ]]],
  ["server/plugins/minigames/DuelArena.plugin.js", [[
    "  if (item.getId() !== COINS && !item.isTradeable()) {", '  if (item.getId() !== COINS && (!item.isTradeable() || item.getMetaValue("upgrade2010:level"))) {',
  ]]],
  ["server/src/main/typescript/elvarg/game/entity/impl/grounditem/ItemOnGround.ts", [[
    "        this.state = state;\n        this.owner = owner;", '        const upgraded = owner != null && Boolean(item?.getMetaValue?.("upgrade2010:level"));\n        this.state = upgraded ? State.SEEN_BY_PLAYER : state;\n        this.owner = owner;',
  ], ["        this.goesGlobal = goesGlobal;\n        this.tick = 0;", "        this.goesGlobal = goesGlobal && !upgraded;\n        this.tick = 0;"]]],
  // Whoever kills its owner gets it plain: told right before it changes hands, so that one that waits in a grave or is kept stays as it is.
  ["server/src/main/typescript/elvarg/game/task/impl/PlayerDeath.ts", [[
    "            const groundItem = ItemOnGroundManager.registerLocation(owner, item, floor.position, area, {",
    '            if (owner !== player) PluginManager.emitCustomEvent("upgrade2010:taken", { player, item });\n            const groundItem = ItemOnGroundManager.registerLocation(owner, item, floor.position, area, {',
  ], [
    "        ItemOnGroundManager.cameFrom(death.player, ItemOnGroundManager.registerLocation(\n            PlayerDeathTask.lootOwner(death.player, death.killer), item,",
    '        const taker = PlayerDeathTask.lootOwner(death.player, death.killer);\n        if (taker !== death.player) PluginManager.emitCustomEvent("upgrade2010:taken", { player: death.player, item });\n        ItemOnGroundManager.cameFrom(death.player, ItemOnGroundManager.registerLocation(\n            taker, item,',
  ]]],
  ["server/plugins/items/LootKeys.plugin.js", [[
    "  const candidates = drops.length ?", '  for (const item of drops) pluginApi?.emitCustomEvent("upgrade2010:taken", { player: victim, item });\n  const candidates = drops.length ?',
  ]]],
  // An ascended weapon is never sung back into a seed.
  ["server/plugins/items/crystalsinging/Weapons.CrystalSinging.js", [[
    "takes: ({ weapon, item }) => item.getId() === weapon.inactiveId }", 'takes: ({ weapon, item }) => item.getId() === weapon.inactiveId && !(item.getMetaValue("upgrade2010:level") > 5) }',
  ]]],
];
