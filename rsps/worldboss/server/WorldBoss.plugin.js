/** The world bosses: Solgrim, the black dragon on the Fallen throne, and Skarn, the beast under the Wilderness. Both sleep until enough bosses have been killed. */
const Common = require("../dungeoneering/Common.Dungeoneering");
const Place = require("./Place.WorldBoss");
const Den = require("./Den.WorldBoss");
const Fight = require("./Fight.WorldBoss");
const Solgrim = require("./Solgrim.WorldBoss");
const Skarn = require("./Skarn.WorldBoss");
const { Sleep, load, save } = require("./Wake.WorldBoss");
const { Mouth } = require("./Mouth.WorldBoss");
const { Owed } = require("./Owed.WorldBoss");
const { Vault } = require("./Vault.WorldBoss");
const Casket = require("./Casket.WorldBoss");
const Titles = require("./Titles.WorldBoss");
const Board = require("./Board.WorldBoss");
const Loot = require("./Loot.WorldBoss");
const Bow = require("./Bow.WorldBoss");
const { SOLGRIM, SKARN, BOSSES } = require("./Rules.WorldBoss");

/** From how many tiles away they are seen. */
const SEEN = 40;
/** Whose sky somebody is under. The next place may put up its own before this one takes its down (home/server/Home.plugin.js). */
const SKY = "sky2010:over";
/** Ticks between his end and the stairs: his body is gone by then. And between nobody beating Skarn and his cave falling in. */
const OPENS = 3, FALLS_IN = 50;
let api, all, mouth;

const players = () => [...api.core.World.getPlayers()].filter((player) => player?.isRegistered?.() && !player.isPlayerBot?.());
function everybody(text) { for (const player of players()) player.getPacketSender().sendTypedMessage(api.core.ChatType.BROADCAST, text); }

/** One boss: asleep, on his way, awake, or beaten with the stairs open. What makes one different from the other is in `how`. */
class Boss {
  /**
   * `comes`: ticks between the news that he wakes and his coming, so that everybody can get there. `counts(kill)`: whether a boss kill wakes him.
   * `says`: every line about him. `opens()` with that news, and `shuts()` once it is all over. `sky(player, fight)` and `arrives(player)` as somebody comes to him.
   */
  constructor({ boss, place, Fight: make, comes, counts = () => true, says, opens = () => {}, shuts = () => {}, sky }) {
    Object.assign(this, { boss, place, make, comes, counts, says, opens, shuts, sky, fight: null, coming: false, waits: false });
    this.vault = new Vault({ boss, place, players, loot: { waits: (player) => Loot.waits(player, boss), open: (player) => Loot.openVault(player, boss) }, shut: () => this.closed() });
    this.sleep = new Sleep(boss.key, { all, online: () => players().length, wake: () => this.wake(), tell: (left) => everybody(says.stirs(left)) });
  }
  wake() {
    if (this.fight || this.coming) return;
    // Everybody still has their time underground first, and what is over closes.
    if (this.vault.open || this.closing) { this.waits = true; return; }
    this.coming = true;
    this.opens();
    everybody(this.says.wakes());
    Common.later(this.comes, () => {
      this.coming = false;
      everybody(this.says.awake());
      this.fight = new this.make({ ended: (fight, beaten) => this.ended(fight, beaten), players });
    });
  }
  ended({ damage }, beaten) {
    this.fight = null;
    this.sleep.rest();
    if (!beaten) {
      everybody(this.says.gone);
      this.closing = true;
      Common.later(FALLS_IN, () => { this.closing = false; this.over(); });
      return;
    }
    const best = Loot.share(this.boss, damage);
    everybody(`${this.boss.name} has fallen! ${best.length ? `Most of the damage was done by ${best.join(", ")}.` : ""}`.trim());
    this.closing = true;
    Common.later(OPENS, () => {
      this.closing = false;
      this.vault.begin();
      for (const player of players()) if (Loot.waits(player, this.boss)) player.sendMessage(`<col=${this.boss.colour}>${this.says.stairs} Go down within five minutes: your casket is waiting. Whatever you leave behind goes to your bank.</col>`);
    });
  }
  /** The stairs under him are closed again. */
  closed() {
    Loot.forgotten(this.boss.key);
    this.over();
  }
  over() {
    this.shuts();
    if (this.waits) { this.waits = false; this.wake(); }
  }
  /** Any player may fight him at the same time as the others. */
  arrive(player) {
    if (this.sky) { player.setAttribute(SKY, this.boss.key); player.getPacketSender().sendCameraSkybox(this.sky(this.fight)); }
    player.setNpcViewDistance(SEEN);
    if (this.fight) this.fight.board(player);
    else if (this.coming) player.sendMessage(this.says.soon);
    else if (!this.vault.open) player.sendMessage(this.says.sleeps(this.sleep));
  }
  leave(player) {
    const over = !this.sky || player.getAttribute(SKY) === this.boss.key;
    if (over && this.sky) player.getPacketSender().sendCameraSkybox(-1);
    if (over) player.setNpcViewDistance(null);
    Board.hide(player);
  }
  register() {
    const { ZONE, VAULT_ZONE } = this.place, { name, key } = this.boss;
    api.onZoneEnter({ ...ZONE, levels: [0] }, ({ player }) => this.arrive(player));
    api.onZoneExit({ ...ZONE, levels: [0] }, ({ player }) => this.leave(player));
    api.onZoneEnter({ ...VAULT_ZONE, levels: [0] }, ({ player }) => this.vault.arrive(player));
    api.onServerStartup(() => { if (this.sleep.awake) this.wake(); });
    api.registerCommand(key, ({ player }) => { if (this.fight || this.coming) player.sendMessage(`${name} is awake already.`); else this.sleep.rouse(); }, api.core.PlayerRights.DEVELOPER, `Wakes ${name}.`);
  }
}

const solgrim = () => new Boss({
  boss: SOLGRIM, place: Place, Fight: Solgrim.Fight, comes: 100, sky: (fight) => (fight?.dark ? Place.ECLIPSE : Place.SKY),
  says: {
    stirs: (left) => `Solgrim stirs in his sleep. ${left} more boss kill${left === 1 ? "" : "s"} will wake him.`,
    wakes: () => "Solgrim is waking! He comes to the Fallen throne in one minute. It's under World bosses, in the B teleports.",
    awake: () => "Solgrim is awake on the Fallen throne! He is under World bosses, in the B teleports.",
    gone: "Nobody could beat Solgrim, and he sleeps again.",
    stairs: "A staircase opens under the throne.",
    soon: "The ground trembles. Solgrim will be here any moment.",
    // Fewer players need fewer kills, so there can be more done than it takes: the next one wakes him.
    sleeps: ({ kills, needed }) => `Solgrim sleeps. ${Math.min(kills, needed - 1)} of the ${needed} boss kills that wake him are done, by all players together.`,
  },
});
const skarn = () => new Boss({
  // Three minutes, as everybody has to find his cave first.
  boss: SKARN, place: Den, Fight: Skarn.Fight, comes: 300, counts: ({ player }) => api.core.Wilderness.isIn(player), opens: () => mouth.begin(), shuts: () => mouth.end(),
  says: {
    stirs: (left) => `Something stirs under the Wilderness. ${left} more boss kill${left === 1 ? "" : "s"} there will wake Skarn.`,
    wakes: () => `Skarn is waking! The mouth of his cave has opened somewhere in the Wilderness. ${mouth.hint}`,
    awake: () => `Skarn is awake in his cave under the Wilderness! ${mouth.hint}`,
    gone: "Nobody could beat Skarn, and he sleeps again. His cave falls in.",
    stairs: "A staircase opens in the floor of the cave.",
    soon: "Chains rattle in the dark. Skarn will be here any moment. Nobody can attack you in here, but outside they can.",
    sleeps: () => "It's quiet in here. The cave won't hold for long.",
  },
});

module.exports = {
  name: "WorldBoss",
  description: "World bosses that all players wake together: Solgrim on the Fallen throne, and Skarn under the Wilderness.",
  register(given) {
    api = given;
    Common.init(api);
    all = load();
    mouth = new Mouth({ state: (all.mouth ??= {}), players });
    const bosses = [solgrim(), skarn()], of = (key) => bosses.find(({ boss }) => boss.key === key);
    const windows = Object.fromEntries(BOSSES.map(({ key }) => [key, Casket.make(key, (player) => Loot.take(player))]));
    Board.makeWindow(api);
    for (const part of [Fight, Solgrim, Skarn, Titles, Bow]) part.attach(api);
    Loot.attach(api, { owed: new Owed(all, save), windows });
    for (const window of Object.values(windows)) window.panel.register(api);
    Common.everyTick(() => { for (const window of Object.values(windows)) window.watch(); Loot.look(players()); });
    for (const boss of bosses) boss.register();
    api.onBeforeObjectInteraction((event) => { if (mouth.use(event.player, event.objectId) || bosses.some(({ vault }) => vault.use(event.player, event.objectId))) event.handled = true; });
    // The only way out of the cave is the way in: the Wilderness is part of it.
    api.onCanTeleport((event) => {
      if (event.allow === false || !mouth.open || !mouth.holds(event.player)) return;
      event.allow = false;
      event.player.sendMessage("Something in this cave stops you from teleporting. You have to walk out.");
    });
    api.onItemAction((event) => {
      const boss = event.option === "Open" && BOSSES.find(({ casket }) => casket.item === event.itemId);
      if (!boss) return;
      event.handled = true;
      Loot.openOwn(event.player, boss, event.slot);
    });
    api.onPlayerLogin(({ player }) => queueMicrotask(() => {
      if (!player.isRegistered() || player.isPlayerBot?.()) return;
      Loot.back(player, (key) => of(key).vault.open);
      if (!mouth.open && mouth.holds(player)) mouth.out(player);
    }));
    api.onCustomEvent("prestige2010:killed", (kill) => {
      // An event may let a kill count twice, and never more.
      const worth = { player: kill.player, times: 1 };
      api.emitCustomEvent("worldboss2010:kill-times", worth);
      for (const boss of bosses) if (boss.counts(kill)) boss.sleep.kill(Math.min(2, worth.times));
    });
    // `boss`: the key of the one that is asked about, or else Solgrim's.
    api.onCustomEvent("worldboss2010:standing", (query) => { const { fight, coming, sleep: { kills, needed } } = of(query.boss ?? SOLGRIM.key); Object.assign(query, { awake: Boolean(fight), coming, kills, needed }); });
  },
};
