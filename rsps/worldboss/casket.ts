import type { WidgetManager } from "../../../widgets/WidgetManager";

/**
 * What the server says when a casket opens. All are numbers of parts of the window: the casket, which gets the model
 * `open`; the light behind it and the flash; and what lies in it, each thing with all of its parts.
 */
export type CasketNews = { casket: number; open: number; rays: number; flash: number; things: number[][]; end: number[] };

const SHAKES = 1100, FLASH = 700, RISE = 260, NEXT = 90, FULL = 65536, TURN = 60_000, CLEAR = 255, PICTURE = 5;
const slowing = (part: number) => 1 - (1 - part) ** 3;
const within = (value: number) => Math.min(1, Math.max(0, value));

/** Opens a casket: it shakes harder and harder, bursts open in a flash, and then what was in it rises out of the light. */
export class CasketBurst {
    private frame = 0;
    private homes = new Map<number, [number, number]>();

    constructor(private readonly widgets: () => WidgetManager | null | undefined) {}

    stop(): void {
        cancelAnimationFrame(this.frame);
    }

    start(news: CasketNews): void {
        this.stop();
        this.homes.clear();
        const begun = performance.now(), all = news.things.length;
        const step = () => {
            if (!this.widgets()?.getWidgetByUid(news.casket)) return;
            const time = performance.now() - begun, since = time - SHAKES, shaking = within(time / SHAKES) ** 2;
            if (since < 0) {
                this.move(news.casket, Math.sin(time / 21) * 9 * shaking, Math.cos(time / 17) * 4 * shaking);
                // All but unseen, so that every picture has been fetched by the time it bursts open.
                for (const uid of [news.rays, news.flash, ...news.things.flat(), ...news.end]) if (this.isPicture(uid)) this.set(uid, { hidden: false, isHidden: false, transparency: CLEAR - 1 });
            } else {
                this.move(news.casket, 0, 0);
                this.set(news.casket, { modelId: news.open });
                this.set(news.flash, { hidden: since > FLASH, isHidden: since > FLASH, transparency: Math.round(CLEAR * within(since / FLASH)) });
                this.set(news.rays, { hidden: false, isHidden: false, transparency: Math.round(CLEAR * (1 - 0.85 * within(since / 400))), spriteAngle: Math.round(((since % TURN) / TURN) * FULL) & 0xffff });
                news.things.forEach((parts, i) => {
                    const part = within((since - 180 - i * NEXT) / RISE);
                    if (part <= 0) return;
                    for (const uid of parts) { this.show(uid); this.move(uid, 0, Math.round(26 * (1 - slowing(part)))); }
                });
                if (since > 180 + all * NEXT + RISE) for (const uid of news.end) this.show(uid);
            }
            this.frame = requestAnimationFrame(step);
        };
        step();
    }

    private isPicture(uid: number): boolean {
        return (this.widgets()?.getWidgetByUid(uid) as any)?.type === PICTURE;
    }

    private show(uid: number): void {
        this.set(uid, { hidden: false, isHidden: false, ...(this.isPicture(uid) && { transparency: 0 }) });
    }

    /** So far from where the server put it. */
    private move(uid: number, x: number, y: number): void {
        const widget = this.widgets()?.getWidgetByUid(uid) as any;
        if (!widget) return;
        if (!this.homes.has(uid)) this.homes.set(uid, [widget.rawX ?? widget.x ?? 0, widget.rawY ?? widget.y ?? 0]);
        const [homeX, homeY] = this.homes.get(uid)!, rawX = Math.round(homeX + x), rawY = Math.round(homeY + y);
        this.set(uid, { rawX, rawY, x: rawX, y: rawY });
    }

    private set(uid: number, change: Record<string, number | boolean>): void {
        const manager = this.widgets(), widget = manager?.getWidgetByUid(uid) as any;
        if (!manager || !widget || Object.entries(change).every(([key, value]) => widget[key] === value)) return;
        Object.assign(widget, change);
        manager.invalidateWidgetRender(widget);
    }
}
