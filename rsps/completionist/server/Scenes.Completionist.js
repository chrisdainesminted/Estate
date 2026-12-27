/** The films of the quest: what the camera does, what is said, and who stands where. Each ends by calling `then(player)`, unless the player left. */
const Common = require("../dungeoneering/Common.Dungeoneering");
const Film = require("./Film.Completionist");
const Place = require("./Place.Completionist");
const { RUNES, SOULS, NAME } = require("./Rules.Completionist");

const { FRONT, MIDDLE, HOLDERS, ARRIVAL } = Place, POOL = [...MIDDLE, 130];
const BEND = 827, CAST = 1979, LAUGH = 861, BURST = 382, GLOW = 436, FIREWORKS = 199, FULL_CIRCLE = 360;
/** From where the camera looks at each pedestal. */
const SEATS = [[23, 24], [41, 24], [37, 44]];

const show = (area, player, at, id, high = 0) => player.getPacketSender().sendGraphic(Common.core.Graphic.delayed(id, 0, high), area.at(...at));
const act = (player, animation) => player.performAnimation(new Common.core.Animation(animation));
/** Sends a light from one place to another. `from` may be somebody. */
function fly(area, id, from, to, { delay = 0, ticks = 2, high = 60, end = 40 } = {}) {
  const { Projectile } = Common.core;
  new Projectile(from.getLocation?.() ?? area.at(...from), area.at(...to), null, id, delay, delay + ticks * Film.CYCLES, high, end, area).sendProjectile();
}
const over = (then) => (player, left) => { if (!left) then?.(player); };

/** The way down for the first time: the hall, the sleeping spring, and somebody who stands there. */
const finding = (player, area, then) => Film.start(player, area, (film) => {
  film.black(true).say("").stand([32, 15, 620]).look(POOL);
  film.at(2, () => film.black(false).glide([32, 21, 380], 6));
  film.at(3, () => film.say("So. The three have spoken."));
  film.at(8, () => film.say("").glide([32, 26, 240], 5).turnTo([...FRONT, 150], 3));
  film.at(11, () => film.say("Come, then. Bring me what they hid."));
  film.at(16, () => film.stop());
}, over(then));

/** A rune flies to its pedestal and lights up, and whoever waits at the spring has something to say about it. `last`: the player goes back to the way in, out of sight. */
const lighting = (player, area, i, last, then) => Film.start(player, area, (film) => {
  const { answer } = RUNES[i], to = HOLDERS[i], { figure } = area;
  film.stand([...SEATS[i], 480]).look([...to, 150]).say("");
  film.at(1, () => { act(player, CAST); fly(area, Place.WISPS[i], player, to, { ticks: 2, high: 70, end: 90 }); });
  film.at(3, () => { area.light(i, true); show(area, player, to, GLOW, 60); });
  if (last) film.at(6, () => player.moveTo(area.at(32, 21)));
  film.at(6, () => { film.stand([32, 25, 230]).look([...FRONT, 170]); figure?.do(LAUGH); film.say(answer, Film.FIGURE).glide([32, 27, 200], 6); });
  film.at(6 + Math.max(5, Math.ceil(answer.length / 9)), () => film.stop());
}, over(then));

/** All three are lit: whoever stood there breaks up into souls, a voice, once around the hall, and then the light shows who has been standing there. */
const reveal = (player, area, { wake, then }) => {
  let shadow = null;
  return Film.start(player, area, (film) => {
    film.say("").glide([32, 25, 300], 3).turnTo([...FRONT, 210], 3);
    // Every way at once, and he is gone behind them.
    for (let one = 0; one < 12; one++) fly(area, Place.SOUL, FRONT, [FRONT[0] + Math.round(9 * Math.sin((one * Math.PI) / 6)), FRONT[1] + Math.round(9 * Math.cos((one * Math.PI) / 6))], { delay: (one % 3) * 5, ticks: 3, high: 50 + (one % 4) * 25, end: 260 });
    film.at(1, () => area.clear());
    film.at(3, () => film.walk(0, 1, 2));
    film.at(4, () => film.say("All the souls stolen,"));
    // Once around on the spot, a quarter at a time. The spring is out of sight in the middle of it, and somebody comes out.
    for (let part = 0; part < 4; part++) film.at(5 + part * 3, () => film.turn(1 / 4, 3));
    film.at(9, () => { film.say("yet not one was your real enemy."); area.haunt(player); });
    film.at(17, () => { film.look([...FRONT, 170]).say("Your only enemy was...").glide([32, 26, 230], 4); });
    film.at(21, () => { area.spring(true); shadow = wake(); film.say("Your only enemy was... you.").glide([32, 27, 200], 5); });
    film.at(28, () => film.stop());
  }, (who, left) => { if (!left) then(who, shadow); });
};

/** Ten thousand souls stream out of the weapon, a crowd of them at a time. */
const giving = (player, area, then) => Film.start(player, area, (film) => {
  const TIMES = 10, face = area.at(...MIDDLE);
  film.black(true).say("");
  film.at(1, () => { player.moveTo(area.at(...FRONT)); player.setPositionToFace(face); film.round([32, 32, 120], 9, 420, -50, 230, 16); });
  film.at(2, () => { film.black(false); act(player, CAST); });
  for (let i = 0; i < TIMES; i++) film.at(3 + i, () => {
    if (i % 3 === 0) act(player, CAST);
    for (let one = 0; one < 5; one++) fly(area, Place.SOUL, player, [MIDDLE[0] + Common.between(-1, 1), MIDDLE[1] + Common.between(-1, 1)], { delay: one * 6, ticks: 2, high: 60 + one * 14, end: 40 });
    film.say(`${((SOULS / TIMES) * (i + 1)).toLocaleString("en-US")} souls`);
  });
  film.at(14, () => { show(area, player, MIDDLE, BURST, 100); film.say("The spring is full."); });
  film.at(18, () => film.stop());
}, over(then));

/** The cape goes into the gold, and comes out trimmed. `trim()` changes it. */
const dipping = (player, area, trim, then) => Film.start(player, area, (film) => {
  const at = [FRONT[0], FRONT[1] + 1];
  film.black(true).say("");
  film.at(1, () => { player.moveTo(area.at(...at)); player.setPositionToFace(area.at(...MIDDLE)); film.stand([32, 24, 330]).look([...at, 110]); });
  film.at(2, () => film.black(false).glide([32, 26, 250], 4));
  film.at(3, () => { act(player, BEND); film.say("Gold remembers."); });
  film.at(5, () => { show(area, player, MIDDLE, BURST, 60); player.performGraphic(new Common.core.Graphic(GLOW)); });
  film.at(6, () => { trim(player); player.performGraphic(new Common.core.Graphic(FIREWORKS, Common.core.GraphicHeight.HIGH)); film.say("And so will you."); film.round([...at, 110], 5, 260, 0, FULL_CIRCLE, 12); });
  film.at(12, () => film.say(`${NAME}, trimmed.`));
  film.at(19, () => film.stop());
}, (who, left) => { trim(who); if (!left) then?.(who); });

module.exports = { finding, lighting, reveal, giving, dipping, fly, show, act, ARRIVAL };
