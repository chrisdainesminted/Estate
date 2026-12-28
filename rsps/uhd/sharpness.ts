/** Below this, moving no longer looks smooth. */
const SMOOTH = 1000 / 56;
const SIZES = [2, 1.7, 1.4, 1.2, 1, 0.85, 0.72, 0.6];
/** A pause this long is a loading screen or a hidden tab, not a slow frame. */
const PAUSE = 400;

const middle = (times: number[]) => [...times].sort((a, b) => a - b)[times.length >> 1];

/**
 * Keeps the game smooth by itself: draws the world a little smaller when frames take too long, and
 * larger again when there is time for it. The interface always keeps its full size.
 */
export class Sharpness {
    /** Who wants it: each switch that is on. */
    readonly users = new Set<string>();
    private size = Infinity;
    private times: number[] = [];
    private last = 0;
    private next = 0;
    private patience = 15_000;
    /** The size before the last step down, and how long frames took then: to see whether it helped. */
    private before?: { size: number; time: number };
    private listeners = new Set<(time: number) => void>();

    /** Called for every frame with the size the settings ask for. Answers the size to draw. */
    frame(now: number, wanted: number): number {
        const time = now - this.last;
        this.last = now;
        if (time > 0 && time < PAUSE) for (const tell of this.listeners) tell(time);
        if (!this.users.size) { this.size = Infinity; this.times = []; return wanted; }
        if (time <= 0 || time >= PAUSE) this.times = [];
        else this.times.push(time);
        if (this.times.length >= 45) {
            const took = middle(this.times);
            this.times = [];
            this.judge(now, wanted, took);
        }
        return Math.min(wanted, this.size);
    }

    /** The first moments after a change say nothing about how it runs. */
    private step(now: number, size: number): void { this.size = size; this.next = now + 1000; }

    private judge(now: number, wanted: number, took: number): void {
        const size = Math.min(wanted, this.size), before = this.before;
        if (now < this.next) return;
        this.before = undefined;
        if (before && took > before.time * 0.94) {
            // Smaller did not help, so it is not the drawing that takes long: no use in a blurry world.
            this.step(now, before.size);
            this.next = now + 60_000;
        } else if (took > SMOOTH) {
            const smaller = SIZES.find((other) => other < size - 0.01);
            // Just made larger and too slow again: wait longer before the next try.
            if (now - this.raised < 8000) this.patience = Math.min(this.patience * 2, 240_000);
            this.good = now;
            if (smaller) { this.before = { size, time: took }; this.step(now, smaller); }
        } else if (size < wanted && now - this.good >= this.patience) {
            this.good = this.raised = now;
            this.step(now, Math.min(wanted, SIZES.filter((other) => other > size + 0.01).pop() ?? wanted));
        }
    }
    private good = 0;
    private raised = -Infinity;

    listen(tell: (time: number) => void): () => void { this.listeners.add(tell); return () => this.listeners.delete(tell); }
    /** How large the world is drawn now, 1 being the size of the screen. */
    drawn(wanted: number): number { return Math.min(wanted, this.size); }
}
export const sharpness = new Sharpness();

export interface Speed { frames: number; second: number; worst: number; stutters: number }

/** What a player feels: frames a second, how low it goes at its worst, and frames that took far longer than the rest. */
export function speedOf(times: number[]): Speed {
    if (!times.length) return { frames: 0, second: 0, worst: 0, stutters: 0 };
    const usual = middle(times), slowest = [...times].sort((a, b) => b - a).slice(0, Math.max(1, Math.round(times.length / 100)));
    const mean = (list: number[]) => list.reduce((sum, time) => sum + time, 0) / list.length;
    return { frames: times.length, second: Math.round(1000 / mean(times)), worst: Math.round(1000 / mean(slowest)), stutters: times.filter((time) => time > 25 && time > usual * 2).length };
}

let running = false;
/** ::speedtest measures for 20 seconds while the player plays on. */
export function speedTest(say: (line: string) => void, seconds = 20): void {
    if (running) return say("The speed test is already running.");
    running = true;
    const times: number[] = [], stop = sharpness.listen((time) => times.push(time));
    say(`Speed test: run around for ${seconds} seconds.`);
    setTimeout(() => {
        stop();
        running = false;
        const { frames, second, worst, stutters } = speedOf(times);
        say(frames ? `Speed test: ${second} FPS, ${worst} at its slowest, ${stutters} stutter${stutters === 1 ? "" : "s"} in ${seconds} seconds.` : "Speed test: only works with HD in Chrome or Edge.");
    }, seconds * 1000);
}
