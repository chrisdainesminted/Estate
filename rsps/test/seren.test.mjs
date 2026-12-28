import assert from "node:assert/strict";
import test from "node:test";
import { message, notes } from "../seren/post.mjs";
import { make, RIGHTS, ROLES } from "../seren/server.mjs";

test("Seren's notes have a list for each kind of change, and only those there are", () => {
  assert.equal(notes({ title: "A", new: ["one", "two"], fixed: ["three"] }), "**New**\n- one\n- two\n\n**Fixed**\n- three");
  assert.equal(notes({ title: "Rules", text: "Be kind." }), "Be kind.");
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
test("a second picture goes between the poster and the notes", () => {
  const { components, attachments } = message({ title: "A", second: "Before and after", new: ["one"] }, true);
  assert.deepEqual(components.map(({ type }) => type), [12, 12, 10]);
  assert.equal(components[1].items[0].description, "Before and after");
  assert.deepEqual(attachments.map(({ id, filename }) => [id, components[id].items[0].media.url === `attachment://${filename}`]), [[0, true], [1, true]]);
});

/** A Discord that only remembers. */
function pretend(t, server) {
  const calls = [], was = globalThis.fetch;
  let next = 100, busy = true;
  t.after(() => { globalThis.fetch = was; });
  globalThis.fetch = async (url, { method = "GET", body } = {}) => {
    const path = url.split("/api/v10")[1], answer = (value, status = 200) => ({ status, ok: status < 400, text: async () => (value === undefined ? "" : JSON.stringify(value)) });
    if (busy) { busy = false; return answer({ retry_after: 0.01 }, 429); }
    if (method === "GET") return answer({ "/users/@me": { id: "7" }, "/guilds/1": { owner_id: "9" }, "/guilds/1/channels": server.channels, "/guilds/1/roles": server.roles }[path]);
    calls.push([method, path, body && JSON.parse(body)]);
    if (method !== "POST") return answer(undefined, 204);
    const made = { ...JSON.parse(body), id: String(next++) };
    server[path.endsWith("roles") ? "roles" : "channels"].push(made);
    return answer(made);
  };
  return calls;
}
test("Seren adds what a server lacks, once, and leaves the rest alone", async (t) => {
  const server = { channels: [{ id: "2", name: "general", type: 0 }], roles: [{ id: "1", name: "@everyone" }] }, calls = pretend(t, server);
  await make("1", () => {});
  assert.deepEqual(server.roles.slice(1).map(({ name }) => name), ROLES.map(({ name }) => name));
  const texts = server.channels.filter(({ type }) => type === 0), voices = server.channels.filter(({ type }) => type === 2);
  assert.deepEqual([texts.length, voices.length], [20, 5]);
  assert.equal(server.channels.filter(({ name, type }) => name === "general" && type === 0).length, 1);
  assert.ok(calls.every(([method]) => method !== "DELETE"));
  assert.ok(calls.some(([method, path]) => method === "PUT" && path.startsWith("/guilds/1/members/9/roles/")));
  const find = (name) => server.channels.find((one) => one.name === name), VIEW = 1n << 10n, WRITE = 1n << 11n;
  for (const name of ["Staff", "staff-chat", "bot-log"]) assert.ok(BigInt(find(name).permission_overwrites[0].deny) & VIEW, name);
  assert.ok(BigInt(find("dev-updates").permission_overwrites[0].deny) & WRITE);
  assert.ok(BigInt(find("dev-updates").permission_overwrites.at(-1).allow) & WRITE);
  assert.deepEqual(find("help").permission_overwrites, []);
  for (const one of [...server.roles.slice(1).map((role) => role.permissions), ...server.channels.flatMap((channel) => (channel.permission_overwrites ?? []).flatMap(({ allow, deny }) => [allow, deny]))]) assert.equal(BigInt(one ?? 0) & ~RIGHTS, 0n);
  const before = calls.length;
  await make("1", () => {});
  assert.equal(calls.length, before);
});
