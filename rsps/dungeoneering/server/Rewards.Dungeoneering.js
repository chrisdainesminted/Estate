/** What a finished floor is worth: experience, tokens and the titles everyone gets. */
const Common = require("./Common.Dungeoneering");
const Record = require("./Record.Dungeoneering");
const Rooms = require("./Rooms.Dungeoneering");

const SIZE = {
  small: { rooms: 16, worth: 1, bonus: 0 }, medium: { rooms: 32, worth: 2, bonus: 0.0792 }, large: { rooms: 64, worth: 3.5, bonus: 0.1583 },
};
/** For every room off the way to the boss that was opened, up to this much more. */
const BONUS_ROOMS = 0.1267;
/** What each complexity takes off. */
const COMPLEXITY = [0.5, 0.45, 0.4, 0.35, 0.3, 0];
const EVERY_DEATH = 0.1, MOST_DEATHS = 6;
/** Two or more together do harder floors: a little on top for each. */
const TEAM = [0, 0.0507, 0.095, 0.1457, 0.19];
/** A floor made for fewer than there are costs this much for each. */
const EVERY_PLAYER_LESS = 0.1;

function floorWorth(floor, size, opened) {
  const { rooms, worth } = SIZE[size];
  return (0.16 * floor ** 3 + 0.28 * floor ** 2 + 76.94 * floor + 100) * worth * Math.min(1, opened / rooms);
}

/** The share a run keeps or gains on top of what the floor is worth. */
function shares({ size, complexity, team, builtFor = team, opened, critical, all, killed, guardians, deaths }) {
  const spare = all - critical;
  return {
    size: SIZE[size].bonus,
    team: TEAM[builtFor - 1] - EVERY_PLAYER_LESS * (team - builtFor),
    rooms: spare > 0 ? (BONUS_ROOMS * Math.max(0, opened - critical)) / spare : 0,
    monsters: guardians > 0 ? (killed / guardians) * 0.2 - 0.1 : 0.1,
    complexity: 0 - COMPLEXITY[complexity - 1],
    deaths: -Math.min(deaths, MOST_DEATHS) * EVERY_DEATH,
  };
}
function total(floor, prestige, part) {
  const { deaths, ...rest } = part;
  const gained = Math.max(0.1, 1 + Object.values(rest).reduce((sum, one) => sum + one, 0));
  return ((floor + prestige) / 2) * gained * (1 + deaths);
}

const TITLES = [
  ["Leecher", (deed, best) => deed.damage === 0], ["Berserker", (deed, best) => deed.damage > 0 && deed.damage === best.damage],
  ["Meat shield", (deed, best) => deed.taken > 0 && deed.taken === best.taken], ["Culler", (deed, best) => deed.kills > 0 && deed.kills === best.kills],
  ["Handyman", (deed, best) => deed.skilling > 0 && deed.skilling === best.skilling], ["Nurse", (deed, best) => deed.healed > 0 && deed.healed === best.healed],
  ["Untouchable", (deed) => deed.taken === 0], ["Survivor", (deed) => deed.deaths === 0], ["Crash test dummy", (deed) => deed.deaths >= 3],
];
function titlesOf(floor, player) {
  const deeds = [...floor.deeds.values()];
  const best = Object.fromEntries(Object.keys(deeds[0]).map((key) => [key, Math.max(...deeds.map((one) => one[key]))]));
  const deed = { ...floor.deeds.get(player), deaths: floor.deaths.get(player) ?? 0 };
  return TITLES.filter(([, earns]) => earns(deed, best)).map(([title]) => title).slice(0, 3);
}

function finish(floor) {
  const { plan, party } = floor;
  const critical = plan.rooms.filter((room) => room.critical).length;
  const results = [];
  for (const player of [...floor.players]) {
    const record = Record.recordOf(player);
    let done = plan.floor;
    let again = record.done.includes(done);
    if (again) {
      // A floor done before ticks off the next one of its kind instead.
      const next = [];
      for (let one = 1; one <= Record.deepest(player); one++) if (Rooms.themeOf(one) === plan.theme && !record.done.includes(one)) next.push(one);
      if (next.length) { done = next[0]; again = false; }
    }
    const worth = floorWorth(done, plan.size, floor.opened.size);
    if (!again) record.done.push(done);
    const prestige = again ? 0 : floorWorth(Math.max(record.previous, record.done.length), plan.size, floor.opened.size);
    const part = shares({
      size: plan.size, complexity: plan.complexity, team: floor.combat.length, builtFor: floor.builtFor, opened: floor.opened.size, critical, all: plan.rooms.length,
      killed: floor.guardians.killed, guardians: floor.guardians.all, deaths: floor.deaths.get(player) ?? 0,
    });
    const gained = Math.round(total(worth, prestige, part)), tokens = Math.floor((gained / 10) * (Common.relic(player, "deep-delver") ? 1.5 : 1));
    record.tokens += tokens;
    record.bosses[plan.boss.from.boss] = (record.bosses[plan.boss.from.boss] ?? 0) + 1;
    if (plan.complexity === record.complexity && record.complexity < 6) record.complexity++;
    Common.did(player, "floors", { theme: plan.theme, size: plan.size, complexity: plan.complexity, party: party.members.length, deaths: floor.deaths.get(player) ?? 0 });
    Common.did(player, "floor", { amount: plan.floor });
    Common.did(player, "tokens", { amount: tokens });
    Common.did(player, "dungeonBosses", { id: plan.boss.from.boss });
    results.push({ player, floor: plan.floor, done, again, worth: Math.round(worth), prestige: Math.round(prestige), part, gained, tokens, titles: titlesOf(floor, player), ticks: floor.ticks });
  }
  party.lastBoss = plan.boss.from.boss;
  const Windows = require("./Windows.Dungeoneering"), Party = require("./Party.Dungeoneering");
  floor.ended = true;
  for (const result of results) {
    const { player } = result;
    Common.xp(player, "DUNGEONEERING", result.gained);
    player.moveTo(Party.outside());
    Common.message(player, `You finish floor ${result.floor} and gain ${result.gained.toLocaleString("en-US")} Dungeoneering experience and ${result.tokens.toLocaleString("en-US")} tokens.`);
  }
  // Their own things come back as they leave, so the results wait for that.
  Common.later(3, () => {
    party.inside = null;
    if (party.members.length) party.floor = Party.nextFloor(party);
    for (const result of results) Windows.results(result);
  });
}

module.exports = { finish, floorWorth, shares, total, SIZE };
