import { home } from "./golden";
import { RayPass, rays } from "./rays";

/**
 * Water that mirrors the world. HD's own only glitters under the sun, over one flat colour. This looks at the picture HD has
 * just drawn: from each spot of water it follows the line of sight as it bounces up, and shows what it meets there. Where it
 * meets nothing it shows the sky. What is not on the screen can't be mirrored, so near its edges the sky takes over.
 */
export const mirror = { on: false };

/** Where the game's drawing says what is water (install.mjs): 1 more than usual, and up to 1 again towards the shore. */
const SHADER = /* wgsl */`
struct Mirror {
    projection: mat4x4<f32>, unproject: mat4x4<f32>, view: mat4x4<f32>, world: mat4x4<f32>,
    sun: vec4<f32>, horizon: vec4<f32>, zenith: vec4<f32>, glow: vec4<f32>, size: vec4<f32>, light: vec4<f32>,
};
@group(0) @binding(0) var<uniform> m: Mirror;
@group(0) @binding(1) var scene: texture_2d<f32>;
@group(0) @binding(2) var depths: texture_depth_2d;
@group(0) @binding(3) var smooth_: sampler;

@vertex fn vertex(@builtin(vertex_index) i: u32) -> @builtin(position) vec4<f32> {
    return vec4<f32>(f32(i & 1u) * 4.0 - 1.0, f32(i >> 1u) * 4.0 - 1.0, 0.0, 1.0);
}
fn place(uv: vec2<f32>, depth: f32) -> vec3<f32> {
    let at = m.unproject * vec4<f32>(uv.x * 2.0 - 1.0, 1.0 - uv.y * 2.0, depth * 2.0 - 1.0, 1.0);
    return at.xyz / at.w;
}
fn seen(at: vec3<f32>) -> vec3<f32> {
    let clip = m.projection * vec4<f32>(at, 1.0);
    return vec3<f32>(clip.x / clip.w * 0.5 + 0.5, 0.5 - clip.y / clip.w * 0.5, clip.w);
}
fn depthAt(uv: vec2<f32>) -> f32 {
    return textureLoad(depths, clamp(vec2<i32>(uv * m.size.xy), vec2<i32>(0), vec2<i32>(m.size.xy) - 1), 0);
}
/** The picture's own dot there: no blend of water and land. Water has more than 1 as its fourth number. */
fn dotAt(uv: vec2<f32>) -> vec4<f32> {
    return textureLoad(scene, clamp(vec2<i32>(uv * m.size.xy), vec2<i32>(0), vec2<i32>(m.size.xy) - 1), 0);
}
/**
 * How far a spot on the line of sight lies behind what the screen shows there. The ray goes up from water, so it is never
 * behind water: far away one dot covers so much of it that the ray would otherwise meet the very water it left.
 */
fn hidden(probe: vec3<f32>) -> f32 {
    if (dotAt(probe.xy).a > 1.02) { return -1.0; }
    return probe.z + place(probe.xy, depthAt(probe.xy)).z;
}
/** The colours of HD's sky, without its stars. */
fn sky(ray: vec3<f32>) -> vec3<f32> {
    let sun = normalize(vec3<f32>(m.sun.x, 0.05 - max(0.0, m.sun.y), m.sun.z));
    let near = max(0.0, dot(ray, sun));
    return mix(m.horizon.rgb, m.zenith.rgb, smoothstep(-0.1, 0.7, -ray.y))
        + m.glow.rgb * (pow(near, 128.0) * 0.4 + pow(near, 32.0) * 0.25 + pow(near, 8.0) * 0.15);
}
/** The sky as it stands on the screen, the sun and clouds with it. Where the screen doesn't show it, HD's colours of it. */
fn mirroredSky(ray: vec3<f32>) -> vec3<f32> {
    let guess = sky(normalize((m.world * vec4<f32>(ray, 0.0)).xyz));
    let clip = m.projection * vec4<f32>(ray, 0.0);
    if (clip.w <= 0.001) { return guess; }
    let uv = vec2<f32>(clip.x / clip.w * 0.5 + 0.5, 0.5 - clip.y / clip.w * 0.5);
    let out = max(max(-uv.x, uv.x - 1.0), max(-uv.y, uv.y - 1.0));
    let on = clamp(uv, vec2<f32>(0.002), vec2<f32>(0.998));
    if (out > 0.3 || depthAt(on) < 1.0) { return guess; }
    return mix(guess, textureSampleLevel(scene, smooth_, on, 0.0).rgb, 1.0 - smoothstep(0.0, 0.3, out));
}
/** Two sets of small waves crossing each other: how far the surface leans. */
fn waves(at: vec2<f32>, t: f32) -> vec2<f32> {
    var lean = vec2<f32>(0.0);
    var way = vec2<f32>(0.8, 0.6);
    var fine = 2.1;
    for (var i = 0; i < 5; i++) {
        lean += way * cos(dot(at, way) * fine + t * (0.7 + f32(i) * 0.23) + sin(dot(at, way.yx) * fine * 0.37 + f32(i)) * 1.7);
        way = vec2<f32>(way.x * -0.7374 - way.y * 0.6755, way.x * 0.6755 - way.y * 0.7374);
        fine *= 1.63;
    }
    return lean;
}

@fragment fn fragment(@builtin(position) pixel: vec4<f32>) -> @location(0) vec4<f32> {
    let here = textureLoad(scene, vec2<i32>(pixel.xy), 0);
    let water = clamp(here.a - 1.0, 0.0, 1.0);
    if (water < 0.02) { return vec4<f32>(here.rgb, 1.0); }
    let shore = clamp(here.a - 2.0, 0.0, 1.0);
    let uv = pixel.xy * m.size.zw;
    let at = place(uv, depthAt(uv));
    let ground = (m.world * vec4<f32>(at, 1.0)).xyz;
    let t = m.light.w;
    let calm = 1.0 / (1.0 + length(at) * 0.03);
    let lean = waves(ground.xz, t) * 0.011 * calm;
    let up = normalize((m.view * vec4<f32>(lean.x, -1.0, lean.y, 0.0)).xyz);
    let eye = normalize(at);
    let ray = reflect(eye, up);
    let steep = clamp(-dot(eye, up), 0.0, 1.0);

    var mirrored = mirroredSky(ray);
    var from_ = 0.0;
    var to = 0.0;
    var step = 0.12;
    var before = true;
    // Where a pixel's search begins differs a little from the next one's, so that no bands show.
    let jitter = fract(52.9829189 * fract(dot(floor(pixel.xy), vec2<f32>(0.06711056, 0.00583715))));
    to = step * (0.3 + jitter);
    for (var i = 0; i < 44; i++) {
        let probe = seen(at + ray * to);
        if (probe.z <= 0.0 || any(probe.xy < vec2<f32>(0.0)) || any(probe.xy > vec2<f32>(1.0))) { break; }
        let behind = hidden(probe);
        if (behind > 0.0 && before) {
            var near = from_;
            var far = to;
            for (var j = 0; j < 6; j++) {
                let half = (near + far) * 0.5;
                let mid = seen(at + ray * half);
                if (hidden(mid) > 0.0) { far = half; } else { near = half; }
            }
            // Still well behind it there: the ray went past the back of something, and on.
            let end = seen(at + ray * far);
            if (hidden(end) < 0.15 + far * 0.04 + end.z * 0.008) {
                // The game's water rises towards its shores, so close to one the ray runs into the very edge of the land, or
                // of what swims there. As far above that edge as this spot lies below it is what the water shows.
                var spot = end.xy;
                if (dotAt(seen(at + ray * near).xy).a > 1.02) { spot = end.xy * 2.0 - uv; }
                let own = dotAt(spot);
                if (own.a <= 1.02) {
                    let blend = textureSampleLevel(scene, smooth_, spot, 0.0);
                    let edge = min(min(spot.x, 1.0 - spot.x), spot.y);
                    mirrored = mix(mirrored, select(own.rgb, blend.rgb, blend.a <= 1.02), smoothstep(0.0, 0.08, edge));
                    break;
                }
            }
        }
        before = behind <= 0.0;
        from_ = to;
        step *= 1.09;
        to += step;
    }
    let shine = mix(m.light.x, m.light.y, pow(1.0 - steep, 2.2));
    var colour = mix(here.rgb * m.light.z, mirrored, shine);
    // The edge: a soft bright line that comes and goes with the waves.
    let wash = waves(ground.xz * 1.3, t * 1.4).x * 0.09;
    let edge = smoothstep(0.55, 0.92, shore + wash);
    colour = mix(colour, (min(m.horizon.rgb, vec3<f32>(0.7)) + vec3<f32>(0.35)) * 0.9, edge * 0.5);
    return vec4<f32>(mix(here.rgb, colour, water), 1.0);
}`;

/** How much a steep and a flat look at the water mirror, how bright the water itself stays, all from 0 to 1. */
export const water = { steep: 0.34, flat: 0.92, own: 0.62 };

interface Camera { viewMatrix: Float32Array; projectionMatrix: Float32Array }
interface Frame { colorTexture: GPUTexture; colorView: GPUTextureView; depthView: GPUTextureView; worldDrawn: boolean }
interface Hd { device: GPUDevice; sky: { uniforms: Float32Array }; afterScene(renderer: { osrsClient: { camera: Camera } }, encoder: GPUCommandEncoder, frame: Frame): void }

const NUMBERS = 16 * 4 + 4 * 6;

/** The other way around of a view or projection, or of any 4 by 4 numbers. */
export function inverse(a: ArrayLike<number>): Float32Array {
    const m = Array.from({ length: 4 }, (_, r) => Array.from({ length: 8 }, (_, c) => c < 4 ? a[c * 4 + r] : Number(c - 4 === r)));
    for (let i = 0; i < 4; i++) {
        let best = i;
        for (let r = i + 1; r < 4; r++) if (Math.abs(m[r][i]) > Math.abs(m[best][i])) best = r;
        [m[i], m[best]] = [m[best], m[i]];
        const by = m[i][i] || 1e-12;
        for (let c = 0; c < 8; c++) m[i][c] /= by;
        for (let r = 0; r < 4; r++) if (r !== i) { const times = m[r][i]; for (let c = 0; c < 8; c++) m[r][c] -= m[i][c] * times; }
    }
    return Float32Array.from({ length: 16 }, (_, i) => m[i % 4][4 + (i >> 2)]);
}

class Pass {
    private readonly numbers = new Float32Array(NUMBERS);
    private readonly buffer: GPUBuffer;
    private readonly pipeline: GPURenderPipeline;
    private readonly sampler: GPUSampler;
    private target?: GPUTexture;
    private view?: GPUTextureView;
    private light?: RayPass;

    constructor(private readonly device: GPUDevice, private readonly format: GPUTextureFormat) {
        const module = device.createShaderModule({ label: "mirror", code: SHADER });
        this.buffer = device.createBuffer({ label: "mirror", size: NUMBERS * 4, usage: 0x40 | 0x8 });
        this.pipeline = device.createRenderPipeline({ label: "mirror", layout: "auto", vertex: { module, entryPoint: "vertex" }, fragment: { module, entryPoint: "fragment", targets: [{ format }] } });
        this.sampler = device.createSampler({ magFilter: "linear", minFilter: "linear" });
    }

    draw(encoder: GPUCommandEncoder, camera: Camera, sky: Float32Array, frame: Frame): Frame {
        const { width, height } = frame.colorTexture;
        if (this.target?.width !== width || this.target.height !== height) {
            this.target?.destroy();
            this.target = this.device.createTexture({ label: "mirror", size: [width, height], format: this.format, usage: 0x10 | 0x4 | 0x1 });
            this.view = this.target.createView();
        }
        const n = this.numbers;
        n.set(camera.projectionMatrix, 0); n.set(inverse(camera.projectionMatrix), 16);
        n.set(camera.viewMatrix, 32); n.set(inverse(camera.viewMatrix), 48);
        n.set(sky.subarray(0, 4), 64); n.set(sky.subarray(8, 12), 68); n.set(sky.subarray(12, 16), 72); n.set(sky.subarray(16, 20), 76);
        // Home's sky is painted, and HD doesn't know its colours.
        if (home.here) home.mirrored.forEach((colour, i) => n.set(colour, 68 + i * 4));
        n.set([width, height, 1 / width, 1 / height, water.steep, water.flat, water.own, performance.now() / 1000 % 3600], 80);
        this.device.queue.writeBuffer(this.buffer, 0, n);
        const pass = encoder.beginRenderPass({ label: "mirror", colorAttachments: [{ view: this.view!, loadOp: "clear", storeOp: "store" }] });
        pass.setPipeline(this.pipeline);
        pass.setBindGroup(0, this.device.createBindGroup({ layout: this.pipeline.getBindGroupLayout(0), entries: [
            { binding: 0, resource: { buffer: this.buffer } }, { binding: 1, resource: frame.colorView }, { binding: 2, resource: frame.depthView }, { binding: 3, resource: this.sampler }] }));
        pass.draw(3);
        pass.end();
        const done = { ...frame, colorTexture: this.target, colorView: this.view! };
        if (rays.on) (this.light ??= new RayPass(this.device, this.format)).draw(encoder, camera, n.subarray(16, 32), sky, done, home.here ? home.painted : undefined);
        return done;
    }
}

const seen = new WeakSet<object>();
/** Lets this HD finish its picture with the mirroring in it while `mirror.on`. Asking again does nothing. */
export function mirrorWater(hd: any): void {
    if (!hd || seen.has(hd) || typeof hd.afterScene !== "function" || !hd.sky) return;
    seen.add(hd);
    const it = hd as Hd, finish = it.afterScene.bind(it);
    let pass: Pass | undefined;
    it.afterScene = (renderer, encoder, frame) => finish(renderer, encoder, mirror.on && frame.worldDrawn
        ? (pass ??= new Pass(it.device, frame.colorTexture.format)).draw(encoder, renderer.osrsClient.camera, it.sky.uniforms, frame) : frame);
}
