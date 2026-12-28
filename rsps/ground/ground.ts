import { adjustOverlayLight, adjustUnderlayLight, rgbToHsl } from "./util/ColorUtil";
import type { SceneTileModel } from "./scene/SceneTileModel";
import { OVER, UNDER } from "./ground-list";

/** How one kind of ground is drawn: rsps/ground/grounds.mjs. */
export type Ground = { across: number; textures: number[]; mixed?: number[] };

/** The colour of a tile of ours, for what HD lets grow on it. */
export const groundColour = new WeakMap<SceneTileModel, number>();

type Vertex = SceneTileModel["faces"][number]["vertices"][number];
/** What the corners of ground with mixed colours look like, with a picture and without: [picture, light, colour]. */
const mixtures = new WeakMap<SceneTileModel, Map<Vertex, [number, number, number]>>();

/** A number from 0 to 1 for every place, that changes slowly from one to the next. */
function slowly(x: number, y: number, size: number, seed: number): number {
    const at = (a: number, b: number): number => {
        let n = Math.imul(a, 374761393) + Math.imul(b, 668265263) + Math.imul(seed, 1274126177);
        n = Math.imul(n ^ (n >>> 13), 1103515245);
        return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
    };
    const left = Math.floor(x / size), low = Math.floor(y / size), soft = (t: number): number => t * t * (3 - 2 * t);
    const u = soft(x / size - left), v = soft(y / size - low);
    return (at(left, low) * (1 - u) + at(left + 1, low) * u) * (1 - v) + (at(left, low + 1) * (1 - u) + at(left + 1, low + 1) * u) * v;
}

/** The mixture at a corner of a tile of the world: mostly the first colour, with wide patches of the others, the last one fainter. */
export function mixedAt([most, second, third]: number[], x: number, y: number): number {
    const share = (seed: number): number => Math.min(1, Math.max(0, (slowly(x, y, 13, seed) * 0.75 + slowly(x, y, 5, seed + 9) * 0.25 - 0.5) * 2.6));
    const two = share(1), three = share(2) * (1 - two) * 0.8;
    return [16, 8, 0].reduce((all, by) => {
        const part = (rgb: number): number => (rgb >> by) & 255;
        return all | (Math.round(part(most) * (1 - two - three) + part(second) * two + part(third) * three) << by);
    }, 0);
}

/** Before a tile is drawn: HD colours mixed ground as it does the rest of the game's, and without HD it has its picture. */
export function mixGround(tile: SceneTileModel | undefined, hd: boolean): void {
    const corners = tile && mixtures.get(tile);
    if (corners) for (const [vertex, [picture, light, colour]] of corners) {
        vertex.textureId = hd ? -1 : picture;
        vertex.hsl = hd ? colour : light;
    }
}

/**
 * Ground of our own has a picture on every tile, which the game only knows for floors that lie on others. A big picture
 * goes over several tiles, so each gets the part of it that is at its place.
 */
export function dressGround(tile: SceneTileModel, x: number, y: number, [west, south]: readonly number[] = [0, 0]): void {
    const over = OVER.get(tile.overlayId - 1), under = UNDER.get(tile.underlayId - 1);
    if (!over && !under) return;
    groundColour.set(tile, tile.faces.some((face) => !face.isOverlay) ? tile.underlayRgb : tile.overlayRgb);
    const light = (u: number, v: number): number => (tile.lightSw * (1 - u) + tile.lightSe * u) * (1 - v) + (tile.lightNw * (1 - u) + tile.lightNe * u) * v;
    for (const face of tile.faces) {
        const ground = face.isOverlay ? over : under;
        if (!ground) continue;
        const { across, textures, mixed } = ground;
        // Pictures are read from their top, and tiles are counted from the south.
        const part = textures[(across - 1 - (y % across)) * across + (x % across)];
        for (const vertex of face.vertices) {
            vertex.textureId = part;
            vertex.hsl = adjustOverlayLight(-1, Math.round(light(vertex.u, vertex.v)));
            if (!mixed) continue;
            if (!mixtures.has(tile)) mixtures.set(tile, new Map());
            const colour = rgbToHsl(mixedAt(mixed, west + x + vertex.u, south + y + vertex.v));
            mixtures.get(tile)!.set(vertex, [part, vertex.hsl, adjustUnderlayLight(colour, Math.round(light(vertex.u, vertex.v)))]);
        }
    }
}
