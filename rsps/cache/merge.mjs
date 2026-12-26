// Puts chosen things from 2010 into an Old School file store, next to what is there.
//
// Both games number their things from 0, so everything from 2010 moves up to numbers that Old
// School doesn't use. `SHIFT` says by how much. Objects are the exception: see `placeObjects`.
import { readAnimation, readEffect, readGround, readItem, readMonster, readObject, readOverlay, readPlacements, readStance, readSurfaces, readUnderlay } from "./archive2010.mjs";
import { writeAnimation, writeEffect, writeFrame, writeGround, writeItem, writeMonster, writeObject, writeOverlay, writePlacements, writeRig, writeUnderlay } from "./convert.mjs";
import { joinModels, readModel, writeModel } from "./model.mjs";

export const SHIFT = {
  npc: 20_000, animation: 20_000, effect: 10_000, frames: 20_000, rig: 10_000, underlay: 1_000, overlay: 1_000,
  // Below 50,000, where the world editor's own items start.
  item: 27_000,
  // The game files a mirrored model under its number + 65,536, so these have to clear that range too.
  model: 130_000, joined: 260_000,
  scenery: 70_000,
};
/** Object numbers above this can stand on a map, but the game can't send them in a message. */
const LAST_SENDABLE_OBJECT = 65_534;

const INDEX = { frames: 0, rigs: 1, settings: 2, maps: 5, models: 7 };
const SETTINGS = { underlay: 1, overlay: 4, object: 6, npc: 9, item: 10, animation: 12, effect: 13 };
const OLD = { frames: 0, rigs: 1, settings: 2, maps: 5, models: 7, objects: 16, npcs: 18, items: 19, animations: 20, effects: 21, surfaces: 26 };
/** How many files share a group in 2010's indexes, as a power of two. */
const PACKED = { [OLD.objects]: 8, [OLD.npcs]: 7, [OLD.items]: 8, [OLD.animations]: 7, [OLD.effects]: 8 };
const STANCES = 32;

const shift = (kind) => (id) => id + SHIFT[kind];
/** Items this old, such as a heap of coins, are the same in both games, so Old School's own serve. */
const SHARED_ITEMS = 10_000;
const sharedOr = (moved) => (id) => (id < SHARED_ITEMS ? id : moved(id));

export class Merge {
  #log;
  constructor(archive, store, { log = () => {} } = {}) {
    Object.assign(this, { archive, store });
    this.#log = log;
    this.settings = new Map(Object.values(SETTINGS).map((group) => [group, store.files(INDEX.settings, group)]));
    this.models = new Set();
    this.animations = new Set();
    this.joined = new Map(); // "12+34" -> the number of the model that joins 12 and 34
    this.ids = {
      npc: shift("npc"), item: sharedOr(shift("item")), heldItem: sharedOr(shift("item")), effect: shift("effect"), frames: shift("frames"), rig: shift("rig"),
      underlay: shift("underlay"), overlay: shift("overlay"),
      model: (id) => { this.models.add(id); return id + SHIFT.model; },
      animation: (id) => { this.animations.add(id); return id + SHIFT.animation; },
      object: (id) => this.objects.get(id),
    };
  }

  /** The settings of many things of one kind: a Map from their 2010 number. */
  async #read(index, ids, read, what) {
    const bits = PACKED[index];
    await this.archive.fetch(index, ids.map((id) => id >> bits), what);
    const out = new Map();
    for (const id of ids) {
      const data = await this.archive.file(index, id >> bits, id & ((1 << bits) - 1));
      if (data) out.set(id, read(data, id));
    }
    return out;
  }

  #put(kind, id, data) {
    if (this.settings.get(SETTINGS[kind]).has(id)) throw new Error(`Old School already has ${kind} ${id}.`);
    this.settings.get(SETTINGS[kind]).set(id, data);
  }

  /**
   * Gives every object its new number. Whatever the server puts down, takes away or lets someone
   * click has to fit in a game message, and there are only about 1,600 such numbers free, so
   * things that are the same in every way share one. The rest is scenery, which only a map mentions.
   */
  #placeObjects(settings, sendable) {
    const taken = this.settings.get(SETTINGS.object);
    let free = Math.max(...taken.keys()) + 1;
    this.objects = new Map();
    const same = new Map();
    for (const id of [...settings.keys()].sort((a, b) => a - b)) {
      const send = sendable.has(id) || settings.get(id).options?.some(Boolean);
      const look = send ? JSON.stringify(settings.get(id)) : null;
      if (same.has(look)) { this.objects.set(id, same.get(look)); continue; }
      if (send && free > LAST_SENDABLE_OBJECT) throw new Error("Too many objects need a number that fits in a game message.");
      this.objects.set(id, send ? free++ : id + SHIFT.scenery);
      if (send) same.set(look, this.objects.get(id));
    }
  }

  /** One model for each shape. An object that is built from several models gets them joined. */
  #shapes(object) {
    return (object.shapes ?? []).filter(({ models }) => models.length).map(({ shape, models }) => {
      if (models.length === 1) return { shape, model: this.ids.model(models[0]) };
      const key = models.join("+");
      if (!this.joined.has(key)) {
        models.forEach((model) => this.models.add(model));
        this.joined.set(key, SHIFT.joined + this.joined.size);
      }
      return { shape, model: this.joined.get(key) };
    });
  }

  /**
   * `objectOptions` gives objects something to click that they had no option for (id: [options]).
   * `maps` lists [x, y, by]: a map square and how far east it moves. `objects`, `npcs`, `items`,
   * `animations` and `effects` list 2010 numbers. `itemExtras(id, item)` may add what 2010 kept
   * on the server: where an item is worn and its bonuses, and give it other options.
   */
  async add({ maps = [], objects = [], npcs = [], items = [], animations = [], effects = [], itemExtras = () => ({}), objectOptions = {} }) {
    const { archive, store, ids } = this;
    const surfaces = this.surfaces = readSurfaces((await archive.files(OLD.surfaces, 0)).get(0));

    await archive.map(0, 0); // loads the list of maps
    await archive.fetch(OLD.maps, maps.flatMap(([x, y]) => archive.mapGroups(x, y)), "maps");
    const squares = [];
    for (const [x, y, by] of maps) {
      const map = await archive.map(x, y);
      if (map) squares.push({ to: ((x + by) << 8) | y, ground: readGround(map.ground), places: readPlacements(map.objects) });
    }

    const wanted = new Set(objects);
    for (const { places } of squares) for (const [id] of places) wanted.add(id);
    const objectSettings = await this.#read(OLD.objects, [...wanted], readObject, "objects");
    for (const [id, options] of Object.entries(objectOptions)) if (objectSettings.has(+id)) objectSettings.get(+id).options = options;
    this.#placeObjects(objectSettings, new Set(objects));
    const written = new Set();
    for (const [id, object] of objectSettings) {
      if (written.has(ids.object(id))) continue;
      written.add(ids.object(id));
      this.#put("object", ids.object(id), writeObject(object, this.#shapes(object), ids));
    }

    const underlays = new Set(), overlays = new Set();
    for (const { to, ground, places } of squares) {
      for (const tile of ground) {
        if (tile.underlay) underlays.add(tile.underlay - 1);
        if (tile.overlay) overlays.add(tile.overlay - 1);
      }
      const known = places.filter(([id]) => this.objects.has(id)).map(([id, ...rest]) => [ids.object(id), ...rest]);
      store.put(INDEX.maps, to, new Map([[0, writeGround(ground, ids)], [1, writePlacements(known)]]));
    }
    const floors = async (group, wanted, read, write, kind) => {
      const files = await archive.files(OLD.settings, group);
      for (const id of wanted) this.#put(kind, ids[kind](id), write(files.has(id) ? read(files.get(id), id) : {}, surfaces));
    };
    await floors(1, underlays, readUnderlay, writeUnderlay, "underlay");
    await floors(4, overlays, readOverlay, writeOverlay, "overlay");

    const stances = await archive.files(OLD.settings, STANCES);
    const monsters = await this.#read(OLD.npcs, npcs, readMonster, "monsters");
    for (const [id, monster] of monsters) {
      const stance = stances.has(monster.stance) ? readStance(stances.get(monster.stance), monster.stance) : null;
      this.#put("npc", ids.npc(id), writeMonster(monster, stance, ids));
    }
    this.monsters = monsters;

    // The game keeps every item's number in a message as well, so notes and piles come along.
    let more = [...new Set(items)];
    this.items = new Map();
    while (more.length) {
      const read = await this.#read(OLD.items, more, readItem, "items");
      for (const [id, item] of read) this.items.set(id, item);
      more = [...new Set([...read.values()].flatMap((item) => [item.note, ...(item.piles ?? []).map(([pile]) => pile)]))]
        .filter((id) => id >= SHARED_ITEMS && !this.items.has(id));
    }
    for (const [id, item] of this.items) this.#put("item", ids.item(id), writeItem(item, ids, itemExtras(id, item)));

    const lights = await this.#read(OLD.effects, effects, readEffect, "effects");
    for (const [id, effect] of lights) this.#put("effect", ids.effect(id), writeEffect(effect, ids));

    animations.forEach(ids.animation);
    await this.#animate();
    await this.#build();
    for (const [group, files] of this.settings) store.put(INDEX.settings, group, files);
    this.#log(`  ${squares.length} map squares, ${this.objects.size} objects, ${monsters.size} monsters, ${this.items.size} items, ${this.animations.size} animations, ${this.models.size} models`);
    return this;
  }

  async #animate() {
    const { archive, store, ids } = this;
    const animations = await this.#read(OLD.animations, [...this.animations], readAnimation, "animations");
    const groups = new Set([...animations.values()].flatMap((animation) => (animation.frames ?? []).map(([group]) => group)));
    await archive.fetch(OLD.frames, groups, "movements");
    const frames = new Map();
    for (const group of groups) { const files = await archive.files(OLD.frames, group); if (files) frames.set(group, files); }
    const rigOf = (frame) => frame.readUInt16BE(1);
    const rigIds = new Set([...frames.values()].flatMap((files) => [...files.values()].map(rigOf)));
    await archive.fetch(OLD.rigs, rigIds, "rigs");
    const rigs = new Map();
    for (const id of rigIds) {
      const rig = [...(await archive.files(OLD.rigs, id)).values()][0];
      rigs.set(id, rig);
      store.put(INDEX.rigs, ids.rig(id), new Map([[0, writeRig(rig)]]));
    }
    for (const [group, files] of frames) {
      store.put(INDEX.frames, ids.frames(group), new Map([...files].map(([file, frame]) => [file, writeFrame(frame, rigs.get(rigOf(frame)), ids)])));
    }
    for (const [id, animation] of animations) {
      animation.frames = animation.frames?.filter(([group, file], i) => frames.get(group)?.has(file) || (animation.lengths[i] = null));
      animation.lengths = animation.lengths?.filter((length) => length !== null);
      this.#put("animation", ids.animation(id), writeAnimation(animation, ids));
    }
  }

  async #build() {
    const { archive, store, surfaces } = this;
    await archive.fetch(OLD.models, this.models, "models");
    const models = new Map();
    for (const id of this.models) {
      const files = await archive.files(OLD.models, id);
      if (!files) continue;
      const model = readModel([...files.values()][0], surfaces);
      models.set(id, model);
      store.put(INDEX.models, id + SHIFT.model, new Map([[0, writeModel(model)]]));
    }
    for (const [key, id] of this.joined) {
      const parts = key.split("+").map((part) => models.get(Number(part))).filter(Boolean);
      store.put(INDEX.models, id, new Map([[0, writeModel(joinModels(parts))]]));
    }
  }
}
