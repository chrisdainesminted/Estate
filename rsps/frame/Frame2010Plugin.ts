import { Plugin, type PluginDescriptor } from "@runelite/client/plugins/Plugin";
import { CLIENT_TOKEN, inject } from "@runelite/client/plugins/PluginInjector";
import type { OsrsClient } from "../../OsrsClient";
import type { ClientPlugin } from "../ClientPluginManager";
import { addSpriteOverride, onSpriteOverridesChanged, removeSpriteOverride } from "../../../widgets/gl/spriteOverrides";
import { WidgetLoader } from "../../../widgets/WidgetLoader";
import { GAMEFRAME_LAYOUT_DROPDOWN } from "../../../common/ui/gameframeLayout";

/**
 * The 2010 game frame. It keeps today's "Resizable - Modern" layout with everything in it
 * working, moves the parts to where they were in 2010, and draws them with the pictures
 * that frame/art.mjs made on this PC.
 */

const MODERN = 164;
const MODERN_DROPDOWN_ROW = 3;
/** Pictures only this frame uses; the same numbers as in art.mjs. */
const PANEL = -20101;
const RINGS = -20102;
const SUMMONING_DISC = -20103;
const WOLF = -20104;

/** The orbs by the minimap. Summoning's is a copy of prayer's, a hundred numbers on. */
const ORBS = 160;
const PRAYER_ORB = 18;
const COPY = 100;
const SUMMONING_ORB = PRAYER_ORB + COPY;
const [BUTTON, POINTS, DISC, COVER, DARK, ICON] = [2, 3, 4, 5, 6, 7].map((n) => SUMMONING_ORB + n);
const SUMMONING = 24;
/** What a click on it offers; the server's side is in summoning/server/Summoning.plugin.js. */
const ORB_ACTIONS = ["Speak to familiar", "Call familiar", "See its pack", "Renew familiar", "Send familiar away"];

/** The window of the quest films (completionist/server/Film.Completionist.js): while it is up, nothing else shows. */
const FILM = 30131;
/** No frame has more parts than this. */
const MOST_PARTS = 200;

type Widget = Record<string, any>;
/** What a property should be, or how to work it out from what the game set. */
type Change = Record<string, number | boolean | ((stock: number) => number)>;

const box = (rawX: number, rawY: number, rawWidth: number, rawHeight: number): Change => ({ rawX, rawY, rawWidth, rawHeight });

/** Adds the Summoning orb to the others as they are read from the game files. It stays hidden in other frames. */
function addOrb(widgets: Map<number, Widget>): void {
    for (let from = PRAYER_ORB; from <= PRAYER_ORB + 7; from++) {
        const stock = widgets.get((ORBS << 16) | from), uid = (ORBS << 16) | (from + COPY);
        if (!stock || widgets.has(uid)) continue;
        const copy: Widget = { ...structuredClone(stock), uid, id: uid, fileId: from + COPY };
        for (const key of Object.keys(copy)) if (/^on[A-Z]/.test(key)) delete copy[key];
        if (from !== PRAYER_ORB) copy.parentUid += COPY;
        widgets.set(uid, copy);
    }
    const set = (child: number, change: Widget) => Object.assign(widgets.get((ORBS << 16) | child) ?? {}, change);
    set(SUMMONING_ORB, { hidden: true, isHidden: true });
    set(BUTTON, { hidden: false, isHidden: false, dataText: "", actions: ORB_ACTIONS, flags: 0b111110 });
    set(DISC, { spriteId: SUMMONING_DISC });
    set(ICON, { spriteId: WOLF });
}

let hooked = false;
function hookLoader(): void {
    if (hooked) return;
    hooked = true;
    const load = WidgetLoader.prototype.loadWidgetGroup;
    WidgetLoader.prototype.loadWidgetGroup = function (groupId: number) {
        const group = load.call(this, groupId);
        if (group && groupId === ORBS) addOrb(group.widgets);
        return group;
    };
}

/** Green when full, through yellow, to red when empty, as the game's own orbs do it. */
const pointsColour = (part: number) => (part >= 0.5 ? (Math.round(510 * (1 - part)) << 16) | 0xff00 : 0xff0000 | (Math.round(510 * part) << 8));

function layout(): [number, number, Change][] {
    const parts: [number, number, Change][] = [
        // Minimap corner. x counts from the right edge for the parts that hang there.
        [MODERN, 92, { rawWidth: 222 }],
        [MODERN, 30, { rawX: 10, rawY: 5 }],
        [MODERN, 32, { ...box(3, 0, 172, 164), spriteId: RINGS }],
        [MODERN, 29, { rawX: 54, rawY: 4 }],
        [MODERN, 31, { rawX: 53, rawY: 3 }],
        [MODERN, 34, box(1, 0, 21, 21)],
        [MODERN, 35, box(1, 0, 21, 21)],
        [MODERN, 33, box(0, 0, 222, 207)],
        [160, 6, box(3, 3, 34, 34)], // XP
        [160, 7, { rawX: 10, rawY: 38 }], // hitpoints
        [160, 18, { rawX: 7, rawY: 72 }], // prayer
        [160, 26, { rawX: 19, rawY: 106 }], // run
        [160, SUMMONING_ORB, { rawX: 42, rawY: 140, hidden: false, isHidden: false }],
        [160, 34, { rawX: 90, rawY: 164 }], // special attack; in 2010 it had no orb
        [160, 49, box(4, 129, 43, 43)], // world map
        [160, 54, { rawWidth: 43, rawHeight: 43 }],
        [160, 55, { rawWidth: 34, rawHeight: 34 }],
        [160, 56, { rawWidth: 34, rawHeight: 34 }],
        [160, 50, { hidden: true }], // the wiki banner came later

        // Side panel, above one row of tabs or two
        [MODERN, 96, { rawWidth: 200, rawHeight: 271, rawY: (y) => (y > 40 ? 74 : 37) }],
        [MODERN, 70, { rawWidth: 0, rawHeight: 0, spriteId: PANEL, spriteTiling: false }],

        // The two halves of the tab row, side by side or stacked in a narrow window
        [MODERN, 94, { rawWidth: 210, rawHeight: 37 }],
        [MODERN, 95, { rawWidth: 210, rawHeight: 37, rawX: (x) => (x ? 180 : 0), rawY: (y) => (y ? 37 : 0) }],
        [MODERN, 36, { rawWidth: 210, rawHeight: 37 }],
        [MODERN, 50, { rawWidth: 210, rawHeight: 37 }],
        [MODERN, 37, { rawWidth: 180, rawHeight: 37 }],
        [MODERN, 51, { rawWidth: 210, rawHeight: 37 }],
    ];
    // Stones and their icons: 33 wide today, 30 in 2010
    for (const [from, to] of [[38, 49], [52, 65]]) {
        for (let child = from; child <= to; child++) {
            parts.push([MODERN, child, { rawWidth: 30, rawHeight: 37, rawX: (x) => Math.round(x / 33) * 30 }]);
        }
    }
    // Orbs: the coloured disc, and the dark one that covers what has run out
    for (const [disc, cover, dark] of [[11, 14, 15], [22, 23, 24], [DISC, COVER, DARK], [30, 31, 32], [38, 39, 40]]) {
        parts.push([160, disc, box(27, 3, 27, 27)]);
        parts.push([160, cover, { rawX: 27, rawY: 3, rawWidth: 27 }]);
        parts.push([160, dark, { rawWidth: 27, rawHeight: 27 }]);
    }
    parts.push([160, 13, { rawWidth: 27, rawHeight: 27 }]);
    // Chatbox buttons: seven of 56, 57 apart, then a long Report
    [4, 7, 11, 15, 19, 23, 27].forEach((child, i) => parts.push([162, child, { rawX: 458 - i * 57 }]));
    parts.push([162, 31, { rawX: 4, rawWidth: 111 }]);
    return parts;
}

export class Frame2010Plugin extends Plugin implements ClientPlugin {
    static descriptor: PluginDescriptor = {
        name: "Gameframe 2010",
        description: "The game frame as it was in 2010. Type ::2010 to switch to it.",
        tags: ["gameframe"],
        configKey: "gameframe2010plugin",
    };

    private readonly client = inject<OsrsClient>(CLIENT_TOKEN);
    private readonly parts = layout();
    /** What the game had set on each part we changed, to put back. */
    private readonly changed = new Map<Widget, Record<string, { stock: any; ours: any }>>();
    /** The parts of the frame that a film hides, and whether they were hidden before it. */
    private readonly dark = new Map<Widget, boolean>();
    private images?: Record<string, string>;
    private loading?: Promise<void>;
    private shown = false;
    private stopListening?: () => void;

    constructor() {
        super();
        hookLoader();
    }

    protected async startUp(): Promise<void> {
        // The game only redraws parts that change, and a picture loading is not such a change.
        this.stopListening = onSpriteOverridesChanged(() => {
            if (this.shown) this.client.widgetManager?.invalidateAll();
        });
    }

    protected async shutDown(): Promise<void> {
        this.lightUp();
        this.stopListening?.();
        this.hide();
    }

    handleClientCommand(command: string): boolean {
        if (command.trim().toLowerCase() !== "2010") return false;
        this.client.handleWidgetAction({
            widget: this.client.widgetManager.getWidgetByUid(GAMEFRAME_LAYOUT_DROPDOWN),
            option: "Select",
            source: "primary",
            slot: MODERN_DROPDOWN_ROW,
        });
        return true;
    }

    updateWidgetLayout(): void {
        const manager = this.client.widgetManager;
        this.film();
        if (!this.isEnabled() || manager?.rootInterface !== MODERN) return this.hide();
        // Today's frame stays until the pictures are in.
        if (!this.images) {
            this.loading ??= this.load();
            return;
        }
        if (!this.shown) {
            this.shown = true;
            for (const [id, url] of Object.entries(this.images)) addSpriteOverride(Number(id), url);
        }
        for (const [group, child, change] of this.parts) {
            this.change(manager.getWidgetByUid((group << 16) | child), change);
        }
        this.fillOrb();
        // The thick stone border around the side panel; ours is part of its picture.
        for (const edge of (manager.getWidgetByUid((MODERN << 16) | 96) as Widget | undefined)?.children ?? []) {
            if (edge?.spriteId >= 820 && edge.spriteId <= 827) this.change(edge, { hidden: true });
        }
    }

    /** Hides the whole frame, whichever it is, but for the place that a film's window is in. */
    private film(): void {
        const manager = this.client.widgetManager, slot = [...(manager?.interfaceParents ?? [])].find(([, parent]) => parent.group === FILM)?.[0];
        if (slot === undefined) return this.lightUp();
        const root = slot >>> 16, keep = new Set<number>(), part = (uid: number) => manager.getWidgetByUid(uid) as Widget | undefined;
        for (let uid = slot; uid !== -1 && !keep.has(uid); uid = part(uid)?.parentUid ?? -1) keep.add(uid);
        for (let child = 0; child < MOST_PARTS; child++) {
            const widget = part((root << 16) | child);
            if (!widget || keep.has(widget.uid) || !(keep.has(widget.parentUid) || widget.parentUid === -1) || widget.parentUid === slot) continue;
            if (!this.dark.has(widget)) this.dark.set(widget, Boolean(widget.hidden));
            this.set(widget, { hidden: true });
        }
    }

    private lightUp(): void {
        for (const [widget, hidden] of this.dark) this.set(widget, { hidden });
        this.dark.clear();
    }

    /** The Summoning points left, and as much of the disc in the dark as is gone. */
    private fillOrb(): void {
        const part = (child: number) => this.client.widgetManager.getWidgetByUid((ORBS << 16) | child) as Widget | undefined;
        const skill = (this.client as any).skillsMap?.get(SUMMONING);
        const left = skill?.currentLevel ?? 1, share = Math.min(1, left / Math.max(1, skill?.baseLevel ?? 1));
        const colour = pointsColour(share);
        this.set(part(POINTS), { text: String(left), textColor: colour, color: colour });
        this.set(part(COVER), { rawHeight: Math.round(27 * (1 - share)) });
    }

    private set(widget: Widget | undefined, values: Widget): void {
        if (!widget || Object.keys(values).every((key) => widget[key] === values[key])) return;
        this.client.widgetManager.invalidateWidget(Object.assign(widget, values) as any);
    }

    private async load(): Promise<void> {
        const base = (process.env.PUBLIC_URL || "").replace(/\/$/, "");
        try {
            const answer = await fetch(`${base}/frame2010.json`);
            if (!answer.ok) throw new Error(`HTTP ${answer.status}`);
            this.images = (await answer.json()).images;
            const root = this.client.widgetManager?.getWidgetByUid(MODERN << 16);
            if (root) this.client.widgetManager.invalidateWidget(root);
        } catch (error) {
            console.warn("[frame2010] No 2010 pictures. Run rsps/install.mjs again.", error);
        }
    }

    private change(widget: Widget | undefined, change: Change): void {
        if (!widget) return;
        const known = this.changed.get(widget) ?? {};
        let moved = false;
        for (const [key, wanted] of Object.entries(change)) {
            // Still as we left it. Anything else is the game's own new value.
            if (known[key] && widget[key] === known[key].ours) continue;
            const stock = widget[key];
            const ours = typeof wanted === "function" ? wanted(stock) : wanted;
            known[key] = { stock, ours };
            if (ours === stock) continue;
            widget[key] = ours;
            moved = true;
        }
        this.changed.set(widget, known);
        if (moved) this.client.widgetManager.invalidateWidget(widget as any);
    }

    private hide(): void {
        if (!this.shown) return;
        this.shown = false;
        for (const id of Object.keys(this.images ?? {})) removeSpriteOverride(Number(id));
        for (const [widget, known] of this.changed) {
            for (const [key, { stock, ours }] of Object.entries(known)) if (widget[key] === ours) widget[key] = stock;
            this.client.widgetManager?.invalidateWidget(widget as any);
        }
        this.changed.clear();
        this.client.widgetManager?.invalidateAll();
    }
}
