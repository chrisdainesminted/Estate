/**
 * Summoning out in the world: charms from monsters, pouches and scrolls made at an obelisk, 78
 * familiars and what they do, and Pikkupstix's shop. See rsps/summoning in the repository this came from.
 */
const fs = require("fs");
const path = require("path");
const dungeons = require("./Dungeons.Summoning");
const { SHARDS, POUCH, ODDITIES, COCKATRICE_EGGS, CHARMS } = require("./Creatures.Summoning");

const PIKKUPSTIX = 6970, SHOP = 9008;
/** The Summoning orb by the minimap: the button frame/Frame2010Plugin.ts adds. */
const ORB = (160 << 16) | 120;
/** Where he stands: at home and in Taverley. Then the obelisks, by their south-west corners. */
const places = ({ world, PIKKUPSTIX: at, OBELISK }) => ({ keepers: [world(at), [2929, 3447]], obelisks: [world(OBELISK), [2925, 3448]] });
/** Doses of a Summoning potion, and the empty vial. */
const POTIONS = [12140, 12142, 12144, 12146], VIAL = 229, DRINKS = 829, POTION_DELAY = 3;
const CAPE = 12169, CAPE_TRIMMED = 12170, HOOD = 12171, CAPE_LEVEL = 99;
const MANY = 1000000;
const PRICES = { [POUCH]: 1, [SHARDS]: 25, 12148: 100, [POTIONS[0]]: 1200, [HOOD]: 99, [CAPE]: 99000 };
const eggs = new Set(COCKATRICE_EGGS);
const priceOf = (id) => PRICES[id] ?? (eggs.has(id) ? 300 : 500);
const STOCK = [POUCH, SHARDS, POTIONS[0], ...ODDITIES, CAPE, HOOD];

module.exports = {
  name: "Summoning",
  description: "Familiars, pouches, scrolls, charms and obelisks.",
  PIKKUPSTIX, ORB, POTIONS, CAPES: [CAPE, CAPE_TRIMMED, HOOD], STOCK,
  register(api) {
    // The creatures come with the dungeons' files, and share their code.
    if (!fs.existsSync(path.join(__dirname, "../dungeoneering/store.json"))) return;
    const Common = dungeons("Common"), { floorOf } = dungeons("Floor"), { core } = api;
    const Things = require("./Things.Summoning"), Outside = require("./Outside.Summoning"), Infusing = require("./Infusing.Summoning"), Charms = require("./Charms.Summoning");
    for (const part of [Outside, Infusing, Charms]) part.attach(api);

    const furnish = () => {
      const { GameObject, Location, ObjectManager, Direction, ShopManager, ShopDefinition } = core;
      const { keepers, obelisks } = places(require("../home/Islands.Home"));
      for (const [x, y] of obelisks) ObjectManager.register(new GameObject(Things.object(Infusing.OBELISK), new Location(x, y, 0), 10, 0, null), true);
      const goods = STOCK.map((id) => ({ id: Things.item(id), amount: MANY, restockTicks: 1, price: priceOf(id) }));
      ShopManager.registerShop(new ShopDefinition(SHOP, "Pikkupstix's Summoning Shop", "COINS", goods, 1, 100, 100, "home", { sellsAt: 1000, buysAt: 600, changePer: 0 }));
      for (const [x, y] of keepers) {
        const npc = api.spawnNpc({ id: dungeons("Things").npc(PIKKUPSTIX), x, y, z: 0, wanderRadius: 0, face: Direction.SOUTH.getId() });
        if (npc) npc.summoningShop = true;
      }
    };
    const wear = () => {
      for (const id of [CAPE, CAPE_TRIMMED, HOOD]) {
        const definition = core.ItemDefinition.forId(Things.item(id)), needs = new Array(26).fill(0);
        needs[core.Skill.SUMMONING.getIndex()] = CAPE_LEVEL;
        definition.requirements = needs;
      }
    };
    api.onInterfaceActionButton(ORB, ({ player, opId }) => { dungeons("Familiars").order(player, opId || 1); return true; });
    api.onServerStartup(() => { Outside.prepare(); wear(); furnish(); });

    api.onBeforeObjectInteraction((event) => {
      if (floorOf(event.player) || event.handled) return;
      const option = event.definition?.getInteractions?.()?.[event.clickType - 1] ?? event.option;
      if (Infusing.click(event.player, event.object, Things.idOf(event.object), option)) event.handled = true;
    });
    api.onBeforeNpcInteraction((event) => {
      const { player, npc } = event;
      if (floorOf(player) || event.handled || !npc) return;
      if (npc.dungeonFamiliar) event.handled = Outside.click(player, npc, Common.optionOf(event));
      else if (npc.summoningShop) {
        event.handled = true;
        if (/talk/i.test(Common.optionOf(event) ?? "")) talk(player);
        else core.ShopManager.open(player, SHOP);
      }
    });
    const talk = (player) => dungeons("Work").ask(player, "Pikkupstix: Monsters leave charms. Infuse one here with a pouch, shards and one more thing.", [
      ["What do you sell?", () => core.ShopManager.open(player, SHOP)],
      ["What can I make?", () => Infusing.open(player)],
      ["Goodbye"],
    ]);
    const drink = (player, id, slot) => {
      const dose = POTIONS.indexOf(id), timers = player.getTimers(), { TimerKey } = core;
      if (dose < 0) return false;
      if (timers.has(TimerKey.POTION) || timers.has(TimerKey.STUN) || api.emitCanDrink(player, Things.item(id)) === false) return true;
      timers.extendOrRegister(TimerKey.POTION, POTION_DELAY);
      player.getInventory().deleteAtSlot(slot, 1);
      Things.give(player, POTIONS[dose + 1] ?? VIAL);
      player.performAnimation(new core.Animation(DRINKS));
      const skills = player.getSkillManager(), skill = core.Skill.SUMMONING, top = skills.getMaxLevel(skill);
      skills.increaseCurrentLevel(skill, 7 + Math.floor(top / 4), top);
      Common.message(player, "You drink some of your Summoning potion.");
      return true;
    };
    api.onItemAction((event) => {
      if (event.handled || floorOf(event.player)) return;
      const id = Things.oldItem(event.itemId), { player, option, slot } = event;
      if (event.itemId < Things.SHARED) return;
      if (option === "Summon") event.handled = Outside.summon(player, id);
      else if (option === "Cast") event.handled = Outside.read(player, id);
      else if (option === "Drink") event.handled = drink(player, id, slot);
    });
    api.onItemOnNpc((event) => {
      if (event.handled || floorOf(event.player) || !event.target?.dungeonFamiliar) return;
      event.handled = dungeons("Familiars").hand(event.player, event.target, event.itemId);
    });
    api.registerCommand("charms", ({ player }) => {
      for (const id of Object.values(CHARMS)) Things.give(player, id, 100);
      Things.give(player, SHARDS, 10000);
      Things.give(player, POUCH, 500);
      return true;
    }, core.PlayerRights.DEVELOPER, "Charms, shards and pouches for testing");
  },
};
