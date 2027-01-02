// The Dominion Guide: the game's old guide from Lumbridge, under a name of their own.
const SETTINGS = 2, MONSTER = 9, NAME = 2;
export const GUIDE = { npc: 40_013, like: 306, was: "Lumbridge Guide", name: "Dominion Guide" };

const words = (text) => Buffer.concat([Buffer.from([NAME]), Buffer.from(text, "latin1"), Buffer.from([0])]);
/** The same person with another name. */
export function renamed(bytes, was, name) {
  const data = Buffer.from(bytes), at = data.indexOf(words(was));
  if (at < 0) throw new Error(`Nobody here is called ${was}.`);
  return Buffer.concat([data.subarray(0, at), words(name), data.subarray(at + words(was).length)]);
}
export function addGuide(store) {
  const people = store.files(SETTINGS, MONSTER);
  people.set(GUIDE.npc, renamed(people.get(GUIDE.like), GUIDE.was, GUIDE.name));
  store.put(SETTINGS, MONSTER, people);
}
