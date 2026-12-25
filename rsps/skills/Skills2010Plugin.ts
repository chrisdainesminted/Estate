import { Plugin, type PluginDescriptor } from "@runelite/client/plugins/Plugin";
import { CLIENT_TOKEN, inject } from "@runelite/client/plugins/PluginInjector";
import type { OsrsClient } from "../../OsrsClient";
import type { ClientPlugin } from "../ClientPluginManager";
import { WidgetLoader } from "../../../widgets/WidgetLoader";
import { addSpriteOverride, onSpriteOverridesChanged } from "../../../widgets/gl/spriteOverrides";

/**
 * The skills panel as it was in 2010: Summoning in the last place, then Dungeoneering and the
 * total level in a ninth row. The game's own script fills in the cells, from the tables
 * skills/Skills2010.plugin.js sends.
 */

type Widget = Record<string, any>;

const PANEL = 320;
const TOTAL = 25;
const TOTAL_TEXT = 32;
/** The cell that was Sailing's. */
const SUMMONING = 24;
/** The new cell, and its place in the game's table of skills. */
const DUNGEONEERING = 34;
const DUNGEONEERING_PLACE = 25;
/** The level-up box, and an icon for each of our skills in it: layer, picture, its size. */
const LEVEL_UP = 233;
const LEVEL_UP_ICONS = [[60, -20114, 55], [61, -20115, 55]];
const CELL = -20111;

const COLUMNS = [3, 65, 127];
/** Which cell stands where, a row at a time. */
const ROWS = [
    [1, 9, 17], [2, 10, 18], [3, 11, 19], [4, 12, 20], [5, 13, 21],
    [6, 14, 22], [7, 15, 23], [8, 16, SUMMONING], [DUNGEONEERING, TOTAL],
];
const PLACES = new Map(ROWS.flatMap((row, y) => row.map((child, x) => [child, [COLUMNS[x], 5 + y * 28]] as const)));

/** What the parts of a cell become: stone, its second half, glow, icon, level, level it can reach. */
const PARTS: Widget[] = [
    { rawX: 0, rawY: 0, rawWidth: 60, rawHeight: 27, spriteId: CELL },
    { hidden: true },
    {},
    { rawX: 1, rawY: 1 },
    { rawX: 25, rawY: 2, rawWidth: 18, rawHeight: 11 },
    { rawX: 40, rawY: 14, rawWidth: 18, rawHeight: 11 },
];

/** Adds our parts to a panel as it is read from the game files. */
function extend(group: number, widgets: Map<number, Widget>): void {
    const add = (from: number, child: number, change: Widget) => {
        const stock = widgets.get((group << 16) | from);
        const uid = (group << 16) | child;
        if (!stock || widgets.has(uid)) return;
        widgets.set(uid, { ...structuredClone(stock), uid, id: uid, fileId: child, ...change });
    };
    if (group === PANEL) {
        const onLoad = [...(widgets.get((group << 16) | SUMMONING)?.onLoad ?? [])];
        onLoad[3] = DUNGEONEERING_PLACE;
        add(SUMMONING, DUNGEONEERING, { onLoad });
        for (const [child, [rawX, rawY]] of PLACES) {
            const widget = widgets.get((group << 16) | child);
            if (widget) Object.assign(widget, { rawX, rawY, rawWidth: child === TOTAL ? 122 : 60, rawHeight: 27 });
        }
        // No stone behind the total level in 2010.
        for (let child = 26; child <= 31; child++) {
            const piece = widgets.get((group << 16) | child);
            if (piece) Object.assign(piece, { hidden: true, isHidden: true });
        }
        Object.assign(widgets.get((group << 16) | TOTAL_TEXT) ?? {}, { rawX: 0, rawY: 0 });
    }
    if (group === LEVEL_UP) {
        const stock = widgets.get(LEVEL_UP << 16);
        for (const [layer, spriteId, size] of LEVEL_UP_ICONS) {
            add(6, layer, {});
            const parentUid = (group << 16) | layer;
            if (!stock || !widgets.has(parentUid)) continue;
            const uid = (group << 16) | (layer + 10);
            widgets.set(uid, {
                ...structuredClone(stock), uid, id: uid, fileId: layer + 10, parentUid, type: 5, spriteId,
                rawX: 20, rawY: 0, rawWidth: size, rawHeight: size, xPositionMode: 0, yPositionMode: 1, widthMode: 0, heightMode: 0,
            });
        }
    }
}

let hooked = false;
function hookLoader(): void {
    if (hooked) return;
    hooked = true;
    const load = WidgetLoader.prototype.loadWidgetGroup;
    WidgetLoader.prototype.loadWidgetGroup = function (groupId: number) {
        const group = load.call(this, groupId);
        if (group && (groupId === PANEL || groupId === LEVEL_UP)) extend(groupId, group.widgets);
        return group;
    };
}

export class Skills2010Plugin extends Plugin implements ClientPlugin {
    static descriptor: PluginDescriptor = {
        name: "Skills 2010",
        description: "Summoning and Dungeoneering in the skills panel.",
        tags: ["skills", "summoning", "dungeoneering"],
        configKey: "skills2010plugin",
    };

    private readonly client = inject<OsrsClient>(CLIENT_TOKEN);
    private pictures = false;

    constructor() {
        super();
        hookLoader();
    }

    protected async startUp(): Promise<void> {
        const base = (process.env.PUBLIC_URL || "").replace(/\/$/, "");
        onSpriteOverridesChanged(() => this.client.widgetManager?.invalidateAll());
        try {
            const answer = await fetch(`${base}/frame2010.json`);
            if (!answer.ok) throw new Error(`HTTP ${answer.status}`);
            for (const [id, url] of Object.entries((await answer.json()).skills as Record<string, string>)) addSpriteOverride(Number(id), url);
            this.pictures = true;
        } catch (error) {
            console.warn("[skills2010] No 2010 pictures. Run rsps/install.mjs again.", error);
        }
    }

    updateWidgetLayout(): void {
        const manager = this.client.widgetManager;
        if (!this.pictures || !manager?.getWidgetsForGroup(PANEL).length) return;
        for (const child of PLACES.keys()) {
            if (child === TOTAL) continue;
            const parts = manager.getWidgetByUid((PANEL << 16) | child)?.children as (Widget | undefined)[] | undefined;
            PARTS.forEach((change, i) => parts?.[i] && this.change(parts[i]!, change));
        }
    }

    /** The game's script sets a cell anew each time a level changes, so this runs all the time. */
    private change(widget: Widget, change: Widget): void {
        const wrong = Object.keys(change).filter((key) => widget[key] !== change[key]);
        if (!wrong.length) return;
        for (const key of wrong) widget[key] = change[key];
        this.client.widgetManager.invalidateWidget(widget as any);
    }
}
