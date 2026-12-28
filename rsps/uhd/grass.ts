/** UHD's grass: fuller, a little taller, and lit up at the tips. HD's own blades, only more of them: without this, HD draws them its own way. */
export const grass = {
    /** Times as many blades on a tile, and tufts to stand in. */
    many: 3.5, tufts: 5,
    tall: 1.3, wide: 1.35,
    /** How much red, green and blue the tips have beside HD's. The foot of a blade stays dark. */
    red: 1.2, green: 1.7, blue: 1.5,
};
const PLACE = "uhdGrass", plain: typeof grass = { many: 1, tufts: 1, tall: 1, wide: 1, red: 1, green: 1, blue: 1 };
const now = `(globalThis.${PLACE}??${JSON.stringify(plain)})`;

/** From here on HD draws the blades of tiles that come into view like this, or its own way again. */
export function lush(on: boolean): void { (globalThis as Record<string, unknown>)[PLACE] = on ? grass : undefined; }

/** Where HD's code settles the blades. A version of HD without these lines keeps its own grass. */
const LINES: [string, string][] = [
    ["$6=6e4,z6=24", "$6=16e4,z6=24"],
    ["Math.ceil(z6*Lo(", `Math.ceil(z6*${now}.many*Lo(`],
    ["_=(L+.5)/z6;", `_=(L+.5)/(z6*${now}.many);`],
    ["a5(f,u,r*31+L%U6)", `a5(f,u,r*31+L%(U6*${now}.tufts))`],
    ["let C=.07+a0(F,24)*a0(A,8)*.17+a0(d,L%U6*8)*.04,R=.008+a0(A,16)*.007,", `let Q=${now},C=(.07+a0(F,24)*a0(A,8)*.17+a0(d,L%U6*8)*.04)*Q.tall,R=(.008+a0(A,16)*.007)*Q.wide,`],
    ["Dt[0]*P)*W*1.15,", "Dt[0]*P)*W*1.15*Q.red,"],
    ["Dt[1]*P)*W*1.15,", "Dt[1]*P)*W*1.15*Q.green,"],
    ["Dt[2]*P)*W*1.15,", "Dt[2]*P)*W*1.15*Q.blue,"],
];
export function thicker(code: string): string {
    return LINES.every(([line]) => code.split(line).length === 2) ? LINES.reduce((text, [line, ours]) => text.replace(line, () => ours), code) : code;
}
