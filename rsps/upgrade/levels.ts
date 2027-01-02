/** A place's upgraded items, as the server sends them: [slot, item, level]. */
type Levels = [slot: number, item: number, level: number][];
type Place = "pack" | "worn" | "bank" | "mine" | "theirs";

const uid = (group: number, file: number) => (group << 16) | file;
/** Where the game shows a place's items, one after the other. */
const LISTS = new Map<number, Place>([
    ...[149, 15, 301, 336, 467].flatMap((group) => [0, 3].map((file): [number, Place] => [uid(group, file), "pack"])),
    [uid(12, 12), "bank"], [uid(335, 25), "mine"], [uid(335, 28), "theirs"],
]);
/** The slots of what one wears, in the order in which the game's two windows have them. */
const WORN = [0, 1, 2, 3, 4, 5, 7, 9, 10, 12, 13];
const WORN_AT = new Map([[387, 15], [84, 10]].flatMap(([group, first]) => WORN.map((slot, i): [number, number] => [uid(group, first + i), slot])));

/** The level of an ascended weapon: one above (V). */
export const ASCENDED = 6;
/** The name of an ascended weapon in place of its own at the end of a menu's line, as `named` in Rules.Upgrade.js has it: "Use Coins -> Ascended Zaryte Crossbow". */
export const ascend = (words: string): string => words.replace(/(\s*)([^<>]+?)(<\/col>)?$/, (whole, space: string, name: string, end = "") =>
    name.startsWith("Ascended ") ? whole : `${space}Ascended ${name.replace(/^ascension /i, "").replace(/(^|[\s-])(?!(?:of|the) )([a-z])/g, (_, before: string, letter: string) => before + letter.toUpperCase())}${end}`);

const known = new Map<string, number>(), souls = new Map<string, number>();
const keyOf = (place: Place, slot: number, item: number) => `${place}:${slot}:${item}`;

/** Takes over what the server says. */
export function setLevels({ souls: held = {}, ...places }: Partial<Record<Place, Levels>> & { souls?: Partial<Record<Place, Levels>> }): void {
    for (const [counts, lists] of [[known, places], [souls, held]] as const) {
        counts.clear();
        for (const [place, list] of Object.entries(lists) as [Place, Levels][]) for (const [slot, item, count] of list) counts.set(keyOf(place, slot, item), count);
    }
}

function countAt(counts: Map<string, number>, widget: number, slot: number, item: number): number | undefined {
    if (!counts.size) return undefined;
    const worn = WORN_AT.get(widget);
    if (worn !== undefined) return counts.get(keyOf("worn", worn, item));
    const place = LISTS.get(widget);
    return place && counts.get(keyOf(place, slot, item));
}
/** The level of the item in a part of a window, or 0. */
export const levelAt = (widget: number, slot: number, item: number): number => countAt(known, widget, slot, item) ?? 0;
/** How many souls the weapon there holds, or undefined for anything that holds none. */
export const soulsAt = (widget: number, slot: number, item: number): number | undefined => countAt(souls, widget, slot, item);
