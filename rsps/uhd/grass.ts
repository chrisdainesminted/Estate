/** UHD's grass: fuller, a little taller, and lit up at the tips. HD's own blades, only more of them: without this, HD draws them its own way. */
export const grass = {
    /** Times as many blades on a tile, and tufts to stand in. */
    many: 3.5, tufts: 5,
    tall: 1.3, wide: 1.35,
    /** How much red, green and blue the tips have beside HD's. The foot of a blade stays dark. */
    red: 1.2, green: 1.7, blue: 1.5,
    /** The game paints steep slopes almost black. Ground and grass keep at least this much light (0 to 1, before HD's own). */
    least: 0.02,
};
const PLACE = "uhdGrass", plain: typeof grass = { many: 1, tufts: 1, tall: 1, wide: 1, red: 1, green: 1, blue: 1, least: 0 };
const now = `(globalThis.${PLACE}??${JSON.stringify(plain)})`;

/** From here on HD draws the blades of tiles that come into view like this, or its own way again. */
export function lush(on: boolean): void { (globalThis as Record<string, unknown>)[PLACE] = on ? grass : undefined; }

/** Where HD's code settles the blades and lights the ground. A version of HD without these lines keeps its own. */
const LINES: [string, string][] = [
    ["$6=6e4,z6=24", "$6=16e4,z6=24"],
    ["Math.ceil(z6*Lo(", `Math.ceil(z6*${now}.many*Lo(`],
    // Where grass meets water or a path, blades grow on its own part of the tile, up to the very edge (rs/ground.ts).
    ["if(d.getGroundMaterial(h,D,I)!==1||", "if(d.getGroundMaterial(h,D,I)!==1&&!d.partlyGrass?.(h,D,I)||"],
    ["_=(L+.5)/z6;", `_=(L+.5)/(z6*${now}.many);`],
    ["a5(f,u,r*31+L%U6)", `a5(f,u,r*31+L%(U6*${now}.tufts))`],
    ["let C=.07+a0(F,24)*a0(A,8)*.17+a0(d,L%U6*8)*.04,R=.008+a0(A,16)*.007,", `let Q=${now},here=t.grassAt?.(r,a,n,T-f,y-u)===false?0:1,C=(.07+a0(F,24)*a0(A,8)*.17+a0(d,L%U6*8)*.04)*Q.tall*here,R=(.008+a0(A,16)*.007)*Q.wide*here,`],
    ["let O=c*x2[0],", `let lift=Math.hypot(1,${now}.least/Math.max(c,g,m,.001));c*=lift;g*=lift;m*=lift;let O=c*x2[0],`],
    // HD keeps winter in this place; below zero it means the grass is ours.
    ['this.uniforms[B5+3]=n==="WINTER"?1:0,', 'this.uniforms[B5+3]=n==="WINTER"?1:globalThis.uhdGrass?-1:0,'],
    ["    let base = pow(max(surfaceIn, vec3<f32>(0.0)), vec3<f32>(2.2));\n    let mode", `    var base = pow(max(surfaceIn, vec3<f32>(0.0)), vec3<f32>(2.2));
    if (groundNormal.z > 0.0 && hd.u_hdAmbient.w < -0.5) {
        base *= length(vec2<f32>(1.0, ${grass.least} / max(max(base.r, max(base.g, base.b)), 0.001)));
    }
    let mode`],
    ["Dt[0]*P)*W*1.15,", "Dt[0]*P)*W*1.15*Q.red,"],
    ["Dt[1]*P)*W*1.15,", "Dt[1]*P)*W*1.15*Q.green,"],
    ["Dt[2]*P)*W*1.15,", "Dt[2]*P)*W*1.15*Q.blue,"],
];
export function thicker(code: string): string {
    if (LINES.some(([line]) => code.split(line).length !== 2)) return code;
    return LINES.reduce((text, [line, ours]) => text.replace(line, () => ours), code);
}
