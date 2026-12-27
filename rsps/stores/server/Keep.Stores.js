/** The one file every store is kept in. It is written whole, to a file beside it first, so a crash never leaves half of one. */
const fs = require("fs");
const path = require("path");
const { Market } = require("./Rules.Stores");

const fileOf = () => process.env.STORES2010_FILE || path.join(process.cwd(), "data/saves/player-stores.json");
/** Throws when there is a file that can't be read, so that nothing is ever written over it. */
function load(file = fileOf()) {
  return new Market(fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf8")) : undefined);
}
function save(market, file = fileOf()) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(`${file}.new`, JSON.stringify(market));
  fs.renameSync(`${file}.new`, file);
}
module.exports = { load, save };
