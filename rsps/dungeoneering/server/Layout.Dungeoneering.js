/**
 * Draws up a floor: which rooms there are, how they join, what locks what. Nothing here touches the
 * game, so a floor can be made and checked on its own.
 *
 * A floor is a tree of rooms that starts at the base. Some rooms are "critical": the base, the boss
 * and what lies between, plus dead ends that hold a key which the way to the boss needs. A door's
 * lock belongs to the room behind it.
 */
const { STEP, NORMAL_ROOMS, START_ROOMS, PUZZLES, PUZZLE_ROOMS, BOSS_ROOMS, FROZEN, themeOf, fitting } = require("./Rooms.Dungeoneering");

const SIZES = {
  small: { width: 4, height: 4, critical: [5, 7] },
  medium: { width: 4, height: 8, critical: [10, 13] },
  large: { width: 8, height: 8, critical: [19, 23] },
};
const KEYS = 64;
/** How often a door that a group could walk through gets something in the way, by the complexity it starts at. */
const SKILL_DOOR = { from: 5, chance: 1 / 3 };
const GUARDIAN_DOOR = { from: 3, chance: 1 / 2 };
const PUZZLE = { from: 6, share: 0.1 };
/** Puzzles the frozen floors never had. */
const NOT_FROZEN = ["poltergeist", "roots", "hoardstalker", "keystone"];

/** A repeatable dice roller: the same seed always gives the same floor. */
function dice(seed) {
  let state = seed >>> 0;
  const roll = () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const below = (n) => Math.floor(roll() * n);
  const pick = (list) => list[below(list.length)];
  const shuffle = (list) => {
    const out = [...list];
    for (let i = out.length - 1; i > 0; i--) {
      const j = below(i + 1);
      [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
  };
  return { roll, below, pick, shuffle, chance: (p) => roll() < p, between: (a, b) => a + below(b - a + 1) };
}

const pathToBase = (room) => {
  const path = [];
  for (let at = room; at; at = at.parent) path.push(at);
  return path;
};
const branch = (room) => [room, ...room.children.flatMap(branch)];

/** Grows a tree of rooms over the whole grid from a random spot, then cuts dead ends off it. */
function growTree(random, { width, height }, complexity) {
  const grid = new Map();
  const at = (x, y) => grid.get(y * width + x);
  const add = (x, y, parent) => {
    const room = { x, y, parent, children: [], key: null, lock: null, critical: false, boss: false };
    parent?.children.push(room);
    grid.set(y * width + x, room);
    return room;
  };
  const edges = [];
  const reach = (room) => STEP.forEach(([dx, dy]) => edges.push([room, room.x + dx, room.y + dy]));
  reach(add(random.below(width), random.below(height), null));
  while (edges.length) {
    const [parent, x, y] = edges.splice(random.below(edges.length), 1)[0];
    if (x >= 0 && y >= 0 && x < width && y < height && !at(x, y)) reach(add(x, y, parent));
  }
  // Simpler floors are smaller, and up to a fifth of the grid stays empty.
  const share = 1 - 0.06 * (6 - complexity);
  const cells = width * height;
  const keep = random.between(Math.floor(cells * share * 0.8), Math.floor(cells * share));
  while (grid.size > keep) {
    const end = random.pick([...grid.values()].filter((room) => room.parent && !room.children.length));
    end.parent.children.splice(end.parent.children.indexOf(end), 1);
    grid.delete(end.y * width + end.x);
  }
  return [...grid.values()];
}

/** Makes `room` the root of its tree. */
function rootAt(room) {
  const path = pathToBase(room);
  for (let i = path.length - 1; i > 0; i--) {
    const [below, above] = [path[i], path[i - 1]];
    below.children.splice(below.children.indexOf(above), 1);
    above.children.push(below);
    below.parent = above;
  }
  room.parent = null;
}

/** The rooms a group can get into from the base with only the keys it finds on the way. */
function reachable(rooms) {
  const open = new Set(rooms.filter((room) => !room.parent));
  const keys = new Set([...open].map((room) => room.key));
  for (let grew = true; grew;) {
    grew = false;
    for (const room of rooms) {
      if (open.has(room) || !open.has(room.parent) || (room.lock !== null && !keys.has(room.lock))) continue;
      open.add(room);
      if (room.key !== null) keys.add(room.key);
      grew = true;
    }
  }
  return open;
}

/** Puts a key in `holder` for one of the `doors`, if there is one that leaves the floor possible. */
function lockOne(random, rooms, holder, doors, key) {
  const own = new Set(pathToBase(holder)); // a key can't lie behind its own door
  for (const room of random.shuffle(doors.filter((door) => door.lock === null && door.parent && !own.has(door)))) {
    room.lock = holder.key = key;
    if (reachable(rooms).size === rooms.length) return true;
    room.lock = holder.key = null;
  }
  return false;
}

function drawTree(random, size, complexity) {
  const rooms = growTree(random, size, complexity);
  const [fewest, most] = size.critical;
  const ends = rooms.filter((room) => room.parent && !room.children.length);
  for (let attempt = 0; attempt < 60; attempt++) {
    const boss = random.pick(ends);
    const critical = new Set(pathToBase(boss));
    for (let i = random.between(3, 4); i > 0; i--) pathToBase(random.pick(rooms)).forEach((room) => critical.add(room));
    if (critical.size < fewest || critical.size > most) continue;
    boss.boss = true;
    critical.forEach((room) => { room.critical = true; });

    // The base can be anywhere on the way, except in a straight corridor: no start hall has that shape.
    const straight = (room) => {
      const around = [room.parent, ...room.children].filter(Boolean);
      return around.length === 2 && (around[0].x === around[1].x || around[0].y === around[1].y);
    };
    const bases = [...critical].filter((room) => !room.boss && !straight(room));
    if (!bases.length) return null;
    rootAt(random.pick(bases));

    const locks = random.shuffle([...Array(KEYS).keys()]);
    const inCritical = [...critical];
    // Every critical dead end holds a key for the critical way, or it wouldn't be critical.
    for (const end of random.shuffle(inCritical.filter((room) => !room.boss && !room.children.some((child) => child.critical)))) {
      if (!lockOne(random, rooms, end, inCritical, locks.at(-1))) return null;
      locks.pop();
    }
    const more = (count, holders, doors) => {
      for (const holder of random.shuffle(holders.filter((room) => !room.boss && room.key === null)).slice(0, count)) {
        if (lockOne(random, rooms, holder, doors, locks.at(-1))) locks.pop();
      }
    };
    const step = Object.values(SIZES).indexOf(size);
    more(1 + 2 * step, inCritical, inCritical);
    const bonus = rooms.filter((room) => !room.critical);
    more(Math.floor(bonus.length / 4) + random.below(2 * (step + 1)), rooms, bonus);
    return rooms;
  }
  return null;
}

const sideOf = (from, to) => STEP.findIndex(([dx, dy]) => from.x + dx === to.x && from.y + dy === to.y);

/**
 * A whole floor.
 * `skillDoors`: the skill doors this theme has, as { skill, most }, where `most` is the highest level
 * anyone in the group has. Doors on the critical way never ask for more than that.
 * `puzzles`: the puzzles a room can hold.
 */
function drawFloor({ floor, size, complexity, seed, skillDoors = [], puzzles = Object.keys(PUZZLES), lastBoss = null }) {
  const random = dice(seed);
  const shape = SIZES[size];
  const theme = themeOf(floor);
  let rooms = null;
  while (!rooms) rooms = drawTree(random, shape, complexity);

  const mayPuzzle = (room) => room.parent && !room.boss && room.children.length > 0 && room.children.every((child) => child.lock === null);
  const puzzleRooms = PUZZLE_ROOMS.filter(({ puzzle }) => puzzles.includes(puzzle) && !(theme === FROZEN && NOT_FROZEN.includes(puzzle)));
  const puzzled = complexity >= PUZZLE.from ? (PUZZLE.share * rooms.length) / Math.max(1, rooms.filter(mayPuzzle).length) : 0;
  for (const room of rooms) {
    const doors = [room.parent, ...room.children].filter(Boolean).map((next) => sideOf(room, next));
    const back = room.parent ? sideOf(room, room.parent) : null;
    let choices;
    if (!room.parent) choices = fitting(START_ROOMS, doors);
    else if (room.boss) {
      const here = Object.entries(BOSS_ROOMS[theme]).filter(([, [lowest]]) => lowest <= floor);
      const fresh = here.filter(([name]) => name !== lastBoss);
      const [name, [, chunkX, chunkY, x, y]] = random.pick(fresh.length ? fresh : here);
      choices = [{ room: { kind: "boss", boss: name, chunkX, chunkY, doors: [3], spot: [x, y] }, turn: (back + 1) & 3 }];
    } else if (mayPuzzle(room) && random.chance(puzzled)) {
      // The way in is the puzzle room's south door.
      choices = fitting(puzzleRooms, doors).filter(({ turn }) => ((3 + turn) & 3) === back);
      choices = choices.length ? choices : fitting(NORMAL_ROOMS, doors);
    } else choices = fitting(NORMAL_ROOMS, doors);
    const { room: from, turn } = random.pick(choices);
    Object.assign(room, { from, turn, doors: [] });

    for (const child of room.children) {
      const door = { side: sideOf(room, child), to: child, kind: "open" };
      if (from.kind === "puzzle") door.kind = "puzzle";
      else if (child.lock !== null) Object.assign(door, { kind: "key", key: child.lock });
      else if (skillDoors.length && complexity >= SKILL_DOOR.from && random.chance(SKILL_DOOR.chance)) {
        const { skill, most } = random.pick(skillDoors);
        const level = child.critical ? most - random.below(10) : 1 + random.below(["prayer", "summoning"].includes(skill) ? 99 : 105);
        Object.assign(door, { kind: "skill", skill, level: Math.max(1, level) });
      } else if (from.kind === "normal" && complexity >= GUARDIAN_DOOR.from && random.chance(GUARDIAN_DOOR.chance)) door.kind = "guardian";
      room.doors.push(door);
    }
  }
  const base = rooms.find((room) => !room.parent);
  return { floor, theme, size, complexity, seed, width: shape.width, height: shape.height, rooms, base, boss: rooms.find((room) => room.boss) };
}

module.exports = { SIZES, dice, drawFloor, reachable, pathToBase, branch };
