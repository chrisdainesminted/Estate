/** What upgrading changes in TSPS's own files: [file, [[from, to]…]]. */
export const UPGRADE_EDITS = [
  // Neither shops nor the exchange take something upgraded: they'd pay for a plain one.
  ["server/src/main/typescript/elvarg/game/model/container/shop/ShopManager.ts", [[
    "        if (!item || item.isUntradeable()) return false;", '        if (!item || item.isUntradeable() || item.getMetaValue("upgrade2010:level")) return false;',
  ]]],
  ["server/plugins/interface/GrandExchange.plugin.js", [[
    "  return item.isPresetItem() || item.isUntradeable() || item.isUnbankable();", '  return item.isPresetItem() || item.isUntradeable() || item.isUnbankable() || Boolean(item.getMetaValue("upgrade2010:level"));',
  ]]],
];
