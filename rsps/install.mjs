// Puts our world's settings and look into a TSPS folder. Safe to run again after an update.
//   node rsps/install.mjs <path to the tsps folder>
import { copyFileSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const TAG = '<script src="%PUBLIC_URL%/look.js"></script>';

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
  writeFileSync(world, JSON.stringify(merged, null, 2) + "\n");
  done.push("world settings");

  copyFileSync(join(here, "look/look.js"), join(tsps, "client/public/look.js"));
  const html = readFileSync(page, "utf8");
  if (!html.includes("look.js")) {
    if (!html.includes("</head>")) throw new Error("The game page has changed: no </head> to add the look to.");
    writeFileSync(page, html.replace("</head>", `  ${TAG}\n  </head>`));
  }
  done.push("look");

  // HOST covers the game page, WEBSOCKET_BIND_HOST the server. Without them, other devices
  // on the same network can connect.
  const env = join(tsps, ".env");
  if (!existsSync(env)) {
    writeFileSync(env, "PORT=3000\nHOST=127.0.0.1\nWEBSOCKET_BIND_HOST=127.0.0.1\n");
    done.push("private to this computer");
  }
  return done;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (!process.argv[2]) {
    console.error("Usage: node install.mjs <path to the tsps folder>");
    process.exit(1);
  }
  try {
    console.log("Installed: " + install(resolve(process.argv[2])).join(", ") + ".");
  } catch (error) {
    console.error(error.message);
    process.exit(1);
  }
}
