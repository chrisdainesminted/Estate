/** Whether a player has a relic. Everything that does more for somebody with one asks here. */
module.exports = (core, player, relic) => {
  const query = { player, relic, has: false };
  core.PluginManager?.emitCustomEvent("relics2010:has", query);
  return query.has;
};
