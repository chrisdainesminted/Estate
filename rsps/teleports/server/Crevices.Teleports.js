/** The crevices between the rooms of the Lizardman Caves, which the server leaves shut. */
const path = require("path");

const SQUEEZE = 2796;
/** [the tile on one side, the tile on the other, the crevices between them] */
const CREVICES = [
  [[1295, 9959], [1299, 9959], ["1296,9959", "1298,9959"]],
  [[1305, 9957], [1305, 9953], ["1305,9956", "1305,9954"]],
  [[1318, 9960], [1318, 9956], ["1318,9959", "1318,9957"]],
  [[1319, 9966], [1323, 9966], ["1320,9966", "1322,9966"]],
];
const away = ([x, y], at) => Math.abs(x - at.getX()) + Math.abs(y - at.getY());

/** The far side for somebody at `at` who clicks the crevice on that tile, or nothing. */
function otherSide(x, y, at) {
  const found = CREVICES.find(([, , tiles]) => tiles.includes(`${x},${y}`));
  return found && (away(found[0], at) < away(found[1], at) ? found[1] : found[0]);
}
function attach(api, core) {
  api.onObjectInteraction((event) => {
    const { player, object } = event, tile = object.getLocation(), to = tile.getZ() === 0 && otherSide(tile.getX(), tile.getY(), player.getLocation());
    if (!to || event.handled) return;
    event.handled = true;
    player.performAnimation(new core.Animation(SQUEEZE));
    require(path.join(__dirname, "../dungeoneering/Common.Dungeoneering")).later(2, () => player.moveTo(new core.Location(...to, 0)));
  });
}

module.exports = { attach, otherSide };
