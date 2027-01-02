/** Who may come in. One link lets any friend's launcher in once; from then on that PC has a secret of its own, of which only a print is kept here. So one of them can go without the others noticing. */
import { createHash, randomBytes } from "node:crypto";
import { existsSync, readFileSync, renameSync, writeFileSync } from "node:fs";

const MOST = 200, NAMES = 4, print = (secret) => createHash("sha256").update(secret).digest("hex"), fresh = () => randomBytes(24).toString("base64url"), today = () => new Date().toISOString().slice(0, 10);
const LINK = /^https:\/\/([a-z0-9](?:[a-z0-9.-]{0,250}[a-z0-9])?(?::\d{1,5})?)\/join\/([\w-]{32})$/;
export const makeLink = (host, secret) => `https://${host}/join/${secret}`;
export function readLink(text) { const [, host, secret] = LINK.exec(String(text ?? "").trim()) ?? []; return host ? { host, secret } : undefined; }

/** The setup carries the link in its last bytes (setup/setup.nsi reads it there), so nobody has to paste anything. */
export const TAIL = 512;
export function withLink(setup, link) {
  if (!readLink(link)) throw new Error("That isn't a link of ours.");
  return Buffer.concat([setup, Buffer.from(`DPSJOIN ${link}`.padEnd(TAIL - 1) + "\n", "latin1")]);
}

export class Friends {
  constructor(file) { this.file = file; }
  read() { return existsSync(this.file) ? JSON.parse(readFileSync(this.file, "utf8")) : { open: false, link: fresh(), next: 1, friends: [] }; }
  change(how) {
    const book = this.read(), said = how(book);
    writeFileSync(`${this.file}.new`, JSON.stringify(book, null, 1), { mode: 0o600 });
    renameSync(`${this.file}.new`, this.file);
    return said;
  }
  /** The secret in the link, which is made the first time it's asked for. */
  link() { return existsSync(this.file) ? this.read().link : this.change((book) => book.link); }
  newLink() { return this.change((book) => (book.link = fresh())); }
  opens(secret) { return typeof secret === "string" && secret.length === 32 && existsSync(this.file) && print(secret) === print(this.read().link); }
  add() {
    return this.change((book) => {
      if (book.friends.length >= MOST) return undefined;
      const secret = fresh();
      book.friends.push({ id: book.next++, print: print(secret), since: today(), names: [] });
      return secret;
    });
  }
  whose(secret, friends = this.read().friends) { const want = typeof secret === "string" && secret.length === 32 ? print(secret) : ""; return want ? friends.find((one) => one.print === want) : undefined; }
  /** They're out at once. The link changes too, or they'd walk in again with the old one. */
  remove(id) {
    return this.change((book) => {
      const left = book.friends.filter((one) => one.id !== id);
      if (left.length === book.friends.length) return false;
      book.friends = left;
      book.link = fresh();
      return true;
    });
  }
  /** The world says who logged in from which address. The newest name stands first. */
  named(id, name) {
    const now = this.read().friends.find((one) => one.id === id);
    if (!now || now.names[0] === name) return false;
    this.change((book) => { const one = book.friends.find((friend) => friend.id === id); one.names = [name, ...one.names.filter((other) => other !== name)].slice(0, NAMES); });
    return true;
  }
}
/** Every friend's PC has an address of its own in the world, so a ban or a bank PIN meets that one PC only. */
export const addressOf = (id) => `10.66.${id >> 8}.${id & 255}`;
export function idAt(address) { const [, high, low] = /^10\.66\.(\d{1,3})\.(\d{1,3})$/.exec(address) ?? []; return high === undefined ? undefined : Number(high) * 256 + Number(low); }
