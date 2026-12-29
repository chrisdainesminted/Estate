import type { OverheadTextEntry } from "../../../ui/devoverlay/Overlay";

const WHITE = 0xffffff;
type Host = {
    osrsClient: {
        playerEcs: { getName(index: number): string | undefined; getX(index: number): number; getY(index: number): number; getLevel(index: number): number; getWorldViewId(index: number): number; getServerIdForIndex?(index: number): number | undefined };
        followPlayerCamera?: boolean;
    };
    shouldRenderPlayerIndex(index: number): boolean;
    acquireOverheadTextEntry(): OverheadTextEntry;
    makeActorGroupKey(npc: boolean, id: number): number;
    resolvePlayerLogicalHeightTiles(index: number, usual: number | undefined): number;
};
/** Puts a player's name over their head, in the bold letters of what they say, which stands above it. */
export function appendName(host: Host, index: number, output: OverheadTextEntry[], most: number, footprint: number, height: number | undefined): void {
    const players = host.osrsClient.playerEcs, name = players.getName(index);
    // On a boat somebody stands in the boat's own measures: no name there. Nor in a film.
    if (!name || output.length >= most || host.osrsClient.followPlayerCamera === false || !host.shouldRenderPlayerIndex(index) || (players.getWorldViewId(index) | 0) >= 0) return;
    const entry = host.acquireOverheadTextEntry();
    Object.assign(entry, {
        worldX: players.getX(index) / 128, worldZ: players.getY(index) / 128, plane: players.getLevel(index) | 0, footprintRadius: footprint,
        groupKey: host.makeActorGroupKey(false, players.getServerIdForIndex?.(index) ?? 0),
        text: name, color: WHITE, colorId: undefined, effect: 0, pattern: undefined, modIcon: undefined, duration: 150, remaining: 150, life: 1,
        heightOffsetTiles: host.resolvePlayerLogicalHeightTiles(index, height),
    });
    output.push(entry);
}
