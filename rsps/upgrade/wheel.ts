import type { WidgetManager } from "../../../widgets/WidgetManager";

/** What the server says about the wheel of the upgrading station: `at` is where the chance fell, as a share of the wheel. */
export type WheelNews = { turn: "round" | "still" | "back"; at?: number; time?: number; won?: boolean; wheels: number[]; pointer: number; burst: number };

const FULL = 65536, ROUNDS = 7, PEGS = 20, FRAMES = 10, FRAME_MS = 65, BURST = 31222;
/** How far the pointer is knocked aside, and how far from a line the wheel stops at least. */
const KNOCK = 0.03, CLEAR = 0.006;
const slowing = (part: number) => 1 - Math.pow(1 - part, 3.2);

/** Turns the wheel: fast at first, then slower and slower, until the pointer stands where the chance fell. */
export class UpgradeWheel {
    private frame = 0;

    constructor(private readonly widgets: () => WidgetManager | null | undefined) {}

    tell(news: WheelNews): void {
        this.stop();
        if (news.turn === "round") this.round(news);
        else if (news.turn === "back") this.lay(news, 0, 0);
        else {
            if (this.last) this.lay(news, this.last, 0);
            this.burst(news);
        }
    }

    stop(): void {
        cancelAnimationFrame(this.frame);
    }

    private last = 0;

    private round(news: WheelNews): void {
        const start = performance.now(), time = news.time ?? 4000;
        const end = (this.last = ROUNDS - Math.min(1 - CLEAR, Math.max(CLEAR, news.at ?? 0)));
        let before = 0;
        const step = () => {
            const part = Math.min(1, (performance.now() - start) / time), turned = end * slowing(part);
            // Every peg that comes by knocks the pointer a little: less so once the wheel hardly moves.
            const speed = Math.min(1, (turned - before) * PEGS * 3), peg = (turned * PEGS) % 1;
            before = turned;
            this.lay(news, turned, part < 1 ? -KNOCK * speed * (1 - peg) : 0);
            if (part < 1) this.frame = requestAnimationFrame(step);
        };
        step();
    }

    private lay(news: WheelNews, turned: number, knock: number): void {
        const angle = Math.round((turned % 1) * FULL) & 0xffff;
        for (const uid of news.wheels) this.set(uid, { spriteAngle: angle });
        this.set(news.pointer, { spriteAngle: Math.round(knock * FULL) & 0xffff });
    }

    private burst(news: WheelNews): void {
        const start = performance.now(), first = BURST + (news.won ? 0 : FRAMES);
        const step = () => {
            const at = Math.floor((performance.now() - start) / FRAME_MS), over = at >= FRAMES;
            this.set(news.burst, { spriteId: first + Math.min(at, FRAMES - 1), hidden: over, isHidden: over });
            if (!over) this.frame = requestAnimationFrame(step);
        };
        step();
    }

    private set(uid: number, change: { spriteAngle?: number; spriteId?: number; hidden?: boolean; isHidden?: boolean }): void {
        const manager = this.widgets(), widget = manager?.getWidgetByUid(uid);
        if (!manager || !widget || Object.entries(change).every(([key, value]) => (widget as any)[key] === value)) return;
        Object.assign(widget, change);
        manager.invalidateWidgetRender(widget);
    }
}
