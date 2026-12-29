/** How wide a picture is at `high`: an odd number of dots, so that what is in its middle stands on one dot and not on half of two. */
export const wideAt = (width: number, height: number, high: number): number => 2 * Math.round((high * width / height - 1) / 2) + 1;

const light = (data: Float64Array, at: number): number => 0.3 * data[at] + 0.59 * data[at + 1] + 0.11 * data[at + 2];
const between = (value: number, least: number, most: number): number => Math.min(most, Math.max(least, value));

/**
 * Makes a picture (`from`, of RGBA) as small as `wide` by `high` and keeps it crisp: each dot is the mean of what lies under it, its
 * edges are nearly whole dots, and light and dark parts stand out from each other.
 */
export function shrink(from: Uint8ClampedArray, width: number, height: number, wide: number, high: number): Uint8ClampedArray {
    const mean = new Float64Array(wide * high * 4);
    for (let y = 0; y < high; y++) {
        const top = y * height / high, bottom = (y + 1) * height / high;
        for (let x = 0; x < wide; x++) {
            const left = x * width / wide, right = (x + 1) * width / wide, sum = [0, 0, 0, 0];
            let all = 0;
            for (let v = Math.floor(top); v < bottom; v++) for (let u = Math.floor(left); u < right; u++) {
                const part = (Math.min(right, u + 1) - Math.max(left, u)) * (Math.min(bottom, v + 1) - Math.max(top, v)), at = (v * width + u) * 4, solid = part * from[at + 3] / 255;
                all += part;
                for (let i = 0; i < 3; i++) sum[i] += solid * from[at + i] / 255;
                sum[3] += solid;
            }
            for (let i = 0; i < 3; i++) mean[(y * wide + x) * 4 + i] = sum[3] ? sum[i] / sum[3] : 0;
            mean[(y * wide + x) * 4 + 3] = sum[3] / (all || 1);
        }
    }
    const out = new Uint8ClampedArray(mean.length);
    for (let y = 0; y < high; y++) for (let x = 0; x < wide; x++) {
        const at = (y * wide + x) * 4;
        let around = 0, solid = 0;
        for (let v = Math.max(0, y - 1); v <= Math.min(high - 1, y + 1); v++) for (let u = Math.max(0, x - 1); u <= Math.min(wide - 1, x + 1); u++) {
            const beside = (v * wide + u) * 4;
            around += light(mean, beside) * mean[beside + 3];
            solid += mean[beside + 3];
        }
        const was = light(mean, at), rich = Math.max(mean[at], mean[at + 1], mean[at + 2]) - Math.min(mean[at], mean[at + 1], mean[at + 2]);
        // A dot of colour among lighter ones, as a small gem, stays as bright as it is.
        const by = between(((between(was + 0.6 * (was - around / (solid || 1)), 0, 1) - 0.45) * 1.1 + 0.45) / Math.max(was, 0.02), rich > 0.4 ? 1 : 0.45, 1.35);
        for (let i = 0; i < 3; i++) out[at + i] = 255 * (was * by + (mean[at + i] - was) * by * 1.12);
        out[at + 3] = 255 * between((mean[at + 3] - 0.5) * 2.2 + 0.58, 0, 1);
    }
    return out;
}
