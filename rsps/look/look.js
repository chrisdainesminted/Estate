// The look of our world: 317's plain surfaces and frame, drawn with modern light.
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
    "hd.drawDistance": 90,
    "hd.detailDistance": 90,

    // What stays as it was in 317: plain coloured ground and models, clear daylight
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

  function apply(storage) {
    for (var name in settings) {
      var key = "rl.config." + name;
      if (storage.getItem(key) === null) storage.setItem(key, String(settings[name]));
    }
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
