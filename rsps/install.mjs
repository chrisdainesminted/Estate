// Puts our world's settings and look into a TSPS folder. Safe to run again after an update.
//   node rsps/install.mjs <path to the tsps folder>
import { SMOOTH_SKY } from "./home/sky.mjs";
import { SURFACE_EDITS } from "./home/surfaces.mjs";
import { FILED, forClient, GROUNDS } from "./ground/grounds.mjs";
import { copyFileSync, cpSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { basename, dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { makeArt, VERSION } from "./frame/art.mjs";
import { addItems, SEAL_MODELS, STAFF_MODELS, SWORD_MODELS, UPGRADE_MODELS } from "./prestige/items.mjs";
import { addShots, SHOTS } from "./prestige/shots.mjs";
import { SEAL } from "./prestige/seal.mjs";
import { MODELS } from "./prestige/staff.mjs";
import { RAID_EDITS } from "./raids/edits.mjs";
import { ROOM_EDITS } from "./dungeoneering/edits.mjs";
import { UPGRADE_EDITS } from "./upgrade/edits.mjs";
import { STORE_EDITS } from "./stores/edits.mjs";
import { CONTRACT_EDITS } from "./contracts/edits.mjs";
import { RELIC_EDITS } from "./relics/edits.mjs";
import { NAME_EDITS } from "./names/edits.mjs";
import { ICON_EDITS } from "./icons/edits.mjs";
import { COMPLETIONIST_EDITS } from "./completionist/edits.mjs";
import { STAFF_EDITS } from "./staff/edits.mjs";
import { SHARD, TOKEN } from "./upgrade/shapes.mjs";
import { RUNE_MODELS } from "./completionist/runes.mjs";
import { installPlugin, installStore } from "./dungeoneering/build.mjs";
import { holdSword, WORN } from "./prestige/sword.mjs";
import { Store } from "./cache/store.mjs";
import { buildPages } from "./website/make/build.mjs";

const here = dirname(fileURLToPath(import.meta.url));
/** Our own scripts on the game page. */
const SCRIPTS = ["look.js", "loading.js"];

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

/**
 * Mends the game: a monster drawn smoothly, as they are at first, left no word of where it stands,
 * so no spell or other effect showed on it. The way it is drawn itself doesn't use this.
 */
export const EFFECT_EDITS = [["client/render/render/draw.ts", [[
  "if (!host.shouldRenderNpcFromMap(map, id) || shouldDrawNpcUnbatched(host, id)) {\n                    host.actorRenderData[offset + 0] = 0;",
  "if (!host.shouldRenderNpcFromMap(map, id)) {\n                    host.actorRenderData[offset + 0] = 0;",
]]]];

/** A file of the login screen, with what changes in it. One that uses our part gets the line that brings it in, above a line it has. */
const title = (file, above, ours, edits) => [`client/game/login/${file}`, above ? [[above, `import * as Title2010 from "${ours}";\n${above}`], ...edits] : edits];
export const TITLE_EDITS = [
  title("renderer/assets.ts", 'import { LoginScreenAnimation } from "../LoginScreenAnimation";', "../title2010/Title2010", [
    ["`${PUBLIC_PATH}/images/logo.png`", "Title2010.LOGO_FILE"],
    ["        if (cache) {\n            try {\n                const image = await loadCacheTitleBackground(cache);", "        if (await Title2010.loadPicture(host)) return true;\n        if (cache) {\n            try {\n                const image = await loadCacheTitleBackground(cache);"],
    ['host.logoSprite = loadSprite(spriteIndex, "logo");', "host.logoSprite = undefined;"],
    ['host.hardcoreLogoSprite = loadSprite(spriteIndex, "logo_hcmain");', "host.hardcoreLogoSprite = undefined;"],
    ["new LoginScreenAnimation(host.runesSprites, flamePalettes)", "new LoginScreenAnimation(host.runesSprites, Title2010.FLAMES)"],
  ]),
  // Our picture has more dots than the classic one, but the same shape: it is laid out as wide as that.
  title("renderer/layout/geometry.ts", null, null, [
    ["(host.customTitleBackgroundImage ?? host.titleBackgroundImage)?.width || LOGIN_LAYOUT.TITLE_BG_WIDTH;", "(host.customTitleBackgroundImage ?? (host.titleBackgroundFromCache ? host.titleBackgroundImage : undefined))?.width || LOGIN_LAYOUT.TITLE_BG_WIDTH;"],
  ]),
  title("renderer/render/drawUtils.ts", 'import type { BitmapFont } from "../../../../rs/font/BitmapFont";', "../../title2010/Title2010", [
    ["logo.subWidth : image?.width ?? 0;", "logo.subWidth : Title2010.logoSize(image).width;"],
    ["logo.subHeight : image?.height ?? 0;", "logo.subHeight : Title2010.logoSize(image).height;"],
    ["ctx.drawImage(image, logoX, logoY);", "ctx.imageSmoothingQuality = \"high\";\n                ctx.drawImage(image, logoX, logoY, logoW, logoH);"],
    ["if (!host.titleBackgroundImage || !host.titleBackgroundFromCache || host.customTitleBackgroundImage) {", "if (!host.titleBackgroundImage || host.customTitleBackgroundImage) {"],
    ["drawSprite(host, ctx, host.titlebuttonSprite, buttonX, buttonY);\n        drawCenteredText(host, ctx, font, text, centerX, centerY + 5, 0xffffff, true);", "Title2010.drawPlate(ctx, buttonX, buttonY, buttonW, buttonH);\n        drawCenteredText(host, ctx, font, text, centerX, centerY + 5, 0xffe0a3, true);"],
  ]),
  title("renderer/render/loginScreensRouter.ts", 'import { drawSprite } from "./drawUtils";', "../../title2010/Title2010", [
    ["drawSprite(host, ctx, host.titleboxSprite, host.LOGIN_BOX_X, host.TITLEBOX_Y);", "Title2010.drawBox(host, ctx);"],
  ]),
  title("renderer/render/loginScreensPrimary.ts", 'import { isCaretVisible } from "../canvas";', "../../title2010/Title2010", [
    ['        // Username field\n', '        Title2010.drawField(ctx, host.loginBoxX + 60, textY, 240, state.currentLoginField === 0);\n        Title2010.drawField(ctx, host.loginBoxX + 60, textY + 15, 240, state.currentLoginField === 1);\n        // Username field\n'],
  ]),
  title("renderer/render/loginScreensSecondary.ts", 'import { isCaretVisible } from "../canvas";', "../../title2010/Title2010", [
    ["drawSprite(host, ctx, host.titlebuttonLargeSprite, button.x, button.y);", "Title2010.drawPlate(ctx, button.x, button.y, button.width, button.height);"],
  ]),
  title("renderer/render/titleScene.ts", 'import { drawLogoToCtx, drawSprite, drawCenteredText, ellipsis } from "./drawUtils";', "../../title2010/Title2010", [
    ["drawSprite(host, ctx, buttonSprite, buttonPos.x, buttonPos.y);", "Title2010.drawPlate(ctx, buttonPos.x, buttonPos.y, buttonSprite.subWidth, buttonSprite.subHeight);"],
  ]),
  title("LoginState.ts", null, null, [["`${name.trim()} - RSPS.app` : \"RSPS.app\"", 'name.trim() : "Online"']]),
];

/**
 * The page keeps the game's files in the browser. It put all of them there as one piece of 285 MB, which a browser refuses, and tried again
 * every five seconds: each time the picture stood still. Now they go in small pieces, and it gives up after a few refusals.
 */
export const KEEP_EDITS = [["client/rs/cache/js5/Js5Persistence.ts", [
  ["const FLUSH_DELAY_MS = 1500;\n", "const FLUSH_DELAY_MS = 1500;\n/** 2 MB at a time, with a rest in between, and no more tries after so many refusals. */\nconst PIECE_SECTORS = 4096, REST_MS = 40, MOST_REFUSALS = 3;\n"],
  ["    private flushTimer: ReturnType<typeof setTimeout> | undefined;\n", "    private flushTimer: ReturnType<typeof setTimeout> | undefined;\n    private refusals = 0;\n"],
  ["            for (const run of runs) {\n                try {\n                    await this.persistRun(cache, run);\n                } catch (e) {\n",
    "            const pieces = runs.flatMap(({ start, end }) => Array.from({ length: Math.ceil((end - start) / PIECE_SECTORS) }, (_, i) =>\n                ({ start: start + i * PIECE_SECTORS, end: Math.min(end, start + (i + 1) * PIECE_SECTORS) })));\n            for (const run of pieces) {\n                if (this.refusals >= MOST_REFUSALS) return;\n                try {\n                    if (await this.persistRun(cache, run)) await new Promise((rest) => setTimeout(rest, REST_MS));\n                } catch (e) {\n                    this.refusals++;\n"],
  ["    private async persistRun(cache: CacheLike, run: SectorRun): Promise<void> {\n", "    /** Whether there was anything to store. */\n    private async persistRun(cache: CacheLike, run: SectorRun): Promise<boolean> {\n"],
  ["        if (end <= start) {\n            return;\n        }\n        const startByte", "        if (end <= start) {\n            return false;\n        }\n        const startByte"],
  ["        this.markPersisted(startByte, endByte - startByte);\n    }\n\n    private mergePendingRuns", "        this.markPersisted(startByte, endByte - startByte);\n        return true;\n    }\n\n    private mergePendingRuns"],
]]];

// Browsers without WebGPU draw with WebGL, and there the HD add-on's own shader can't be read: everything stays
// black, the login screen too. The add-on is signed, so it can't be mended from here. It stays off there instead,
// and its settings say why.
export const LOOK_EDITS = [
  ["client/game/OsrsClientApp.tsx", [[
    "            console.log(`[renderer] using ${rendererType}`);\n",
    "            console.log(`[renderer] using ${rendererType}`);\n            document.documentElement.dataset.renderer = rendererType;\n",
  ]]],
  ["client/runelite/client/plugins/PluginManager.ts", [[
    "        try {\n            if (pluginClass.load && !this.loaded.has(pluginClass)) {\n",
    "        try {\n            if (this.keyOf(pluginClass) === \"hdplugin\" && globalThis.document?.documentElement?.dataset?.renderer === \"webgl\") {\n                throw new Error(\"HD needs WebGPU, which this browser doesn't offer.\");\n            }\n            if (pluginClass.load && !this.loaded.has(pluginClass)) {\n",
  ]]],
];

const { SKY, SQUARES } = createRequire(import.meta.url)("./home/server/Islands.Home.js");
const EVENT_SKIES = Object.values(createRequire(import.meta.url)("./events/server/Rules.Events.js").EVENTS).map(({ sky }) => sky);
const { ZONE: THRONE, SKY: NIGHT, ECLIPSE } = createRequire(import.meta.url)("./worldboss/server/Place.WorldBoss.js");
/** What of ours lies in the open air: home, and the island of the world boss. */
const LANDS = [[SQUARES.x * 64, SQUARES.y * 64, (SQUARES.x + SQUARES.size) * 64 - 1, (SQUARES.y + SQUARES.size) * 64 - 1, 0, 3], [THRONE.minX, THRONE.minY, THRONE.maxX, THRONE.maxY, 0, 3]];

// 117 HD knows where the sun shines from a list of the game's own places, and takes anything else for a room indoors:
// no sun and no shadows. The game has that list, and the add-on has it too. That one comes as one checked file, so our own
// land goes on its list after that check. A version of it without this list still works, only then home is dim again.
/** A page that comes over https, as it does for friends (launcher/door.mjs), finds the world behind the same address. A browser wouldn't let it go anywhere less safe. */
export const PAGE_EDITS = [["client/config/clientEnv.ts", [[
  "    if (!pageHost || LOOPBACK_HOST.test(pageHost)) return address;\n",
  "    if (!pageHost || LOOPBACK_HOST.test(pageHost)) return address;\n    if (window.location.protocol === \"https:\") return address.replace(/^(wss?:\\/\\/)?(localhost|127\\.0\\.0\\.1)(:\\d+)?(?=\\/|$)/i, (_, scheme) => `${scheme ? \"wss://\" : \"\"}${window.location.host}`);\n",
]]]];
export const SUN_EDITS = [["client/runelite/client/plugins/hubRelease.ts", [[
  'import { releaseApi } from "./releaseApi";', 'import { releaseApi } from "./releaseApi";\nimport { thicker } from "../../../game/plugins/uhd2010/grass";',
], [
  "        const url = URL.createObjectURL(new Blob([bytes], { type: \"text/javascript\" }));",
  `        const outside = 'name:"OVERWORLD",hasSky:!0,isOverworld:!0,bounds:[';
        const code: BlobPart = p.id !== "hd" ? bytes : thicker(new TextDecoder().decode(bytes)).replace(outside, outside + "${JSON.stringify(LANDS).slice(1, -1)},")
            // UHD's pictures of bumps have numbers below zero (uhd/textures.ts).
            .replaceAll("metadata.z > 0.0", "metadata.z != 0.0");
        const url = URL.createObjectURL(new Blob([code], { type: "text/javascript" }));`,
]]], ["client/game/plugins/hd/HdSkyAreas.ts", [[
  "const areas = rawAreas as unknown as readonly SkyZone[];",
  `const areas = rawAreas as unknown as readonly SkyZone[];\nareas.find((area) => area.name === "OVERWORLD")?.bounds.push(${JSON.stringify(LANDS).slice(1, -1)});`,
]]]];

/** Ground of our own: a picture on every tile, and what HD takes it for. All of it follows rsps/ground/grounds.mjs. */
const HD_GROUND = Object.values(FILED).filter(({ name }) => GROUNDS[name].hd).map(({ name, under, over }) => `[${under + 1}, HdGroundMaterial.${GROUNDS[name].hd}], [${over + 1}, HdGroundMaterial.${GROUNDS[name].hd}]`);
export const GROUND_EDITS = [["client/rs/scene/SceneBuilder.ts", [
  ['import { generateHeight } from "../util/HeightCalc";', 'import { dressGround } from "../ground";\nimport { generateHeight } from "../util/HeightCalc";'],
  ["tileModel.overlayId = overlayIds[level][x][y] & 0x7fff;", "tileModel.overlayId = overlayIds[level][x][y] & 0x7fff;\n                        dressGround(tileModel, x, y, scene.southWest, smoothUnderlays);"],
  ["        this.applyTerrainOverrides(scene);\n        yield;\n        this.addTileModels", "        this.applyTerrainOverrides(scene);\n        yield;\n        scene.southWest = [baseX, baseY];\n        this.addTileModels"],
]], ["client/rs/scene/Scene.ts", [
  ["export class Scene {\n", "export class Scene {\n    /** Where in the world it begins. */\n    southWest?: readonly [number, number];\n"],
]], ["client/render/buffer/SceneBuffer.ts", [
  ['import type { HdGroundMaterial } from', 'import { grassPart, groundColour, tileKey } from "../../rs/ground";\nimport type { HdGroundMaterial } from'],
  ["    if (!tileModel || tile.skipRender) return 0;\n    let r = 0,", "    if (!tileModel || tile.skipRender) return 0;\n    if (groundColour.has(tileModel)) return groundColour.get(tileModel)!;\n    let r = 0,"],
  // A tile that is path or water besides counts as neither, and says where on it the grass is.
  ["    let underlayMaterial = 0;", "    if (groundColour.has(tileModel) && tileModel.overlayId && tileModel.underlayId) return 0;\n    let underlayMaterial = 0;"],
  ["    groundColors?: Uint32Array[][];", "    groundColors?: Uint32Array[][];\n    /** Where on a tile grass grows, for tiles that are partly something else (rs/ground.ts). */\n    grassParts?: Map<number, Float32Array>;"],
  ["            this.groundColors = buildGroundColorGrid(scene);", "            this.groundColors = buildGroundColorGrid(scene);\n            this.grassParts = findGrassParts(scene);"],
  ["export type ModelFace = {", `function findGrassParts(scene: Scene): Map<number, Float32Array> {
    const parts = new Map<number, Float32Array>();
    for (let level = 0; level < Scene.MAX_LEVELS; level++) for (let x = 0; x < scene.sizeX; x++) for (let y = 0; y < scene.sizeY; y++) {
        const tile = scene.tiles[level]?.[x]?.[y], model = tile?.tileModel;
        const part = model && !tile.skipRender ? grassPart(model, (overlay) => hdGroundFaceRecipe(model, overlay) === 1) : undefined;
        if (part) parts.set(tileKey(level, x, y), part);
    }
    return parts;
}

export type ModelFace = {`],
]], ["client/render/loader/SdMapData.ts", [
  ["    groundColors?: Uint32Array[][];", "    groundColors?: Uint32Array[][];\n    grassParts?: Map<number, Float32Array>;"],
]], ["client/render/loader/SdMapDataLoader.ts", [
  ["                groundColors: sceneBuf.groundColors,", "                groundColors: sceneBuf.groundColors,\n                grassParts: sceneBuf.grassParts,"],
]], ["client/game/plugins/hd/HdGroundMaterials.ts", [
  ["const grass = new Set([", `const ours = new Map<number, HdGroundMaterial>([${HD_GROUND.join(", ")}]);\nconst grass = new Set([`],
  ["    if (overlay) return overlays.get(id)", "    if (ours.has(id)) return ours.get(id)!;\n    if (overlay) return overlays.get(id)"],
]]];

/** HD's shadows a few things at a time (uhd/shadows.ts), and a drawing size that follows the frame rate (uhd/sharpness.ts). */
export const SMOOTH_EDITS = [["client/render/webgpu/WebGPURenderer.ts", [
  ['import { getPerformancePolicy, webgpuSampleCount,', 'import { spreadShadows, type Slice } from "../../game/plugins/uhd2010/shadows";\nimport { sharpness } from "../../game/plugins/uhd2010/sharpness";\nimport { betterTextures } from "../../game/plugins/uhd2010/textures";\nimport { goldenHour } from "../../game/plugins/uhd2010/golden";\nimport { mirrorWater } from "../../game/plugins/uhd2010/mirror";\nimport * as uhdPictures from "../../game/plugins/uhd2010/textures/list";\nimport { getPerformancePolicy, webgpuSampleCount,'],
  ["        const extension = world.extension;\n        const gpu", "        const extension = world.extension;\n        spreadShadows(extension);\n        goldenHour(extension);\n        mirrorWater(extension);\n        betterTextures(extension, world.pictureNumbers, uhdPictures);\n        const gpu"],
  ["drawWorldDepth(pass: GPURenderPassEncoder, shadow: Frustum): void {", "drawWorldDepth(pass: GPURenderPassEncoder, shadow: Frustum, slice?: Slice): void {"],
  ["map.drawDepth(pass, roof, visibility);", "map.drawDepth(pass, roof, visibility, slice);"],
  ["            ? resolveSceneScale(this.osrsClient.clientPlugins.sceneResolutionScale(), useHdrTarget ? hd?.sceneResolutionScale : undefined)",
    "            ? sharpness.frame(performance.now(), resolveSceneScale(this.osrsClient.clientPlugins.sceneResolutionScale(), useHdrTarget ? hd?.sceneResolutionScale : undefined))"],
]], ["client/rs/cs2/handlers/ChatOps.ts", [
  ['import { LISTENED_CLAN_TYPE, OWN_CLAN_TYPE } from "../../../common/social/Clans";', 'import { speedTest } from "../../../game/plugins/uhd2010/sharpness";\nimport { LISTENED_CLAN_TYPE, OWN_CLAN_TYPE } from "../../../common/social/Clans";'],
  ["        const osrsClient = (globalThis as any)?.osrsClient;\n        runClientCommand(", "        const osrsClient = (globalThis as any)?.osrsClient;\n        if (trimmed.toLowerCase() === \"speedtest\") return speedTest((line) => chatHistory.addMessage(\"game\", line));\n        runClientCommand("],
]], ["client/render/webgpu/WebGPUMapSquare.ts", [
  ["    tileGroundColors?: Uint32Array[][];", "    tileGroundColors?: Uint32Array[][];\n    grassParts?: Map<number, Float32Array>;"],
  ["        square.tileGroundColors = mapData.groundColors;", "        square.tileGroundColors = mapData.groundColors;\n        square.grassParts = mapData.grassParts;"],
  ["    getGroundColor(level: number, tileX: number, tileY: number): number {", `    /** For HD: whether grass grows on a part of this tile, and whether it does at a spot on it. */
    partlyGrass(level: number, tileX: number, tileY: number): boolean {
        return this.grassParts?.has(tileKey(level, tileX + this.borderSize, tileY + this.borderSize)) ?? false;
    }

    grassAt(level: number, tileX: number, tileY: number, u: number, v: number): boolean {
        const part = this.grassParts?.get(tileKey(level, tileX + this.borderSize, tileY + this.borderSize));
        return !part || within(part, u, v);
    }

    getGroundColor(level: number, tileX: number, tileY: number): number {`],
  ['import { recorder } from "../../common/debug/FrameRecorder";', 'import { tileKey, within } from "../../rs/ground";\nimport { due, type Slice } from "../../game/plugins/uhd2010/shadows";\nimport { recorder } from "../../common/debug/FrameRecorder";'],
  ["drawDepth(pass: GPURenderPassEncoder, roofPlaneLimit: number, visibility: SceneryDrawContext): void {", "drawDepth(pass: GPURenderPassEncoder, roofPlaneLimit: number, visibility: SceneryDrawContext, slice?: Slice): void {"],
  ["this.drawBatches(pass, this.opaqueBatches, roofPlaneLimit, false, visibility, true);", "this.drawBatches(pass, this.opaqueBatches, roofPlaneLimit, false, visibility, true, slice);"],
  ["this.drawBatches(pass, this.alphaBatches, roofPlaneLimit, true, visibility, true);", "this.drawBatches(pass, this.alphaBatches, roofPlaneLimit, true, visibility, true, slice);"],
  ["        depth: boolean = false,\n    ): void {", "        depth: boolean = false,\n        slice?: Slice,\n    ): void {"],
  ["                    if (blockVisibility < 0) {", "                    if (slice && blockVisibility >= 0 && !due(slice, batch, block)) blockVisibility = -1;\n                    if (blockVisibility < 0) {"],
]], ["client/render/webgpu/WorldResources.ts", [
  ["    private readonly textureIdIndexMap: Map<number, number>;", "    private readonly textureIdIndexMap: Map<number, number>;\n    /** The place of each of the game's pictures. */\n    get pictureNumbers(): ReadonlyMap<number, number> { return this.textureIdIndexMap; }"],
]], ["client/render/webgpu/shaders/main.frag.wgsl.ts", [
  // HD's own drawing keeps what is water, and how near the shore, for the mirroring (uhd/mirror.ts).
  ["    var isFloorWater = false;", "    var isFloorWater = false;\n    var waterMark = 0.0;"],
  ["        isFloorWater = waterMask.water > 0.5;", "        isFloorWater = waterMask.water > 0.5;\n        if (isFloorWater) { waterMark = 1.0 + clamp(waterMask.shore, 0.0, 1.0); }"],
  ["alpha * mapU.u_worldEntityOpacity);", "alpha * mapU.u_worldEntityOpacity${ext ? \" + waterMark\" : \"\"});"],
]]];

/** A creature gets its real pose at once, not its model's bare shape with the arms out (uhd/firstpose.ts). */
export const POSE_EDITS = [["client/render/npc/AsyncNpcPoseCache.ts", [
  ['import type { NpcPoseInput } from "../../game/worker/NpcPoseJob";', 'import type { NpcPoseInput } from "../../game/worker/NpcPoseJob";\nimport { FirstPose, poseNow } from "../../game/plugins/uhd2010/firstpose";'],
  ["    private readonly queued = new Map<string, Job>();", "    private readonly first = new FirstPose();\n    private readonly queued = new Map<string, Job>();"],
  ["        // Until the pose is built: this sequence's last pose,", `        const known = [this.previous.get(fallbackIdentity), this.recentlyShown(pose, actorIdentity)].some((one) =>
            one && !one.includes(":base") && (this.loader.getCachedGeometry(one) || this.gpuResident?.(one)));
        const made = known ? undefined : poseNow(this.first, this.loader, pose.request, key);
        if (made) {
            const actor = actorIdentity === undefined ? undefined : this.actorRequests.get(actorIdentity);
            if (actor) { actor.waitingSince = performance.now(); actor.lastPublishedOrder = ++this.requestOrder; }
            this.requestedAt.set(made, performance.now());
            this.remember(fallbackIdentity, key);
            this.rememberShown(pose, actorIdentity, key);
            return made;
        }
        // Until the pose is built: this sequence's last pose,`],
]]];

/** The game lights its skies from one side, which would leave ours dark on the other. Ours keeps the colours it was painted in. */
export const SKY_EDITS = [["client/render/SkyboxGeometry.ts", [[
  "    return data && buildSkyboxGeometry(data.light(textureLoader, 64, 768, -50, -10, -50));",
  `    const own = [${[SKY, NIGHT, ECLIPSE, ...EVENT_SKIES]}].includes(modelId);\n    return data && buildSkyboxGeometry(data.light(textureLoader, own ? 128 : 64, own ? 1e6 : 768, -50, -10, -50));`,
]]], ["client/render/webgpu/WebGPUSkybox.ts", [
  // While UHD's evening is on, HD shows home's sky, and that of the Fallen throne, in the colours they were painted in.
  ['import type { Camera } from "../../game/Camera";', 'import type { Camera } from "../../game/Camera";\nimport { golden } from "../../game/plugins/uhd2010/golden";'],
  ["entries: [{ binding: 0, visibility: GPU_SHADER_STAGE.VERTEX, buffer", "entries: [{ binding: 0, visibility: GPU_SHADER_STAGE.VERTEX | GPU_SHADER_STAGE.FRAGMENT, buffer"],
  ["        this.uniforms[18] = camera.getPosZ();", `        this.uniforms[18] = camera.getPosZ();\n        this.uniforms[19] = golden.on ? { ${SKY}: 1, ${NIGHT}: 2, ${ECLIPSE}: 2, ${EVENT_SKIES.map((id) => `${id}: 2`).join(", ")} }[this.modelId as number] ?? 0 : 0;`],
  ["    @location(0) color: vec4<f32>,\n};\n@vertex", "    @location(0) color: vec4<f32>,\n    @location(1) way: vec3<f32>,\n};\n@vertex"],
  ["    out.color = color;\n", "    out.color = color;\n    out.way = position;\n"],
  ["@fragment\nfn fs_hdrSkybox", `${SMOOTH_SKY}@fragment\nfn fs_hdrSkybox`],
  ["    return vec4<f32>(pow(max(input.color.rgb, vec3<f32>(0.0)), vec3<f32>(2.2)), input.color.a);",
    "    if (skybox.cameraPosition.w > 0.5) {\n        let painted = select(homeSky(normalize(input.way)), max(input.color.rgb, vec3<f32>(0.0)), skybox.cameraPosition.w > 1.5);\n        let y = min(pow(painted, vec3<f32>(2.2)), vec3<f32>(0.93));\n        let a = 2.51 - 2.43 * y;\n        let b = 0.03 - 0.59 * y;\n        return vec4<f32>((sqrt(b * b + 0.56 * a * y) - b) / (2.0 * a), input.color.a);\n    }\n    return vec4<f32>(pow(max(input.color.rgb, vec3<f32>(0.0)), vec3<f32>(2.2)), input.color.a);"],
]]];

/** The server's side of the Slayer shop (skills/shop.mjs has the screen's): what it charges is what it shows, and blocking only takes points. */
export const SHOP_EDITS = [["server/plugins/skills/slayer/Rewards.Slayer.js", [
  ['  if (!spend(player, cost, "extend everything")) return;',
    '  // The screen takes 5% off when more than one is left, and never shows less than 2.\n  const price = cost > 0 && locked.length > 1 ? Math.max(2, Math.floor(cost * 95 / 100)) : cost;\n  if (!spend(player, price, "extend everything")) return;'],
  ["    && slotOpen(player, candidate) && State.varbit(player, blockVarbit(master, candidate)) === 0);",
    "    && State.varbit(player, blockVarbit(master, candidate)) === 0);"],
  // The Buy tab only listened to clicks on its first six items.
  ["sender.sendInterfaceFlagsRange(BUY_ITEMS, 0, 5, ", "sender.sendInterfaceFlagsRange(BUY_ITEMS, 0, core.CacheDefinitions.getEnumValues(BUY_ITEMS_ENUM).size - 1, "],
]]];

/** Tumeken's shadow multiplies what its wearer's gear gives. A perk on it counts once all the same (upgrade/server). */
export const SHADOW_EDITS = [["server/plugins/items/TumekensShadow.plugin.js", [
  ["  bonuses[MAGIC_ATTACK] *= multiplier;\n", "  const perks = { player, bonuses: null };\n  api.emitCustomEvent(\"upgrade2010:perks-worn\", perks);\n  const once = (at) => perks.bonuses?.[at] ?? 0;\n  bonuses[MAGIC_ATTACK] = (bonuses[MAGIC_ATTACK] - once(MAGIC_ATTACK)) * multiplier + once(MAGIC_ATTACK);\n"],
  ["bonuses[MAGIC_DAMAGE] * multiplier);", "(bonuses[MAGIC_DAMAGE] - once(MAGIC_DAMAGE)) * multiplier + once(MAGIC_DAMAGE));"],
]]];

/** At no health left, the bar's round end was still drawn in green. */
const ENDED = ["                    fill += pad;\n", "                    fill += fill > 0 ? pad : 0;\n"];
export const BAR_EDITS = ["client/render/webgpu/overlays/HealthBarLayer.ts", "client/ui/devoverlay/HealthBarOverlay.ts"].map((file) => [file, [ENDED]]);

// A PC that stalls while it logs in, as it may when HD gets ready, can miss the first list of who stands around. From then
// on the client waits for a whole list, but the server only ever sent what changed: nobody was there any more. Now it asks.
export const LOST_EDITS = [
  ["client/game/sync/NpcUpdateDecoder.ts", [
    ["    private npcIndices: number[] = [];\n", "    private npcIndices: number[] = [];\n    /** Whether our list isn't the server's any more. */\n    lost = false;\n"],
    ["        if (count !== this.npcIndices.length) {\n", "        this.lost = count !== this.npcIndices.length;\n        if (this.lost) {\n"],
  ]],
  ["client/game/OsrsClient.ts", [
    ['} from "../network/ServerConnection";\nimport type { WorldEntityInfoPayload }', '} from "../network/ServerConnection";\nimport { sendChat as sayToServer } from "../network/ServerConnection";\nimport type { WorldEntityInfoPayload }'],
    ["    private npcUpdateDecoder: NpcUpdateDecoder = new NpcUpdateDecoder();\n", "    private npcUpdateDecoder: NpcUpdateDecoder = new NpcUpdateDecoder();\n    private askedForNpcs = -Infinity;\n"],
    ["        this.npcEcs.removeForNpcInfo(decoded, npcId => this.despawnNpcBinary(npcId));\n", "        if (this.npcUpdateDecoder.lost && performance.now() - this.askedForNpcs > 3000) {\n            this.askedForNpcs = performance.now();\n            sayToServer(\"::whoisthere\");\n        }\n        this.npcEcs.removeForNpcInfo(decoded, npcId => this.despawnNpcBinary(npcId));\n"],
  ]],
  ["server/src/main/typescript/elvarg/net/PlayerSession.ts", [[
    "  private recordNetworkPerf(bytes: number,", "  /** The next list of who stands around is a whole one again. */\n  public wholeNpcList(): void {\n    this.npcSyncState = createNpcSyncState();\n  }\n\n  private recordNetworkPerf(bytes: number,",
  ]]],
];

// HD comes from a list of add-ons on somebody else's site, which can be gone, as it was on 2 January 2027. The two that
// our look needs therefore come with the game too (addons/), for when neither the site nor an earlier visit has them.
export const ADDON_EDITS = [["client/runelite/client/plugins/hubRelease.ts", [[
  "        if (!saved) throw error;\n",
  "        if (!saved) {\n            const ours = window.location.origin + \"/addons\";\n            return openRelease(await (await download(ours + \"/catalogue.json\", 12000)).json(), ours, true);\n        }\n",
]]]];

/** Our login and loading screens, and the world's name wherever the game page says it. */
function addTitle(tsps, name) {
  for (const file of ["login.jpg", "islands.jpg", "ring.jpg", "square.jpg", "logo.png", "text.woff2"]) copy(`title/art/${file}`, join(tsps, "client/public/title", file));
  copy("title/Title2010.ts", join(tsps, "client/game/login/title2010/Title2010.ts"));
  const words = readFileSync(join(here, "title/loading.js"), "utf8").replace(/const NAME = ".*";/, () => `const NAME = ${JSON.stringify(name)};`);
  writeFileSync(join(tsps, "client/public/loading.js"), words);

  for (const [file, edits] of TITLE_EDITS) edit(tsps, file, "our login screen", edits);

  // The world's name on the page itself, and in the list of worlds.
  const page = join(tsps, "client/public/index.html");
  const html = readFileSync(page, "utf8");
  writeFileSync(page, html.replace(/<title>[^<]*<\/title>/, () => `<title>${name}</title>`)
    .replace(/(<meta name="apple-mobile-web-app-title" content=")[^"]*/, (_, start) => start + name)
    .replace(/(<meta\s+name="description"\s+content=")[^"]*/, (_, start) => start + name));
  const list = join(tsps, "client/public/servers.json");
  if (existsSync(list)) {
    const servers = JSON.parse(readFileSync(list, "utf8"));
    for (const server of servers) if (/^(localhost|127\.0\.0\.1):/.test(server.address)) server.name = name;
    writeFileSync(list, JSON.stringify(servers, null, 4) + "\n");
  }
  // And what the login screen calls this computer's own world until that list is read.
  for (const [file, before] of [["client/config/clientEnv.ts", "read(process.env.REACT_APP_DEFAULT_SERVER_NAME) ?? "], ["client/game/login/renderer/constants.ts", "        name: "]]) {
    const at = join(tsps, file);
    const code = readFileSync(at, "utf8");
    const start = code.indexOf(before + '"');
    if (start < 0) throw new Error(`${file} has changed: our world's name does not fit in it.`);
    const from = start + before.length;
    writeFileSync(at, code.slice(0, from) + JSON.stringify(name) + code.slice(code.indexOf('"', from + 1) + 1));
  }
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
  for (const script of SCRIPTS) {
    const html = readFileSync(page, "utf8");
    if (html.includes(`/${script}"`)) continue;
    if (!html.includes("</head>")) throw new Error("The game page has changed: no </head> to add the look to.");
    writeFileSync(page, html.replace("</head>", `  <script src="%PUBLIC_URL%/${script}"></script>\n  </head>`));
  }
  for (const [file, edits] of KEEP_EDITS) edit(tsps, file, "keeping the game's files in small pieces", edits);
  for (const [file, edits] of LOOK_EDITS) edit(tsps, file, "keeping HD off without WebGPU", edits);
  done.push("look");

  addTitle(tsps, merged.name);
  done.push(`the login and loading screens of ${merged.name}`);

  copy("frame/Frame2010.plugin.js", join(tsps, "server/plugins/imported/Frame2010.plugin.js"));
  copy("frame/pictures.ts", join(tsps, "client/game/plugins/frame2010/pictures.ts"));
  addClientPlugin(tsps, "Frame2010Plugin", "frame", "the 2010 frame");
  done.push("2010 frame");

  addSkills(tsps);
  copy("skills/Skills2010.plugin.js", join(tsps, "server/plugins/imported/Skills2010.plugin.js"));
  addClientPlugin(tsps, "Skills2010Plugin", "skills", "the 2010 skills panel");
  done.push("Summoning and Dungeoneering");

  for (const [file, edits] of SHOP_EDITS) edit(tsps, file, "the Slayer shop's prices and block slots", edits);
  done.push("the Slayer shop");

  for (const [file, edits] of EFFECT_EDITS) edit(tsps, file, "effects on monsters", edits);
  done.push("effects on monsters");

  for (const [file, edits] of PAGE_EDITS) edit(tsps, file, "the world's address", edits);
  for (const [file, edits] of SUN_EDITS) edit(tsps, file, "sunlight at home", edits);
  for (const [file, edits] of ADDON_EDITS) edit(tsps, file, "HD from this PC", edits);
  cpSync(join(here, "addons"), join(tsps, "client/public/addons"), { recursive: true });
  for (const [file, edits] of BAR_EDITS) edit(tsps, file, "empty health bars", edits);
  for (const [file, edits] of SHADOW_EDITS) edit(tsps, file, "perks on Tumeken's shadow", edits);
  for (const [file, edits] of LOST_EDITS) edit(tsps, file, "asking again who stands around", edits);
  for (const part of ["settings", "shadows", "sharpness", "textures", "golden", "mirror", "rays", "grass", "evening", "firstpose"]) copy(`uhd/${part}.ts`, join(tsps, `client/game/plugins/uhd2010/${part}.ts`));
  copy("uhd/textures/list.ts", join(tsps, "client/game/plugins/uhd2010/textures/list.ts"));
  cpSync(join(here, "uhd/textures"), join(tsps, "client/public/uhd"), { recursive: true, filter: (file) => !/\.(py|ts)$/.test(file) });
  for (const [file, edits] of SMOOTH_EDITS) edit(tsps, file, "smooth shadows", edits);
  for (const [file, edits] of POSE_EDITS) edit(tsps, file, "creatures' first poses", edits);
  addClientPlugin(tsps, "Uhd16x2010Plugin", "uhd", "the UHD x16 switch");
  addClientPlugin(tsps, "Uhd2010Plugin", "uhd", "the UHD switch");
  copy("ground/ground.ts", join(tsps, "client/rs/ground.ts"));
  writeFileSync(join(tsps, "client/rs/ground-list.ts"), forClient());
  for (const [file, edits] of GROUND_EDITS) edit(tsps, file, "ground with pictures", edits);
  for (const [file, edits] of SKY_EDITS) edit(tsps, file, "the sky at home", edits);
  for (const [file, edits] of SURFACE_EDITS) edit(tsps, file, "home's stone and wood in HD", edits);
  addClientPlugin(tsps, "Home2010Plugin", "home", "the view at home");
  installPlugin(tsps);
  done.push("the dungeons of Daemonheim");

  for (const [folder, from] of [["teleports", "teleports/server"], ["home", "home/server"], ["summoning", "summoning/server"], ["modes", "modes/server"], ["prestige", "prestige/server"], ["title", "title/server"], ["raids", "raids/server"], ["upgrade", "upgrade/server"], ["stores", "stores/server"], ["relics", "relics/server"], ["completionist", "completionist/server"], ["icons", "icons/server"], ["worldboss", "worldboss/server"], ["website", "website/server"], ["guide", "guide/server"], ["contracts", "contracts/server"], ["staff", "staff/server"], ["oath", "oath/server"], ["events", "events/server"], ["vein", "vein/server"], ["oak", "oak/server"], ["ashen", "ashen/server"]]) {
    mkdirSync(join(tsps, "server/plugins/imported", folder), { recursive: true });
    cpSync(join(here, from), join(tsps, "server/plugins/imported", folder), { recursive: true });
  }
  cpSync(join(here, "icons/art"), join(tsps, "client/public/icons"), { recursive: true });
  mkdirSync(join(tsps, "server/data/sprites"), { recursive: true });
  for (const pictures of ["windows/sprites", "title/sprites"]) cpSync(join(here, pictures), join(tsps, "server/data/sprites"), { recursive: true });
  const data = join(tsps, "server/data");
  for (const [file, bytes] of [
    ...Object.values(STAFF_MODELS).map((file) => [`models/${file}`, MODELS[basename(file, ".dat")]]),
    ...Object.values(SEAL_MODELS).map((file) => [`models/${file}`, SEAL]),
    ...Object.values(UPGRADE_MODELS).map((file, i) => [`models/${file}`, [TOKEN, SHARD][i]]),
    ...RUNE_MODELS.map(({ file, bytes }) => [`models/${file}`, bytes]),
    ...SHOTS.map(({ row, bytes }) => [`assets/${row.file}/spotanim.dat`, bytes]),
  ]) {
    mkdirSync(dirname(join(data, file)), { recursive: true });
    writeFileSync(join(data, file), bytes);
  }
  const shots = join(data, "definitions/custom-definitions.json");
  writeFileSync(shots, addShots(readFileSync(shots, "utf8")));
  const items = join(data, "definitions/custom-items.json");
  writeFileSync(items, addItems(readFileSync(items, "utf8")));
  for (const [file, edits] of CONTRACT_EDITS) edit(tsps, file, "Slayer contracts", edits);
  for (const [file, edits] of RAID_EDITS) edit(tsps, file, "raids for one", edits);
  for (const [file, edits] of ROOM_EDITS) edit(tsps, file, "dungeon rooms that wait for the screen", edits);
  copy("upgrade/levels.ts", join(tsps, "client/game/plugins/upgrade2010/levels.ts"));
  copy("upgrade/centred.ts", join(tsps, "client/game/plugins/upgrade2010/centred.ts"));
  copy("upgrade/wheel.ts", join(tsps, "client/game/plugins/upgrade2010/wheel.ts"));
  addClientPlugin(tsps, "Upgrade2010Plugin", "upgrade", "the levels of upgraded items");
  for (const part of ["casket", "titles"]) copy(`worldboss/${part}.ts`, join(tsps, `client/game/plugins/worldboss2010/${part}.ts`));
  addClientPlugin(tsps, "WorldBoss2010Plugin", "worldboss", "caskets and titles");
  for (const [file, edits] of NAME_EDITS) edit(tsps, file, "names over players' heads, and titles", edits);
  copy("names/names.ts", join(tsps, "client/game/plugins/names2010/names.ts"));
  for (const [file, edits] of UPGRADE_EDITS) edit(tsps, file, "upgrading", edits);
  for (const [file, edits] of STORE_EDITS) edit(tsps, file, "the player stores", edits);
  for (const [file, edits] of RELIC_EDITS) edit(tsps, file, "relics and achievements", edits);
  for (const [file, edits] of ICON_EDITS) edit(tsps, file, "the icons before names", edits);
  copy("icons/crisp.ts", join(tsps, "client/game/plugins/icons2010/crisp.ts"));
  for (const [file, edits] of COMPLETIONIST_EDITS) edit(tsps, file, "a player's shadow", edits);
  for (const [file, edits] of STAFF_EDITS) edit(tsps, file, "what the staff may do", edits);
  done.push("home, its teleports, Summoning, the game modes, prestige, upgrading, the player stores, achievements, relics and chat icons");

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

/** Makes the worn longsword from the game's files (prestige/sword.mjs). */
export function installSword(tsps) {
  const store = new Store(join(tsps, "server/caches", readFileSync(join(tsps, "server/target.txt"), "utf8").trim()));
  const file = join(tsps, "server/data/models", Object.values(SWORD_MODELS)[0]);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, holdSword([...store.files(7, WORN).values()][0]));
  store.close();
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
    installSword(tsps);
    console.log("Making the website.");
    buildPages(tsps);
    console.log("Done.");
  } catch (error) {
    console.error(error.message);
    process.exit(1);
  }
}
