// Opens the 2010 frame the first time a player logs in. After that they keep whichever
// layout they choose in the settings.
const LAYOUT = "client-layout-root";
const LAYOUT_317 = "client-layout317";
const GIVEN = "frame2010-given";
const MODERN = 164; // the layout our client frame is drawn on
const COMBAT_TAB = 0;
const INVENTORY_TAB = 3;

module.exports = {
  name: "Frame2010",
  register(api) {
    api.persistAttribute(GIVEN, false);
    api.onPlayerLogin(({ player }) => {
      if (player.getAttribute(GIVEN) === true) return;
      player.setAttribute(GIVEN, true);
      player.setAttribute(LAYOUT, MODERN);
      player.setAttribute(LAYOUT_317, false);
    });
    // A client that lost track of who stands around asks for the whole list (LOST_EDITS in install.mjs). Nobody types this.
    api.registerCommand("whoisthere", ({ player }) => { player.getSession()?.wholeNpcList?.(); return true; }, api.core.PlayerRights.NONE);
    // Entering the game asks for the inventory while it is already open, which this layout
    // takes as closing it. Coming from another tab always ends with it open.
    api.onCustomEvent("gameframe:ready", ({ player }) => {
      if (api.core.resolveGameframeRoot(player) !== MODERN) return;
      player.getPacketSender().sendTab(COMBAT_TAB).sendTab(INVENTORY_TAB);
    });
  },
};
