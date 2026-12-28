// The look of our world: old RuneScape's plain surfaces, drawn with modern light.
//
// TSPS keeps each player's graphics settings in their browser and has no way for a
// world to set them. HD also has to be on before the game starts drawing, so the
// world's "required add-ons" list, which applies at login, is too late for it. This file
// runs before the game and fills in our settings where the player has none.
// Anything a player changes in the game's settings panel stays as they set it.
(function (root) {
  var settings = {
    "pluginHub.hdplugin": true, // 117 HD
    "pluginHub.animationsmoothingplugin": true,

    // What HD adds
    "hd.shadowMode": "DETAILED",
    "hd.antiAliasingMode": "MSAA_4",
    "hd.drawDistance": 80,
    "hd.detailDistance": 80,
    "hd.fpsTarget": 0, // as many frames as the screen shows; HD stops at 60 by itself

    // What stays as it was: plain coloured ground and models, clear daylight
    "hd.groundTextures": false,
    "hd.objectTextures": false,
    "hd.normalMapping": false,
    "hd.parallaxOcclusionMappingToggle": false,
    "hd.groundBlendingv2": "OFF",
    "hd.recolorGroundObjects": false,
    "hd.grass": false,
    "hd.windDisplacement": false,
    "hd.characterDisplacement": false,
    "hd.bloom": false,
    "hd.depthOfField": false,
    "hd.groundFog": false,
    "hd.daylightCycle": "DAY",
    "hd.seasonalTheme": "SUMMER", // otherwise HD covers the world in snow every winter
    "hd.seasonalFoliage": false,
  };

  // The bar down the right side starts out in view, closed: its wrench opens the list of add-ons.
  var sidebar = { key: "osrs.sidebar.v1", value: '{"open":false,"selectedId":null,"collapsed":false}' };

  function apply(storage) {
    function fill(key, value) {
      if (storage.getItem(key) === null) storage.setItem(key, value);
    }
    for (var name in settings) fill("rl.config." + name, String(settings[name]));
    fill(sidebar.key, sidebar.value);
  }

  if (typeof module !== "undefined") module.exports = { settings: settings, apply: apply };
  else {
    try {
      apply(root.localStorage);
    } catch (error) {
      console.warn("The look settings could not be saved in this browser.", error);
    }
  }
})(this);
