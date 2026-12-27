/** The Keeper of Life. He haunts the graveyard of Lumbridge and wants to be left alone: three times he has to be caught, and each time he has thought of something else. */
const Common = require("../dungeoneering/Common.Dungeoneering");
const Place = require("./Place.Completionist");
const Folk = require("./Folk.Completionist");
const { runeOf } = require("./Rules.Completionist");

const KEY = "life", { keeper: NAME } = runeOf(KEY);
const HOME = [3246, 3196];
/** Where he runs. First he simply bolts from place to place until he is out of breath; then he listens for boots; then there are three of him. */
const RUNS = [[3240, 3189], [3236, 3170], [3222, 3172]], LISTENS = [[3214, 3165], [3200, 3163], [3197, 3176]], HIDES = [[3170, 3165], [3160, 3175], [3166, 3172], [3160, 3166], [3174, 3170]];
/** How near one gets before he bolts, how far he hears boots, how far one can see him, and how often his light shows the way (in ticks). */
const SHY = 4, HEARS = 9, SEES = 15, LOST = 24, GUIDE = 5, FALSE_ONES = 3;
const STING = [6, 12];

const TAUNTS = ["Too slow!", "Over here!", "You won't get it!"], HEARD = ["I hear your boots!", "Loud as an ox!", "You run, I run!"];
const MEETING = [
  "You... you see me? Then the king gave you that lantern. He should have thrown it in the river.",
  ["me", "You sealed the Golden spring. I need your rune."],
  "Everyone who looked into that spring lost themselves in it. Let me rest, and let it sleep. If you want the rune, you'll have to catch me!",
];
const STORY = [
  ["Oof... all right. You're quick. I'll tell you something, then. There were three of us, and we weren't always friends.", "We found the spring together. It gives back whatever you put in it. I put in kindness, and got a forest.", "The others put in other things. Now let go. Look! What's that behind you?"],
  ["You walked! Nobody ever walks up to me. They all come running, with their hands out.", "One day somebody came who had killed more than anyone alive. The spring showed them who they were, and it did not let them go.", "We sealed it that night, with a rune each. I'm still not sure who we locked in. Well! One more time. Find the one of me that sees you."],
  ["You found me out, three times over. My flowers aren't as clever as I thought.", ["me", "Who did you lock in?"], "That depends on who opens it. You'll meet somebody down there. Don't believe that you don't know them."],
];

/** player -> the chase they are in: { round, spot, ghosts, resting }. It is forgotten when they log out, and he goes home. */
const chases = new Map();
let story;

const near = (player, at, far) => player.getLocation().getZ() === 0 && Folk.steps(player.getLocation(), at) <= far;
const spotsOf = ({ round }) => [[HOME], RUNS, LISTENS, HIDES][round];
function leave(player) {
  const chase = chases.get(player);
  chase?.ghosts.forEach(({ npc }) => Folk.vanish(npc));
  chases.delete(player);
}
function hide(chase) { chase.ghosts.forEach(({ npc }) => Folk.vanish(npc)); chase.ghosts = []; }
/** He runs to a place in a straight line, whatever stands in the way. */
function run(chase, spot, line) {
  const [one] = chase.ghosts, [x, y] = spotsOf(chase)[spot], queue = one?.npc.getMovementQueue();
  chase.spot = spot;
  if (!one) return;
  one.at = [x, y];
  queue.reset();
  queue.setRunToggled?.(true);
  queue.addCheckpoint(new Common.core.Location(x, y, 0));
  if (line) one.npc.forceChat(line);
}
/** Shows him, or in the last round all three of him, once somebody is close. */
function show(player, chase) {
  const id = chase.round ? Place.LIFE_RUNS : Place.LIFE;
  if (chase.round < 3) { const at = spotsOf(chase)[chase.spot]; chase.ghosts = [{ npc: Folk.appear(player, id, at), at, real: true }]; return; }
  const places = [...HIDES];
  for (let i = places.length - 1; i > 0; i--) { const j = Common.below(i + 1); [places[i], places[j]] = [places[j], places[i]]; }
  const real = Common.below(FALSE_ONES);
  chase.ghosts = places.slice(0, FALSE_ONES).map((at, i) => ({ npc: Folk.appear(player, id, at), at, real: i === real }));
  chase.spot = 0;
}
/** His light flies ahead, towards where he is. */
function guide(player, [x, y]) {
  const here = player.getLocation(), far = Folk.steps(here, [x, y]), part = Math.min(1, 9 / Math.max(1, far));
  const to = here.transform(Math.round((x - here.getX()) * part), Math.round((y - here.getY()) * part));
  new Common.core.Projectile(here.clone(), to, null, Place.GREEN_WISP, 0, 75, 60, 40, null).sendProjectile();
}

/** Everything that happens by itself, every tick, for somebody who carries the lantern and hasn't got this rune. */
function tick(player) {
  let chase = chases.get(player);
  if (!chase) { if (!near(player, HOME, SEES)) return; chases.set(player, chase = { round: 0, spot: 0, ghosts: [], ticks: 0 }); }
  chase.ticks++;
  const target = chase.round === 3 ? HIDES[2] : spotsOf(chase)[chase.spot], at = player.getLocation();
  // Somebody who walks out of the talk can have it again.
  if (chase.talking) { if (!Folk.talks(player)) chase.talking = false; return; }
  if (chase.ghosts.length && !near(player, chase.ghosts[0].at, LOST)) hide(chase);
  if (chase.round && chase.ticks % GUIDE === 0 && !near(player, target, 6)) guide(player, target);
  if (!chase.ghosts.length) { if (near(player, target, SEES)) show(player, chase); return; }
  const [{ npc }] = chase.ghosts, there = !npc.getMovementQueue().hasPendingWork?.();
  if (chase.round === 1 && there && near(player, target, SHY)) {
    if (chase.spot + 1 < RUNS.length) run(chase, chase.spot + 1, Common.pick(TAUNTS));
    else if (!chase.tired) { chase.tired = true; npc.forceChat("Wait... I died... with bad lungs..."); player.sendMessage("<col=1f7a1f>He is out of breath. Catch him!</col>"); }
  }
  if (chase.round === 2 && there && near(player, target, HEARS) && player.getMovementQueue().didRunThisCycle()) {
    run(chase, (chase.spot + 1) % LISTENS.length, Common.pick(HEARD));
    if (!chase.warned) { chase.warned = true; player.sendMessage("<col=1f7a1f>He hears you running. Walk the last steps.</col>"); }
  }
  // Only the true one turns after whoever comes near; the others stare ahead.
  if (chase.round === 3) for (const one of chase.ghosts) if (one.real) one.npc.setPositionToFace(at);
}

function caught(player, chase) {
  const { round } = chase, last = round === 3, rune = runeOf(KEY);
  chase.talking = true;
  Folk.talk(player, Place.LIFE, NAME, [...STORY[round - 1], ...(last ? Folk.lesson(rune) : [])], () => {
    if (chases.get(player) !== chase) return;
    chase.talking = false;
    chase.ghosts.forEach(({ npc }) => npc.performGraphic(new Common.core.Graphic(436)));
    if (last) { leave(player); return void story.found(player, KEY); }
    hide(chase);
    Object.assign(chase, { round: round + 1, spot: 0 });
    player.sendMessage(round === 1 ? "<col=1f7a1f>He slips out of your hands and drifts off, into the swamp. Follow his light!</col>" : "<col=1f7a1f>He is gone, west into the deep swamp, and his light splits in three. The false ones don't see you: only he turns to look.</col>");
  });
}
function click(player, npc) {
  const chase = chases.get(player), one = chase?.ghosts.find((ghost) => ghost.npc === npc);
  if (!one || Folk.talks(player)) return;
  if (!chase.round) {
    chase.talking = true;
    Folk.talk(player, Place.LIFE, NAME, MEETING, () => {
      if (chases.get(player) !== chase) return;
      hide(chase);
      Object.assign(chase, { talking: false, round: 1, spot: 0 });
      chase.ghosts = [{ npc: Folk.appear(player, Place.LIFE_RUNS, HOME), at: HOME, real: true }];
      run(chase, 0, "Catch me if you can!");
      player.sendMessage("<col=1f7a1f>He runs! Follow his light.</col>");
    });
    return;
  }
  if (chase.round === 1 && !chase.tired) return void run(chase, Math.min(chase.spot + 1, RUNS.length - 1), Common.pick(TAUNTS));
  if (chase.round === 3 && !one.real) {
    npc.performGraphic(new Common.core.Graphic(382));
    Common.hurt(player, Common.between(...STING));
    player.sendMessage("Your hands close on cold light, and it stings. All three of him laugh, and trade places.");
    return void hide(chase);
  }
  caught(player, chase);
}

function attach(api, given) {
  story = given;
  api.onPlayerLogout(({ player }) => leave(player));
}

module.exports = { KEY, HOME, RUNS, LISTENS, HIDES, NAME, MEETING, STORY, tick, click, leave, attach, chases };
