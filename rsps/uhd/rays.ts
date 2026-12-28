/**
 * Rays of light around a low sun. Where the open sky near the sun shows on the screen, it is smeared away from the sun over
 * whatever stands in front of it, in beams, and towers, trees and pillars cut dark gaps into them. All of that happens in a picture a
 * quarter as wide and high as the screen, which is then laid over it softly.
 */
export const rays = {
    on: false,
    /** How bright they are, and how much of the way to the sun they reach. */
    strong: 0.42, long: 0.9,
    /** Home's painted sky is a thing in the world like any other, this many tiles away (home/sky.mjs). */
    painted: 57,
};

const TAPS = 14;
const SHADER = /* wgsl */`
struct Rays { unproject: mat4x4<f32>, size: vec4<f32>, sun: vec4<f32>, colour: vec4<f32>, more: vec4<f32> };
@group(0) @binding(0) var<uniform> r: Rays;
@group(0) @binding(1) var picture: texture_2d<f32>;
@group(0) @binding(2) var depths: texture_depth_2d;
@group(0) @binding(3) var smooth_: sampler;

struct Spot { @builtin(position) at: vec4<f32>, @location(0) uv: vec2<f32> };
@vertex fn vertex(@builtin(vertex_index) i: u32) -> Spot {
    let at = vec2<f32>(f32(i & 1u) * 4.0 - 1.0, f32(i >> 1u) * 4.0 - 1.0);
    return Spot(vec4<f32>(at, 0.0, 1.0), vec2<f32>(at.x * 0.5 + 0.5, 0.5 - at.y * 0.5));
}
fn away(uv: vec2<f32>) -> f32 {
    let depth = textureLoad(depths, clamp(vec2<i32>(uv * r.size.xy), vec2<i32>(0), vec2<i32>(r.size.xy) - 1), 0);
    if (depth >= 1.0) { return 1e6; }
    let at = r.unproject * vec4<f32>(uv.x * 2.0 - 1.0, 1.0 - uv.y * 2.0, depth * 2.0 - 1.0, 1.0);
    return length(at.xyz / at.w);
}
fn fromSun(uv: vec2<f32>) -> f32 { return length((uv - r.sun.xy) * vec2<f32>(r.size.x / r.size.y, 1.0)); }

/** The light: how much open sky there is around here, the more the nearer to the sun. */
@fragment fn light(spot: Spot) -> @location(0) vec4<f32> {
    var sky = 0.0;
    for (var i = 0; i < 4; i++) {
        let by = (vec2<f32>(f32(i & 1), f32(i >> 1u)) * 2.0 - 1.0) * r.size.zw;
        sky += select(0.0, 0.25, away(spot.uv + by) > r.more.x);
    }
    let far = fromSun(spot.uv);
    return vec4<f32>(sky * (exp(-far * far * 40.0) + 0.35 * exp(-far * 4.0)), 0.0, 0.0, 1.0);
}
fn smear(uv: vec2<f32>, reach: f32) -> vec4<f32> {
    let step = (r.sun.xy - uv) * reach / ${TAPS}.0;
    var sum = 0.0;
    for (var i = 0; i < ${TAPS}; i++) {
        let at = uv + step * f32(i);
        // Past the edge of the screen nothing is known, and nothing shines.
        let edge = min(min(at.x, 1.0 - at.x), min(at.y, 1.0 - at.y));
        sum += textureSampleLevel(picture, smooth_, at, 0.0).r * smoothstep(-0.02, 0.02, edge);
    }
    return vec4<f32>(sum / ${TAPS}.0, 0.0, 0.0, 1.0);
}
/** First in long steps, then over the gaps between them. */
@fragment fn long_(spot: Spot) -> @location(0) vec4<f32> { return smear(spot.uv, r.more.y); }
@fragment fn short_(spot: Spot) -> @location(0) vec4<f32> { return smear(spot.uv, r.more.y / ${TAPS}.0); }

/** Beams, some wide and some thin, that drift slowly past each other as they do behind clouds. */
fn beams(uv: vec2<f32>) -> f32 {
    let way = (uv - r.sun.xy) * vec2<f32>(r.size.x / r.size.y, 1.0);
    let turn = atan2(way.y, way.x);
    let t = r.more.z;
    let sum = sin(turn * 7.0 + 1.3 + t * 0.05) + sin(turn * 13.0 - 2.1 - t * 0.07) * 0.8 + sin(turn * 23.0 + 0.4 + t * 0.04) * 0.55 + sin(turn * 41.0 + t * 0.09) * 0.25;
    return 0.16 + 1.44 * pow(clamp(sum / 5.2 + 0.5, 0.0, 1.0), 2.2);
}
/** Over the picture. There is more lit air in front of what is far away, and the sun itself stays as it is. */
@fragment fn over(spot: Spot) -> @location(0) vec4<f32> {
    let air = 0.3 + 0.7 * (1.0 - exp(-away(spot.uv) * 0.035));
    return vec4<f32>(r.colour.rgb * textureSampleLevel(picture, smooth_, spot.uv, 0.0).r * air * beams(spot.uv) * (0.12 + 0.88 * smoothstep(0.09, 0.34, fromSun(spot.uv))), 0.0);
}`;

/** East, down and north. */
export type Way = readonly [number, number, number];
interface Frame { colorTexture: GPUTexture; colorView: GPUTextureView; depthView: GPUTextureView }

/** Where the sun stands on the screen (0 to 1 from the top left), and how much of its light is left: none behind one's back or far outside. */
export function sunOnScreen(sun: Way, view: ArrayLike<number>, projection: ArrayLike<number>): [number, number, number] {
    const times = (m: ArrayLike<number>, v: number[]): number[] => [0, 1, 2, 3].map((r) => v.reduce((sum, value, c) => sum + m[c * 4 + r] * value, 0));
    const [x, y, , w] = times(projection, [...times(view, [...sun, 0]).slice(0, 3), 0]);
    if (w <= 0.001) return [0, 0, 0];
    const u = x / w * 0.5 + 0.5, v = 0.5 - y / w * 0.5, out = Math.max(0, -u, u - 1, -v, v - 1);
    return [u, v, Math.max(0, 1 - out / 0.35)];
}

export class RayPass {
    private readonly numbers = new Float32Array(32);
    private readonly buffer: GPUBuffer;
    private readonly sampler: GPUSampler;
    private readonly steps: GPURenderPipeline[];
    private readonly over: GPURenderPipeline;
    private readonly layout: GPUBindGroupLayout;
    private small: { texture: GPUTexture; view: GPUTextureView }[] = [];

    private readonly device: GPUDevice;

    constructor(device: GPUDevice, format: GPUTextureFormat) {
        this.device = device;
        const module = device.createShaderModule({ label: "rays", code: SHADER });
        this.buffer = device.createBuffer({ label: "rays", size: 32 * 4, usage: 0x40 | 0x8 });
        this.sampler = device.createSampler({ magFilter: "linear", minFilter: "linear" });
        this.layout = device.createBindGroupLayout({ label: "rays", entries: [
            { binding: 0, visibility: 2, buffer: { type: "uniform" } }, { binding: 1, visibility: 2, texture: { sampleType: "float" } },
            { binding: 2, visibility: 2, texture: { sampleType: "depth" } }, { binding: 3, visibility: 2, sampler: { type: "filtering" } }] });
        const layout = device.createPipelineLayout({ label: "rays", bindGroupLayouts: [this.layout] });
        const make = (entryPoint: string, target: GPUColorTargetState): GPURenderPipeline =>
            device.createRenderPipeline({ label: `rays ${entryPoint}`, layout, vertex: { module, entryPoint: "vertex" }, fragment: { module, entryPoint, targets: [target] } });
        this.steps = ["light", "long_", "short_"].map((name) => make(name, { format: "rgba16float" }));
        const add = { srcFactor: "one", dstFactor: "one", operation: "add" } as const;
        this.over = make("over", { format, blend: { color: add, alpha: add } });
    }

    /** Puts them over the picture, which has to be one of ours. `painted` is where the sun is on a painted sky. */
    draw(encoder: GPUCommandEncoder, camera: { viewMatrix: Float32Array; projectionMatrix: Float32Array }, unproject: Float32Array, sky: Float32Array, frame: Frame, painted?: Way): void {
        // HD draws its sun a little below where its light comes from. Heights count downwards here.
        const way: Way = painted ?? [sky[0], 0.05 - Math.max(0, sky[1]), sky[2]];
        const [x, y, left] = sunOnScreen(way, camera.viewMatrix, camera.projectionMatrix);
        if (left <= 0 || sky[1] <= 0) return;
        const { width, height } = frame.colorTexture, wide = Math.max(1, width >> 2), high = Math.max(1, height >> 2);
        if (this.small[0]?.texture.width !== wide || this.small[0].texture.height !== high) {
            for (const { texture } of this.small) texture.destroy();
            this.small = [0, 1].map(() => {
                const texture = this.device.createTexture({ label: "rays", size: [wide, high], format: "rgba16float", usage: 0x10 | 0x4 });
                return { texture, view: texture.createView() };
            });
        }
        const strong = rays.strong * left, n = this.numbers;
        n.set(unproject, 0);
        n.set([width, height, 1 / width, 1 / height, x, y, 0, 0, 1.0 * strong, 0.72 * strong, 0.36 * strong, 0, painted ? rays.painted : 1e5, rays.long, performance.now() / 1000 % 3600, 0], 16);
        this.device.queue.writeBuffer(this.buffer, 0, n);
        const [one, two] = this.small;
        // The first step only looks at depths, but every step is given a picture.
        const run = (pipeline: GPURenderPipeline, from: GPUTextureView, to: GPUTextureView, loadOp: GPULoadOp): void => {
            const pass = encoder.beginRenderPass({ label: "rays", colorAttachments: [{ view: to, loadOp, storeOp: "store" }] });
            pass.setPipeline(pipeline);
            pass.setBindGroup(0, this.device.createBindGroup({ layout: this.layout, entries: [
                { binding: 0, resource: { buffer: this.buffer } }, { binding: 1, resource: from }, { binding: 2, resource: frame.depthView }, { binding: 3, resource: this.sampler }] }));
            pass.draw(3);
            pass.end();
        };
        run(this.steps[0], two.view, one.view, "clear");
        run(this.steps[1], one.view, two.view, "clear");
        run(this.steps[2], two.view, one.view, "clear");
        run(this.over, one.view, frame.colorView, "load");
    }
}
