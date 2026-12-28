/**
 * A creature's first pose, made at once.
 *
 * The game makes poses in the background, and until one is there it shows the creature the way its model was built: upright, arms out.
 * On a busy or slow PC that can last. So the first pose of a movement is made right away, for as long as the frame has time for it.
 */
/** How much of a frame this may take, and at least and at most how many milliseconds. */
const SHARE = 0.25, LEAST = 3, MOST = 30;
/** Creatures of one frame are asked for closer together than this. */
const TOGETHER = 2;

export class FirstPose {
    private left = 0;
    private last = -Infinity;

    make<T>(build: () => T | undefined, now: () => number = () => performance.now()): T | undefined {
        const start = now(), since = start - this.last;
        if (since > TOGETHER) this.left = Math.max(LEAST, Math.min(MOST, since * SHARE));
        this.last = start;
        if (this.left <= 0) return undefined;
        try { return build(); }
        // Its files may still be on their way: the game asks again next frame.
        catch { return undefined; }
        finally {
            this.last = now();
            this.left -= this.last - start;
        }
    }
}

type Pose = { key: string; seqId: number };
type Loader<P extends Pose, R extends unknown[]> = { getFrameGeometry(...request: R): P | undefined; takeGeometry(key: string): P | undefined; adoptGeometry(pose: P): void };

/** The pose asked for, kept under the name the background's own would have had. */
export function poseNow<P extends Pose, R extends unknown[]>(first: FirstPose, loader: Loader<P, R>, request: R, key: string): P | undefined {
    if ((request[1] as number) < 0) return undefined;
    const made = first.make(() => loader.getFrameGeometry(...request));
    if (!made) return undefined;
    loader.takeGeometry(made.key);
    const pose = { ...made, key };
    loader.adoptGeometry(pose);
    return pose;
}
