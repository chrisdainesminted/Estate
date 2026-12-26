/** The dungeons' own building blocks: next to us once installed, and in their own folder in the repository. */
const fs = require("fs");
const path = require("path");

const folder = [path.join(__dirname, "../dungeoneering"), path.join(__dirname, "../../dungeoneering/server")].find((one) => fs.existsSync(path.join(one, "Common.Dungeoneering.js")));
module.exports = (name) => require(path.join(folder, `${name}.Dungeoneering`));
