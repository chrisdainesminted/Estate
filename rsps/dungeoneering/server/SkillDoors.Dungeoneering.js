/** Doors that only give way to a skill. */
const Common = require("./Common.Dungeoneering");
const Things = require("./Things.Dungeoneering");

const TICKS = 4;
const busy = new WeakSet();
/** Potions, familiars and assists don't open doors, but a boost does. */
const article = (word) => (/^[aeiou]/i.test(word) ? "an" : "a");

/** A slip costs some health, never the last of it. */
const hurtFor = (level) => 1 + Math.floor(level / 8);

function attempt(floor, player, room, door, object) {
  if (busy.has(player)) return;
  const kind = Things.SKILL_DOORS[door.skill];
  const name = Common.capital(door.skill);
  if (Common.levelNow(player, kind.skill) < door.level) {
    Common.message(player, `You need ${article(name)} ${name} level of ${door.level} to get past this door.`);
    return;
  }
  const { bestTool } = require("./Skills.Dungeoneering");
  const tool = kind.tool ? bestTool(player, kind.tool) : null;
  if (kind.tool && !tool) { Common.message(player, `You need ${article(kind.tool)} ${kind.tool} that you can use to get past this door.`); return; }
  busy.add(player);
  player.getMovementQueue().setBlockMovement(true).reset();
  Common.animate(player, kind.anim ?? tool.anim);
  Common.show(player, kind.gfx);
  // The harder the door is for you, the likelier a slip.
  const slips = Common.chance(Math.max(0.05, 0.4 - (Common.levelNow(player, kind.skill) - door.level) * 0.03));
  const effect = slips ? kind.breaks : kind.works;
  if (effect) floor.animateObject(object, effect);
  Common.later(TICKS, () => {
    busy.delete(player);
    player.getMovementQueue().setBlockMovement(false);
    if (floor.ended || floor.roomOf(player) !== room) return;
    player.performAnimation(new Common.core.Animation(-1));
    if (door.kind !== "skill") return;
    if (slips) {
      Common.message(player, kind.fails);
      Common.hurt(player, Math.min(player.getHitpoints() - 1, hurtFor(door.level)));
      return;
    }
    Common.message(player, kind.says);
    Common.xp(player, kind.skill, door.level * 5 + 10);
    const swapTo = kind.open ? (door.to.boss ? Things.BOSS_DOOR : kind.open)[floor.theme] : null;
    floor.clear(door, { swapTo, room });
  });
}

module.exports = { attempt };
