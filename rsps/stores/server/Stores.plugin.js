/**
 * The Grand Exchange, for real: every player has a store with up to 32 things in it, which sells also while they're
 * away, and there is nothing to buy but what players sell. The coins wait in the store.
 */
const { MOST, DEAREST } = require("./Rules.Stores");
const Keep = require("./Keep.Stores");
const { make, STORES, FOUND } = require("./Window.Stores");
const Bank = require("../prestige/Bank.Prestige");

const COINS = 995, PLATINUM = 13204, PACK_AT = (161 << 16) | 74, SIDE = 467, SLOTS = 28;
/** What a pack's item can do beside a window: as at the game's own exchange. */
const ITEM_OPTIONS = 1086, WIDE = 56;
const ALONE = "Ironmen stand alone: you can look around, but not buy or sell.";
let api, core, window, market;
/** For how many ticks nobody can confirm a price that just changed under their hand. */
const LOOK_FIRST = 3;
/** What each player looks at: { screen, page, asked, key, no, price, count, from, list, … }. */
const views = new WeakMap();

const coinsOf = (n) => `<col=6a1fa0>${n.toLocaleString("en-US")} coins</col>`;
const keyOf = (player) => player.getUsername().toLowerCase();
const nameOf = (id) => core.ItemDefinition.forId(id).getName();
const isAlone = (player) => { const query = { player, mode: "none" }; api.emitCustomEvent("ironman:mode", query); return query.mode !== "none"; };
const online = () => [...core.World.getPlayers()].filter((player) => player?.isRegistered());
/** Whether they have the window open: whatever they typed after closing it does nothing. */
const looking = (player) => window.panel.isOpen(player) && views.has(player);
const isMine = (player) => views.get(player)?.key === keyOf(player);

/** The stores' file and the players in it, one right after the other, so that nothing is in two places after a crash. */
function keep(...players) {
  try {
    Keep.save(market);
    for (const player of players) core.GameConstants.PLAYER_PERSISTENCE.save(player, "store");
  } catch (error) { console.error("[stores] Could not save", error); }
}

/** Where some of an item can go, { to, item, banked }, or null: in the pack as it is, a pile of it as bank notes, or else in the bank. */
function placeFor(player, { id, amount, meta = null }) {
  const thing = core.ItemDefinition.forId(id), note = thing.getNoteId(), pack = player.getInventory();
  const piled = new core.Item(amount > 1 && !thing.isStackable() && note > 0 ? note : id, amount, meta);
  if (pack.getAddableAmount(piled) >= amount) return { to: pack, item: piled, banked: false };
  const spot = Bank.spotFor(api, player, id, { meta });
  if (!spot || spot.to === pack) return null;
  const item = new core.Item(spot.id, amount, meta);
  return spot.to.getAddableAmount(item) >= amount ? { to: spot.to, item, banked: true } : null;
}
const put = ({ to, item }) => to.add(item, true);
/** Tells the achievements what somebody did, and what their store sold, which may have been while they were away. */
const did = (player, kind, amount = 1) => api.emitCustomEvent("relics2010:did", { player, kind, amount });
function tellSales(player) {
  const { sold = 0, earned = 0 } = market?.stores.get(keyOf(player)) ?? {};
  if (sold) { did(player, "sold", sold); did(player, "earned", earned); }
}
const purses = (player) => [player.getInventory(), ...player.getBanks()].filter(Boolean);
const purseOf = (player) => purses(player).reduce((sum, place) => sum + place.getAmount(COINS), 0);
/** From the pack first, then from the bank. */
function pay(player, coins) {
  for (const place of purses(player)) {
    const some = Math.min(coins, place.getAmount(COINS));
    if (some > 0) place.deleteNumber(COINS, some);
    coins -= some;
  }
}

// ---- what they see ----

/** The pack beside the window, for picking what to sell. */
function side(player, shown) {
  const view = views.get(player), sender = player.getPacketSender();
  if (Boolean(view.side) === shown) return;
  view.side = shown;
  if (!shown) return void sender.closeSubInterface(PACK_AT);
  sender.sendSubInterface(PACK_AT, SIDE, 3);
  player.getInventory().refreshItems();
  sender.sendInterfaceFlagsRange(SIDE << 16, 0, SLOTS - 1, ITEM_OPTIONS);
}
/** One page of a list, and whether there are more. */
function pageOf(view, list, size) {
  const pages = Math.max(1, Math.ceil(list.length / size));
  view.page = ((view.page % pages) + pages) % pages;
  view.list = list.slice(view.page * size, (view.page + 1) * size);
  return { list: view.list, more: pages > 1 };
}
const guideOf = (id) => Math.max(1, core.ItemDefinition.forId(id).getGuidePrice());
/** At most two lines of words. */
function wrap(words = "") {
  const lines = [""];
  for (const word of words.split(" ")) if (lines.at(-1).length + word.length < WIDE) lines[lines.length - 1] = `${lines.at(-1)} ${word}`.trim(); else lines.push(word);
  return lines.slice(0, 2).filter(Boolean);
}
const seen = (item) => ({ id: item.id, name: nameOf(item.id), amount: item.amount, price: item.price });
function draw(player) {
  const view = views.get(player), own = keyOf(player);
  if (view.screen === "wall") window.wall(player, pageOf(view, market.open(own), STORES));
  else if (view.screen === "results") {
    const all = market.search(view.asked, nameOf, own), { list, more } = pageOf(view, all, FOUND);
    window.results(player, { asked: view.asked, more, total: all.length, list: list.map((item) => ({ ...seen(item), seller: item.seller })) });
  } else if (view.screen === "store") {
    const mine = isMine(player), { name, items, coins } = market.storeOf(view.key);
    window.store(player, { name, mine, items: items.map(seen), coins: mine ? coins : 0 });
  } else deal(player, view);
  side(player, isMine(player));
}
/** One thing to buy, sell or change: `item` is one's own that isn't for sale yet, else it is number `no` in a store. */
function deal(player, view) {
  const mine = isMine(player), one = view.item ? { id: plainOf(view.id), amount: view.item.getId() === view.id ? countOf(piecesOf(player, view.item)) : 0 } : market.find(view.key, view.no), kind = view.item ? "sell" : mine ? "own" : "buy";
  if (!one || !one.amount) return go(player, { screen: "store" });
  if (kind === "buy" && view.price !== one.price) {
    if (view.price) { view.until = core.World.getProcessCycle() + LOOK_FIRST; player.sendMessage(`The price just changed to ${coinsOf(one.price)}.`); }
    view.price = one.price;
  }
  view.price ??= one.price;
  view.count = kind === "own" ? one.amount : Math.max(1, Math.min(view.count, one.amount));
  const { name } = market.storeOf(view.key), thing = core.ItemDefinition.forId(one.id), have = one.amount.toLocaleString("en-US");
  const about = [...wrap(thing.getExamine()), kind === "buy" ? `${name} has ${have} for sale.` : kind === "sell" ? `You have ${have}.` : `${have} for sale.`, `Guide price: ${guideOf(one.id).toLocaleString("en-US")}`];
  window.deal(player, { kind, id: one.id, name: thing.getName(), about, amount: one.amount, count: view.count, price: view.price, seller: name, look: kind === "buy" && isAlone(player) });
}
function go(player, change) {
  views.set(player, { ...views.get(player), page: 0, ...change });
  draw(player);
}
/** Everybody who has the window open sees what changed. */
function redraw() { for (const player of online()) if (looking(player)) draw(player); }

function open(query) {
  const { player, mine = false } = query;
  if (mine && isAlone(player)) return;
  query.handled = true;
  if (!market) return void player.sendMessage("The stores are closed: their file can't be read.");
  if (!window.panel.isOpen(player) && player.busy()) return void player.sendMessage("Finish what you are doing first.");
  player.getMovementQueue().reset();
  player.getSkillManager().stopSkillable();
  views.delete(player);
  if (mine) go(player, { screen: "store", key: keyOf(player), from: "wall" });
  else go(player, { screen: "wall" });
}

// ---- what they type ----

function askAmount(player, words, act) {
  player.setEnteredAmountAction({ execute: (amount) => { if (looking(player) && Number.isInteger(amount) && amount > 0) act(amount); } });
  player.getPacketSender().sendEnterAmountPrompt(words);
}
function askWords(player, words, act) {
  player.setEnteredSyntaxAction({ execute: (answer) => { if (looking(player)) act(String(answer ?? "").replace(/[<>]/g, "").trim().slice(0, 30)); } });
  player.getPacketSender().sendEnterInputPrompt(words);
}

// ---- selling ----

const plainOf = (id) => core.ItemDefinition.unnotedId(id);
const metaOf = (item) => { const meta = item.clone().toPlainForm().getMeta(); return meta && Object.keys(meta).length ? meta : null; };
/** Stores have plain items only: the Dark mage at home makes an upgraded one plain again. */
const isUpgraded = (item) => item.getMetaValue("upgrade2010:level") > 0;
/** The same as in a trade between two players: what one may hand over, one may sell. Coins are what one pays with. */
function sellable(item) {
  const id = plainOf(item.getId());
  if (id === COINS || id === PLATINUM || isUpgraded(item) || item.isUntradeable() || item.isPresetItem() || item.isUnbankable()) return false;
  if (item.clone().toPlainForm().isPlayerTradeable()) return true;
  const request = { item, allowed: false };
  api.emitCustomEvent("trade:item-eligibility", request);
  return request.allowed;
}
/** Every pile and piece of the same thing in the pack, bank notes too. One with charges of its own only goes alone. */
function piecesOf(player, item) {
  const pack = player.getInventory().getItems();
  if (metaOf(item)) return pack.includes(item) ? [item] : [];
  return pack.filter((other) => other && other.getId() > 0 && other.getAmount() > 0 && plainOf(other.getId()) === plainOf(item.getId()) && !metaOf(other) && sellable(other));
}
const countOf = (pieces) => pieces.reduce((sum, item) => sum + item.getAmount(), 0);
function list(player, item, was, amount, price) {
  const pieces = item.getId() === was ? piecesOf(player, item) : [], thing = { id: plainOf(was), amount, price, meta: metaOf(item) }, key = keyOf(player);
  if (!isMine(player) || countOf(pieces) < amount) {
    player.sendMessage("You no longer have that.");
    return draw(player);
  }
  market.storeOf(key, player.getDisplayName());
  if (!market.fits(key, thing)) return void player.sendMessage(`Your store is full: it holds ${MOST} different things.`);
  const pack = player.getInventory();
  let left = amount;
  for (const piece of [...pieces].sort((a, b) => (b === item) - (a === item))) {
    const some = Math.min(left, piece.getAmount());
    if (some > 0) pack.deleteAtSlot(pack.getItems().indexOf(piece), some);
    left -= some;
  }
  market.add(key, thing);
  keep(player);
  did(player, "listed");
  go(player, { screen: "store", item: undefined });
  player.sendMessage(`You put ${amount > 1 ? `${amount.toLocaleString("en-US")} x ` : ""}${nameOf(thing.id)} in your store for ${coinsOf(price)}${amount > 1 ? " each" : ""}.`);
  redraw();
}
/** Something in the pack beside one's own store: it can be put up for sale. */
function pick(event) {
  const { player } = event;
  if (!looking(player) || !views.get(player).side) return false;
  event.handled = true;
  const item = player.getInventory().getItems()[event.slot], id = item?.getId();
  if (!(id > 0) || id !== event.itemId) return true;
  if (isUpgraded(item)) player.sendMessage("Stores only take plain items. The Dark mage at home can downgrade this one.");
  else if (!sellable(item)) player.sendMessage("You can't sell that.");
  else go(player, { screen: "deal", item, id, no: undefined, price: guideOf(plainOf(id)), count: 1 });
  return true;
}
/** What they are about to buy or have for sale, or undefined. */
const chosen = (player) => { const { screen, key, no } = views.get(player); return screen === "deal" ? market.find(key, no) : undefined; };

function buy(player) {
  const one = chosen(player), { key, price, count, until } = views.get(player), total = count * price;
  if (!one || isMine(player)) return;
  if (isAlone(player)) return void player.sendMessage(ALONE);
  if (core.World.getProcessCycle() < until) return void player.sendMessage("The price just changed. Have a look first.");
  if (purseOf(player) < total) return void player.sendMessage(`You need ${coinsOf(total)} for that, in your pack or bank.`);
  const bought = { id: one.id, amount: count, meta: one.meta }, place = placeFor(player, bought);
  if (!place) return void player.sendMessage("You have no room for that.");
  if (!market.sell(key, one.no, count, price)) return void draw(player);
  pay(player, total);
  put(place);
  keep(player);
  const what = `${count > 1 ? `${count.toLocaleString("en-US")} x ` : ""}${nameOf(bought.id)}`;
  player.sendMessage(`You buy ${what} for ${coinsOf(total)}.${place.banked ? " It's in your bank." : ""}`);
  did(player, "bought");
  const owner = online().find((other) => keyOf(other) === key);
  if (owner) {
    owner.sendMessage(`${player.getDisplayName()} buys ${what} from your store for ${coinsOf(total)}.`);
    tellSales(owner);
  }
  go(player, { screen: views.get(player).from === "results" ? "results" : "store" });
  redraw();
}
const setPrice = (player, price) => { if (views.get(player).screen !== "deal" || !isMine(player)) return; views.get(player).price = Math.max(1, Math.min(DEAREST, price)); draw(player); };

const press = {
  back(player) {
    const { screen, from, no, item } = views.get(player);
    if (screen === "deal") return go(player, { screen: from === "results" && no && !item ? "results" : "store", item: undefined });
    go(player, { screen: "wall" });
  },
  search: (player) => askWords(player, "What are you looking for?", (asked) => { if (asked) go(player, { screen: "results", asked }); }),
  turn(player, by) { const view = views.get(player); view.page += by; draw(player); },
  open(player, i) { const one = views.get(player).list?.[i]; if (one) go(player, { screen: "store", key: one.key, from: "wall", no: undefined }); },
  found(player, i) { const one = views.get(player).list?.[i]; if (one) go(player, { screen: "deal", key: one.key, no: one.no, price: one.price, count: 1, from: "results", item: undefined }); },
  mine(player) {
    if (isAlone(player)) return void player.sendMessage(ALONE);
    go(player, { screen: "store", key: keyOf(player), no: undefined, item: undefined, from: "wall" });
  },
  choose(player, i) { const one = market.storeOf(views.get(player).key).items[i]; if (one) go(player, { screen: "deal", no: one.no, price: one.price, count: 1, item: undefined }); },
  count(player, by) { const view = views.get(player); view.count = Math.min(DEAREST, view.count + by); draw(player); },
  howMany: (player) => askAmount(player, "How many?", (count) => { views.get(player).count = count; draw(player); }),
  /** `change` makes the new price out of the old; without it, it's the guide price. */
  price(player, change) {
    const { item, id, price } = views.get(player), thing = item ? plainOf(id) : chosen(player)?.id;
    if (thing) setPrice(player, change ? change(price) : guideOf(thing));
  },
  howMuch: (player) => askAmount(player, "How many coins for each?", (price) => setPrice(player, price)),
  go(player) {
    const { screen, item, id, count, price } = views.get(player);
    if (screen !== "deal") return;
    if (item) return list(player, item, id, count, price);
    if (!isMine(player)) return buy(player);
    const one = chosen(player);
    if (!one || !market.reprice(keyOf(player), one.no, price)) return;
    keep();
    player.sendMessage(`Your ${nameOf(one.id)} costs ${coinsOf(price)} now.`);
    go(player, { screen: "store" });
    redraw();
  },
  remove(player) {
    const one = chosen(player);
    if (!one || !isMine(player)) return;
    const place = placeFor(player, one);
    if (!place) return void player.sendMessage("You have no room for that.");
    if (!market.take(keyOf(player), one.no, one.amount)) return;
    put(place);
    keep(player);
    if (place.banked) player.sendMessage(`Your ${nameOf(one.id)} went to your bank.`);
    go(player, { screen: "store" });
    redraw();
  },
  collect(player) {
    const store = market.storeOf(keyOf(player));
    if (!isMine(player) || !(store.coins > 0)) return;
    // A pile of coins has its limit, so what is too much for one waits.
    for (const amount of [Math.min(store.coins, DEAREST), Math.min(store.coins, DEAREST - player.getInventory().getAmount(COINS))]) {
      const place = amount > 0 ? placeFor(player, { id: COINS, amount }) : null;
      if (!place) continue;
      store.coins -= amount;
      put(place);
      keep(player);
      player.sendMessage(`You collect ${coinsOf(amount)}.${place.banked ? " They're in your bank." : ""}`);
      return void draw(player);
    }
    player.sendMessage("You have no room for the coins.");
  },
};

module.exports = {
  name: "PlayerStores",
  description: "The Grand Exchange is a wall of player stores: up to 32 things each, at the prices their owners ask.",
  register(given) {
    api = given;
    core = api.core;
    try { market = Keep.load(); } catch (error) { market = null; console.error("[stores] The stores stay closed, their file can't be read", error); }
    window = make(Object.fromEntries(Object.entries(press).map(([name, act]) => [name, (player, which) => { if (market && looking(player)) act(player, which); }])));
    window.panel.register(api);
    api.onCustomEvent("stores2010:open", open);
    api.onCustomEvent("relics2010:look", ({ player }) => tellSales(player));
    api.onItemFirstAction(pick);
    api.onInterfaceActionButton(SIDE << 16, (event) => event.action === 1 && pick(event));
    api.onPlayerLogin(({ player }) => {
      const store = market?.stores.get(keyOf(player));
      if (!store) return;
      store.name = player.getDisplayName();
      if (store.coins > 0) player.sendMessage(`Your store at the Grand Exchange has ${coinsOf(store.coins)} for you.`);
    });
  },
};
