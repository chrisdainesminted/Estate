import type { WidgetNode } from "../../../widgets/WidgetNode";

/** A place's upgraded items, as the server sends them: [slot, item, level]. In the ring's own window a slot is the number of its picture. */
type Levels = [slot: number, item: number, level: number][];
type Place = "pack" | "worn" | "bank" | "mine" | "theirs" | "ring";
type Text = (text: string, x: number, y: number, w: number, h: number, font: number, color: number, xAlign: number, yAlign: number, shadow: boolean, alpha: number) => void;

const uid = (group: number, file: number) => (group << 16) | file;
/** Where the game shows a place's items, one after the other. */
const LISTS = new Map<number, Place>([
    ...[149, 15, 301, 336, 467].flatMap((group) => [0, 3].map((file): [number, Place] => [uid(group, file), "pack"])),
    [uid(12, 12), "bank"], [uid(335, 25), "mine"], [uid(335, 28), "theirs"],
]);
/** The slots of what one wears, in the order in which the game's two windows have them. */
const WORN = [0, 1, 2, 3, 4, 5, 7, 9, 10, 12, 13];
const WORN_AT = new Map([[387, 15], [84, 10]].flatMap(([group, first]) => WORN.map((slot, i): [number, number] => [uid(group, first + i), slot])));
/** The game's letters, in light purple. */
const FONT = 495, COLOUR = 0xe0a8ff;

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
    return counts.get(place ? keyOf(place, slot, item) : keyOf("ring", widget, item));
}
/** The level of the item in a part of a window, or 0. */
export const levelAt = (widget: number, slot: number, item: number): number => countAt(known, widget, slot, item) ?? 0;
/** How many souls the weapon there holds, or undefined for anything that holds none. */
export const soulsAt = (widget: number, slot: number, item: number): number | undefined => countAt(souls, widget, slot, item);

/** Writes "+3" in the corner of an upgraded item's picture, clear of the edge, where some places cut it off. */
export function drawLevel(node: WidgetNode, item: number, x: number, y: number, width: number, height: number, alpha: number, text: Text): void {
    const level = levelAt(node.id ?? node.uid, node.childIndex ?? -1, item);
    if (level) text(`+${level}`, x, y, width - 4, height, FONT, COLOUR, 2, 2, true, alpha);
}
