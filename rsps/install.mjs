// Puts our world's settings and look into a TSPS folder. Safe to run again after an update.
//   node rsps/install.mjs <path to the tsps folder>
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { makeArt, VERSION } from "./frame/art.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const TAG = '<script src="%PUBLIC_URL%/look.js"></script>';

function copy(from, to) {
  mkdirSync(dirname(to), { recursive: true });
  copyFileSync(join(here, from), to);
}

/** Adds our frame to the client's own list of built-in plugins. */
function addFrame(tsps) {
  const list = join(tsps, "client/runelite/client/plugins/index.ts");
  const code = readFileSync(list, "utf8");
  if (code.includes("Frame2010Plugin")) return;
  const start = "export const CORE_PLUGINS: ReadonlyArray<PluginClass> = [";
  if (!code.includes(start)) throw new Error("TSPS has changed: its plugin list is not where it was, so the 2010 frame can't be added.");
  const line = 'import { Frame2010Plugin } from "../../../game/plugins/frame2010/Frame2010Plugin";\n';
  writeFileSync(list, line + code.replace(start, `${start}\n    Frame2010Plugin,`));
}

export function install(tsps) {
  const page = join(tsps, "client/public/index.html");
  const definitions = join(tsps, "server/data/definitions");
  if (!existsSync(page) || !existsSync(definitions)) throw new Error(`${tsps} is not a TSPS folder.`);
  const done = [];

  // Our settings win. Any other setting made on this computer is kept.
  const world = join(definitions, "world.local.json");
  const ours = JSON.parse(readFileSync(join(here, "world/world.local.json"), "utf8"));
  const theirs = existsSync(world) ? JSON.parse(readFileSync(world, "utf8")) : {};
  const merged = { ...theirs, ...ours, plugins: { ...theirs.plugins, ...ours.plugins } };
  // Set by an earlier version of this script. It would switch every player back at each login.
  if (merged.gameframe === "317-resizable") delete merged.gameframe;
  writeFileSync(world, JSON.stringify(merged, null, 2) + "\n");
  done.push("world settings");

  copy("look/look.js", join(tsps, "client/public/look.js"));
  const html = readFileSync(page, "utf8");
  if (!html.includes("look.js")) {
    if (!html.includes("</head>")) throw new Error("The game page has changed: no </head> to add the look to.");
    writeFileSync(page, html.replace("</head>", `  ${TAG}\n  </head>`));
  }
  done.push("look");

  copy("frame/Frame2010Plugin.ts", join(tsps, "client/game/plugins/frame2010/Frame2010Plugin.ts"));
  copy("frame/Frame2010.plugin.js", join(tsps, "server/plugins/imported/Frame2010.plugin.js"));
  addFrame(tsps);
  done.push("2010 frame");

  // HOST covers the game page, WEBSOCKET_BIND_HOST the server. Without them, other devices
  // on the same network can connect.
  const env = join(tsps, ".env");
  if (!existsSync(env)) {
    writeFileSync(env, "PORT=3000\nHOST=127.0.0.1\nWEBSOCKET_BIND_HOST=127.0.0.1\n");
    done.push("private to this computer");
  }
  return done;
}

/** Fetches the frame's pictures, unless this version of them is already there. */
export async function installArt(tsps, options) {
  const file = join(tsps, "client/public/frame2010.json");
  if (existsSync(file) && JSON.parse(readFileSync(file, "utf8")).version === VERSION) return false;
  writeFileSync(file, JSON.stringify(await makeArt(tsps, options)));
  return true;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (!process.argv[2]) {
    console.error("Usage: node install.mjs <path to the tsps folder>");
    process.exit(1);
  }
  try {
    const tsps = resolve(process.argv[2]);
    console.log("Installed: " + install(tsps).join(", ") + ".");
    console.log("Getting the 2010 pictures. This takes about a minute the first time.");
    await installArt(tsps);
    console.log("Done.");
  } catch (error) {
    console.error(error.message);
    process.exit(1);
  }
}
