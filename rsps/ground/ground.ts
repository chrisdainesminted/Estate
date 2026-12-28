import { adjustOverlayLight, adjustUnderlayLight, HSL_RGB_MAP, rgbToHsl } from "./util/ColorUtil";
import type { SceneTileModel } from "./scene/SceneTileModel";
import { OVER, UNDER } from "./ground-list";

/** How one kind of ground is drawn: rsps/ground/grounds.mjs. */
export type Ground = { across: number; textures: number[]; mixed?: number[] };

/** The colour of a tile of ours, for what HD lets grow on it. */
export const groundColour = new WeakMap<SceneTileModel, number>();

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

/**
 * Ground of our own has a picture on every tile, which the game only knows for floors that lie on others. A big picture
 * goes over several tiles, so each gets the part of it that is at its place. Ground with mixed colours has no picture: it is
 * coloured as the rest of the game's is, each tile by itself, or at its corners where the game does that (`soft`). Between
 * two different colours on a tile the game would otherwise go through all those that its list has in between.
 */
export function dressGround(tile: SceneTileModel, x: number, y: number, [west, south]: readonly number[] = [0, 0], soft = false): void {
    const over = OVER.get(tile.overlayId - 1), under = UNDER.get(tile.underlayId - 1);
    if (!over && !under) return;
    // The colour of the map, made as the game makes it.
    if (under?.mixed) (tile as { underlayRgb: number }).underlayRgb = HSL_RGB_MAP[adjustUnderlayLight(rgbToHsl(mixedAt(under.mixed, west + x, south + y)), 96)];
    groundColour.set(tile, tile.faces.some((face) => !face.isOverlay) ? tile.underlayRgb : tile.overlayRgb);
    const light = (u: number, v: number): number => (tile.lightSw * (1 - u) + tile.lightSe * u) * (1 - v) + (tile.lightNw * (1 - u) + tile.lightNe * u) * v;
    for (const face of tile.faces) {
        const ground = face.isOverlay ? over : under;
        if (!ground) continue;
        const { across, textures, mixed } = ground;
        // Pictures are read from their top, and tiles are counted from the south.
        const part = textures[(across - 1 - (y % across)) * across + (x % across)];
        for (const vertex of face.vertices) {
            const bright = Math.round(light(vertex.u, vertex.v));
            vertex.textureId = mixed ? -1 : part;
            vertex.hsl = mixed ? adjustUnderlayLight(rgbToHsl(mixedAt(mixed, west + x + (soft ? vertex.u : 0), south + y + (soft ? vertex.v : 0))), bright) : adjustOverlayLight(-1, bright);
        }
    }
}

/**
 * The part of a tile of ours where grass grows, as triangles inside the tile (0 to 1 from its south-west corner). Nothing
 * when it is all grass or has none: only where grass meets water, a path or the open air does one have to look closer.
 */
export function grassPart(tile: SceneTileModel, isGrass: (overlay: boolean) => boolean): Float32Array | undefined {
    if (!groundColour.has(tile)) return undefined;
    const grows = tile.faces.filter((face) => isGrass(face.isOverlay));
    if (!grows.length || grows.length === tile.faces.length + tile.hiddenFaces.length) return undefined;
    return Float32Array.from(grows.flatMap((face) => face.vertices.flatMap(({ u, v }) => [u, v])));
}

/** Whether a spot lies in one of those triangles. */
export function within(part: Float32Array, u: number, v: number): boolean {
    for (let i = 0; i < part.length; i += 6) {
        let left = false, right = false;
        for (let a = 0; a < 6; a += 2) {
            const b = (a + 2) % 6, side = (part[i + b] - part[i + a]) * (v - part[i + a + 1]) - (part[i + b + 1] - part[i + a + 1]) * (u - part[i + a]);
            if (side < 0) left = true; else if (side > 0) right = true;
        }
        if (!left || !right) return true;
    }
    return false;
}

/** One number for a tile of a map square. */
export const tileKey = (level: number, x: number, y: number): number => (level << 24) | (x << 12) | y;
