/** What UHD adds to our normal look, by the names HD saves its settings under. */
export const UHD: Readonly<Record<string, string>> = {
    objectTextures: "true",
    groundTextures: "true",
    textureResolution: "RES_256",
    normalMapping: "true",
    parallaxOcclusionMappingToggle: "true",
    groundBlendingv2: "ON",
    recolorGroundObjects: "true",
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

/** The part of the client's settings that this needs. */
export interface Settings {
    getConfiguration(group: string, key: string): string | undefined;
    setConfiguration(group: string, key: string, value: string): void;
    unsetConfiguration(group: string, key: string): void;
}
const OURS = "uhd2010", BEFORE = "before";

/** Remembers what the player had, and puts UHD in its place. While it stays on, changes the player makes are left alone. */
export function turnOn(settings: Settings, hd = true): void {
    if (settings.getConfiguration(OURS, BEFORE)) return;
    const before = Object.fromEntries(Object.keys(UHD).map((key) => [key, settings.getConfiguration("hd", key) ?? null]));
    settings.setConfiguration(OURS, BEFORE, JSON.stringify({ hd, before }));
    for (const [key, value] of Object.entries(UHD)) settings.setConfiguration("hd", key, value);
}

/** Puts back what the player had, but for what they changed themselves since. Answers whether HD was on before. */
export function turnOff(settings: Settings): boolean {
    const saved = settings.getConfiguration(OURS, BEFORE);
    if (!saved) return true;
    const { hd, before } = JSON.parse(saved) as { hd: boolean; before: Record<string, string | null> };
    for (const [key, value] of Object.entries(before)) {
        if (settings.getConfiguration("hd", key) !== UHD[key]) continue;
        if (value === null) settings.unsetConfiguration("hd", key); else settings.setConfiguration("hd", key, value);
    }
    settings.unsetConfiguration(OURS, BEFORE);
    return hd;
}
