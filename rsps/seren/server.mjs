/**
 * Seren makes the channels and roles of a Discord server.
 *
 *   node seren/server.mjs link          the address that adds Seren to a server, with just the rights she needs
 *   node seren/server.mjs look          what each server has, and what is missing
 *   node seren/server.mjs make SERVER   adds what is missing. Nothing that is there is changed or deleted
 */
import { fileURLToPath } from "node:url";
import { ask, tell } from "./post.mjs";

const bit = (n) => 1n << BigInt(n);
const CAN = {
  kick: bit(1), ban: bit(2), channels: bit(4), see: bit(10), write: bit(11), tidy: bit(13), files: bit(15), past: bit(16), roles: bit(28), threads: bit(35), inThreads: bit(38), timeOut: bit(40),
};
const all = (...names) => names.reduce((sum, name) => sum | CAN[name], 0n);
const MODERATOR = all("kick", "tidy", "timeOut"), ADMIN = MODERATOR | all("ban", "channels", "roles"), WRITING = all("write", "threads", "inThreads");
/** Discord lets a bot hand out only what it may do itself. */
export const RIGHTS = Object.values(CAN).reduce((a, b) => a | b, 0n);

/** From the top down. The server's owner may do everything already, so that role is only for show. */
export const ROLES = [
  { name: "Owner", color: 0xf1c40f, hoist: true, may: 0n },
  { name: "Admin", color: 0xe74c3c, hoist: true, may: ADMIN, staff: true },
  { name: "Moderator", color: 0x2ecc71, hoist: true, may: MODERATOR, staff: true },
  { name: "Completionist", color: 0xa86bff, may: 0n },
  { name: "Veteran", color: 0xdfe6ee, may: 0n },
  { name: "Hardcore Ironman", color: 0xc0392b, may: 0n },
  { name: "Ironman", color: 0x95a5a6, may: 0n },
];
/** "!": only staff and Seren write there. "*": only staff see it. "~": for voices. */
export const CHANNELS = [
  ["Information", ["!welcome", "!rules", "!announcements", "!updates", "!coming-soon"]],
  ["Community", ["general", "screenshots", "drops-and-achievements", "off-topic"]],
  ["Game", ["help", "guides", "suggestions", "bug-reports", "market"]],
  ["Groups", ["find-a-team", "raids", "dungeoneering", "bossing"]],
  ["Voice", ["~General", "~Raids", "~Dungeoneering", "~AFK"]],
  ["Staff", ["*staff-chat", "*bot-log", "*~Staff"]],
];
const TEXT = 0, VOICE = 2, GROUP = 4, ROLE = 0, MEMBER = 1;
const read = (mark) => ({ name: mark.replace(/^[!*~]+/, ""), type: mark.includes("~") ? VOICE : TEXT, quiet: mark.startsWith("!"), secret: mark.startsWith("*") });
const same = (a, b) => a.toLowerCase() === b.toLowerCase();

/** What a server has none of yet. */
export function missing(channels, roles) {
  const has = (name, type) => channels.find((one) => one.type === type && same(one.name, name));
  return {
    roles: ROLES.filter(({ name }) => !roles.some((one) => same(one.name, name))),
    groups: CHANNELS.map(([name, marks]) => ({ name, id: has(name, GROUP)?.id, channels: marks.map(read).filter((one) => !has(one.name, one.type)) })).filter((group) => group.channels.length),
  };
}
/** Who may do what in a channel that isn't for everybody. */
export function rules({ quiet, secret }, server, seren, staff) {
  if (!quiet && !secret) return [];
  const kept = secret ? CAN.see : WRITING;
  return [{ id: server, type: ROLE, deny: String(kept) }, ...staff.map((id) => ({ id, type: ROLE, allow: String(kept) })), { id: seren, type: MEMBER, allow: String(kept | CAN.see | CAN.files) }];
}

export async function make(server, say = console.log) {
  const [{ id: seren }, { owner_id: owner }, channels, roles] = [await ask("/users/@me"), await ask(`/guilds/${server}`), await ask(`/guilds/${server}/channels`), await ask(`/guilds/${server}/roles`)];
  const lacks = missing(channels, roles), known = [...roles];
  for (const { name, color, hoist = false, may } of lacks.roles) {
    known.push(await tell("POST", `/guilds/${server}/roles`, { name, color, hoist, permissions: String(may), mentionable: false }));
    say(`Role: ${name}`);
  }
  const idOf = (name) => known.find((one) => same(one.name, name)).id;
  if (lacks.roles.length === ROLES.length) await tell("PATCH", `/guilds/${server}/roles`, ROLES.map(({ name }, i) => ({ id: idOf(name), position: ROLES.length - i })));
  if (lacks.roles.some(({ name }) => name === "Owner")) await ask(`/guilds/${server}/members/${owner}/roles/${idOf("Owner")}`, { method: "PUT" });
  const staff = ROLES.filter((role) => role.staff).map(({ name }) => idOf(name));
  for (const group of lacks.groups) {
    const parent = group.id ?? (await tell("POST", `/guilds/${server}/channels`, { name: group.name, type: GROUP, permission_overwrites: rules({ secret: group.name === "Staff" }, server, seren, staff) })).id;
    for (const one of group.channels) {
      await tell("POST", `/guilds/${server}/channels`, { name: one.name, type: one.type, parent_id: parent, permission_overwrites: rules(one, server, seren, staff) });
      say(`${group.name}: ${one.name}`);
    }
  }
}
async function look() {
  for (const { id, name } of await ask("/users/@me/guilds")) {
    const channels = await ask(`/guilds/${id}/channels`), roles = await ask(`/guilds/${id}/roles`), lacks = missing(channels, roles);
    console.log(`${name}  ${id}\nHas channels: ${channels.map((one) => `${one.name} (${{ [TEXT]: "text", [VOICE]: "voice", [GROUP]: "group" }[one.type] ?? one.type}, ${one.id})`).join(", ") || "none"}`);
    console.log(`Has roles: ${roles.map((one) => `${one.name} (${one.id})`).join(", ")}`);
    console.log(`Would add roles: ${lacks.roles.map((one) => one.name).join(", ") || "none"}\nWould add channels: ${lacks.groups.flatMap((group) => group.channels.map((one) => `${group.name}/${one.name}`)).join(", ") || "none"}\n`);
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [what, server] = process.argv.slice(2);
  if (what === "link") console.log(`https://discord.com/oauth2/authorize?client_id=${(await ask("/users/@me")).id}&scope=bot&permissions=${RIGHTS}`);
  else if (what === "look") await look();
  else if (what === "make" && /^\d+$/.test(server ?? "")) await make(server);
  else console.log("Say link, look, or make SERVER.");
}
