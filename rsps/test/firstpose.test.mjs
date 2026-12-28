import assert from "node:assert/strict";
import test from "node:test";
import { FirstPose, poseNow } from "../uhd/firstpose.ts";

test("first poses take a share of the frame and no more", () => {
  const first = new FirstPose();
  let time = 1000, made = 0;
  const one = () => first.make(() => { time += 2; made++; return "pose"; }, () => time);
  // Nothing was asked for a long time: the most there is, 30 ms.
  while (one()) time += 0.1;
  assert.equal(made, 15);
  assert.equal(one(), undefined, "this frame's time is up");
  time += 16; made = 0;
  while (one()) time += 0.1;
  assert.equal(made, 2, "a smooth frame gives 4 ms");
});
test("a pose whose files aren't there yet is no pose, and no error", () => {
  assert.equal(new FirstPose().make(() => { throw new Error("missing"); }), undefined);
});
test("the pose is kept once, under the background's name; a model without a movement is left alone", () => {
  const kept = new Map();
  const loader = {
    getFrameGeometry: (npc, movement, frame) => { const pose = { key: `${npc}:${movement}:${frame}`, seqId: movement }; kept.set(pose.key, pose); return pose; },
    takeGeometry: (key) => { const pose = kept.get(key); kept.delete(key); return pose; },
    adoptGeometry: (pose) => kept.set(pose.key, pose),
  };
  assert.equal(poseNow(new FirstPose(), loader, [3028, 6181, 0], "async:1").seqId, 6181);
  assert.deepEqual([...kept.keys()], ["async:1"]);
  assert.equal(poseNow(new FirstPose(), loader, [3028, -1, 0], "async:2"), undefined);
});
