import assert from "node:assert/strict";
import test from "node:test";
import { message, notes } from "../seren/post.mjs";

test("Seren's notes have a list for each kind of change, and only those there are", () => {
  assert.equal(notes({ title: "A", new: ["one", "two"], fixed: ["three"] }), "**New**\n- one\n- two\n\n**Fixed**\n- three");
  assert.throws(() => notes({ title: "A", new: [] }));
  assert.throws(() => notes({ new: ["one"] }));
  assert.throws(() => notes({ title: "A", new: ["x".repeat(4000)] }));
});
test("the poster comes first, and nobody is called by name", () => {
  const { components, allowed_mentions, flags } = message({ title: "A", kind: "New quest", new: ["@everyone"] });
  assert.deepEqual(components.map(({ type }) => type), [12, 10]);
  assert.equal(components[0].items[0].description, "A: New quest");
  assert.deepEqual(allowed_mentions, { parse: [] });
  assert.equal(flags, 32768);
});
