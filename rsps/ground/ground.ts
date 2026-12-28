import { adjustOverlayLight } from "./util/ColorUtil";
import type { SceneTileModel } from "./scene/SceneTileModel";
import { OVER, UNDER } from "./ground-list";

/** The colour of a tile of ours, for what HD lets grow on it. */
export const groundColour = new WeakMap<SceneTileModel, number>();

/**
 * Ground of our own has a picture on every tile, which the game only knows for floors that lie on others. A big picture
 * goes over several tiles, so each gets the part of it that is at its place.
 */
export function dressGround(tile: SceneTileModel, x: number, y: number): void {
    const over = OVER.get(tile.overlayId - 1), under = UNDER.get(tile.underlayId - 1);
    if (!over && !under) return;
    groundColour.set(tile, tile.faces.some((face) => !face.isOverlay) ? tile.underlayRgb : tile.overlayRgb);
    const light = (u: number, v: number): number => (tile.lightSw * (1 - u) + tile.lightSe * u) * (1 - v) + (tile.lightNw * (1 - u) + tile.lightNe * u) * v;
    for (const face of tile.faces) {
        const ground = face.isOverlay ? over : under;
        if (!ground) continue;
        const { across, textures } = ground;
        // Pictures are read from their top, and tiles are counted from the south.
        const part = textures[(across - 1 - (y % across)) * across + (x % across)];
        for (const vertex of face.vertices) {
            vertex.textureId = part;
            vertex.hsl = adjustOverlayLight(-1, Math.round(light(vertex.u, vertex.v)));
        }
    }
}
