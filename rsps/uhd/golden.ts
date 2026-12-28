/** The end of a sunny day: a low sun that colours the world gold and throws long shadows, under a sky of its own. */
type Colour = readonly [number, number, number];
interface Light { ambient: number; ambientColor: ArrayLike<number>; lightStrength: number; directionalColor: ArrayLike<number>; fogDepth: number }
interface Area { profile?: unknown; hasSky: boolean }
interface Sky { update(options: { daylightCycle: string }, light: Light, frame: { fogColor: ArrayLike<number>; area?: Area }): void }

export const golden = {
    on: false,
    /** How high the sun stands, and where, in degrees: 270 is the west. */
    sun: [17, 262] as [number, number],
    light: { ambient: 1.05, ambientColor: [0.62, 0.68, 0.95] as Colour, lightStrength: 6.4, directionalColor: [1, 0.86, 0.66] as Colour, fogDepth: 7 },
    haze: [0.93, 0.74, 0.55] as Colour,
};

const seen = new WeakSet<object>();
/** Lets this HD's sky show it while `golden.on`. Caves and rooms keep the light they have. Asking again does nothing. */
export function goldenHour(hd: any): void {
    const sky = hd?.sky as Sky | undefined;
    if (!sky || seen.has(sky) || typeof sky.update !== "function") return;
    seen.add(sky);
    const update = sky.update.bind(sky);
    /** HD tells one place from the next by its area, so each gets one golden copy, not one for every frame. */
    let copies = new WeakMap<object, Area>(), sun = "";
    sky.update = (options, light, frame) => {
        const { area } = frame, profile = area?.profile as { sunAngles?: unknown } | string | undefined;
        if (!golden.on || !area?.hasSky || (typeof profile === "object" ? profile.sunAngles : profile && profile !== "GIELINOR")) return update(options, light, frame);
        if (sun !== golden.sun.join()) { sun = golden.sun.join(); copies = new WeakMap(); }
        let copy = copies.get(area);
        if (!copy) copies.set(area, copy = { ...area, profile: { ...(typeof profile === "object" ? profile : { parent: "GIELINOR" }), sunAngles: golden.sun } });
        update(options, { ...light, ...golden.light }, { ...frame, area: copy, fogColor: golden.haze });
    };
}
