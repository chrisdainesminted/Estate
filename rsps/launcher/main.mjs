/** What Electron opens. A launcher from before there were friends copies only the files it knew, so what's missing is put here first. */
import { app } from "electron";
import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { putApp } from "./setup.mjs";

const here = dirname(fileURLToPath(import.meta.url)), ours = join(process.env.DOMINION_HOME ?? join(process.env.LOCALAPPDATA ?? app.getPath("appData"), "DominionPS"), "ours");
if (["launcher.mjs", "friends.mjs", "door.mjs", "funnel.mjs", "join.mjs", "console.mjs", "console.cjs", "console.html", "updates.json", "page.cjs"].some((name) => !existsSync(join(here, name)))) putApp(ours, here);
await import("./launcher.mjs");
