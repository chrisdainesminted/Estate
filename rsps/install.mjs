// Puts our world's settings and look into a TSPS folder. Safe to run again after an update.
//   node rsps/install.mjs <path to the tsps folder>
import { copyFileSync, cpSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { makeArt, VERSION } from "./frame/art.mjs";
import { installPlugin, installStore } from "./dungeoneering/build.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const TAG = '<script src="%PUBLIC_URL%/look.js"></script>';

function copy(from, to) {
  mkdirSync(dirname(to), { recursive: true });
  copyFileSync(join(here, from), to);
}

/** Changes a TSPS file in place. Each edit is [text it has, text it gets]; one already made is left alone. */
function edit(tsps, file, what, edits) {
  const path = join(tsps, file);
  const before = existsSync(path) ? readFileSync(path, "utf8") : "";
  let code = before;
  for (const [from, to] of edits) {
    if (code.includes(to)) continue;
    if (code.split(from).length !== 2) throw new Error(`TSPS has changed: ${file} is not as it was, so ${what} can't be added.`);
    code = code.replace(from, () => to);
  }
  if (code !== before) writeFileSync(path, code);
}

/** Adds one of our plugins to the client's own list of built-in ones. */
function addClientPlugin(tsps, name, folder, what) {
  copy(`${folder}/${name}.ts`, join(tsps, `client/game/plugins/${folder}2010/${name}.ts`));
  const file = "client/runelite/client/plugins/index.ts";
  if (existsSync(join(tsps, file)) && readFileSync(join(tsps, file), "utf8").includes(`import { ${name} }`)) return;
  const start = "export const CORE_PLUGINS: ReadonlyArray<PluginClass> = [";
  edit(tsps, file, what, [[start, `${start}\n    ${name},`]]);
  const path = join(tsps, file);
  writeFileSync(path, `import { ${name} } from "../../../game/plugins/${folder}2010/${name}";\n` + readFileSync(path, "utf8"));
}

/** Quests that can't be done without a boat. */
const SAILING_QUESTS = ["Pandemonium", "PryingTimes", "CurrentAffairs", "TroubledTortugans", "RedReef", "CrabQuest", "FallenFromGrace"];

/**
 * Summoning and Dungeoneering in the server's own list of skills. Sailing leaves it: nothing
 * counts it any more, and it keeps a number only because other code still asks for its level.
 */
function addSkills(tsps) {
  edit(tsps, "server/src/main/typescript/elvarg/game/model/Skill.ts", "the two skills", [
    ["    // No legacy level-up chatbox or skills tab button; client stat 23 as in OSRS.\n    public static SAILING",
      "    public static SUMMONING = new Skill(-1, -1, 24);\n    public static DUNGEONEERING = new Skill(-1, -1, 25);\n    // Not in VALUES: this world has no Sailing.\n    public static SAILING"],
    ["        Skill.SAILING,\n    ];", "        Skill.SUMMONING,\n        Skill.DUNGEONEERING,\n    ];"],
    ['        "Sailing",\n    ];', '        "Summoning",\n        "Dungeoneering",\n        "Sailing",\n    ];'],
  ]);
  edit(tsps, "server/plugins/quests/Quests.plugin.js", "the world without Sailing", [
    ["      require(`./quests/${quest}.Quest`)(questApi);",
      `      if (${JSON.stringify(SAILING_QUESTS)}.includes(quest)) continue;\n      require(\`./quests/\${quest}.Quest\`)(questApi);`],
  ]);
  // The message with every level has room for 25 skills, so ours follow in messages of their own.
  edit(tsps, "server/src/main/typescript/elvarg/net/packet/PacketSender.ts", "the two skills", [
    ["      Skill.values().map((skill) => this.skillView(skill)),\n      manager.getTotalLevel(),\n      manager.getCombatLevel()\n    ));\n",
      "      Skill.values().slice(0, 24).map((skill) => this.skillView(skill)),\n      manager.getTotalLevel(),\n      manager.getCombatLevel()\n    ));\n    for (const skill of Skill.values().slice(24)) this.sendSkill(skill);\n"],
  ]);
  // The level-up box: which part of it holds each skill's icon, and the tune it plays.
  edit(tsps, "server/plugins/interface/SkillLevelUp.plugin.js", "the two skills' level-ups", [
    ["  14, 47, 36, 28, 4, 51, 45, 19, 43, 9, 32, 57];", "  14, 47, 36, 28, 4, 51, 45, 19, 43, 9, 32, 60, 61, 57];"],
    ["Sailing: [831, 832],\n", "Sailing: [831, 832],\n  Summoning: [61, 62], Dungeoneering: [35, 36],\n"],
  ]);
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

  copy("frame/Frame2010.plugin.js", join(tsps, "server/plugins/imported/Frame2010.plugin.js"));
  addClientPlugin(tsps, "Frame2010Plugin", "frame", "the 2010 frame");
  done.push("2010 frame");

  addSkills(tsps);
  copy("skills/Skills2010.plugin.js", join(tsps, "server/plugins/imported/Skills2010.plugin.js"));
  addClientPlugin(tsps, "Skills2010Plugin", "skills", "the 2010 skills panel");
  done.push("Summoning and Dungeoneering");

  installPlugin(tsps);
  done.push("the dungeons of Daemonheim");

  for (const [folder, from] of [["teleports", "teleports/server"], ["home", "home/server"], ["summoning", "summoning/server"]]) {
    mkdirSync(join(tsps, "server/plugins/imported", folder), { recursive: true });
    cpSync(join(here, from), join(tsps, "server/plugins/imported", folder), { recursive: true });
  }
  mkdirSync(join(tsps, "server/data/sprites"), { recursive: true });
  cpSync(join(here, "teleports/letters"), join(tsps, "server/data/sprites"), { recursive: true });
  done.push("home, its teleports and Summoning");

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
    console.log("Building the dungeons into a copy of the game's files. This takes a few minutes the first time.");
    await installStore(tsps);
    console.log("Done.");
  } catch (error) {
    console.error(error.message);
    process.exit(1);
  }
}
