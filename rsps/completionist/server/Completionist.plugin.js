/**
 * The Completionist cape: King Roald gives it, for nothing, to somebody with all three prestiges, every achievement and a relic in every
 * column. Its quest, The Golden Spring, trims it: three keepers to find, a hidden cave under the temple, and who waits there.
 */
const Rules = require("./Rules.Completionist");
const Common = require("../dungeoneering/Common.Dungeoneering");
const Area = require("./Area.Completionist");
const Cave = require("./Cave.Completionist");
const Film = require("./Film.Completionist");
const Folk = require("./Folk.Completionist");
const Scenes = require("./Scenes.Completionist");
const Life = require("./Life.Completionist");
const Blood = require("./Blood.Completionist");
const Light = require("./Light.Completionist");
const Shadow = require("./Shadow.Completionist");
const Place = require("./Place.Completionist");
const Window = require("./Window.Completionist");
const Souls = require("../prestige/Souls.Prestige");
const Islands = require("../home/Islands.Home");
const { prestigeOf } = require("../modes/Choices.Modes");

const { STAGES, RUNES, LANTERN, SOULS, COLOURS, NAME, TRIMMED, QUEST, capeFrom, itemOf } = Rules, KEEPERS = [Life, Blood, Light];
/** The cape somebody has earned, { colour, trimmed }, and how far their quest is, { stage, found, placed, seen }. */
const CAPE = "completionist2010:cape", STORY = "completionist2010:quest";
const KING = 5215, CAPE_SLOT = 1, KING_AT = Islands.world(Islands.KING), CLOSE = 10, FIREWORKS = 199, GLOW = 436, LAUGH = 861;
/** What a wrong word costs. */
const BLAST = [18, 28], BLAST_FLIES = 378, BLAST_HITS = 383;
let api, core, window;
/** The colour somebody is looking at in the window before they have the cape. */
const looking = new WeakMap();

const capeOf = (player) => player.getAttribute(CAPE) ?? null;
const questOf = (player) => player.getAttribute(STORY) ?? null;
const placesOf = (player) => [player.getInventory(), player.getEquipment(), ...player.getBanks()].filter(Boolean);
const holds = (player, item) => placesOf(player).some((place) => place.contains(item));
const holdsCape = (player) => COLOURS.some(({ plain, trimmed }) => holds(player, plain) || holds(player, trimmed));
const isNear = (player) => {
  const at = player.getLocation();
  return at.getZ() === 0 && !player.getPrivateArea() && Math.max(Math.abs(at.getX() - KING_AT[0]), Math.abs(at.getY() - KING_AT[1])) <= CLOSE;
};
function standingOf(player) {
  const query = { player, done: 0, all: 1, picked: 0, columns: 1 };
  api.emitCustomEvent("relics2010:standing", query);
  return { prestige: prestigeOf(player), done: query.done, all: query.all, picked: query.picked, columns: query.columns };
}
/** What somebody should have for the quest and hasn't: runes, and the lantern while a keeper is still to be found. */
const lost = (player) => [...(questOf(player)?.stage === STAGES.KEEPERS ? [LANTERN] : []), ...Rules.toBring(questOf(player))].filter(({ item }) => !holds(player, item));

/** Into the pack, or the bank. Answers where it went, or null when there is no room at all. */
function give(player, id) {
  const item = new core.Item(id, 1);
  if (player.getInventory().getFreeSlots() > 0) { player.getInventory().addItem(item); return ""; }
  if (!require("../prestige/Bank.Prestige").hasNoBank(api, player) && player.getBank(0).getFreeSlots() > 0) { player.getBank(0).add(item, true); return " It's in your bank."; }
  return null;
}
const save = (player) => api.emitCustomEvent("persistence:save", { player, reason: "completionist" });
const tellQuest = (player, quest) => { player.setAttribute(STORY, quest); save(player); };

/** Gives every cape of ours somebody keeps the look they have earned. */
function match(player) {
  const { colour, trimmed } = capeOf(player) ?? {}, right = itemOf(colour, trimmed);
  if (!right) return;
  for (const place of placesOf(player)) {
    let changed = false;
    for (const item of place.getItems()) if (item && capeFrom(item.getId()) && item.getId() !== right) { item.setId(right); changed = true; }
    if (!changed) continue;
    if (place === player.getInventory() || place === player.getEquipment()) place.refreshItems();
    if (place === player.getEquipment()) player.getUpdateFlag().flag(core.Flag.APPEARANCE);
  }
}

// ---- the window ----

function see(player) {
  const cape = capeOf(player), quest = questOf(player), standing = standingOf(player), near = isNear(player);
  const second = !cape ? "The quest needs the cape" : !quest ? "Begin the quest" : lost(player).length ? "I lost something" : quest.stage === STAGES.DONE ? "Quest complete" : "What do I do next?";
  return {
    colour: cape?.colour ?? looking.get(player) ?? 0, cape, quest, standing,
    main: cape ? (holdsCape(player) ? "You have it" : "Replace my cape") : Rules.isComplete(standing) ? "Take the cape" : "Not earned yet",
    second, note: cape ? "Pick another colour whenever<br>you like: it costs nothing." : near ? "The cape is free once<br>all of it is done." : "King Roald, in the temple<br>at home, gives it.",
  };
}
function colour(player, which) {
  if (!COLOURS[which]) return;
  const cape = capeOf(player);
  if (cape) { player.setAttribute(CAPE, { ...cape, colour: which }); match(player); save(player); } else looking.set(player, which);
  window.open(player);
}
function main(player) {
  const cape = capeOf(player);
  if (cape && holdsCape(player)) return void player.sendMessage(`You already have your ${cape.trimmed ? TRIMMED : NAME}.`);
  if (!cape && !Rules.isComplete(standingOf(player))) return void player.sendMessage("You haven't done all of it yet. The list shows what is left.");
  if (!isNear(player)) return void player.sendMessage("King Roald, in the temple at home, gives the cape.");
  const next = cape ?? { colour: looking.get(player) ?? 0, trimmed: false }, where = give(player, itemOf(next.colour, next.trimmed));
  if (where === null) return void player.sendMessage("Make some room for the cape first.");
  if (cape) player.sendMessage(`King Roald gives you another ${next.trimmed ? TRIMMED : NAME}.${where}`);
  else {
    player.setAttribute(CAPE, next);
    player.performGraphic(new core.Graphic(FIREWORKS, core.GraphicHeight.HIGH));
    core.World.sendMessage(`<col=a05a00>${player.getDisplayName()} has done it all, and earned the ${NAME}!</col>`);
    player.sendMessage(`King Roald gives you the <col=a05a00>${NAME}</col>.${where}`);
    save(player);
  }
  window.open(player);
}
function second(player) {
  const cape = capeOf(player), quest = questOf(player);
  if (!cape) return void player.sendMessage(`Earn the ${NAME} first: only that can be trimmed.`);
  if (!isNear(player)) return void player.sendMessage("Ask King Roald, in the temple at home.");
  if (!quest) return void begin(player);
  const gone = lost(player);
  for (const { item, name } of gone) {
    const where = give(player, item);
    player.sendMessage(where === null ? "Make some room first." : `King Roald gives you the ${name} back.${where}`);
  }
  if (gone.length) return void window.open(player);
  player.sendMessage({
    [STAGES.KEEPERS]: `${left(quest).map(({ hint }) => hint).join(" ")} Look into the lantern on your way.`, [STAGES.CAVE]: "All three runes are yours. Go down the stone lid on the east side of the temple, and light the pedestals.",
    [STAGES.SHADOW]: "The spring is awake. Go down the stone lid and touch it, wearing your cape.", [STAGES.SOULS]: `Go down the stone lid with a weapon that holds ${SOULS.toLocaleString("en-US")} souls, and touch the spring.`,
    [STAGES.DIP]: "The spring has its souls. Go down the stone lid and dip your cape.", [STAGES.DONE]: "Your cape is trimmed. The spring stays open to you.",
  }[quest.stage]);
}

// ---- the quest ----

const TALE = [
  "So you have done it all. Then there is one thing left, and I have never told anybody of it.",
  "A spring of gold sleeps under this temple. Three keepers sealed it long ago, with a rune each, and took the words that wake them to their graves.",
  ["me", "How do I ask the dead?"],
  "With this. By the light of the Keeper's lantern you can see them. One haunts the graveyard of Lumbridge, one lies near Canifis, and one under the ruins of Uzer.",
  "Listen well to what they tell you. You'll have to say it again, down there, and something else will be listening.",
];
function begin(player) {
  window.panel.close?.(player);
  Folk.talk(player, KING, "King Roald", TALE, () => {
    if (questOf(player)) return;
    const where = give(player, LANTERN.item);
    if (where === null) return void player.sendMessage("Make some room for the lantern first.");
    tellQuest(player, Rules.start());
    player.sendMessage(`<col=a05a00>${QUEST}</col> begins. King Roald gives you the Keeper's lantern: look into it to see where the keepers are.${where}`);
  });
}
/** Where each keeper is, for who still looks for them. */
const HINTS = { life: "The Keeper of Life haunts the graveyard of Lumbridge.", blood: "The Keeper of Blood stands in the graveyard north-east of Canifis, by Fenkenstrain's castle.", light: "The Keeper of Light lies under the ruins of Uzer, in the desert." };
const left = (quest) => KEEPERS.map((keeper) => ({ ...keeper, hint: HINTS[keeper.KEY] })).filter(({ KEY }) => !quest.found.includes(KEY));
const COMPASS = ["east", "north-east", "north", "north-west", "west", "south-west", "south", "south-east"];
/** The lantern: which way each keeper is, and how far. */
function look(player) {
  const quest = questOf(player), at = player.getLocation();
  if (quest?.stage !== STAGES.KEEPERS) return void player.sendMessage("The lantern burns low. It has shown you all it can.");
  for (const { KEY, HOME, hint } of left(quest)) {
    const x = HOME[0] - at.getX(), y = HOME[1] - at.getY(), far = Math.max(Math.abs(x), Math.abs(y)), chase = KEY === "life" && Life.chases.get(player);
    if (chase?.round) player.sendMessage(chase.round === 3 ? "A green light, split in three, in the west of the swamp." : "A green light flies ahead of you. Follow it.");
    else if (player.getPrivateArea() || far > 1500) player.sendMessage(hint);
    else player.sendMessage(`${hint} ${far < 12 ? "Very close." : `About ${Math.round(far / 10) * 10} steps ${COMPASS[Math.round((Math.atan2(y, x) / Math.PI) * 4 + 8) % 8]}.`}`);
  }
}
/** A keeper gives their rune. */
function found(player, key) {
  const quest = questOf(player), next = Rules.find(quest, key), rune = Rules.runeOf(key);
  if (!quest || next === quest) return;
  tellQuest(player, next);
  const where = give(player, rune.item);
  player.performGraphic(new core.Graphic(GLOW));
  player.sendMessage(`<col=a05a00>You have the ${rune.name}.</col>${where === null ? " You have no room for it: King Roald keeps it for you." : where}`);
  player.sendMessage(next.stage === STAGES.CAVE ? "<col=a05a00>All three! The stone lid in King Roald's temple will open for you now.</col>" : `${next.found.length} of ${RUNES.length} keepers found.`);
}

/** Somebody at a pedestal says the words, and the rune hears whether they are its own. */
function cast(player, i) {
  const quest = questOf(player), area = Cave.caveOf(player), rune = RUNES[i];
  if (quest?.stage !== STAGES.CAVE || quest.placed.includes(rune.key) || Film.inFilm(player)) return;
  if (!player.getInventory().contains(rune.item)) return void player.sendMessage(`The ${rune.name} belongs here, and you don't have it with you. King Roald knows what becomes of lost things.`);
  const sayings = Rules.sayings();
  api.sendMultiChatboxPrompt(player, `Which words wake the ${rune.name}?`, ...sayings.flatMap((words) => [words, () => {
    if (Cave.caveOf(player) !== area || questOf(player) !== quest || !player.getInventory().contains(rune.item)) return;
    player.forceChat(words);
    if (words === rune.words) wake(player, area, i); else wrong(player, area, rune);
  }]));
}
function wake(player, area, i) {
  const { key, item } = RUNES[i], next = Rules.place(questOf(player), key);
  player.getInventory().deleteNumber(item, 1);
  tellQuest(player, next);
  const last = next.stage === STAGES.SHADOW;
  Scenes.lighting(player, area, i, last, () => { if (last) Scenes.reveal(player, area, { wake: () => area.wake(player, beaten, true), then: (_, shadow) => shadow?.rise() }); });
}
function wrong(player, area, { name }) {
  const { figure } = area;
  if (!figure) return;
  figure.do(LAUGH);
  figure.npc.forceChat(Common.pick(["Ha! Not even close.", "Is that all you remember?", "They told you, and you didn't listen."]));
  Shadow.fire(figure.npc, player, "magic", BLAST_FLIES, BLAST_HITS);
  Common.later(2, () => { if (Cave.caveOf(player) === area) Common.hurt(player, Common.between(...BLAST)); });
  player.sendMessage(`The ${name} goes dark in your hand, and slowly begins to glow again. Those weren't its words.`);
}
const wornCape = (player) => capeFrom(player.getEquipment().getItems()[CAPE_SLOT]?.getId());
function face(player) {
  const area = Cave.caveOf(player);
  if (area.shadow && !area.shadow.over) return void player.sendMessage("Your shadow stands between you and the spring!");
  if (!wornCape(player)) return void player.sendMessage(`The gold shows no reflection. Wear your ${NAME} and look again.`);
  api.sendMultiChatboxPrompt(player, "Fight your own shadow? A death here is safe.", "Face it.", () => {
    if (Cave.caveOf(player) !== area || questOf(player)?.stage !== STAGES.SHADOW || (area.shadow && !area.shadow.over) || !wornCape(player)) return;
    area.wake(player, beaten);
  }, "Not yet.", () => {});
}
function beaten(player) {
  const quest = questOf(player);
  if (quest?.stage !== STAGES.SHADOW) return;
  tellQuest(player, { ...quest, stage: STAGES.SOULS });
  player.sendMessage(`<col=a05a00>Your shadow is gone. The spring now asks for ${SOULS.toLocaleString("en-US")} souls.</col>`);
}
/** The weapon in somebody's hand or pack with enough souls. */
const fullWeapon = (player) => [...player.getEquipment().getItems(), ...player.getInventory().getItems()].find((item) => item && item.getId() > 0 && Souls.soulsOf(item) >= SOULS);
/** Their plain cape, worn or carried, and where. */
const plainCape = (player) => [player.getEquipment(), player.getInventory()].map((place) => [place, place.getItems().find((item) => { const cape = item && capeFrom(item.getId()); return cape && !cape.trimmed; })]).find(([, item]) => item);
const MANY = SOULS.toLocaleString("en-US");
/** The spring drinks the souls of one weapon. */
function sacrifice(player) {
  if (!fullWeapon(player)) return void player.sendMessage(`The spring takes ${MANY} souls from one Dominion weapon. Bring one that holds that many.`);
  api.sendMultiChatboxPrompt(player, `Give ${MANY} souls? Your weapon starts again from 0.`, "Yes, give them.", () => {
    const area = Cave.caveOf(player), quest = questOf(player), full = fullWeapon(player);
    if (!area || quest?.stage !== STAGES.SOULS || !full) return;
    full.setMetaValue(Souls.SOULS, {});
    // The weapon's name shows its souls, so the game hears of them again.
    player.getInventory().refreshItems();
    player.getEquipment().refreshItems();
    tellQuest(player, { ...quest, stage: STAGES.DIP });
    Scenes.giving(player, area, () => player.sendMessage("<col=a05a00>The spring is full to the brim, and bright as day. Dip your cape in it.</col>"));
  }, "No, keep them.", () => {});
}
/** The cape comes out of the gold trimmed. It counts from the first moment, whatever becomes of the film. */
function dip(player) {
  const area = Cave.caveOf(player), quest = questOf(player);
  if (!plainCape(player)) return void player.sendMessage(`Bring your ${NAME} to dip it.`);
  player.setAttribute(CAPE, { ...capeOf(player), trimmed: true });
  tellQuest(player, { ...quest, stage: STAGES.DONE });
  const trim = () => match(player);
  Scenes.dipping(player, area, trim, () => {
    player.sendMessage(`<col=a05a00>${QUEST} is complete.</col> While you wear the cape, one more relic of your choice works: pick it in the relic tree.`);
  });
  core.World.sendMessage(`<col=a05a00>${player.getDisplayName()} has dipped their cape in the Golden spring: it is trimmed!</col>`);
}
function touch(player) {
  const quest = questOf(player);
  if (!quest || Film.inFilm(player)) return;
  if (quest.stage === STAGES.CAVE) player.sendMessage("The water is black and still. Three pedestals stand around it, dark. They wait for their words.");
  else if (quest.stage === STAGES.SHADOW) face(player);
  else if (quest.stage === STAGES.SOULS) sacrifice(player);
  else if (quest.stage === STAGES.DIP) dip(player);
  else {
    player.performGraphic(new core.Graphic(GLOW));
    player.sendMessage("The gold is warm, and ten thousand souls hum in it.");
  }
}
/** Down the stone lid. The first time one sees what is there. */
function descend(player) {
  const quest = questOf(player);
  if (!quest) return void player.sendMessage("The lid doesn't move. Gold light shines from under it: perhaps King Roald knows more.");
  if (quest.stage === STAGES.KEEPERS) return void player.sendMessage(`The lid stays shut. Three signs are cut into it, a leaf, a drop and a sun, and ${quest.found.length ? `only ${quest.found.length} of them glow${quest.found.length > 1 ? "" : "s"}` : "none of them glows"}.`);
  Cave.enter(player, quest, (area) => {
    if (quest.stage !== STAGES.CAVE) return;
    area.haunt(player);
    if (quest.seen) return;
    Scenes.finding(player, area, () => { const now = questOf(player); if (now) tellQuest(player, { ...now, seen: true }); });
  });
}
const isSpring = (id) => id === Place.SPRING || id === Place.SLEEPING;
const pedestal = (id) => RUNES.findIndex((_, i) => Place.holder(i) === id);
function click(event) {
  const { player, object } = event, id = object.getId();
  if (id === Islands.HATCH.id) {
    event.handled = true;
    return void descend(player);
  }
  if (!Area.areaOf(player)) return;
  const inCave = Cave.caveOf(player);
  if (id === Place.STEPS) Cave.leave(player);
  else if (inCave && isSpring(id)) touch(player);
  else if (inCave && pedestal(id) >= 0) cast(player, pedestal(id));
  else if (!Light.use(player, object)) return;
  event.handled = true;
}
/** Something held out to the spring or a pedestal. */
function offer(event) {
  const id = event.object?.getId?.() ?? event.objectId, rune = RUNES.findIndex(({ item }) => item === event.itemId), at = pedestal(id);
  if (!Cave.caveOf(event.player) || !(rune >= 0 || capeFrom(event.itemId) || Souls.soulsOf(event.item) >= SOULS) || !(isSpring(id) || at >= 0)) return;
  event.handled = true;
  if (at < 0) return void touch(event.player);
  if (rune === at) cast(event.player, at); else event.player.sendMessage("The sign on the pedestal is another one.");
}
/** A keeper that somebody clicked. */
function meet(event) {
  const { player, npc } = event, id = npc?.getId?.();
  if (![Place.LIFE, Place.LIFE_RUNS, Place.BLOOD, Place.LIGHT].includes(id)) return;
  event.handled = true;
  (id === Place.BLOOD ? Blood : id === Place.LIGHT ? Light : Life).click(player, npc);
}
/** Whoever carries the lantern sees the keepers they haven't found yet. */
function shine(player) {
  const quest = questOf(player), looks = quest?.stage === STAGES.KEEPERS && player.getInventory().contains(LANTERN.item) && player.isRegistered();
  for (const keeper of KEEPERS) if (looks && !quest.found.includes(keeper.KEY) && !(player.getPrivateArea())) keeper.tick(player); else keeper.leave(player);
}
function watch() {
  core.World.getPlayers().forEach((player) => { if (player) shine(player); });
  return true;
}

module.exports = {
  name: "Completionist",
  description: "The Completionist cape, for those who have done it all, and the quest that trims it.",
  register(given) {
    api = given;
    core = api.core;
    window = Window.make({ see, press: { colour, main, second } });
    window.panel.register(api);
    api.persistAttribute(CAPE, null);
    api.persistAttribute(STORY, null);
    for (const part of [Film, Area, Folk, Shadow]) part.attach(api);
    for (const keeper of KEEPERS) keeper.attach(api, { found });
    api.onServerStartup(() => Common.everyTick(watch));
    api.onBeforeNpcInteraction(meet);
    // Somebody who left in the middle of the dip finds it trimmed all the same.
    api.onPlayerLogin(({ player }) => match(player));
    api.onBeforeObjectInteraction(click);
    api.onItemOnObject(offer);
    api.onItemAction((event) => {
      if (event.itemId === LANTERN.item && event.option === "Look") { event.handled = true; return void look(event.player); }
      if (event.option !== "Colour" || !capeFrom(event.itemId)) return;
      event.handled = true;
      window.open(event.player);
    });
    api.onCustomEvent("completionist2010:open", ({ player }) => window.open(player));
    api.onCustomEvent("completionist2010:has", (query) => { const cape = capeOf(query.player); query.has = Boolean(cape); query.trimmed = Boolean(cape?.trimmed); });
    api.onCustomEvent("skillcape:ammo-recovery", (request) => { if (request.recovery == null && wornCape(request.player)) request.recovery = Rules.SAVED; });
    api.registerCommand("cape", ({ player }) => { window.open(player); return true; }, core.PlayerRights.NONE, "Shows the Completionist cape and what it takes");
  },
};
