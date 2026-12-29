/** The end of a sunny day: a low sun that colours the world gold and throws long shadows, under a sky of its own. */
type Colour = readonly [number, number, number];
interface Light { ambient: number; ambientColor: ArrayLike<number>; lightStrength: number; directionalColor: ArrayLike<number>; fogDepth: number }
interface Area { profile?: unknown; hasSky: boolean }
interface Sky { update(options: { daylightCycle: string }, light: Light, frame: { fogColor: ArrayLike<number>; area?: Area; position?: readonly [number, number] }): void }

export const golden = {
    on: false,
    /** How high the sun stands, and where, in degrees: 270 is the west. */
    sun: [8.5, 281] as [number, number],
    light: { ambient: 8, ambientColor: [0.74, 0.78, 0.95] as Colour, lightStrength: 8, directionalColor: [1, 0.86, 0.66] as Colour, fogDepth: 7 },
    haze: [0.93, 0.74, 0.55] as Colour,
    /** The sky: orange where it meets the land, blue above, with a warm glow around the sun. */
    sky: {
        customGradient: true, horizonWidth: 24, skyFogDensity: 0.35, starVisibility: 0, nebulaVisibility: 0, hideMoon: true,
        profile: { horizon: [{ altitude: 0, color: "#FFB070" }], zenith: [{ altitude: 0, color: "#5B8FD6" }], sunGlow: [{ altitude: 0, color: "#FFD08A" }] },
    },
};

/** Home has a sunset painted around it (home/sky.mjs), so its light comes from where that sun is, and is softer on the pale stone. */
export const home = {
    here: false,
    /** Its land, in tiles: west, south, east and north. */
    land: [4480, 3840, 4799, 4159],
    sun: [12, 345] as [number, number],
    /** Which way the painted sun itself is, just under the horizon: east, down and north. */
    painted: [Math.sin(Math.PI * -0.085) * Math.cos(0.01), Math.sin(0.01), Math.cos(Math.PI * -0.085) * Math.cos(0.01)] as [number, number, number],
    light: { ambient: 4, ambientColor: [0.88, 0.84, 0.9] as Colour, lightStrength: 7, directionalColor: [1, 0.84, 0.6] as Colour, fogDepth: 7 },
    /** What its water mirrors where the screen shows nothing to mirror: the painted sky, low and high, and the glow around the sun. */
    mirrored: [0xeca478, 0x90688c, 0x805830].map(shown),
};

/** The Fallen throne floats in the night (worldboss/sky.mjs): a high, cold moon. */
export const throne = {
    land: [5248, 3840, 5311, 3903],
    sun: [58, 150] as [number, number],
    light: { ambient: 4, ambientColor: [0.62, 0.56, 0.86] as Colour, lightStrength: 4.5, directionalColor: [0.86, 0.8, 1] as Colour, fogDepth: 7 },
};
const within = ([west, south, east, north]: number[], [x, y]: readonly [number, number]): boolean => x >= west && x <= east && y >= south && y <= north;

/** The light that HD ends up showing as this colour, once it has made the bright parts of its picture softer. */
export function shown(colour: number): [number, number, number] {
    return [16, 8, 0].map((by) => {
        const y = Math.min(0.93, (((colour >> by) & 255) / 255) ** 2.2), a = 2.51 - 2.43 * y, b = 0.03 - 0.59 * y;
        return (Math.sqrt(b * b + 0.56 * a * y) - b) / (2 * a);
    }) as [number, number, number];
}

const seen = new WeakSet<object>();
/** Lets this HD's sky show it while `golden.on`. Caves and rooms keep the light they have. Asking again does nothing. */
export function goldenHour(hd: any): void {
    const sky = hd?.sky as Sky | undefined;
    if (!sky || seen.has(sky) || typeof sky.update !== "function") return;
    seen.add(sky);
    const update = sky.update.bind(sky);
    /** HD tells one place from the next by its area, so each gets one golden copy, not one for every frame. */
    let copies = new WeakMap<object, Area>(), last = "";
    sky.update = (options, light, frame) => {
        const at = frame.position ?? [0, 0];
        home.here = within(home.land, at);
        const { sun, light: ours } = home.here ? home : within(throne.land, at) ? throne : golden;
        const { area } = frame, profile = area?.profile as { sunAngles?: unknown } | string | undefined;
        if (!golden.on || !area?.hasSky || (typeof profile === "object" ? profile.sunAngles : profile && profile !== "GIELINOR")) return update(options, light, frame);
        if (last !== sun.join()) { last = sun.join(); copies = new WeakMap(); }
        let copy = copies.get(area);
        if (!copy) copies.set(area, copy = { ...area, profile: { parent: "GIELINOR", ...(typeof profile === "object" ? profile : {}), ...golden.sky, sunAngles: sun } });
        update(options, { ...light, ...ours }, { ...frame, area: copy, fogColor: golden.haze });
    };
}
