/**
 * Makes an account from the website. It holds only the name and the password; the character is a new one, made as it
 * first logs in, and gets the game mode and XP speed chosen here.
 */
const { MODES, RATES } = require("../modes/Choices.Modes");
const { limit } = require("./Limits.Website");

const MINUTE = 60_000, SHORTEST = 6, LONGEST = 64;
/** Names that would pass for somebody they aren't. */
const RESERVED = /^(mod|admin|owner|staff|seren|jagex|dominion)([ _]|$)|dominionps/i;

/** What is wrong with what somebody filled in, as { field, error }, or null. Whether the name is free comes later. */
function wrong({ name, password, again, mode, rate }) {
  if (typeof name !== "string" || !name.trim()) return { field: "name", error: "Pick a name for your character." };
  if (name.trim().length > 12) return { field: "name", error: "That name is too long. It can have 12 letters at most." };
  if (!/^[a-z0-9]+([ _][a-z0-9]+)*$/i.test(name.trim())) return { field: "name", error: "Use only letters, numbers and single spaces." };
  if (RESERVED.test(name.trim())) return { field: "name", error: "That name is kept for staff. Pick another one." };
  if (typeof password !== "string" || password.length < SHORTEST) return { field: "password", error: `Use at least ${SHORTEST} characters.` };
  if (password.length > LONGEST) return { field: "password", error: `Use ${LONGEST} characters at most.` };
  if (password.toLowerCase() === name.trim().toLowerCase()) return { field: "password", error: "Your password can't be your name." };
  if (password !== again) return { field: "again", error: "The two passwords aren't the same." };
  if (!MODES.some(({ id }) => id === mode)) return { field: "mode", error: "Pick a game mode." };
  if (!RATES.some(({ id }) => id === rate)) return { field: "rate", error: "Pick an XP speed." };
  return null;
}
const plain = (code) => String(code ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "");

/** `book` keeps the invite code and what each new player chose. `punished` says whether a name is banned. */
function make(core, book, punished = () => false) {
  const { Misc, Accounts, DisplayNames, World, GameConstants, PlayerSave } = core;
  const guesses = limit(10, 15 * MINUTE), made = limit(5, 60 * MINUTE), hashing = new Set();
  const store = () => GameConstants.PLAYER_PERSISTENCE;
  function taken(name) {
    const key = Misc.formatNameForProtocol(name), account = Accounts.accountOf(name), owner = DisplayNames.ownerOf(name);
    return account !== undefined || Accounts.isDeleted(name) || (owner !== undefined && owner !== DisplayNames.key(name)) || DisplayNames.shownByAnother(name, name) || store().exists(name) || store().heldFromLogin(name)
      || Boolean(World.getPlayerByName(name)) || World.getAddPlayerQueue().some((player) => Misc.formatNameForProtocol(player.getUsername()) === key) || punished(name);
  }
  async function signUp(form, address, now = Date.now()) {
    if (guesses.full(address, now)) return { status: 429, field: "code", error: "Too many wrong codes. Try again in 15 minutes." };
    if (plain(form.code) !== plain(book.code())) {
      guesses.count(address, now);
      return { status: 403, field: "code", error: "That invite code doesn't work. Ask whoever runs the server for one." };
    }
    const no = wrong(form);
    if (no) return { status: 400, ...no };
    if (made.full(address, now)) return { status: 429, field: "name", error: "That's a lot of new characters. Try again in an hour." };
    const name = Misc.formatDisplayName(form.name), key = DisplayNames.key(name), gone = { status: 409, field: "name", error: "Somebody already has that name. Pick another one." };
    if (taken(name) || hashing.has(key)) return gone;
    hashing.add(key);
    try {
      const hash = await store().encryptPassword(form.password);
      if (taken(name)) return gone;
      const blank = new core.Player(new core.BotPlayerSession(), GameConstants.DEFAULT_LOCATION.clone());
      blank.setUsername(name);
      blank.setLongUsername(Misc.stringToLongBigInt(name));
      blank.setPasswordHashWithSalt(hash);
      const save = PlayerSave.fromPlayer(blank);
      save.unmake();
      book.choose(key, { mode: form.mode, rate: form.rate });
      store().saveOffline(name, save, "website-signup");
      store().noteOfflineWrite(name);
      await store().writeDone(name);
      made.count(address, now);
      return { status: 201, name };
    } finally { hashing.delete(key); }
  }
  return { signUp, taken: (name) => wrong({ name, password: "-".repeat(SHORTEST), again: "-".repeat(SHORTEST), mode: MODES[0].id, rate: RATES[0].id })?.error ?? (taken(Misc.formatDisplayName(name)) ? "Somebody already has that name." : null) };
}
/** Lets nobody sign up while accounts are shut, whatever is sent. */
const gate = (open, signUp) => (open ? signUp : async () => ({ status: 403, error: "Accounts aren't open yet. Join the Discord for early access." }));

module.exports = { gate, make, wrong, plain };
