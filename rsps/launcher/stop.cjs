/** Loaded into the world by the launcher. Windows can't ask a program to stop, so the world looks for a file: when it's there, it saves everybody and stops, as it does for Ctrl+C. */
const { existsSync } = require("node:fs");
const file = process.env.DOMINION_STOP;
if (file && process.argv.some((one) => /Server\.(ts|js)$/.test(one))) {
  const look = setInterval(() => {
    if (!existsSync(file) || !process.listenerCount("SIGTERM")) return;
    clearInterval(look);
    process.emit("SIGTERM", "SIGTERM");
  }, 250);
  look.unref();
}
