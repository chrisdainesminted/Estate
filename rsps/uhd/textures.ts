import type { Entry } from "./textures/list";

/**
 * Better pictures for the ground, walls, roofs, wood and trees, in place of HD's own. HD can hold a second set of
 * pictures of another size, which it has no use for itself: ours go there, and HD's list of materials points to them.
 * A picture of HD's is known by its print (uhd/textures/paint.py makes the same one), so a later version of HD
 * keeps its own picture wherever it has a new one.
 */
const SIZE = 512;
/** Where the materials' list keeps things: a row of settings, a row of pictures, a row of heights. */
const COLOUR = 0, BUMPS = 2, ACROSS = 2, DOWN = 3;

/** HD's list: `world` lays a picture over the ground as one piece; `CUT` leaves out what is clear, as around the rim of a tree. */
const WORLD = 2, CUT = 524288;

/** A number in the list that HD has no use for: material 0 is "nothing". */
const SIGN = 1;

/** Tells one picture from another: its length and a small sum over it. */
export function printOf(url: string): string {
    let sum = 2166136261;
    for (let i = 0; i < url.length; i += 97) sum = Math.imul(sum ^ url.charCodeAt(i), 16777619) >>> 0;
    return `${url.length}-${sum.toString(16).padStart(8, "0")}`;
}

/** Which picture goes in the place of which: uhd/textures/list.ts. */
type List = { game: Record<string, Entry>; prints: Record<string, Entry> };

/** The parts of HD's materials this works with. */
export interface Materials {
    device: GPUDevice;
    textures: GPUTexture;
    detailTextures: GPUTexture;
    lookup: GPUTexture;
    lookupData: Float32Array;
    dirty: boolean;
    mapping: string;
    disposed: boolean;
    update(...settings: unknown[]): void;
    uploadMips(to: GPUTexture, file: string, image: CanvasImageSource, layer: number): boolean;
}
interface Hd { materials: Materials; updateBindings(): boolean; layoutEntries: GPUBindGroupLayoutEntry[]; bindGroupEntries: GPUBindGroupEntry[]; materialTextureBinding: GPUBindGroupEntry }

type Place = { colour: number; bumps: number; entry: Entry };

/**
 * Points every material that shows one of the pictures in `places` to ours. The list has a row of settings, a row of
 * pictures and a row of heights. Its first 1024 materials are the game's own pictures; later ones may borrow one of those.
 */
export function point(lookup: Float32Array, places: ReadonlyMap<number, Place>, games: ReadonlyMap<number, Place>): number {
    const wide = lookup.length / 12;
    let found = 0;
    for (let slot = 1; slot < wide; slot++) {
        const row = (wide + slot) * 4, shown = lookup[row + COLOUR], flags = lookup[row + 1];
        const ours = games.get(slot < 1024 ? slot : shown === 0 ? (flags >> 8) & 1023 : -1) ?? places.get(shown);
        if (!ours) continue;
        found++;
        const { entry, colour, bumps } = ours;
        lookup[row + COLOUR] = -colour;
        lookup[row + BUMPS] = -bumps;
        if (!lookup[row + 3]) lookup[row + 3] = 1;
        if (shown === 0 && entry.picture.endsWith("-edge")) lookup[row + 1] = flags | CUT;
        if (entry.world) lookup[row + 1] = flags | WORLD;
        // HD's own heights lie under the right spots only where the picture is HD's, made sharper.
        if (!entry.picture.startsWith("fine-")) lookup[(wide * 2 + slot) * 4] = 0;
        if (entry.tiles !== 1) for (const side of [ACROSS, DOWN]) lookup[slot * 4 + side] = (lookup[slot * 4 + side] || 1) * entry.tiles;
    }
    return found;
}

export const textures = { on: false };
const seen = new WeakSet<object>();

/** Gives this HD our pictures for as long as UHD is on. Asking again does nothing. */
export function betterTextures(hd: any, numbers: ReadonlyMap<number, number>, list: List): void {
    if (!hd || seen.has(hd)) return;
    seen.add(hd);
    const its = hd.materials as Materials | undefined;
    if (typeof hd.updateBindings !== "function" || !its?.detailTextures || !(its.lookupData instanceof Float32Array) || typeof its.uploadMips !== "function" || typeof its.update !== "function") {
        console.warn("[uhd] This version of 117 HD is new to us: it keeps its own textures.");
        return;
    }
    // The one list of pictures that is not HD's own.
    const second = (hd as Hd).layoutEntries?.find(({ binding, texture }) => texture?.viewDimension === "2d-array" && binding !== hd.materialTextureBinding?.binding)?.binding;
    const place = (hd as Hd).bindGroupEntries?.find(({ binding }) => binding === second);
    if (place) replace(hd as Hd, its, place, numbers, list);
}

function replace(hd: Hd, its: Materials, place: GPUBindGroupEntry, numbers: ReadonlyMap<number, number>, list: List): void {
    const { game, prints } = list;
    const update = its.update.bind(its), upload = its.uploadMips.bind(its), updateBindings = hd.updateBindings.bind(hd);
    const names = [...new Set([...Object.values(game), ...Object.values(prints)].map(({ picture }) => picture))];
    /** What is shown in place of HD's pictures and of the game's, by their place in the list, once ours is in. */
    const places = new Map<number, Place>(), games = new Map<number, Place>();
    const files = new Map<number, Entry>();
    const loaded = new Map<string, Promise<boolean>>();
    const empty = its.detailTextures;
    let ours: GPUTexture | undefined, was = false, changed = false, rebind = false;

    its.uploadMips = (to, file, image, layer) => {
        const entry = to !== empty && !files.has(layer) ? prints[printOf(file)] : undefined;
        if (entry) { files.set(layer, entry); if (ours) void show(places, layer, entry); }
        return upload(to, file, image, layer);
    };

    // They go to the graphics card one at a time, with a breath in between, so that the game runs on.
    let queue: Promise<unknown> = Promise.resolve();
    const load = (name: string): Promise<boolean> => {
        const to = ours!, at = names.indexOf(name) * 2 + 1;
        const images = ["", "-bumps"].map(async (part) => createImageBitmap(await (await fetch(`uhd/${name}${part}.webp`)).blob()));
        const task = Promise.all([queue, ...images]).then(async ([, ...ready]) => {
            for (const [i, image] of (ready as ImageBitmap[]).entries()) {
                const layer = at + i;
                if (ours !== to || its.disposed) return false;
                if (!upload(to, name, image, layer)) return false;
                image.close();
                await new Promise((done) => setTimeout(done, 8));
            }
            return true;
        }).catch((error) => { console.warn("[uhd] A texture could not be loaded.", error); return false; });
        queue = task;
        return task;
    };
    const show = async (shown: Map<number, Place>, key: number, entry: Entry): Promise<void> => {
        const to = ours, at = names.indexOf(entry.picture) * 2 + 1;
        if (!loaded.has(entry.picture)) loaded.set(entry.picture, load(entry.picture));
        if (!(await loaded.get(entry.picture)) || ours !== to) return;
        shown.set(key, { colour: at, bumps: at + 1, entry });
        changed = true;
    };

    const start = () => {
        ours = its.device.createTexture({ label: "uhd textures", size: [SIZE, SIZE, names.length * 2 + 1], format: "rgba8unorm", mipLevelCount: Math.log2(SIZE) + 1, usage: empty.usage });
        its.detailTextures = ours;
        rebind = true;
        for (const [number, entry] of Object.entries(game)) { const slot = numbers.get(+number); if (slot) void show(games, slot, entry); }
        for (const [layer, entry] of files) void show(places, layer, entry);
    };
    const stop = () => {
        const old = ours;
        ours = undefined;
        its.detailTextures = empty;
        places.clear();
        games.clear();
        loaded.clear();
        rebind = changed = true;
        // The frame that is being drawn may still use it.
        setTimeout(() => old?.destroy(), 1000);
    };

    hd.updateBindings = () => {
        if (textures.on !== was) { was = textures.on; if (was) start(); else stop(); }
        const news = updateBindings();
        if (!rebind) return news;
        rebind = false;
        place.resource = its.detailTextures.createView({ dimension: "2d-array" });
        return true;
    };

    its.update = (...settings) => {
        if (changed) { its.dirty = true; changed = false; }
        update(...settings);
        // HD writes its list anew every so often. As long as ours is still in it, there is nothing to do.
        if ((!places.size && !games.size) || its.lookupData[SIGN] === 1) return;
        point(its.lookupData, places, games);
        its.lookupData[SIGN] = 1;
        const wide = its.lookupData.length / 12;
        its.device.queue.writeTexture({ texture: its.lookup }, its.lookupData as BufferSource, { bytesPerRow: wide * 16, rowsPerImage: 3 }, { width: wide, height: 3, depthOrArrayLayers: 1 });
    };
}
