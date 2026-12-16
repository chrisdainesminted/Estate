import { useEffect, useRef } from 'react';

/**
 * The house behind the first screen. Two things move it: `share`, how much of
 * a typical home the person's numbers cover (0 the bare slab, 0.5 the frame,
 * 1 the finished house), and how far they've scrolled through `story` (the
 * build finishes, dusk falls, the lights come on, the door opens). `rent`, 0
 * to 1, lights the suite's windows.
 *
 * Each stage is a full photo that wipes up over the one before through a soft
 * edge. The edge moves by sliding a masked box and sliding the photo back the
 * other way, so every frame is transforms and opacity and phones keep up.
 */

const IMG = '/landing/house/';
const W0 = 2000;
const H0 = 1333;
const DOOR = [0.585, 0.56];
const SOFT = 0.1; // the wipe's soft edge, as a share of the photo's height
const GROUND = 0.73; // where the walls start, and the roof's peak, down the photo
const PEAK = 0.1;

// Lit windows, lamps and the door: where each sits on the photo, in %.
const LIGHTS = {
  d_left: [32.4, 38.41, 15.35, 31.508],
  d_right: [66.1, 38.785, 13.7, 29.107],
  d_upper: [66.45, 22.956, 12.45, 20.78],
  n_left: [32.4, 38.41, 15.35, 31.508],
  n_right: [66.1, 38.785, 13.7, 29.107],
  n_upper: [66.45, 22.956, 12.45, 20.78],
  n_door: [47.7, 29.707, 23.05, 46.362],
  n_lamps: [49.05, 22.656, 19.95, 35.934],
};

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const ramp = (x, from, span) => clamp((x - from) / span);
const mix = (a, b, t) => a + (b - a) * t;
const ease = (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);

function Photo({ name, refs, box, priority, alt = '' }) {
  return (
    <picture>
      <source media="(max-width: 899px)" srcSet={`${IMG}${name}-s.webp`} />
      <img
        ref={(el) => {
          refs.current[name] = el;
        }}
        src={`${IMG}${name}-l.webp`}
        alt={alt}
        draggable={false}
        decoding="async"
        fetchPriority={priority ? 'high' : 'low'}
        style={box ? { left: `${box[0]}%`, top: `${box[1]}%`, width: `${box[2]}%`, height: `${box[3]}%`, opacity: 0 } : undefined}
      />
    </picture>
  );
}

export default function House({ story, share, rent }) {
  const stage = useRef(null);
  const r = useRef({});
  const want = useRef({ share, rent, touched: 0 });
  const kick = useRef(() => {});

  useEffect(() => {
    if (want.current.share !== share || want.current.rent !== rent) want.current.touched += 1;
    want.current.share = share;
    want.current.rent = rent;
    kick.current();
  }, [share, rent]);

  useEffect(() => {
    const el = stage.current;
    const n = r.current;
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
    const cur = { share: calm.matches ? want.current.share : 0, rent: want.current.rent, beat: 0, px: 0, py: 0 };
    const aim = { px: 0, py: 0 };
    let size = { w: 1, h: 1, bw: 1, bh: 1, x: 0, y: 0 };
    let raf = 0;
    let last = 0;
    let began = 0;
    let loaded = calm.matches;
    let gone = false;

    // Each screen of words is clear while it's centred and gone before it crosses the bright sky.
    const words = [...story.current.querySelectorAll('.hs-words')];
    const layout = () => {
      const w = el.clientWidth;
      const h = el.clientHeight;
      const k = Math.max(w / W0, h / H0) * 1.05;
      const bw = W0 * k;
      const bh = H0 * k;
      size = { w, h, bw, bh, x: clamp(w / 2 - 0.51 * bw, w - bw, 0), y: clamp(h * 0.52 - 0.5 * bh, h - bh, 0) };
      n.cam.style.width = `${bw}px`;
      n.cam.style.height = `${bh}px`;
    };

    /** Slide a stage's soft edge to `p` (0 hidden, 1 fully shown): the ground first, then up the walls. */
    const wipe = (box, inner, p) => {
      const done = p >= 1;
      box.style.visibility = p <= 0 ? 'hidden' : 'visible';
      box.classList.toggle('done', done);
      const edge = p < 0.14 ? mix(1 + SOFT, GROUND, p / 0.14) : mix(GROUND, PEAK - SOFT, (p - 0.14) / 0.86);
      const y = done ? 0 : (edge - SOFT) * size.bh;
      box.style.transform = `translate3d(0,${y.toFixed(1)}px,0)`;
      inner.style.transform = `translate3d(0,${(-y).toFixed(1)}px,0)`;
    };

    const draw = () => {
      const b = cur.beat;
      const built = mix(cur.share, 1, ease(ramp(b, 0.08, 0.5)));
      wipe(n.frameBox, n.frame, clamp(built / 0.5));
      wipe(n.doneBox, n.done, clamp((built - 0.5) / 0.5));
      // What's fully covered isn't painted.
      n.base.style.visibility = built >= 0.5 ? 'hidden' : 'visible';
      if (built >= 1) n.frameBox.style.visibility = 'hidden';

      const dusk = ramp(b, 0.56, 0.44);
      const night = ramp(b, 1.25, 0.5);
      n.sky_dusk.style.opacity = dusk;
      n.fg_dusk.style.opacity = dusk;
      n.sky_night.style.opacity = night;
      n.fg_night.style.opacity = night;

      // More rent, more of the suite lit: one window, then two, then upstairs. By night the whole house is home.
      const lit = { left: ramp(cur.rent, 0.02, 0.14), right: ramp(cur.rent, 0.34, 0.14), upper: ramp(cur.rent, 0.64, 0.14) };
      for (const k of ['left', 'right', 'upper']) {
        n[`d_${k}`].style.opacity = ramp(dusk, 0.35, 0.65) * lit[k] * (1 - night);
        n[`n_${k}`].style.opacity = night * Math.max(lit[k], ramp(b, 1.5, 0.25));
      }
      n.n_lamps.style.opacity = ramp(b, 1.5, 0.2);
      n.n_door.style.opacity = ramp(b, 1.68, 0.28);

      words.forEach((w, i) => {
        const o = 1 - ramp(Math.abs(b - i), 0.18, 0.26);
        w.style.opacity = o;
        w.style.pointerEvents = o < 0.3 ? 'none' : '';
      });

      // The camera eases toward the front door; the sky follows more slowly.
      const zoom = 1 + 0.03 * built + 0.2 * ease(clamp(b / 2));
      const fx = size.x + DOOR[0] * size.bw;
      const fy = size.y + DOOR[1] * size.bh;
      const x = clamp(size.x + (1 - zoom) * (fx - size.x) + cur.px * 9, size.w - zoom * size.bw, 0);
      const y = clamp(size.y + (1 - zoom) * (fy - size.y) + cur.py * 5, size.h - zoom * size.bh, 0);
      n.cam.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0) scale(${zoom.toFixed(4)})`;
      n.sky.style.transform = `translate3d(${(-cur.px * 5).toFixed(1)}px,0,0) scale(${(1 + 0.03 * clamp(b / 2)).toFixed(4)})`;
    };

    const beatNow = () => {
      const box = story.current.getBoundingClientRect();
      const b = clamp((el.parentElement.getBoundingClientRect().top - box.top) / Math.max(box.height - el.parentElement.offsetHeight, 1)) * 2;
      return calm.matches ? Math.round(b) : b;
    };

    const frame = (t) => {
      const dt = Math.min(t - (last || t), 64);
      last = t;
      const to = (a, b, tau) => (calm.matches || Math.abs(b - a) < 0.0004 ? b : a + (b - a) * (1 - Math.exp(-dt / tau)));
      const beat = beatNow();
      // Arriving: the house goes up to where their numbers put it, once its photos are in. Any input takes over.
      if (began && !calm.matches && !want.current.touched && t - began < 2400) cur.share = want.current.share * ease((t - began) / 2400);
      else if (loaded) cur.share = to(cur.share, want.current.share, 210);
      cur.rent = to(cur.rent, want.current.rent, 160);
      cur.beat = to(cur.beat, beat, 80);
      cur.px = to(cur.px, aim.px, 260);
      cur.py = to(cur.py, aim.py, 260);
      draw();
      const busy = (loaded && cur.share !== want.current.share) || cur.rent !== want.current.rent || cur.beat !== beat || cur.px !== aim.px || cur.py !== aim.py;
      if (busy) raf = requestAnimationFrame(frame);
      else {
        raf = 0;
        last = 0;
      }
    };
    const run = () => {
      if (!raf && !gone) raf = requestAnimationFrame(frame);
    };
    kick.current = run;

    const point = (e) => {
      if (e.pointerType !== 'mouse' || calm.matches) return;
      aim.px = -((e.clientX / window.innerWidth) * 2 - 1);
      aim.py = -((e.clientY / window.innerHeight) * 2 - 1);
      run();
    };
    const box = story.current;
    box.addEventListener('pointermove', point);
    window.addEventListener('scroll', run, { passive: true });
    const ro = new ResizeObserver(() => {
      layout();
      run();
    });
    ro.observe(el);
    layout();
    cur.beat = beatNow();
    draw();
    el.classList.add('ready');

    Promise.all([n.slab, n.framing, n.fg_day].map((img) => img.decode().catch(() => {}))).then(() => {
      if (gone) return;
      loaded = true;
      began = performance.now();
      run();
    });
    return () => {
      gone = true;
      cancelAnimationFrame(raf);
      ro.disconnect();
      box.removeEventListener('pointermove', point);
      window.removeEventListener('scroll', run);
    };
  }, [story]);

  const keep = (k) => (el) => {
    r.current[k] = el;
  };
  return (
    <div ref={stage} className="hs-photo" aria-hidden>
      <div ref={keep('cam')} className="hs-cam">
        <div ref={keep('base')} className="hs-full">
          <Photo name="slab" refs={r} priority />
        </div>
        <div ref={keep('frameBox')} className="hs-wipe">
          <div ref={keep('frame')} className="hs-full">
            <Photo name="framing" refs={r} priority />
          </div>
        </div>
        <div ref={keep('doneBox')} className="hs-wipe">
          <div ref={keep('done')} className="hs-full">
            <div ref={keep('sky')} className="hs-full">
              <Photo name="sky_day" refs={r} />
              <Photo name="sky_dusk" refs={r} />
              <Photo name="sky_night" refs={r} />
            </div>
            <Photo name="fg_day" refs={r} />
            <Photo name="fg_dusk" refs={r} />
            {['d_left', 'd_right', 'd_upper'].map((k) => (
              <Photo key={k} name={k} refs={r} box={LIGHTS[k]} />
            ))}
            <Photo name="fg_night" refs={r} />
            {['n_left', 'n_right', 'n_upper', 'n_door', 'n_lamps'].map((k) => (
              <Photo key={k} name={k} refs={r} box={LIGHTS[k]} />
            ))}
          </div>
        </div>
      </div>
      <div className="hs-fade" />
    </div>
  );
}
