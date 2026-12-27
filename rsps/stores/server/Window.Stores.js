/**
 * The player stores' window, as the exchange looked in 2010. It has four screens: everybody's stores, what a search
 * found, one store, and one thing to buy, sell or change.
 */
const path = require("path");
const { MOST, short } = require("./Rules.Stores");

const GROUP = 30125, TITLE = "Grand Exchange", STORES = 12, FOUND = 5, ACROSS = 8, TOP = 30;
const ART = { back: 30177, less: 30178, more: 30179, guide: 30180, buying: 30181, selling: 30182 };
const YELLOW = 0xffd65a, STRIPE = 0x453a30, BLACK = 0x14100b, SLOT = 0x51463b, BOLD = 496;
/** What the last screen can be for: its name, the name over the picture, and its big button. */
const KINDS = {
  buy: { title: "Buy an item", offer: "Buy Offer", go: "Confirm offer" },
  sell: { title: "Sell an item", offer: "Sell Offer", go: "Put in my store" },
  own: { title: "Change an item", offer: "Sell Offer", go: "Save the price" },
};

/** `press`: what the window's parts do, each with the player and, where it matters, which one or how much. */
function make(press, { group = GROUP } = {}) {
  const { Panel, GOLD, DIM, WELL, thousands } = require(path.join(__dirname, "../dungeoneering/Panels.Dungeoneering"));
  const panel = new Panel(group, TITLE, (p) => {
    const part = (parent, at) => p.put(0, at, {}, parent), layer = () => part(p.root, [0, TOP, 508, 300]);
    /** A place's own box: a thin light line with a black one around it. */
    const frame = ([x, y, width, height], parent) => {
      p.rim([x - 1, y - 1, width + 2, height + 2], parent, { color: BLACK, mouseOverColor: BLACK, opacity: 0 });
      const box = p.box([x, y, width, height], {}, parent);
      p.rim([x, y, width, height], parent, { opacity: 0 });
      return box;
    };
    const line = (at, parent) => p.box(at, { color: p.look.rim, mouseOverColor: p.look.rim }, parent);
    const well = (at, parent, more) => {
      const box = p.box(at, { color: WELL, mouseOverColor: WELL, ...more }, parent);
      p.rim(at, parent, { color: BLACK, mouseOverColor: BLACK, opacity: 110 });
      return box;
    };
    const sign = (at, sprite, words, act, parent) => p.presses.set(p.picture(at, sprite, parent, { actions: [words], flags: 2 }), act);
    /** The box at the bottom of every screen but the first, with the way back. */
    const foot = (y, height, parent) => {
      frame([14, y, 480, height], parent);
      sign([24, y + Math.round((height - 25) / 2), 30, 25], ART.back, "Back", press.back, parent);
    };

    // Shared by the first two screens: the search, and the way to more of the same.
    const top = layer();
    frame([14, 5, 480, 28], top);
    const field = well([20, 10, 200, 18], top, { actions: ["Search"], flags: 2 });
    p.presses.set(field, press.search);
    const words = p.text([26, 10, 190, 18], "", { textColor: DIM }, top);
    p.button([226, 10, 60, 18], "Search", press.search, "Search", top);
    const pages = part(top, [292, 10, 44, 18]);
    p.button([0, 0, 20, 18], "<lt>", (player) => press.turn(player, -1), "Back", pages);
    p.button([24, 0, 20, 18], "<gt>", (player) => press.turn(player, 1), "More", pages);

    const wall = layer();
    p.button([386, 10, 102, 18], "My store", press.mine, "My store", wall);
    const nobody = p.text([60, 130, 388, 60], "Nobody has anything for sale.<br>Press My store to be the first.", { textColor: DIM, xTextAlignment: 1, lineHeight: 18 }, wall);
    const stores = Array.from({ length: STORES }, (_, i) => {
      const all = part(wall, [13 + (i % 4) * 122, 38 + Math.floor(i / 4) * 85, 116, 81]);
      frame([1, 1, 114, 79], all);
      line([2, 23, 112, 1], all);
      const name = p.text([2, 3, 112, 20], "", { textColor: GOLD, fontId: BOLD, xTextAlignment: 1 }, all), count = p.text([2, 28, 112, 18], "", { textColor: DIM, xTextAlignment: 1 }, all);
      p.button([13, 52, 89, 20], "Open store", (player) => press.open(player, i), "Open store", all);
      return { all, name, count };
    });

    const results = layer();
    const total = p.text([338, 10, 150, 18], "", { textColor: DIM, xTextAlignment: 2 }, results);
    frame([14, 39, 480, 214], results);
    foot(259, 34, results);
    const nothing = p.text([60, 120, 388, 60], "Nobody is selling that right now.", { textColor: DIM, xTextAlignment: 1 }, results);
    const rows = Array.from({ length: FOUND }, (_, i) => {
      const all = part(results, [15, 41 + i * 42, 478, 42]);
      if (i % 2) p.box([0, 0, 478, 42], { color: STRIPE, mouseOverColor: STRIPE }, all);
      well([6, 3, 40, 36], all, { color: SLOT, mouseOverColor: SLOT });
      const icon = p.icon([8, 5, 36, 32], all, true);
      const name = p.text([57, 4, 240, 18], "", { textColor: GOLD, fontId: BOLD }, all), seller = p.text([57, 20, 240, 18], "", { textColor: DIM }, all);
      const price = p.text([246, 4, 150, 18], "", { textColor: YELLOW, fontId: BOLD, xTextAlignment: 2 }, all);
      p.text([246, 20, 150, 18], "coins each", { textColor: DIM, xTextAlignment: 2 }, all);
      p.button([406, 9, 62, 23], "Buy", (player) => press.found(player, i), "Look at", all);
      return { all, icon, name, seller, price };
    });

    const store = layer();
    frame([14, 6, 480, 212], store);
    const shelf = Array.from({ length: MOST }, (_, i) => {
      const all = part(store, [19 + (i % ACROSS) * 59, 11 + Math.floor(i / ACROSS) * 51, 57, 49]);
      const box = p.box([0, 0, 57, 49], { mouseOverColor: SLOT, actions: ["Look at"], flags: 2 }, all);
      p.presses.set(box, (player) => press.choose(player, i));
      return { all, icon: p.icon([10, 2, 36, 32], all, true), price: p.text([0, 33, 57, 14], "", { textColor: YELLOW, xTextAlignment: 1 }, all) };
    });
    const empty = p.text([60, 82, 388, 60], "", { textColor: DIM, xTextAlignment: 1, lineHeight: 18 }, store);
    foot(224, 69, store);
    const hint = p.text([64, 224, 300, 69], "", { textColor: DIM }, store);
    const till = part(store, [374, 244, 110, 28]);
    const coins = p.button([0, 0, 110, 28], "", press.collect, "Collect", till);

    const deal = layer();
    frame([14, 6, 480, 92], deal);
    line([160, 7, 1, 90], deal);
    line([15, 28, 145, 1], deal);
    const offer = p.text([14, 7, 146, 21], "", { textColor: GOLD, fontId: BOLD, xTextAlignment: 1 }, deal);
    const buying = p.picture([138, 9, 14, 17], ART.buying, deal), selling = p.picture([138, 9, 14, 17], ART.selling, deal);
    well([67, 41, 42, 42], deal, { color: SLOT, mouseOverColor: SLOT });
    const icon = p.icon([70, 46, 36, 32], deal, true);
    const name = p.text([170, 8, 318, 20], "", { textColor: GOLD, fontId: BOLD }, deal);
    const about = p.text([170, 30, 318, 64], "", { yTextAlignment: 0, lineHeight: 15 }, deal);
    frame([14, 104, 480, 78], deal);
    line([253, 105, 1, 76], deal);
    const half = (x, title) => {
      p.text([x, 106, 240, 20], title, { textColor: GOLD, fontId: BOLD, xTextAlignment: 1 }, deal);
      well([x + 34, 128, 172, 18], deal);
      return p.text([x + 34, 128, 172, 18], "", { xTextAlignment: 1 }, deal);
    };
    const count = half(14, "Quantity:"), price = half(254, "Price per item:");
    const counting = part(deal, [14, 126, 239, 54]), pricing = part(deal, [254, 126, 239, 54]);
    const small = (x, words, act, parent, action = words) => p.button([x, 26, 36, 23], words, act, action, parent);
    sign([12, 4, 14, 14], ART.less, "1 less", (player) => press.count(player, -1), counting);
    sign([214, 4, 14, 14], ART.more, "1 more", (player) => press.count(player, 1), counting);
    [["+1", 1], ["+10", 10], ["+100", 100], ["All", Infinity]].forEach(([words, more], i) => small(16 + i * 43, words, (player) => press.count(player, more), counting));
    small(188, "...", press.howMany, counting, "Type how many");
    sign([12, 4, 14, 14], ART.less, "1 coin less", (player) => press.price(player, (now) => now - 1), pricing);
    sign([214, 4, 14, 14], ART.more, "1 coin more", (player) => press.price(player, (now) => now + 1), pricing);
    small(16, "-5%", (player) => press.price(player, (now) => Math.min(now - 1, Math.floor(now * 0.95))), pricing);
    small(73, "", (player) => press.price(player), pricing, "Guide price");
    p.picture([81, 29, 20, 16], ART.guide, pricing);
    small(130, "...", press.howMuch, pricing, "Type a price");
    small(188, "+5%", (player) => press.price(player, (now) => Math.max(now + 1, Math.ceil(now * 1.05))), pricing);
    const fixed = p.text([254, 152, 239, 23], "", { textColor: DIM, xTextAlignment: 1 }, deal);
    well([134, 189, 240, 20], deal);
    const sum = p.text([134, 189, 240, 20], "", { textColor: YELLOW, xTextAlignment: 1 }, deal);
    foot(217, 76, deal);
    const go = part(deal, [174, 239, 160, 32]), goes = p.button([0, 0, 160, 32], "", press.go, "Confirm", go);
    const back = part(deal, [374, 241, 110, 28]);
    p.button([0, 0, 110, 28], "Take back", press.remove, "Take back", back);
    return { top, words, pages, wall, nobody, stores, results, total, nothing, rows, store, shelf, empty, hint, till, coins, deal, offer, buying, selling, icon, name, about, count, price, counting, pricing, fixed, sum, go, goes, back };
  }, "exchange");

  const item = (player, icon, { id, amount }) => player.getPacketSender().sendItemOnInterface(icon, id, 0, amount);
  function screen(player, which, title) {
    const { top, wall, results, store, deal } = panel.parts;
    if (!panel.isOpen(player)) panel.open(player);
    panel.say(player, panel.heading, title).show(player, top, which === "wall" || which === "results");
    for (const [name, part] of Object.entries({ wall, results, store, deal })) panel.show(player, part, which === name);
  }
  /** Everybody's stores. `list` is one page of them, [{ name, count }…]. */
  function wall(player, { list, more }) {
    const { words, pages, nobody, stores } = panel.parts;
    screen(player, "wall", TITLE);
    panel.say(player, words, "Search for an item...").show(player, pages, more).show(player, nobody, !list.length);
    stores.forEach((part, i) => {
      const one = list[i];
      panel.show(player, part.all, Boolean(one));
      if (one) panel.say(player, part.name, one.name).say(player, part.count, `${one.count} item${one.count > 1 ? "s" : ""} for sale`);
    });
  }
  /** What a search found: one page of it, [{ id, name, seller, amount, price }…], and how many there are in all. */
  function results(player, { asked, list, total, more }) {
    const { words, pages, rows, nothing, total: all } = panel.parts;
    screen(player, "results", `${TITLE} : ${asked}`);
    panel.say(player, words, asked).show(player, pages, more).show(player, nothing, !list.length).say(player, all, total ? `${thousands(total)} for sale, cheapest first` : "");
    rows.forEach((part, i) => {
      const one = list[i];
      panel.show(player, part.all, Boolean(one));
      if (!one) return;
      item(player, part.icon, one);
      panel.say(player, part.name, one.name).say(player, part.seller, `${one.seller} has ${thousands(one.amount)}`).say(player, part.price, thousands(one.price));
    });
  }
  /** One store and its `items`, [{ id, amount, price }…]. One's own says so with `mine`, and has `coins`. */
  function store(player, { name, mine, items, coins = 0 }) {
    const parts = panel.parts;
    screen(player, "store", `${TITLE} : ${mine ? `My store, ${items.length} of ${MOST}` : `${name}'s store`}`);
    parts.shelf.forEach((part, i) => {
      const thing = items[i];
      panel.show(player, part.all, Boolean(thing));
      if (!thing) return;
      item(player, part.icon, thing);
      panel.say(player, part.price, short(thing.price));
    });
    panel.show(player, parts.empty, !items.length).say(player, parts.empty, mine ? "You have nothing for sale." : "Everything here is sold.");
    panel.say(player, parts.hint, mine ? "Click something in your pack to sell it." : "Click something to buy it.").show(player, parts.till, mine && coins > 0).say(player, parts.coins, `Collect ${short(coins)}`);
  }
  /** One thing to `kind`: buy, sell, or one's own, to change. `about` is what the box beside its picture says of it. */
  function deal(player, { kind, id, name, about, amount, count, price, seller, look = false }) {
    const parts = panel.parts, { title, offer, go } = KINDS[kind], buys = kind === "buy";
    screen(player, "deal", `${TITLE} : ${title}`);
    item(player, parts.icon, { id, amount });
    panel.show(player, parts.buying, buys).show(player, parts.selling, !buys).show(player, parts.counting, kind !== "own").show(player, parts.pricing, !buys).show(player, parts.fixed, buys);
    panel.show(player, parts.go, !look).show(player, parts.back, kind === "own");
    panel.say(player, parts.offer, offer).say(player, parts.name, name).say(player, parts.about, about.join("<br>")).say(player, parts.count, thousands(count)).say(player, parts.price, `${thousands(price)} coin${price > 1 ? "s" : ""}`);
    panel.say(player, parts.fixed, buys ? `${seller} asks this price.` : "").say(player, parts.sum, `${thousands(count * price)} coins`).say(player, parts.goes, go);
  }
  return { panel, wall, results, store, deal };
}

module.exports = { make, GROUP, STORES, FOUND };
