/**
 * What players have for sale. Nothing here touches the game, so it can be tested alone. A store is
 * { name, coins, sold, earned, items: [{ no, id, amount, price, meta }] } under its owner's account name; `no` is a number no other
 * thing for sale has ever had, so nobody buys something else than what they saw.
 */
const MOST = 32, DEAREST = 2_147_483_647;
const same = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
const isCount = (count) => Number.isSafeInteger(count) && count > 0;

class Market {
  constructor({ next = 1, stores = {} } = {}) {
    this.next = next;
    this.stores = new Map(Object.entries(stores));
  }
  toJSON() { return { next: this.next, stores: Object.fromEntries([...this.stores].filter(([, { items, coins, sold }]) => items.length || coins > 0 || sold)) }; }
  /** Somebody's store. `name` is what others see, which may change. */
  storeOf(key, name = key) {
    if (!this.stores.has(key)) this.stores.set(key, { name, coins: 0, items: [] });
    const store = this.stores.get(key);
    if (name !== key) store.name = name;
    return store;
  }
  find(key, no) { return this.stores.get(key)?.items.find((item) => item.no === no) ?? null; }
  /** Every store with something in it but one's own, by name. */
  open(besides) { return [...this.stores].filter(([key, { items }]) => key !== besides && items.length).map(([key, { name, items }]) => ({ key, name, count: items.length })).sort((a, b) => a.name.localeCompare(b.name)); }
  /** Whether there is a place for this: a free one, or beside the same thing at the same price. */
  fits(key, thing) { return this.storeOf(key).items.length < MOST || Boolean(this.beside(key, thing)); }
  beside(key, { id, amount, price, meta }) { return this.storeOf(key).items.find((item) => item.id === id && item.price === price && !item.meta && !meta && item.amount + amount <= DEAREST); }
  /** Puts something up for sale. Answers it, or null when that can't be. */
  add(key, { id, amount, price, meta = null }) {
    if (!isCount(amount) || !isCount(price) || price > DEAREST || !this.fits(key, { id, amount, price, meta })) return null;
    const beside = this.beside(key, { id, amount, price, meta });
    if (beside) { beside.amount += amount; return beside; }
    const item = { no: this.next++, id, amount, price, ...(meta ? { meta } : {}) };
    this.storeOf(key).items.push(item);
    return item;
  }
  reprice(key, no, price) {
    const item = this.find(key, no);
    if (!item || !isCount(price) || price > DEAREST) return false;
    item.price = price;
    return true;
  }
  /** Takes some of something out of a store. */
  take(key, no, count) {
    const item = this.find(key, no);
    if (!item || !isCount(count) || count > item.amount) return false;
    item.amount -= count;
    if (!item.amount) { const { items } = this.stores.get(key); items.splice(items.indexOf(item), 1); }
    return true;
  }
  /** Somebody buys: the coins wait in the store. `price` is what they saw; when it has changed since, nothing happens. */
  sell(key, no, count, price) {
    if (this.find(key, no)?.price !== price || !this.take(key, no, count)) return false;
    const store = this.stores.get(key);
    store.coins += count * price;
    // All they ever sold, and for how much.
    store.sold = (store.sold ?? 0) + count;
    store.earned = (store.earned ?? 0) + count * price;
    return true;
  }
  /** Everything for sale whose name has all these words in it, cheapest first. */
  search(words, nameOf, besides) {
    const parts = words.toLowerCase().split(/\s+/).filter(Boolean);
    if (!parts.length) return [];
    return [...this.stores].filter(([key]) => key !== besides).flatMap(([key, { name, items }]) => items.map((item) => ({ key, seller: name, ...item })))
      .filter(({ id }) => { const name = nameOf(id).toLowerCase(); return parts.every((part) => name.includes(part)); })
      .sort((a, b) => a.price - b.price || a.no - b.no);
  }
}

/** A price in short: 950, 9.9K, 41.5M, 1.45B. It is never rounded up. */
function short(coins) {
  for (const [size, letter] of [[1e9, "B"], [1e6, "M"], [1e3, "K"]]) {
    if (coins < size) continue;
    const digits = coins < size * 10 ? 100 : coins < size * 100 ? 10 : 1;
    return `${Math.floor((coins / size) * digits) / digits}${letter}`;
  }
  return `${coins}`;
}
module.exports = { Market, MOST, DEAREST, same, short };
