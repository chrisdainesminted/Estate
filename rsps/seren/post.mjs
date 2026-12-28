/**
 * Seren, the Discord bot: puts an update in a channel, a poster on top and the notes below it.
 *
 *   node seren/post.mjs hello                         gives the bot its name and picture, and lists the channels it can see
 *   node seren/post.mjs update.json poster.png        shows what would be sent, and sends nothing
 *   node seren/post.mjs update.json poster.png send CHANNEL [second.png]     the second picture goes below the poster
 *
 * An update is { title, kind, new: [...], fixed: [...] }. Another message has a `text` in place of the lists. The key comes from DISCORD_TOKEN, or is added on the way out by the
 * environment's network secret for discord.com; it is never written down here.
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const API = "https://discord.com/api/v10", OWN_LAYOUT = 1 << 15, GALLERY = 12, TEXT = 10, MOST = 4000;
const LISTS = [["New", "new"], ["Changed", "changed"], ["Fixed", "fixed"]];

export function notes(update) {
  const lists = LISTS.filter(([, key]) => update[key]?.length).map(([name, key]) => `**${name}**\n${update[key].map((line) => `- ${line}`).join("\n")}`);
  const text = update.text ?? lists.join("\n\n");
  if (!update.title || !text) throw new Error("An update needs a title and something new, changed or fixed.");
  if (text.length > MOST) throw new Error(`The notes are ${text.length} letters long; Discord takes ${MOST}.`);
  return text;
}
/** What Discord is sent. Nobody is called by name, whatever the notes say. */
export const message = (update, second = false) => {
  const picture = (file, description) => ({ type: GALLERY, items: [{ media: { url: `attachment://${file}` }, description }] });
  return {
    flags: OWN_LAYOUT, allowed_mentions: { parse: [] },
    components: [picture("poster.png", [update.title, update.kind].filter(Boolean).join(": ")), ...(second ? [picture("second.png", update.second ?? update.title)] : []), { type: TEXT, content: notes(update) }],
    attachments: ["poster.png", ...(second ? ["second.png"] : [])].map((filename, id) => ({ id, filename })),
  };
};

/** Asks Discord something, and waits when it says that it is too much at once. */
export async function ask(path, options = {}, tries = 5) {
  const answer = await fetch(API + path, { ...options, headers: { Authorization: `Bot ${process.env.DISCORD_TOKEN ?? "added-on-the-way"}`, "User-Agent": "DiscordBot (https://discord.com, 1.0)", ...options.headers } });
  const body = await answer.text();
  if (answer.status === 429 && tries > 1) {
    await new Promise((go) => setTimeout(go, ((JSON.parse(body).retry_after ?? 1) + 0.2) * 1000));
    return ask(path, options, tries - 1);
  }
  if (!answer.ok) throw new Error(`Discord said ${answer.status}: ${body.slice(0, 300)}`);
  return body ? JSON.parse(body) : null;
}
export const tell = (method, path, body) => ask(path, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
async function hello() {
  const avatar = `data:image/png;base64,${readFileSync(new URL("seren.png", import.meta.url)).toString("base64")}`;
  const me = await tell("PATCH", "/users/@me", { username: "Seren", avatar });
  console.log(`I am ${me.username}.`);
  for (const { id, name } of await ask("/users/@me/guilds")) for (const channel of await ask(`/guilds/${id}/channels`)) if ([0, 5].includes(channel.type)) console.log(`${name}  #${channel.name}  ${channel.id}`);
}
async function send(update, poster, channel, second) {
  const form = new FormData();
  form.set("payload_json", JSON.stringify(message(update, !!second)));
  form.set("files[0]", new Blob([readFileSync(poster)], { type: "image/png" }), "poster.png");
  if (second) form.set("files[1]", new Blob([readFileSync(second)], { type: "image/png" }), "second.png");
  const { id } = await ask(`/channels/${channel}/messages`, { method: "POST", body: form });
  console.log(`Sent: message ${id}.`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [what, poster, go, channel, second] = process.argv.slice(2);
  if (what === "hello") await hello();
  else {
    const update = JSON.parse(readFileSync(what, "utf8"));
    if (go === "send" && /^\d+$/.test(channel ?? "")) await send(update, poster, channel, second);
    else console.log(`${JSON.stringify(message(update), null, 2)}\n\nNothing was sent. Add: send CHANNEL`);
  }
}
