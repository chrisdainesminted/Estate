/** A friend's key: where the server is, what its certificate looks like (so nobody can stand in for it) and the secret that opens the door. One line to paste. */
const text = (part) => Buffer.from(part).toString("base64url");
export function makeKey({ host, print, secret }) { return `DPS1.${text(host)}.${print}.${secret}`; }
/** What a pasted key says, or nothing when it isn't a whole one. */
export function readKey(pasted) {
  const [, where, print, secret] = /^DPS1\.([\w-]{4,400})\.([\w-]{43})\.([\w-]{32})$/.exec(String(pasted ?? "").replace(/\s+/g, "")) ?? [];
  const host = where && Buffer.from(where, "base64url").toString();
  return host && /^[a-z0-9]([a-z0-9.-]{0,250}[a-z0-9])?(:\d{1,5})?$/i.test(host) ? { host, print, secret } : undefined;
}
