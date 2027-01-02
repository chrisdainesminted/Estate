/** Loaded into the world and its page by the launcher. Windows can't ask a program to stop, so they look for a file: when it's there, the world saves everybody and stops, as it does for Ctrl+C, and the page just stops. */
const { existsSync } = require("node:fs");
const file = process.env.DOMINION_STOP, runs = (name) => process.argv[1]?.replaceAll("\\", "/").endsWith(name);
if (file && (runs("/Server.js") || runs("/serve-build.mjs"))) {
  const look = setInterval(() => {
    if (!existsSync(file)) return;
    if (runs("/serve-build.mjs")) process.exit(0);
    if (!process.listenerCount("SIGTERM")) return;
    clearInterval(look);
    process.emit("SIGTERM", "SIGTERM");
  }, 250);
  look.unref();
}
