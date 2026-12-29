/**
 * The two world bosses at the top of the home page, alive: the game's own shapes, colours and movements, drawn by the
 * visitor's graphics card. Up is z, the camera looks along y, and one unit is one tile of the game.
 */
const TAU = Math.PI * 2, { sin, cos, min, max, abs, hypot, floor, random } = Math;
const clamp = (x, a = 0, b = 1) => min(b, max(a, x)), smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const hsl = (h, s, l) => (floor(h) << 10) | (floor(s) << 7) | floor(clamp(l, 2, 126));
const dice = (seed) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

// --- numbers in rows of four ---------------------------------------------------------------------------------------------
const times = (a, b) => { const out = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) out[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k]; return out; };
/** Stands something somewhere: turned about z, tipped over x and y first, `size` times as large and `tall` times as high. */
function place(x, y, z = 0, turn = 0, size = 1, tip = [0, 0], tall = 1) {
  const [a, b, c] = [turn, ...tip].map((d) => (d * Math.PI) / 180), rz = [cos(a), sin(a), 0, 0, -sin(a), cos(a), 0, 0, 0, 0, 1, 0, 0, 0, 0, 1], rx = [1, 0, 0, 0, 0, cos(b), sin(b), 0, 0, -sin(b), cos(b), 0, 0, 0, 0, 1], ry = [cos(c), 0, -sin(c), 0, 0, 1, 0, 0, sin(c), 0, cos(c), 0, 0, 0, 0, 1];
  return times([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1], times(rx, times(ry, times(rz, [size, 0, 0, 0, 0, size, 0, 0, 0, 0, size * tall, 0, 0, 0, 0, 1]))));
}
const NOWHERE = place(0, 0);
const at = (m, [x, y, z]) => [0, 1, 2, 3].map((r) => m[r] * x + m[4 + r] * y + m[8 + r] * z + m[12 + r]);
function view(eye, look, high, aspect) {
  const unit = (v) => { const l = hypot(...v); return v.map((n) => n / l); }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const f = unit(look.map((n, i) => n - eye[i])), r = unit(cross(f, [0, 0, 1])), u = cross(r, f), near = 0.5, far = 160;
  const see = [r[0], u[0], -f[0], 0, r[1], u[1], -f[1], 0, r[2], u[2], -f[2], 0, -dot(r, eye), -dot(u, eye), dot(f, eye), 1];
  return times([1 / (high * aspect), 0, 0, 0, 0, 1 / high, 0, 0, 0, 0, (far + near) / (near - far), -1, 0, 0, (2 * far * near) / (near - far), 0], see);
}

// --- the game's colours and light -------------------------------------------------------------------------------------------
/** A colour of the game as red, green and blue. */
function rgb(colour) {
  const h = ((colour >> 10) & 63) / 64 + 1 / 128, s = ((colour >> 7) & 7) / 8 + 1 / 16, l = (colour & 127) / 128, q = l < 0.5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q;
  return [h + 1 / 3, h, h - 1 / 3].map((t) => { t = (t + 1) % 1; return (t < 1 / 6 ? p + (q - p) * 6 * t : t < 1 / 2 ? q : t < 2 / 3 ? p + (q - p) * (2 / 3 - t) * 6 : p) ** 0.8; });
}
/** The light the game bakes into a shape, corner by corner. `points` are in the game's measures, with up negative. */
function bake(points, corners, colours, { ambient = 20, contrast = 20, way = [-50, -10, -50] } = {}) {
  const n = new Float32Array(points.length), many = new Float32Array(points.length / 3), out = new Float32Array(corners.length * 3), k = ((768 + contrast * 5) * hypot(...way)) / 256;
  for (let i = 0; i < corners.length; i += 3) {
    const [a, b, c] = [corners[i] * 3, corners[i + 1] * 3, corners[i + 2] * 3], u = [0, 1, 2].map((j) => points[b + j] - points[a + j]), v = [0, 1, 2].map((j) => points[c + j] - points[a + j]);
    const cross = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = hypot(...cross) || 1;
    for (const point of [a, b, c]) { for (let j = 0; j < 3; j++) n[point + j] += (cross[j] / l) * 256; many[point / 3]++; }
  }
  corners.forEach((point, i) => {
    const light = 64 + ambient + (n[point * 3] * way[0] + n[point * 3 + 1] * way[1] + n[point * 3 + 2] * way[2]) / (k * max(1, many[point])), colour = colours[floor(i / 3)] & 0xffff;
    out.set(rgb((colour & 0xff80) | clamp(floor(((colour & 127) * light) / 128), 2, 126)), i * 3);
  });
  return out;
}

// --- what the graphics card does -----------------------------------------------------------------------------------------------
const TONES = `const vec3 GOLD=vec3(1.,.70,.24),BLOOD=vec3(1.,.13,.07);vec3 tone(float x){return mix(GOLD,BLOOD,smoothstep(-5.,5.,x));}`;
const SOLID = [`#version 300 es
precision highp float;layout(location=0)in vec3 p;layout(location=1)in vec3 n;layout(location=2)in vec4 c;
uniform mat4 see,put;uniform float low,haze;uniform vec3 tint;uniform vec4 lamp[4],hue[4];uniform int lamps;out vec4 v;${TONES}
void main(){vec4 w=put*vec4(p,1.);vec3 N=normalize(mat3(put)*n+1e-6),b=c.rgb*tint,o=b*low;
for(int i=0;i<lamps;i++){float f;if(lamp[i].w<.5)f=pow(max(dot(N,normalize(lamp[i].xyz)),0.),hue[i].w);else{vec3 d=lamp[i].xyz-w.xyz;float r=length(d);f=max(dot(N,d/r),0.)/(1.+r*r/(hue[i].w*hue[i].w));}o+=(b*.8+.10)*hue[i].rgb*f;}
o=mix(o,c.rgb*1.5,c.a);float h=haze*smoothstep(7.,34.,w.y);o=mix(o,tone(w.x)*.16,h);v=vec4(min(o,vec3(1.5)),c.a*.85);gl_Position=see*w;}`,
`#version 300 es
precision mediump float;in vec4 v;out vec4 o;void main(){o=v;}`];
const FLAME = [`#version 300 es
precision highp float;layout(location=0)in vec3 p;layout(location=3)in vec4 s;layout(location=4)in vec4 q;
uniform mat4 see;uniform vec3 mouth,aim;uniform float now,from,to;out vec4 v;
void main(){float life=.62+.3*s.w,age=fract(now/life+s.x),born=now-age*life;float t=pow(age,.86);vec3 a=normalize(aim),b=normalize(cross(a,vec3(0.,0.,1.))),c=cross(a,b);float turn=s.y*6.2832+t*1.6,r=(.14+2.6*pow(t,1.25))*sqrt(s.z);
vec3 out_=b*cos(turn)+c*sin(turn),at=mouth+a*(t*length(aim)+.15)+out_*r+vec3(0.,0.,.9*t*t);at.z=max(at.z,.12+q.x*.5);vec3 w=normalize(a+out_*.45+vec3(0.,0.,.25)),u=normalize(cross(w,vec3(.3,.5,.8))),d=cross(w,u);
float on=step(from,born)*step(born,to),long_=(.5+1.5*t)*(.6+.65*q.y),wide=(.07+.3*t)*(.6+.6*q.z)*smoothstep(1.,.82,age);at+=(w*p.z*long_+(u*p.x+d*p.y)*wide)*on;
float hot=1.-min(1.,r/(.2+2.6*pow(t,1.2)))*.75-t*.35+(p.x*.5+p.y*.4)*.12;vec3 k=hot>.72?vec3(1.,.95,.62):hot>.42?vec3(1.,.76,.14):hot>.16?vec3(1.,.50,.05):vec3(.93,.22,.03);v=vec4(k,.55*smoothstep(1.,.5,age));gl_Position=on>.5?see*vec4(at,1.):vec4(2.,2.,2.,1.);}`, SOLID[1]];
const EMBER = [`#version 300 es
precision highp float;layout(location=0)in vec3 p;layout(location=3)in vec4 s;layout(location=4)in vec4 q;
uniform mat4 see;uniform float now,wide;uniform vec2 px;out vec4 v;${TONES}
void main(){float t=fract(s.w+now*(.02+.03*q.x));vec3 w=vec3((s.x-.5)*44.+sin(now*.5+q.y*40.)*.6,mix(-13.,14.,s.y),t*17.-.5);vec4 o=see*vec4(w,1.);float big=(q.z>.94?5.:1.3+2.2*q.z)*(1.+.3*sin(now*3.+q.y*60.))*wide,turn=now*(q.x-.5)*3.;mat2 m=mat2(cos(turn),sin(turn),-sin(turn),cos(turn));o.xy+=m*(p.xy*vec2(1.,1.3))*big/px*o.w;
float soft=q.z>.94?.35:1.;v=vec4(tone(w.x+(q.w-.5)*9.)*vec3(1.,1.1,1.)*soft*smoothstep(0.,.12,t)*smoothstep(1.,.7,t),.7);gl_Position=o;}`, SOLID[1]];
const FULL = `#version 300 es
precision highp float;out vec2 uv;void main(){uv=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);gl_Position=vec4(uv,.9999,1.);uv=uv*.5+.5;}`;
const SKY = [FULL, `#version 300 es
precision highp float;in vec2 uv;out vec4 o;uniform vec3 sun;uniform vec2 px;uniform float now,flash,rage;const vec3 GOLD=vec3(1.,.70,.24),RED=vec3(1.,.13,.07);
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float cloud(vec2 p){float a=0.,k=.5;for(int i=0;i<4;i++){a+=k*n(p);p=p*2.03+vec2(1.7,9.2);k*=.55;}return clamp((a-.32)*2.1,0.,1.);}
void main(){vec2 d=(uv-sun.xy)*vec2(px.x/px.y,1.);float R=sun.z,r=length(d),x=d.x/R,s=smoothstep(-.55,.55,x),out_=max(0.,r-R)/R;vec3 tone=mix(GOLD,RED,s);
float c=cloud(vec2(d.x*1.7-now*.012*(s*2.-1.),d.y*3.4+now*.006)/R*.55+4.);vec3 k=mix(vec3(.115,.085,.15),vec3(.13,.03,.045),s)*(1.2-.5*(1.-uv.y));
k+=tone*exp(-out_/.55)*.62*(.5+.75*c)*(1.+rage*.25*s);k+=tone*c*(.07+flash*.35*s);float g=atan(d.y,d.x)+now*.015;k+=tone*clamp(sin(g*9.+1.)*.5+sin(g*17.+2.2)*.4+sin(g*31.+.4)*.3,0.,1.)*exp(-out_*.92)*step(R,r)*.16;k+=RED*flash*s*.22;
vec2 cell=floor(uv*px/3.);k+=step(.9975,h(cell*.37))*step(R*1.45,r)*uv.y*(1.-s*.7)*(.25+.35*sin(now*2.+h(cell)*30.));
float in_=smoothstep(R+.0025,R-.0025,r);k=mix(k,vec3(.02,.013,.024)+tone*exp(-(R-r)/R*15.)*.18,in_);float e=(r-R)/R,edge=exp(-pow(e*86.,2.));vec3 lip=(tone*.55+.45)*edge+tone*exp(-abs(e)*17.)*.55;k+=lip;o=vec4(k,edge*.7);}`];
const BOLT = [`#version 300 es
precision highp float;layout(location=0)in vec4 p;uniform vec2 px;uniform vec3 sun;out vec4 v;uniform float power;void main(){vec2 at=sun.xy+vec2(p.x*px.y/px.x,p.y)*sun.z;v=vec4(vec3(1.,.62,.55),1.)*power*p.w;gl_Position=vec4(at*2.-1.,.9998,1.);}`, SOLID[1]];
const SHINE = [FULL, `#version 300 es
precision mediump float;in vec2 uv;out vec4 o;uniform sampler2D a;uniform vec2 step_;uniform float first;
void main(){if(first>.5){vec3 k=vec3(0.);for(int i=0;i<4;i++){vec4 t=texture(a,uv+step_*vec2(i&1,i>>1));float m=max(t.r,max(t.g,t.b)),l=min(t.r,min(t.g,t.b));k+=t.rgb*max(t.a,clamp(m-.66,0.,1.)*clamp((m-l)*1.6,0.,1.)*2.);}o=vec4(k*.25,1.);return;}
vec3 k=texture(a,uv).rgb*.2270;k+=(texture(a,uv+step_*1.3846).rgb+texture(a,uv-step_*1.3846).rgb)*.3162;k+=(texture(a,uv+step_*3.2308).rgb+texture(a,uv-step_*3.2308).rgb)*.0703;o=vec4(k,1.);}`];
const LAST = [FULL, `#version 300 es
precision highp float;in vec2 uv;out vec4 o;uniform sampler2D a,b,c;uniform vec2 px;uniform vec3 dark;uniform float now;
void main(){vec3 k=texture(a,uv).rgb+texture(b,uv).rgb*.62+texture(c,uv).rgb*.75;float g=dot(k,vec3(.3333));k=max(vec3(0.),g+(k-g)*1.08);k*=.74+.48*clamp(k,0.,1.);k*=1.1;
vec2 q=(uv-vec2(.5,.52))*vec2(1.67,1.42);k*=1.-.6*clamp(length(q)-.55,0.,1.);k*=1.-dark.x*smoothstep(dark.y,dark.z,uv.y);float r=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453);o=vec4(k+(r-.5)*.012,1.);}`];

/** Where he and the other stand on a tall screen: [across, away, up, turned], [across, away, turned]. */
const TALL = { sol: [-2.2, 4.5, 7.4, -30], ska: [2, 0.4, 40], rock: 2.6 };
/**
 * The way the camera goes as the page is scrolled, from 0 to 1. Each stop: how far, where the camera is, what it looks at,
 * how much it sees (up and down from the middle), and how dark the foot of the picture gets: [how much, from, to].
 */
const WAY = {
  wide: [
    [0, [0, -19.7, 1], [0, 0, 3.7], 0.375, [0.9, 0.27, 0.06]], [0.08, [0, -19.4, 1], [0, 0, 3.7], 0.375, [0.9, 0.27, 0.06]],
    [0.25, [-1, -14, 1.6], [-5.2, 0, 4.4], 0.36, [0.7, 0.34, 0]], [0.38, [2.4, -12.6, 2.6], [-5.4, 0, 4.7], 0.36, [0.7, 0.34, 0]],
    [0.53, [4, -15.5, 1.4], [6, 0, 4.4], 0.38, [0.7, 0.34, 0]], [0.65, [0.6, -15, 1.1], [6.4, 0, 4.9], 0.4, [0.7, 0.34, 0]],
    [0.78, [0, -13.4, 0.8], [0, 0, 4.4], 0.5, [0.6, 0.3, 0]], [0.84, [0, -12.6, 1.2], [0, 0, 5], 0.48, [0.5, 0.3, 0]], [0.93, [0.5, -12, 6], [0, 30, 14], 0.36, [0, 0.3, 0]], [1, [0.5, -6, 12], [0, 70, 21.6], 0.07, [0, 0.3, 0]],
  ],
  tall: [
    [0, [0, -25.5, 3], [0.3, 0, 3.1], 0.63, [1, 0.42, 0.3]], [0.08, [0, -25.5, 3], [0.3, 0, 3.1], 0.63, [1, 0.42, 0.3]],
    [0.25, [-4, -12, 7], [-2.4, 0, 10], 0.62, [0.95, 0.34, 0.14]], [0.38, [-5.5, -11, 9], [-2.4, 0, 10.4], 0.62, [0.95, 0.34, 0.14]],
    [0.53, [2.6, -17, 1.6], [2.7, 0, 3.2], 0.62, [0.95, 0.34, 0.14]], [0.65, [5, -17, 1.3], [2.8, 0, 3.8], 0.62, [0.95, 0.34, 0.14]],
    [0.78, [0, -15.5, 0.9], [0, 0, 5], 0.8, [0.95, 0.3, 0.1]], [0.84, [0, -15, 1.3], [0, 0, 5.4], 0.78, [0.9, 0.3, 0.1]], [0.93, [0, -20, 19], [0, 70, 21.6], 0.5, [0, 0.3, 0.1]], [1, [0, -12, 21], [0, 70, 21.6], 0.07, [0, 0.3, 0]],
  ],
};
/** Where on the way it is, without a jerk at any stop. */
function along(stops, part) {
  const flat = (stop) => stop.slice(1).flat(), i = max(0, min(stops.length - 2, stops.findIndex(([to]) => to >= part) - 1)), [a, b] = [stops[i], stops[i + 1]], long = b[0] - a[0], t = clamp((part - a[0]) / long), A = flat(a), B = flat(b);
  const slope = (j) => { const [before, after] = [stops[max(0, j - 1)], stops[min(stops.length - 1, j + 1)]], x = flat(before), y = flat(after), z = flat(stops[j]); return j === 0 || j === stops.length - 1 ? z.map(() => 0) : z.map((n, k) => ((n - x[k]) * (y[k] - n) <= 0 ? 0 : (y[k] - x[k]) / (after[0] - before[0]))); };
  const p = slope(i), q = slope(i + 1), t2 = t * t, t3 = t2 * t;
  return A.map((n, k) => (2 * t3 - 3 * t2 + 1) * n + (t3 - 2 * t2 + t) * long * p[k] + (3 * t2 - 2 * t3) * B[k] + (t3 - t2) * long * q[k]);
}
/** Whose part of the way it is. */
const partOf = (part) => (part > 0.15 && part < 0.43 ? "solgrim" : part >= 0.43 && part < 0.7 ? "skarn" : null);

/** `fetchShape(name)` answers the bytes of a shape, `pieces` those of the still things. */
export async function begin(canvas, { from, still = false, clock = null, onMove = () => {} }) {
  const gl = canvas.getContext("webgl2", { antialias: false, alpha: false, powerPreference: "high-performance", preserveDrawingBuffer: Boolean(clock) });
  if (!gl) throw new Error("This browser can't draw it.");
  const get = async (name) => { const answer = await fetch(`${from}/${name}`); if (!answer.ok) throw new Error(`No ${name}`); return answer; };
  const NAMES = ["solgrim", "skarn", "knight", "captain", "wizard", "ranger"];
  const [pieces, ...shapes] = await Promise.all([get("pieces.json").then((r) => r.json()), ...NAMES.map((name) => get(`${name}.shape`).then((r) => r.arrayBuffer()))]);

  function program([vs, fs]) {
    const make = (type, code) => { const s = gl.createShader(type); gl.shaderSource(s, code); gl.compileShader(s); return s; }, p = gl.createProgram();
    const parts = [make(gl.VERTEX_SHADER, vs), make(gl.FRAGMENT_SHADER, fs)];
    parts.forEach((part) => gl.attachShader(p, part)); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(parts.map((part) => gl.getShaderInfoLog(part)).join("") || gl.getProgramInfoLog(p));
    const spots = {}, spot = (name) => (name in spots ? spots[name] : (spots[name] = gl.getUniformLocation(p, name)));
    return { use: () => gl.useProgram(p), set: (all) => { for (const [name, value] of Object.entries(all)) { const l = spot(name); if (typeof value === "number") gl.uniform1f(l, value); else if (value.length === 16 && name !== "hue" && name !== "lamp") gl.uniformMatrix4fv(l, false, value); else gl[`uniform${name === "lamp" || name === "hue" ? 4 : value.length}fv`](l, value); } }, whole: (name, value) => gl.uniform1i(spot(name), value) };
  }
  const [solid, flame, ember, sky, bolt, shine, last] = [SOLID, FLAME, EMBER, SKY, BOLT, SHINE, LAST].map(program);
  const buffer = (data, use = gl.STATIC_DRAW) => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, use); return b; };
  const attribute = (spot, size, type, normal, stride, offset, each = 0) => { gl.enableVertexAttribArray(spot); gl.vertexAttribPointer(spot, size, type, normal, stride, offset); gl.vertexAttribDivisor(spot, each); };

  /** Corners of a shape with where they are, which way they face, and their colour. `body` is filled again and again when it moves. */
  function mesh(count, body, colours, moving) {
    const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
    const places = buffer(body, moving ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW); attribute(0, 3, gl.FLOAT, false, 24, 0); attribute(1, 3, gl.FLOAT, false, 24, 12);
    buffer(colours); attribute(2, 4, gl.UNSIGNED_BYTE, true, 0, 0); gl.bindVertexArray(null);
    return { vao, places, count };
  }
  /** Fills `body` from points that are already in tiles, with up as z. Half of each corner's way is its flat side's own: that keeps the facets the game has. */
  function fill(body, points, corners, sums) {
    sums.fill(0);
    for (let i = 0; i < corners.length; i += 3) {
      const a = corners[i] * 3, b = corners[i + 1] * 3, c = corners[i + 2] * 3, ux = points[b] - points[a], uy = points[b + 1] - points[a + 1], uz = points[b + 2] - points[a + 2], vx = points[c] - points[a], vy = points[c + 1] - points[a + 1], vz = points[c + 2] - points[a + 2];
      const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx, l = Math.sqrt(x * x + y * y + z * z) || 1;
      sums[a] += x; sums[a + 1] += y; sums[a + 2] += z; sums[b] += x; sums[b + 1] += y; sums[b + 2] += z; sums[c] += x; sums[c + 1] += y; sums[c + 2] += z;
      for (let k = 0; k < 3; k++) { const o = (i + k) * 6; body[o + 3] = x / l; body[o + 4] = y / l; body[o + 5] = z / l; }
    }
    for (let i = 0; i < corners.length; i++) {
      const p = corners[i] * 3, o = i * 6, l = Math.sqrt(sums[p] ** 2 + sums[p + 1] ** 2 + sums[p + 2] ** 2) || 1;
      for (let k = 0; k < 3; k++) { body[o + k] = points[p + k]; body[o + 3 + k] = body[o + 3 + k] * 0.5 + (sums[p + k] / l) * 0.5; }
    }
  }
  const paint = (colours, glow = () => 0) => { const out = new Uint8Array((colours.length / 3) * 4); for (let i = 0; i < colours.length / 3; i++) { for (let k = 0; k < 3; k++) out[i * 4 + k] = clamp(colours[i * 3 + k]) * 255; out[i * 4 + 3] = glow(floor(i / 3)) * 255; } return out; };

  // --- those that move ---------------------------------------------------------------------------------------------------------
  function actor(bytes, { light, shine: shines = 0 }) {
    const head = JSON.parse(new TextDecoder().decode(new Uint8Array(bytes, 0, 2048))), { points, faces, scale, moves } = head;
    const colours = new Uint32Array(bytes, 2048, faces), corners = new Uint16Array(bytes, 2048 + faces * 4, faces * 3), many = faces * 3 + ((faces * 3) % 2), places = new Int16Array(bytes, 2048 + faces * 4 + many * 2);
    const first = new Float32Array(points * 3), start = moves.stand.from * points * 3; for (let i = 0; i < first.length; i++) first[i] = (places[start + i] / 8) * scale * 128;
    const baked = bake(first, corners, colours, light);
    if (shines) colours.forEach((colour, i) => { if (colour >> 16) baked.set([...shines, ...shines, ...shines], i * 9); });
    const body = new Float32Array(faces * 18), now = new Float32Array(points * 3), before = new Float32Array(points * 3), sums = new Float32Array(points * 3), m = mesh(faces * 3, body, paint(baked, (i) => (colours[i] >> 16 ? 0.55 : 0)), true);
    const teeth = [...new Set([...corners].filter((_, i) => colours[floor(i / 3)] >> 16))];
    for (const move of Object.values(moves)) move.long = move.lengths.reduce((a, b) => a + b, 0);
    let move = "stand", since = -random() * 2000, rate = 1, changed = -1e9;
    const FADE = 220;
    const self = {
      ...m, moves, put: NOWHERE, teeth, points: now,
      /** `held`: [from, to, how long], the part of a movement that is drawn out, as shares of it. */
      play(name, time, speed = 1, held = null) { before.set(now); move = name; since = time; rate = speed; self.held = held; changed = time; },
      get move() { return move; },
      get since() { return since; },
      /** How long the movement takes in all. */
      takes(name, speed = 1, held = null) { return moves[name].long / speed + (held ? held[2] : 0); },
      go(time) {
        const m = moves[move]; let t = (time - since) * rate;
        if (move === "stand") t = ((t % m.long) + m.long) % m.long;
        else if (self.held) { const [a, b, long] = self.held, p = a * m.long, q = b * m.long, extra = long * rate; if (t > p) t = t < p + (q - p) + extra ? p + (q - p) * (0.5 - 0.5 * cos(((t - p) / (q - p + extra)) * Math.PI)) : t - extra; }
        if (move !== "stand" && t >= m.long) { self.play("stand", time, 1); return self.go(time); }
        let i = 0; while (i < m.lengths.length - 1 && t >= m.lengths[i]) t -= m.lengths[i++];
        const next = move === "stand" ? (i + 1) % m.lengths.length : min(i + 1, m.lengths.length - 1), part = clamp(t / m.lengths[i]), a = (m.from + i) * points * 3, b = (m.from + next) * points * 3, k = scale / 8, mix = smooth(0, FADE, time - changed);
        for (let p = 0; p < points * 3; p += 3) {
          const x = (places[a + p] + (places[b + p] - places[a + p]) * part) * k, y = (places[a + p + 1] + (places[b + p + 1] - places[a + p + 1]) * part) * k, z = (places[a + p + 2] + (places[b + p + 2] - places[a + p + 2]) * part) * k;
          now[p] = x; now[p + 1] = z; now[p + 2] = -y;
          if (mix < 1) for (let q = 0; q < 3; q++) now[p + q] = before[p + q] + (now[p + q] - before[p + q]) * mix;
        }
        fill(body, now, corners, sums); gl.bindBuffer(gl.ARRAY_BUFFER, m_.places); gl.bufferSubData(gl.ARRAY_BUFFER, 0, body);
      },
    }, m_ = m;
    return self;
  }
  // --- those that stand still -------------------------------------------------------------------------------------------------------
  function still_(points, faces, light, glow, shade) {
    const flat = new Float32Array(points.flat()), corners = faces.flatMap((f) => f.slice(0, 3)), colours = faces.map((f) => f[3]), up = new Float32Array(flat.length), body = new Float32Array(corners.length * 6);
    for (let i = 0; i < flat.length; i += 3) { up[i] = flat[i] / 128; up[i + 1] = flat[i + 2] / 128; up[i + 2] = -flat[i + 1] / 128; }
    fill(body, up, corners, new Float32Array(flat.length));
    const baked = light ? bake(flat, corners, colours, light) : new Float32Array(corners.flatMap((_, i) => rgb(colours[floor(i / 3)])));
    if (shade) corners.forEach((p, i) => { const s = shade(up[p * 3], up[p * 3 + 1]); for (let k = 0; k < 3; k++) baked[i * 3 + k] *= s; });
    return mesh(corners.length, body, paint(baked, glow));
  }
  const piece = (name, light, glow) => still_(pieces[name].points, pieces[name].faces, light, glow);
  const SOL = [-4.6, 0.8, 0], SKA = [5.2, 1.2], split = (y) => 0.55 * sin(y * 0.9) + 0.35 * sin(y * 2.3 + 1) - 0.1;
  function ground() {
    const next = dice(12), spread = (a) => (next() * 2 - 1) * a, P = [], F = [], grid = new Map(), cell = 0.8;
    for (let i = -34; i <= 34; i++) for (let j = -18; j <= 17; j++) {
      const x = i * cell + spread(0.2), y = j * cell + spread(0.2), far = abs(x - split(y)); grid.set(`${i},${j}`, P.length);
      P.push([x * 128, -(spread(0.05) - (far > 0.7 ? 0 : 0.55 * (1 - far / 0.7)) - max(0, abs(x) - 15) ** 1.5 * 0.09) * 128, y * 128]);
    }
    for (const [key, a] of grid) {
      const [i, j] = key.split(",").map(Number), [b, c, d] = [[i + 1, j], [i + 1, j + 1], [i, j + 1]].map((k) => grid.get(k.join()));
      if ([b, c, d].includes(undefined)) continue;
      for (const t of next() < 0.5 ? [[a, c, b], [a, d, c]] : [[a, d, b], [b, d, c]]) {
        const x = t.reduce((s, k) => s + P[k][0], 0) / 384, y = t.reduce((s, k) => s + P[k][2], 0) / 384, s = x - split(y), r = next();
        F.push([...t, abs(s) < 0.26 ? (r < 0.5 ? hsl(4, 7, 58 + r * 14) : hsl(1, 7, 46 + r * 10)) : abs(s) < 0.55 ? hsl(0, 3, 8 + r * 5) : s < 0 ? (hypot(x - SOL[0], y - SOL[1]) < 9.2 ? hsl(45, 1, 24 + r * 10) : hsl(47, 1, 16 + r * 8)) : hsl(0, 1, 15 + r * 9), abs(s) < 0.26 ? 1 : 0]);
      }
    }
    return still_(P, F, null, (i) => F[i][4] * 0.75, (x, y) => clamp(1.25 - max(0, y - 4) * 0.09 - max(0, -9 - y) * 0.13, 0.12, 1.3));
  }
  /** A rib of his cave by itself. */
  function rib(tall, lean, seed) {
    const next = dice(seed), line = [[0, 0, 0.42], [-0.06, 0.28, 0.38], [0.25, 0.55, 0.32], [1, 0.8, 0.23], [2, 0.96, 0.13], [2.9, 1, 0.02]], P = [], F = [], sides = 7;
    line.forEach(([o, u, w], k) => { for (let s = 0; s < sides; s++) { const a = (s / sides) * TAU; P.push([(o * lean + cos(a) * w * (k < 3 ? 1 : 0.8)) * 128, -(u * tall + (k < 3 ? 0 : -cos(a) * w * 0.6)) * 128, sin(a) * w * 128]); } });
    for (let k = 0; k < line.length - 1; k++) for (let s = 0; s < sides; s++) { const a = k * sides + s, b = k * sides + ((s + 1) % sides), c = b + sides, d = a + sides, colour = hsl(6, 2, 38 + (0.3 + next() * 0.3) * 46); F.push([a, b, c, colour], [a, c, d, colour]); }
    return still_(P, F, { ambient: 26, contrast: 24 });
  }
  const crackle = (glow) => ({ ambient: 34, contrast: 24, ...glow });
  const made = { gold: piece("gold"), broken: piece("broken"), low: piece("low"), shard: piece("shard", { ambient: 26, contrast: 30 }), inlay: piece("inlay", { ambient: 40 }, () => 0.12), fire: piece("fire", crackle(), (i) => ((pieces.fire.faces[i][3] >> 7) & 7) > 5 && (pieces.fire.faces[i][3] & 127) > 40 ? 0.9 : 0), heap: piece("heap", crackle()), heap2: piece("heap2", crackle()), star: piece("star", { ambient: 60, contrast: 24 }, () => 0.75), spikes: piece("spikes", { ambient: 40 }), ground: ground() };
  const next = dice(77), spread = (a, b) => a + next() * (b - a);
  /** What stands around them: [shape, where, colour over it, how much haze lies before it]. */
  const around = [[made.ground, NOWHERE, [1, 1, 1], 0], [made.inlay, place(SOL[0], SOL[1], 0.07, 0, 0.74), [1, 1, 1], 0]];
  for (const [name, x, y, turn, size] of [["gold", -14.6, 6.5, 10, 1.25], ["gold", -8.8, 10.2, 40, 1.3], ["broken", -3.6, 11.4, 20, 1.15], ["low", -17.5, 1.2, 70, 1.1], ["low", -11.6, -5.8, 30, 0.7], ["gold", -20.5, 9.4, 40, 1.35]]) around.push([made[name], place(x, y, 0, turn, size), [1, 0.95, 0.92], 1]);
  for (const [x, y, turn, tall, lean, seed] of [[4.4, 11.6, -120, 8.4, 1.2, 1], [9.4, 10.6, -150, 9, 1.2, 2], [13.8, 7.4, -170, 8.8, 1.2, 3], [16.8, 1.8, 170, 8.2, 1.1, 4], [20.5, 8.5, 170, 9.4, 1.2, 5]]) around.push([rib(tall, lean, seed), place(x, y, 0, turn), [1, 0.9, 0.86], 1]);
  for (const [name, x, y, turn, size] of [["fire", 11.6, -4.2, 0, 1], ["heap", 12.6, -7.2, 40, 1.1], ["heap2", 6.6, -5.4, 100, 1.1]]) around.push([made[name], place(x, y, 0, turn, size), [1, 1, 1], 0]);
  const isles = [[-24, 26, 12.5, 2.6, 30], [-12.5, 30, 17.5, 1.7, 100], [25, 28, 14.5, 2.4, 200], [13, 32, 18.5, 1.4, 60], [-31, 24, 5.5, 2.2, 10], [31, 22, 6.5, 2, 80]].map(([x, y, z, size, turn]) => ({ x, y, z, size, turn, tint: x < 0 ? [0.62, 0.5, 0.62] : [0.62, 0.34, 0.36], pace: spread(0.25, 0.5) }));
  const spikes = [[9.6, -2.6, 1], [11.2, -0.6, 1.5], [12.9, 0.9, 1.9], [14.6, 2.8, 2.2], [8.4, -5, 0.9], [6.4, -6.6, 0.7]].map(([x, y, size], i) => ({ x, y, size, turn: x * 77, wait: [120, 220, 330, 440, 160, 260][i] }));
  const rocks = Array.from({ length: 58 }, (_, i) => { const right = i < 44, q = next(), x = right ? SKA[0] + 1.5 + spread(0, 9) : spread(-13, -3); return { right, x, y: right ? spread(-7, 3) : spread(-6, 2), z: right ? 0.4 + 7.5 * next() ** 1.9 * (0.45 + (x - SKA[0]) / 9) : 0.3 + 3 * next() ** 2, size: right ? 0.07 + 0.24 * q ** 3 : 0.05 + 0.08 * q, turn: next() * 360, tip: [next() * 360, next() * 360], pace: spread(0.4, 1.1), spin: spread(-14, 14) }; });
  const stars = [[-19, 17, 0], [-23, 22, 2.6], [-4.5, 24, 5.1], [-13, 26, 7.4]].map(([x, y, wait]) => ({ x, y, wait }));

  // --- the two, and those who came for them -------------------------------------------------------------------------------------------
  const GOLD = [1, 0.72, 0.28], FIRE = [1, 0.5, 0.12], LAVA = [1, 0.34, 0.08], DOWN = [-30, -50, -30];
  const solgrim = actor(shapes[0], { light: { ambient: 12, contrast: 36, way: DOWN } }), skarn = actor(shapes[1], { light: { ambient: 14, contrast: 36, way: DOWN }, shine: [1, 0.42, 0.16] });
  solgrim.put = place(...SOL, -34, 1.14); skarn.put = place(...SKA, 0, 44, 1.16);
  const kinds = Object.fromEntries(NAMES.slice(2).map((name, i) => [name, actor(shapes[i + 2], { light: { ambient: 10, contrast: 36, way: DOWN } })]));
  const men = [["captain", 0, -6.4, 176], ["wizard", -1.75, -7, 196], ["ranger", 1.75, -7, 160], ["knight", -3.2, -6.2, 205], ["knight", 3.2, -6.2, 150]].map(([name, x, y, turn]) => ({ who: kinds[name], put: place(x, y, 0.05, turn) }));
  /** On a wide screen they stand side by side. On a tall one he has a rock above the other, so that both are large. */
  const rock = { put: NOWHERE, high: 0 };
  function stand(narrow) {
    const mix = (a, b) => a + (b - a) * narrow;
    [SOL[0], SOL[1], SOL[2]] = [mix(-4.6, TALL.sol[0]), mix(0.8, TALL.sol[1]), mix(0, TALL.sol[2])]; [SKA[0], SKA[1]] = [mix(5.2, TALL.ska[0]), mix(1.2, TALL.ska[1])];
    solgrim.put = place(...SOL, mix(-34, TALL.sol[3]), 1.14); skarn.put = place(...SKA, 0, mix(44, TALL.ska[2]), 1.16);
    around[1][1] = place(SOL[0], SOL[1], SOL[2] + 0.07, 0, mix(0.74, 0.5)); rock.high = narrow; rock.put = place(SOL[0], SOL[1], SOL[2] - 0.05, 20, TALL.rock);
  }
  /** What is seen of him in still moments. */
  const lampsOf = {
    solgrim: (fire) => [["sun", [0.75, 0.6, 0.55], GOLD, 1.9, 1.5], ["sun", [-0.1, -0.9, 0.5], [1, 0.85, 0.7], 0.35, 1], ["at", [SOL[0] - 4.5, SOL[1] - 4, SOL[2] + 1.2], FIRE, 0.7 + fire * 2, 5.5]],
    skarn: (rage) => [["sun", [-0.75, 0.6, 0.5], [1, 0.16, 0.1], 2.4 + rage * 0.8, 1.6], ["sun", [0.75, -0.45, 0.75], [1, 0.93, 0.84], 0.62, 1.4], ["at", [SKA[0] + 1.5, SKA[1] - 4.5, -0.4], LAVA, 1 + rage * 1.6, 3.6]],
    men: (fire) => [["sun", [0, 1, 0.35], [1, 0.55, 0.25], 1.1, 1.2], ["sun", [-0.8, 0.4, 0.2], GOLD, 0.7 + fire * 0.9, 1.5], ["sun", [0.8, 0.4, 0.2], [1, 0.12, 0.07], 0.9, 1.5]],
  };
  const setLamps = (lamps) => { const a = new Float32Array(16), b = new Float32Array(16); lamps.forEach(([kind, spot, colour, power, wide], i) => { a.set([...spot, kind === "sun" ? 0 : 1], i * 4); b.set([...colour.map((c) => c * power), wide], i * 4); }); solid.set({ lamp: a, hue: b }); solid.whole("lamps", lamps.length); };
  const show = (thing, put, tint = [1, 1, 1], haze = 0) => { solid.set({ put, tint, haze }); gl.bindVertexArray(thing.vao); gl.drawArrays(gl.TRIANGLES, 0, thing.count); };

  // --- fire, embers, lightning ------------------------------------------------------------------------------------------------------------
  function many(corners, count, seed) {
    const vao = gl.createVertexArray(), r = dice(seed); gl.bindVertexArray(vao); buffer(new Float32Array(corners)); attribute(0, 3, gl.FLOAT, false, 0, 0);
    buffer(new Float32Array(Array.from({ length: count * 8 }, () => r()))); attribute(3, 4, gl.FLOAT, false, 32, 0, 1); attribute(4, 4, gl.FLOAT, false, 32, 16, 1); gl.bindVertexArray(null);
    return { draw: () => { gl.bindVertexArray(vao); gl.drawArraysInstanced(gl.TRIANGLES, 0, corners.length / 3, count); } };
  }
  const splinter = [[1, 0], [0, 0.8], [-1, 0], [0, -0.8]].flatMap(([x, y], i, all) => { const [a, b] = all[(i + 1) % 4]; return [0, 0, -0.35, x, y, 0, a, b, 0, 0, 0, 0.65, a, b, 0, x, y, 0]; });
  const flames = many(splinter, 1500, 5), embers = many([0, -1.3, 0, 1, 0, 0, 0.3, 1, 0, 0, -1.3, 0, 0.3, 1, 0, -0.8, 0.2, 0], 340, 9);
  const bolts = { vao: gl.createVertexArray(), count: 0, at: -1e9 };
  gl.bindVertexArray(bolts.vao); bolts.places = buffer(new Float32Array(4 * 6 * 400), gl.DYNAMIC_DRAW); attribute(0, 4, gl.FLOAT, false, 0, 0); gl.bindVertexArray(null);
  function strike(time, r = random) {
    const out = [], go = (x, y, turn, left, wide) => {
      while (left > 0 && wide > 0.12 && out.length < 4 * 6 * 390) {
        const l = 0.04 + r() * 0.08, a = turn + (r() + r() - 1) * 0.9, nx = x + cos(a) * l, ny = y - sin(a) * l, w = wide * 0.0062, ox = sin(a) * w, oy = cos(a) * w;
        out.push(x - ox, y - oy, 0, 1, x + ox, y + oy, 0, 1, nx + ox, ny + oy, 0, 1, x - ox, y - oy, 0, 1, nx + ox, ny + oy, 0, 1, nx - ox, ny - oy, 0, 1);
        x = nx; y = ny; left -= l; wide *= 0.975; if (r() < 0.17) go(x, y, turn + (r() < 0.5 ? -1 : 1) * (0.5 + r() * 0.5), left * 0.5, wide * 0.55);
      }
    };
    for (let i = 0, n = 1 + floor(r() * 2.4); i < n; i++) go(0.85 + r() * 1.5, 1.12, 1.2 + r() * 0.8, 1.2 + r() * 0.7, 1);
    gl.bindBuffer(gl.ARRAY_BUFFER, bolts.places); gl.bufferSubData(gl.ARRAY_BUFFER, 0, new Float32Array(out)); bolts.count = out.length / 4; bolts.at = time;
  }

  // --- pictures between drawing and the screen -------------------------------------------------------------------------------------------------
  let size = [0, 0], samples = min(4, gl.getParameter(gl.MAX_SAMPLES)), full, sharp, small;
  const texture = (w, h) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, w, h); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); return { t, f, w, h }; };
  const drop = (one) => { if (one) { gl.deleteTexture(one.t); gl.deleteFramebuffer(one.f); (one.r ?? []).forEach((r) => gl.deleteRenderbuffer(r)); } };
  function resize(w, h) {
    if (size[0] === w && size[1] === h) return;
    size = [w, h]; canvas.width = w; canvas.height = h; [full, sharp, ...(small ?? [])].forEach(drop);
    const f = gl.createFramebuffer(), r = [gl.RGBA8, gl.DEPTH_COMPONENT24].map((format, i) => { const b = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, b); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, format, w, h); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, i ? gl.DEPTH_ATTACHMENT : gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, b); return b; });
    full = { f, r }; sharp = texture(w, h); small = [4, 4, 12, 12].map((n) => texture(max(1, floor(w / n)), max(1, floor(h / n))));
  }
  const nothing = gl.createVertexArray();
  function pass(program_, to, textures, values) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, to ? to.f : null); gl.viewport(0, 0, to ? to.w : size[0], to ? to.h : size[1]); program_.use();
    textures.forEach((t, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t.t); program_.whole("abc"[i], i); });
    program_.set(values); gl.bindVertexArray(nothing); gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  // --- what happens ------------------------------------------------------------------------------------------------------------------------------
  /** Everything he can do on this page: how fast, what part of it is held, and when what comes with it begins. */
  const ACTS = {
    solgrim: { breath: { speed: 0.62, held: [0.6, 0.72, 1300], fire: [0.5, 0.74] }, roar: { speed: 0.75 }, tail: { speed: 0.8 } },
    skarn: { smash: { speed: 0.7, hit: 0.5 }, chain: { speed: 0.7 } },
  };
  const TURNS = [["solgrim", "breath"], ["skarn", "smash"], ["solgrim", "roar"], ["skarn", "chain"]], REST = 1500;
  const who = { solgrim, skarn }, fire = { from: -1e9, to: -1e9 }; let smash = -1e9, turn = 0, wait = 1200, rage = 0;
  function act(name, move, time) {
    const one = who[name], how = ACTS[name][move], long = one.moves[move].long / how.speed, share = (part) => long * part + (how.held && part > how.held[0] ? how.held[2] : 0);
    one.play(move, time, how.speed, how.held ?? null);
    if (how.fire) { fire.from = time + long * how.fire[0]; fire.to = time + share(how.fire[1]); }
    if (how.hit) smash = time + long * how.hit;
    onMove(name, move);
    return long + (how.held ? how.held[2] : 0);
  }
  /** The visitor's own turn: he does what he does best, unless he's busy. */
  const provoke = (name, time) => { if (who[name].move !== "stand") return; const list = name === "solgrim" ? ["breath", "tail", "roar"] : ["smash", "chain"]; who[name].pokes = (who[name].pokes ?? -1) + 1; wait = max(wait, time + act(name, list[who[name].pokes % list.length], time) + REST); };

  const eye = { x: 0, y: 0, tx: 0, ty: 0 }; let see = NOWHERE, scroll = 0, went = 0, shape = -1, mine = null;
  function draw(time, step) {
    const now = time / 1000, [w, h] = size, aspect = w / h, narrow = smooth(1.35, 0.8, aspect);
    if (abs(narrow - shape) > 0.002) stand(shape = narrow);
    went += (scroll - went) * (clock ? 1 : 1 - Math.exp(-step / 160));
    // Whoever the camera comes to does something at once, and then keeps the stage while it's his.
    const now_ = partOf(went); if (now_ !== mine) { mine = now_; if (mine) wait = min(wait, time + 200); }
    if (time > wait) { let next = TURNS[turn++ % TURNS.length]; if (mine) { while (next[0] !== mine) next = TURNS[turn++ % TURNS.length]; } if (who[next[0]].move === "stand") wait = time + act(...next, time) + (mine ? REST / 2 : REST); }
    if (time - bolts.at > (bolts.next ?? 2600)) { strike(time); bolts.next = 1800 + random() * 4200; }
    solgrim.go(time); skarn.go(time); for (const one of Object.values(kinds)) one.go(time);
    const burn = smooth(fire.from, fire.from + 250, time) * (1 - smooth(fire.to, fire.to + 500, time)), hit = time - smash, shake = hit > 0 && hit < 900 ? (1 - hit / 900) ** 2 : 0;
    rage += ((skarn.move !== "stand" ? 1 : 0) - rage) * min(1, step / 400);
    const ease = 1 - Math.exp(-step / 420); eye.x += (eye.tx - eye.x) * ease; eye.y += (eye.ty - eye.y) * ease; 
    const jolt = [shake * 0.22 * sin(now * 71), shake * 0.26 * sin(now * 83 + 1)], sway = sin(now * 0.21) * 0.35, loose = 1 - smooth(0.86, 1, went);
    const [wide_, tall_] = [along(WAY.wide, went), along(WAY.tall, went)], c_ = wide_.map((n, i) => n + (tall_[i] - n) * narrow);
    const spot = [c_[0] + (sway + eye.x * 1.5) * loose + jolt[0], c_[1], c_[2] + (0.12 * sin(now * 0.33) - eye.y * 0.5) * loose + jolt[1]], look = [c_[3] + eye.x * 0.35 * loose, c_[4], c_[5]];
    const high = max(c_[6], ((c_[6] * 1.6) / aspect) * (1 - narrow)); see = view(spot, look, high, aspect);
    const far = at(see, [0, 70, 21.6]), sun = [far[0] / far[3] / 2 + 0.5, far[1] / far[3] / 2 + 0.5, (0.3565 * 0.375) / high], flash = bolts.count ? max(0, 1 - (time - bolts.at) / 420) * (0.6 + 0.4 * sin(now * 90)) : 0, px = [w, h];

    gl.bindFramebuffer(gl.FRAMEBUFFER, full.f); gl.viewport(0, 0, w, h); gl.clearDepth(1); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT); gl.disable(gl.BLEND);
    gl.depthMask(false); sky.use(); sky.set({ sun, px, now, flash, rage }); gl.bindVertexArray(nothing); gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (flash > 0) { gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); bolt.use(); bolt.set({ sun, px, power: flash }); gl.bindVertexArray(bolts.vao); gl.drawArrays(gl.TRIANGLES, 0, bolts.count); gl.disable(gl.BLEND); }
    gl.depthMask(true);
    solid.use(); solid.set({ see, low: 1 }); setLamps([["at", [SOL[0] - 6, -5, SOL[2] + 2.2], FIRE, burn * 1.6, 6], ["at", [9.5, -2, 0.6], LAVA, clamp(1 - hit / 2600) * (hit > 0) * 1.5, 6]]);
    for (const [thing, put, tint, haze] of around) show(thing, put, tint, haze);
    if (rock.high > 0.02) show(made.shard, rock.put, [0.7, 0.62, 0.72], 0.2);
    for (const isle of isles) show(made.shard, place(isle.x, isle.y, isle.z + sin(now * isle.pace + isle.x) * 0.6, isle.turn + now * 0.8, isle.size), isle.tint, 0.4);
    for (const { x, y, size: s, turn: t, wait: w_ } of spikes) { const h_ = hit - w_, up = h_ < 0 ? (time - smash > -900 && smash > 0 && hit < 0 ? 0.36 : 0.36) : 0.36 + 0.64 * (h_ < 170 ? 1.12 * smooth(0, 170, h_) : 1 + 0.12 * (1 - smooth(170, 420, h_))) * (1 - smooth(4200, 9000, h_)); show(made.spikes, place(x, y, 0, t, s, [0, 0], up)); }
    for (const rock of rocks) { const jump = rock.right && hit > 0 ? Math.exp(-hit / 1700) * clamp(hit / 160) * (2.4 + rock.pace * 2.2) : 0; show(made.shard, place(rock.x, rock.y, rock.z + sin(now * rock.pace + rock.turn) * 0.22 + jump, rock.turn + now * rock.spin * (1 + jump), rock.size, [rock.tip[0] + now * rock.spin, rock.tip[1]]), rock.right ? [1.15, 0.72, 0.66] : [1, 1, 1]); }
    if (went < 0.9) for (const star of stars) { const t = ((now + star.wait) % 9.6) / 3.4; if (t < 1) show(made.star, place(star.x - t * 7 + 4, star.y, 25 - t * 31, 200, 0.95, [-58, -24]), [1.45, 1.18, 0.8]); }
    setLamps(lampsOf.men(burn)); solid.set({ low: 0.3 }); for (const { who: one, put } of men) show(one, put);
    setLamps(lampsOf.solgrim(burn)); solid.set({ low: 0.5 }); show(solgrim, solgrim.put);
    setLamps(lampsOf.skarn(rage)); solid.set({ low: 0.6 }); show(skarn, skarn.put);

    if (time > fire.from - 50 && time < fire.to + 1200) {
      const xs = solgrim.teeth.map((i) => at(solgrim.put, solgrim.points.subarray(i * 3, i * 3 + 3))), mid = [0, 1, 2].map((k) => xs.map((p) => p[k]).sort((a, b) => a - b)[xs.length >> 1]);
      flame.use(); flame.set({ see, mouth: mid, aim: [-5.4 + narrow * 3.2, -8 + narrow * 1.5, -mid[2] * (0.62 - narrow * 0.12)], now, from: fire.from / 1000, to: fire.to / 1000 }); flames.draw();
    }
    gl.depthMask(false); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); ember.use(); ember.set({ see, now, px, wide: h / 540 }); embers.draw(); gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST);

    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, full.f); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, sharp.f); gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    const [a, b, c, d] = small, step_ = (t, x, y) => [x / t.w, y / t.h];
    pass(shine, a, [sharp], { step_: [2 / w, 2 / h], first: 1 }); pass(shine, b, [a], { step_: step_(a, 1, 0), first: 0 }); pass(shine, a, [b], { step_: step_(a, 0, 1), first: 0 });
    pass(shine, c, [a], { step_: step_(a, 1.5, 0), first: 0 }); pass(shine, d, [c], { step_: step_(c, 1, 0), first: 0 }); pass(shine, c, [d], { step_: step_(c, 0, 1), first: 0 });
    pass(last, null, [sharp, a, c], { px, dark: c_.slice(7), now });
  }

  // --- running it ---------------------------------------------------------------------------------------------------------------------------------------
  let seen = true, running = 0, before = 0, sharpness = min(devicePixelRatio || 1, 2), slow = 0, time = 0;
  const fit = () => { const { clientWidth: w, clientHeight: h } = canvas, k = min(sharpness, 2400 / max(w, h)); resize(max(2, floor(w * k)), max(2, floor(h * k))); };
  function frame(stamp) {
    running = 0; const step = before ? min(100, stamp - before) : 16; before = stamp; time += step;
    // A graphics card that can't keep up gets fewer dots to draw.
    slow = slow * 0.95 + (step > 24 ? 1 : 0) * 0.05; if (slow > 0.6 && sharpness > 0.7) { sharpness *= 0.8; slow = 0; }
    fit(); draw(time, step); if (seen && !document.hidden) running = requestAnimationFrame(frame);
  }
  const run = () => { if (!running && seen && !document.hidden && !still && !clock) { before = 0; running = requestAnimationFrame(frame); } };
  new IntersectionObserver(([one]) => { seen = one.isIntersecting; run(); }).observe(canvas); document.addEventListener("visibilitychange", run);
  /** Who is under a point of the picture, from 0 to 1 across and down. */
  const under = (x, y) => { let best = null, near = 0.3; for (const [name, spot] of [["solgrim", [SOL[0] - 0.5, 0, SOL[2] + 5]], ["skarn", [SKA[0] + 0.5, 0, 5]]]) { const p = at(see, spot), d = hypot((p[0] / p[3] / 2 + 0.5 - x) * min(1, size[0] / size[1] / 1.4), 0.5 - p[1] / p[3] / 2 - y); if (d < near) { near = d; best = name; } } return best; };
  const api = { actors: who,
    look: (x, y) => { eye.tx = x; eye.ty = y; }, scroll: (part) => { scroll = clamp(part); }, under, provoke: (name) => provoke(name, time),
    /** Draws one moment, for a picture or a film of it. */
    moment: (at_, step = 40) => { fit(); time = at_; draw(at_, step); }, act: (name, move) => act(name, move, time),
  };
  if (still) { fit(); solgrim.play("breath", 0, 0.62, null); time = 1500; act("solgrim", "breath", 0); wait = 1e12; for (let t = 0; t <= 2500; t += 100) draw(t, 100); new ResizeObserver(() => { fit(); draw(2500, 16); }).observe(canvas); }
  run();
  return api;
}
