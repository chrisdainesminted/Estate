// The login screen's own look: our picture, logo, box, buttons and spirit-blue flames, in place
// of the game's. What the screen says and does stays the client's own.
import type { LoginRendererHost, RenderContext } from "../renderer/host";

const FOLDER = `${(process.env.PUBLIC_URL ?? "").replace(/\/$/, "")}/title`;
export const LOGO_FILE = `${FOLDER}/logo.png`;
/** How wide the logo is drawn, in pixels of the classic 765-wide screen. */
const LOGO_WIDTH = 452;

/**
 * From blue up through teal to white. The game thins a flame out where it is weak, so on our bright sky even that
 * has to be a light colour: a dark one looks like smoke. The two after it are what they flash to.
 */
export const FLAMES: number[][] = [
    [0x2f9fd8, 0x3dbbe6, 0x86e0f2, 0xe4ffff, 0xffffff],
    [0x9a5cf0, 0xb277ff, 0xcf9cff, 0xf4e4ff, 0xffffff],
    [0x2fc79a, 0x46e0ac, 0x8cf2cc, 0xe6fff4, 0xffffff],
];

export async function loadPicture(host: LoginRendererHost): Promise<boolean> {
    try {
        const response = await fetch(`${FOLDER}/login.jpg`);
        if (!response.ok) return false;
        host.titleBackgroundImage = await createImageBitmap(await response.blob());
        host.titleBackgroundFromCache = false;
        return true;
    } catch {
        return false;
    }
}

export function logoSize(image: HTMLImageElement | undefined): { width: number; height: number } {
    if (!image?.width) return { width: 0, height: 0 };
    return { width: LOGO_WIDTH, height: Math.round((image.height * LOGO_WIDTH) / image.width) };
}

/** A plate of dark metal with a bronze edge. */
function plate(ctx: RenderContext, x: number, y: number, w: number, h: number, top: string, bottom: string, edge = 1): void {
    ctx.fillStyle = "#0b0810";
    ctx.fillRect(x, y, w, h);
    const bronze = ctx.createLinearGradient(x, y, x, y + h);
    bronze.addColorStop(0, "#c99a55");
    bronze.addColorStop(0.5, "#7d5528");
    bronze.addColorStop(1, "#4b2f17");
    ctx.fillStyle = bronze;
    ctx.fillRect(x + 1, y + 1, w - 2, h - 2);
    ctx.fillStyle = "#120d18";
    ctx.fillRect(x + 1 + edge, y + 1 + edge, w - 2 - edge * 2, h - 2 - edge * 2);
    const face = ctx.createLinearGradient(x, y, x, y + h);
    face.addColorStop(0, top);
    face.addColorStop(1, bottom);
    ctx.fillStyle = face;
    ctx.fillRect(x + 2 + edge, y + 2 + edge, w - 4 - edge * 2, h - 4 - edge * 2);
}

function diamond(ctx: RenderContext, x: number, y: number, size: number, colour: string): void {
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.moveTo(x, y - size);
    ctx.lineTo(x + size, y);
    ctx.lineTo(x, y + size);
    ctx.lineTo(x - size, y);
    ctx.closePath();
    ctx.fill();
}

/** The box everything is written in. The picture shows through it a little. */
export function drawBox(host: LoginRendererHost, ctx: RenderContext): void {
    const x = host.LOGIN_BOX_X;
    const y = host.TITLEBOX_Y;
    const w = host.titleboxSprite?.subWidth || host.TITLEBOX_FALLBACK_WIDTH;
    const h = host.titleboxSprite?.subHeight || host.TITLEBOX_FALLBACK_HEIGHT;
    ctx.save();
    ctx.globalAlpha = 0.9;
    plate(ctx, x, y, w, h, "#2a2135", "#15101c", 2);
    ctx.globalAlpha = 1;
    // A second, thin line inside, and a stud in each corner.
    ctx.strokeStyle = "rgba(201, 154, 85, 0.35)";
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 9.5, y + 9.5, w - 19, h - 19);
    for (const cx of [x + 10, x + w - 10]) {
        for (const cy of [y + 10, y + h - 10]) {
            diamond(ctx, cx, cy, 7, "#0b0810");
            diamond(ctx, cx, cy, 5.5, "#b98544");
            diamond(ctx, cx, cy, 2.5, "#7fe9f2");
        }
    }
    ctx.restore();
}

/** A button without its words. */
export function drawPlate(ctx: RenderContext, x: number, y: number, w: number, h: number): void {
    plate(ctx, x, y, w, h, "#4a3a2a", "#241a14");
    ctx.fillStyle = "rgba(255, 226, 170, 0.12)";
    ctx.fillRect(x + 3, y + 3, w - 6, Math.floor(h / 2) - 3);
}

/** A strip to type in, behind a line of text that stands at `y`. */
export function drawField(ctx: RenderContext, x: number, y: number, w: number, active: boolean): void {
    ctx.fillStyle = active ? "rgba(127, 233, 242, 0.16)" : "rgba(0, 0, 0, 0.35)";
    ctx.fillRect(x, y - 12, w, 15);
}
