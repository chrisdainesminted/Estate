/** What upgrading changes in TSPS's own files: [file, [[from, to]…]]. */
export const UPGRADE_EDITS = [
  // The level in the corner of an item's picture.
  ["client/widgets/gl/widgetsGl/renderWidgetTree.ts", [
    ['import { hasSpriteOverride } from "../spriteOverrides";', 'import { hasSpriteOverride } from "../spriteOverrides";\nimport { drawLevel } from "../../../game/plugins/upgrade2010/levels";'],
    ["                        false,\n                        false,\n                        alpha,\n                    );\n                }\n            }\n            if (profileWidgetRender) {\n                spriteTextureDrawCalls +=",
      "                        false,\n                        false,\n                        alpha,\n                    );\n                    drawLevel(w, itemId, x, y, width, height, alpha, drawTextGL);\n                }\n            }\n            if (profileWidgetRender) {\n                spriteTextureDrawCalls +="],
  ]],
  // Neither shops nor the exchange take something upgraded: they'd pay for a plain one.
  ["server/src/main/typescript/elvarg/game/model/container/shop/ShopManager.ts", [[
    "        if (!item || item.isUntradeable()) return false;", '        if (!item || item.isUntradeable() || item.getMetaValue("upgrade2010:level")) return false;',
  ]]],
  ["server/plugins/interface/GrandExchange.plugin.js", [[
    "  return item.isPresetItem() || item.isUntradeable() || item.isUnbankable();", '  return item.isPresetItem() || item.isUntradeable() || item.isUnbankable() || Boolean(item.getMetaValue("upgrade2010:level"));',
  ]]],
];
