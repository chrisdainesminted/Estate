/**
 * HD draws the shadows of the whole area again 15 times a second, all of it within one frame. That
 * one frame takes far longer than the rest, which is felt as a stutter. Here the same drawing is done
 * a few things at a time, over several frames, on a second picture that takes the first
 * one's place once it is whole. The shadows of players and monsters are drawn every frame, as before.
 */

/** Over how many frames one drawing of the shadows is spread. */
const FRAMES = 6;
/** With nothing swaying in the wind, shadows only change when the area does. */
const STILL = 500;
/** Leaves that sway take their shadows with them, with a short rest in between. */
const SWAYING = 100;
/** Where HD keeps the shadows' view among its numbers for the graphics card. */
const PLACE = 16;

/** What to draw this frame: `left` corners of triangles more, of whatever is not yet `done`. */
export interface Slice { done: Map<object, number>; left: number; total: number; more: boolean }
/** How many things the game keeps together in a block. A batch is a list of blocks: all trees of a square of the map, say. */
const BLOCK = 32;

/** Whether this block of a batch is due this frame. Each is asked for in turn, and drawn once. */
export function due(slice: Slice, batch: { ranges: ArrayLike<ArrayLike<number> | undefined> }, block: number): boolean {
    if (block < (slice.done.get(batch) ?? 0)) return false;
    if (slice.left <= 0) { slice.more = true; return false; }
    let size = 0;
    for (let i = block * BLOCK; i < Math.min(batch.ranges.length, (block + 1) * BLOCK); i++) { const range = batch.ranges[i]; if (range) size += range[1] * range[2]; }
    slice.done.set(batch, block + 1);
    slice.left -= size;
    slice.total += size;
    return true;
}

type Matrix = Float32Array;
interface Maps { size: number; world: GPUTexture; worldView: GPUTextureView }
interface Last { time: number; plane: number; environment: unknown; distance: number; roof: unknown; cutawayRevision: unknown; mode: unknown; windMode: number; weatherLight: unknown; x: number; z: number }
/** The parts of HD's drawing this works with. */
export interface Hd<R> {
    device: GPUDevice;
    depthFormat: GPUTextureFormat;
    uniforms: Float32Array;
    uniformBuffer: GPUBuffer;
    shadowMatrix: Matrix;
    shadowFrustum: { setPlanes(matrix: Matrix): void };
    shadowMaps?: Maps;
    lastShadow?: Last;
    destroyed: boolean;
    update(renderer: R): boolean;
    beforeScene(renderer: R, encoder: GPUCommandEncoder): void;
}
interface Renderer<F> { drawWorldDepth(pass: GPURenderPassEncoder, shadow: F, slice?: Slice): void }

const same = (a: ArrayLike<number>, b: ArrayLike<number>) => { for (let i = 0; i < 16; i++) if (a[i] !== b[i]) return false; return true; };

/** Whether this is an HD we know. If a later version is built differently, it is left as it is. */
export function known(hd: any): hd is Hd<any> {
    return !!hd && typeof hd.update === "function" && typeof hd.beforeScene === "function" && hd.uniforms instanceof Float32Array
        && hd.uniforms.length >= PLACE + 16 && hd.shadowMatrix?.length === 16 && typeof hd.shadowFrustum?.setPlanes === "function" && !!hd.uniformBuffer && !!hd.device;
}

const seen = new WeakSet<object>();

/** Makes this HD draw its shadows bit by bit. Asking again does nothing. */
export function spreadShadows(hd: unknown, now: () => number = () => performance.now()): void {
    if (!hd || seen.has(hd as object)) return;
    seen.add(hd as object);
    if (!known(hd)) { console.warn("[uhd] This version of 117 HD is new to us: its shadows are drawn the usual way."); return; }
    spread(hd, now);
}

function spread<F extends object, R extends Renderer<F>>(hd: Hd<R>, now: () => number): void {
    const update = hd.update.bind(hd), beforeScene = hd.beforeScene.bind(hd);
    const shown = new Float32Array(16);
    // What the shadows on screen were drawn for, and the picture the next ones are drawn on.
    let usual = 300_000, drawn: (Last & { size: number }) | undefined, back: Maps | undefined, finished = 0;
    let job: { matrix: Matrix; slice: Slice; last: Last; begun?: boolean } | undefined;

    const send = (matrix: Matrix) => hd.device.queue.writeBuffer(hd.uniformBuffer, PLACE * 4, matrix as BufferSource);
    const show = () => { hd.shadowMatrix.set(shown); hd.uniforms.set(shown, PLACE); hd.shadowFrustum.setPlanes(shown); send(shown); };
    const drop = () => { job = undefined; back?.world.destroy(); back = undefined; };

    hd.update = (renderer) => {
        const wanted = update(renderer), maps = hd.shadowMaps, last = hd.lastShadow;
        if (hd.destroyed || !maps || !last) { drop(); drawn = undefined; return wanted; }
        if (!wanted) return false;
        // Anything that would look wrong for even a moment is drawn at once: another floor, a teleport, another setting.
        const jump = !drawn || drawn.size !== maps.size || drawn.plane !== last.plane || drawn.environment !== last.environment || drawn.distance !== last.distance
            || drawn.roof !== last.roof || drawn.cutawayRevision !== last.cutawayRevision || drawn.mode !== last.mode || drawn.weatherLight !== last.weatherLight
            || Math.abs(drawn.x - last.x) > 8 || Math.abs(drawn.z - last.z) > 8;
        if (jump || !same(hd.uniforms.subarray(PLACE, PLACE + 16), hd.shadowMatrix)) {
            if (back && back.size !== maps.size) drop();
            job = undefined;
            drawn = { ...last, size: maps.size };
            shown.set(hd.shadowMatrix);
            finished = now();
            return true;
        }
        const moved = !same(hd.shadowMatrix, shown);
        if (!job && (moved || now() - finished >= (last.windMode ? SWAYING : STILL))) {
            job = { matrix: Float32Array.from(hd.shadowMatrix), last: { ...last }, slice: { done: new Map(), left: 0, total: 0, more: true } };
        }
        show();
        return false;
    };

    hd.beforeScene = (renderer, encoder) => {
        const maps = hd.shadowMaps;
        if (job && maps && !hd.destroyed) {
            back ??= (() => {
                const world = hd.device.createTexture({ label: "uhd next shadows", size: [maps.size, maps.size], format: hd.depthFormat, usage: maps.world.usage });
                return { size: maps.size, world, worldView: world.createView() };
            })();
            const { slice, matrix } = job, first = !job.begun;
            job.begun = true;
            slice.left = usual / FRAMES;
            slice.more = false;
            // Sent on its own and ahead of the frame, so that it is drawn with its own view and the frame with the one on screen.
            send(matrix);
            hd.shadowFrustum.setPlanes(matrix);
            const own = hd.device.createCommandEncoder({ label: "uhd shadows" });
            const pass = own.beginRenderPass({ colorAttachments: [], depthStencilAttachment: { view: back.worldView, depthClearValue: 1, depthLoadOp: first ? "clear" : "load", depthStoreOp: "store" } });
            renderer.drawWorldDepth(pass, hd.shadowFrustum as unknown as F, slice);
            pass.end();
            hd.device.queue.submit([own.finish()]);
            if (!slice.more) {
                const old = { size: maps.size, world: maps.world, worldView: maps.worldView };
                maps.world = back.world;
                maps.worldView = back.worldView;
                back = old;
                shown.set(matrix);
                drawn = { ...job.last, size: maps.size };
                job = undefined;
                finished = now();
                usual = Math.max(1, slice.total);
            }
            show();
        }
        beforeScene(renderer, encoder);
    };
}
