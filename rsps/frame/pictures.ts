/** What frame/art.mjs made on this PC: pictures for the frame, and for the skills panel in any frame. */
export interface Pictures { images: Record<string, string>; skills: Record<string, string> }

const SOONEST = 1000, LATEST = 30_000;
let asked: Promise<Pictures> | undefined;

/** Fetched once for everything that draws with them. One failed try is no reason to play without: it goes on until they are in. */
export function pictures(get: typeof fetch = fetch, rest = (ms: number) => new Promise<void>((done) => { setTimeout(done, ms); })): Promise<Pictures> {
    return (asked ??= (async () => {
        const base = (process.env.PUBLIC_URL || "").replace(/\/$/, "");
        for (let wait = SOONEST; ; wait = Math.min(LATEST, wait * 2)) {
            try {
                const answer = await get(`${base}/frame2010.json`);
                if (!answer.ok) throw new Error(`HTTP ${answer.status}`);
                const { images, skills } = await answer.json();
                if (!images || !skills) throw new Error("it isn't whole");
                return { images, skills };
            } catch (error) {
                console.warn("[frame2010] No 2010 pictures yet. If this goes on, run rsps/install.mjs again.", error);
                await rest(wait);
            }
        }
    })());
}
