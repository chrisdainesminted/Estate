/** What UHD adds to our normal look, by the names HD saves its settings under. */
export const UHD: Readonly<Record<string, string>> = {
    objectTextures: "true",
    groundTextures: "true",
    grass: "true",
    textureResolution: "RES_256",
    normalMapping: "true",
    parallaxOcclusionMappingToggle: "true",
    groundBlendingv2: "ON",
    // Fallen leaves and tufts keep their own colour: in that of the ground they went black on the game's dark slopes.
    recolorGroundObjects: "false",
    windDisplacement: "true",
    characterDisplacement: "true",
    shadowResolution: "RES_4096",
    shadowFiltering: "PCSS",
    hdr: "true",
    ambientOcclusion: "true",
    bloom: "true",
    drawDistance: "90",
    detailDistance: "90",
};

/** Edges as smooth as 16 dots for each one on the screen: browsers give 4, and the world is drawn at twice the size, 2 by 2. */
export const X16: Readonly<Record<string, string>> = { antiAliasingMode: "MSAA_4", sceneResolutionScale: "200" };

/** The part of the client's settings that this needs. */
export interface Settings {
    getConfiguration(group: string, key: string): string | undefined;
    setConfiguration(group: string, key: string, value: string): void;
    unsetConfiguration(group: string, key: string): void;
}
const OURS = "uhd2010";
/** The switches, and where each keeps what the player had. */
const BEFORE = new Map([[UHD, "before"], [X16, "before16"]]);

/** Remembers what the player had, and puts the new look in its place. While it stays on, changes the player makes are left alone. */
export function turnOn(settings: Settings, hd = true, look = UHD): void {
    const place = BEFORE.get(look)!;
    if (settings.getConfiguration(OURS, place)) return;
    const before = Object.fromEntries(Object.keys(look).map((key) => [key, settings.getConfiguration("hd", key) ?? null]));
    settings.setConfiguration(OURS, place, JSON.stringify({ hd, before }));
    for (const [key, value] of Object.entries(look)) settings.setConfiguration("hd", key, value);
}

/** Puts back what the player had, but for what they changed themselves since. Answers whether HD was on before. */
export function turnOff(settings: Settings, look = UHD): boolean {
    const place = BEFORE.get(look)!, saved = settings.getConfiguration(OURS, place);
    if (!saved) return true;
    const { hd, before } = JSON.parse(saved) as { hd: boolean; before: Record<string, string | null> };
    for (const [key, value] of Object.entries(before)) {
        if (settings.getConfiguration("hd", key) !== look[key]) continue;
        if (value === null) settings.unsetConfiguration("hd", key); else settings.setConfiguration("hd", key, value);
    }
    settings.unsetConfiguration(OURS, place);
    return hd;
}
