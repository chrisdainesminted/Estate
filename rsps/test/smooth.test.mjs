import test from "node:test";
import assert from "node:assert/strict";
import { Sharpness, speedOf } from "../uhd/sharpness.ts";
import { due, spreadShadows } from "../uhd/shadows.ts";

/** Plays for a while on a computer that takes `cost(size)` for a frame. Answers the size at the end. */
const play = (sharp, clock, seconds, wanted, cost) => {
  let size = wanted;
  for (const end = clock.now + seconds * 1000; clock.now < end;) { clock.now += cost(size); size = sharp.frame(clock.now, wanted); }
  return size;
};
const sharp = () => { const it = new Sharpness(); it.users.add("uhd"); return it; };

test("a fast computer keeps the sharpest picture", () => {
  assert.equal(play(sharp(), { now: 1000 }, 60, 2, () => 7), 2);
});

test("a slower one gets a smaller picture until it runs smoothly, and stays there", () => {
  const it = sharp(), clock = { now: 1000 }, cost = (size) => Math.max(8, 14 * size * size);
  const size = play(it, clock, 30, 2, cost);
  assert.ok(size < 2 && cost(size) <= 18, `${size}`);
  let slow = 0, frames = 0;
  play(it, clock, 300, 2, (now) => { frames++; const time = cost(now); if (time > 18) slow++; return time; });
  assert.ok(slow / frames < 0.05, `${slow} of ${frames}`);
});

test("when the drawing is not what takes long, the picture stays sharp", () => {
  assert.equal(play(sharp(), { now: 1000 }, 30, 1, () => 30), 1);
});

test("without UHD the size is the player's own", () => {
  assert.equal(play(new Sharpness(), { now: 1000 }, 10, 1, () => 60), 1);
});

test("the speed test tells the usual speed, the slowest moments and the stutters", () => {
  assert.deepEqual(speedOf([...Array(198).fill(10), 60, 60]), { frames: 200, second: 95, worst: 17, stutters: 2 });
});

/** A stand-in for HD: shadows wanted 15 times a second, and a view that follows the player. */
const world = (squares) => {
  const log = { passes: [], sent: [], now: 0, x: 0, wind: 1, plane: 0 };
  const picture = (name) => ({ name, usage: 1, createView: () => ({ of: name }), destroy() {} });
  let made = 0;
  const encoder = () => ({ beginRenderPass: (pass) => { log.passes.push({ on: pass.depthStencilAttachment.view.of, load: pass.depthStencilAttachment.depthLoadOp, squares: 0 }); return { end() {} }; }, finish: () => 0 });
  const hd = {
    depthFormat: "depth32float", uniforms: new Float32Array(64), uniformBuffer: {}, shadowMatrix: new Float32Array(16), shadowFrustum: { setPlanes() {} }, destroyed: false,
    shadowMaps: { size: 8, world: picture("first"), worldView: { of: "first" } },
    device: { queue: { writeBuffer: (_, at, data) => log.sent.push(data[0]), submit() {} }, createTexture: () => picture(`next${++made}`), createCommandEncoder: encoder },
    update() {
      const last = this.lastShadow, due = !last || log.now - last.time >= 66 || Math.abs(last.x - log.x) >= 2 || last.plane !== log.plane;
      if (due) { this.shadowMatrix[0] = 100 + log.x; this.lastShadow = { time: log.now, x: log.x, z: 0, plane: log.plane, windMode: log.wind }; }
      this.uniforms.set(this.shadowMatrix, 16);
      return due;
    },
    beforeScene(_, frame) { if (this.whole) frame.beginRenderPass({ depthStencilAttachment: { view: this.shadowMaps.worldView, depthLoadOp: "clear" } }) && renderer.drawWorldDepth(); log.shown = this.uniforms[16]; },
  };
  const renderer = {
    batches: Array.from({ length: squares }, () => ({ ranges: [[0, 25_000, 1]] })),
    drawWorldDepth(_, __, slice) {
      for (const batch of this.batches) if (!slice || due(slice, batch, 0)) log.passes.at(-1).squares++;
    },
  };
  spreadShadows(hd, () => log.now);
  log.frame = () => { log.now += 16; log.passes = []; hd.whole = hd.update(renderer); hd.beforeScene(renderer, encoder()); return log.passes.reduce((sum, { squares: some }) => sum + some, 0); };
  return { hd, log };
};

test("the shadows of the area are never drawn in one frame again, but for the first time and after a teleport", () => {
  const { log } = world(12);
  assert.equal(log.frame(), 12);
  Array.from({ length: 10 }, log.frame); // the first round, before it knows how much there is
  const work = Array.from({ length: 60 }, log.frame);
  assert.equal(Math.max(...work), 2);
  assert.ok(work.reduce((sum, some) => sum + some, 0) >= 45, "they still follow the wind");
  log.x = 40;
  assert.equal(log.frame(), 12);
  log.plane = 1;
  assert.equal(log.frame(), 12);
});

test("while the next shadows are drawn, the ones on the screen stay with the view they were made for", () => {
  const { hd, log } = world(12);
  log.frame();
  log.x = 3;
  const seen = Array.from({ length: 8 }, () => { log.frame(); return [log.shown, log.sent.at(-1), hd.shadowMaps.worldView.of]; });
  assert.deepEqual(seen[0], [100, 100, "first"]);
  assert.deepEqual(seen.find(([shown]) => shown === 103), [103, 103, "next1"]);
  for (const [shown, , on] of seen.slice(0, 6)) assert.equal(on === "first", shown === 100);
});

test("one big batch is shared out over the frames too", () => {
  const batch = { ranges: Array.from({ length: 320 }, () => [0, 10, 1]) }, slice = { done: new Map(), left: 0, total: 0, more: false };
  const frame = () => { slice.left = 700; slice.more = false; return Array.from({ length: 10 }, (_, block) => block).filter((block) => due(slice, batch, block)); };
  assert.deepEqual([frame(), slice.more, frame(), frame(), frame(), slice.more, slice.total], [[0, 1, 2], true, [3, 4, 5], [6, 7, 8], [9], false, 3200]);
});

test("without wind there is hardly anything to draw", () => {
  const { log } = world(12);
  log.wind = 0;
  log.frame();
  const work = Array.from({ length: 125 }, log.frame);
  assert.ok(work.filter(Boolean).length <= 30, `${work.filter(Boolean).length}`);
});

test("another version of HD is left alone", () => {
  const other = { update() {}, beforeScene() {} }, { update } = other;
  const { warn } = console;
  console.warn = () => {};
  spreadShadows(other);
  console.warn = warn;
  assert.equal(other.update, update);
});
