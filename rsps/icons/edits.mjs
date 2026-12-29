/**
 * What the chat icons change in TSPS's game page: [file, [[from, to]…]]. Its icons are pictures of 32 dots at most,
 * which an enlarged interface blows up. A world can send the outline of one instead, or a larger
 * picture, and the page draws that at the size it is seen at.
 */
const STORE = "client/common/gamemode/GamemodeContentStore.ts", TREE = "client/widgets/gl/widgetsGl/renderWidgetTree.ts";
const RESOLVER = `        const inlineImageResolver = (imgId: number) => {
            const icon = tc.getSpriteCanvas("mod_icons", imgId | 0);
            if (!icon) return undefined;
            return { canvas: icon, width: icon.width, height: icon.height };
        };
`;
const FINE = RESOLVER.replace("(imgId: number) => {\n", "(imgId: number) => {\n            const fine = getFineModIcon(imgId, rootScaleX);\n            if (fine) return fine;\n");
export const ICON_EDITS = [
  [STORE, [
    ['import { GearVisualRegistry } from "../../custom/items/GearVisualRegistry";\n', 'import { GearVisualRegistry } from "../../custom/items/GearVisualRegistry";\nimport { shrink as shrinkPicture, wideAt } from "../../game/plugins/icons2010/crisp";\n'],
    ["    height: number;\n    rgba: string;\n};\n", "    height: number;\n    rgba: string;\n    /** Filled outlines, in the icon's own dots, in place of `rgba`. */\n    shape?: CustomModIconPart[];\n    /** The address of a larger PNG of the game page's own, in place of `rgba`. It stands at the bottom left. */\n    picture?: string;\n};\n\ntype CustomModIconPart = { fill: string; points: Array<[number, number]> };\n"],
    ["pixels: Uint8ClampedArray; canvas?: HTMLCanvasElement };\n", `pixels: Uint8ClampedArray; canvas?: HTMLCanvasElement; shape?: CustomModIconPart[]; picture?: HTMLImageElement; drawn?: Map<number, HTMLCanvasElement> };
const isModIconShape = (shape: unknown): shape is CustomModIconPart[] => Array.isArray(shape) && shape.length > 0 && shape.length <= 64 && shape.every((part) =>
    typeof part?.fill === "string" && Array.isArray(part.points) && part.points.length <= 256 &&
    part.points.every((point: unknown) => Array.isArray(point) && point.length === 2 && point.every(Number.isFinite)));

/** A picture of the game page's own, as /icons/raider.png. */
const OWN_PNG = /^\\/[a-z0-9-]+\\/[a-z0-9-]+\\.png$/;

/** Draws an icon's outlines or picture \`scale\` times its size, once for each size. */
function drawModIconShape(entry: CustomModIconEntry, scale: number): HTMLCanvasElement | undefined {
    const size = Math.max(1, Math.min(10, Math.ceil(scale) || 1));
    const drawn = (entry.drawn ??= new Map());
    const known = drawn.get(size);
    if (known || typeof document === "undefined") return known;
    if (entry.picture && !entry.picture.naturalWidth) return undefined;
    const canvas = document.createElement("canvas");
    canvas.width = entry.width * size;
    canvas.height = entry.height * size;
    const ctx = canvas.getContext("2d");
    if (!ctx) return undefined;
    if (entry.picture) {
        const { naturalWidth: width, naturalHeight: height } = entry.picture;
        const large = document.createElement("canvas");
        large.width = width;
        large.height = height;
        const pen = large.getContext("2d");
        if (!pen) return undefined;
        pen.drawImage(entry.picture, 0, 0);
        const wide = Math.min(canvas.width, wideAt(width, height, canvas.height));
        const small = ctx.createImageData(wide, canvas.height);
        small.data.set(shrinkPicture(pen.getImageData(0, 0, width, height).data, width, height, wide, canvas.height));
        ctx.putImageData(small, 0, 0);
        drawn.set(size, canvas);
        return canvas;
    }
    ctx.scale(size, size);
    for (const { fill, points } of entry.shape ?? []) {
        ctx.fillStyle = fill;
        ctx.beginPath();
        for (const [x, y] of points) ctx.lineTo(x, y);
        ctx.closePath();
        ctx.fill();
    }
    drawn.set(size, canvas);
    return canvas;
}

/** An icon sent as outlines, as sharp as something drawn \`scale\` times its size can be. */
export function getFineModIcon(frame: number, scale: number): { canvas: HTMLCanvasElement; width: number; height: number; drop: number } | undefined {
    const entry = customModIcons.get(frame | 0);
    const canvas = (entry?.shape || entry?.picture) && drawModIconShape(entry, scale);
    // The feet of the letters are a dot below the line that pictures stand on.
    return entry && canvas ? { canvas, width: entry.width, height: entry.height, drop: entry.height <= 16 ? 1 : 0 } : undefined;
}

`],
    ["    if (!entry) return undefined;\n    if (entry.canvas) return entry.canvas;\n", "    if (!entry) return undefined;\n    if (entry.shape || entry.picture) return drawModIconShape(entry, 1);\n    if (entry.canvas) return entry.canvas;\n"],
    ["                        !Number.isInteger(height) || height <= 0 || height > 32 ||\n                        typeof row?.rgba !== \"string\") continue;\n", `                        !Number.isInteger(height) || height <= 0 || height > 32) continue;
                    if (isModIconShape(row?.shape)) {
                        customModIcons.set(frame, { width, height, pixels: new Uint8ClampedArray(0), shape: row.shape });
                        continue;
                    }
                    if (typeof row?.picture === "string" && OWN_PNG.test(row.picture) && typeof Image !== "undefined") {
                        const picture = new Image();
                        picture.src = row.picture;
                        customModIcons.set(frame, { width, height, pixels: new Uint8ClampedArray(0), picture });
                        continue;
                    }
                    if (typeof row?.rgba !== "string") continue;
`],
  ]],
  [TREE, [
    ["import { getLeagueLockedAreas } from", "import { getFineModIcon, getLeagueLockedAreas } from"],
    ...["        return UI_drawWrappedTextGL(\n", "        UI_drawTextGL(\n            glr,\n            opts.fontLoader,\n            text,\n            x,\n            y,\n            w,\n            h,\n            fontId,\n            color,\n            xAlign,\n            yAlign,\n            shadow,\n            alpha,\n            inlineImageResolver,\n"].map((call) => [RESOLVER + call, FINE + call]),
  ]],
  ["client/widgets/components/TextRenderer.ts", [
    [") => { canvas: HTMLCanvasElement; width: number; height: number } | undefined;\n", ") => { canvas: HTMLCanvasElement; width: number; height: number; drop?: number } | undefined;\n"],
    ["scaleRange(originY, baselineY - iconH, baselineY, scaleY);", "scaleRange(originY, baselineY - iconH + (icon.drop ?? 0), baselineY + (icon.drop ?? 0), scaleY);"],
  ]],
  ["client/widgets/gl/choose-option.ts", [
    ['import { getUiScale } from "../../ui/UiScale";\n', 'import { getFineModIcon } from "../../common/gamemode/GamemodeContentStore";\nimport { getUiScale } from "../../ui/UiScale";\n'],
    ["        setMenuIconSource((imgId) => {\n", "        setMenuIconSource((imgId) => {\n            const fine = getFineModIcon(imgId, getMenuRenderScale(canvas));\n            if (fine) return fine;\n"],
  ]],
];
