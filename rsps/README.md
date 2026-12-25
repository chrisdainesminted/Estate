# RSPS

A private server for playing on your own PC: the simple 317 look with sharper,
more detailed models, old school's newest gear and raids, and the Summoning and
Dungeoneering skills from the 2010 era. The look to aim for is Simplicity.

This folder holds only our own work. RuneScape's models, maps, music and client
belong to Jagex: they stay on the PC that plays the game, and are never added
here, put online or sold.

## The base: TSPS

We build on [TSPS](https://github.com/RSPSApp/tsps), the project that took over
from Elvarg. Its code is open (BSD 2-Clause), it is actively maintained, and it is
played in a web browser. Checked on 25 December 2026 at commit `c6eb235`, by
reading its code and its own progress record, not by playing it:

| Wanted | In TSPS already? |
| --- | --- |
| Twisted bow, scythe of vitur, Osmumten's fang | Yes, all three |
| Bosses | 53 listed, 195 of 212 parts marked done |
| The Gauntlet | Marked done |
| Chambers of Xeric, Theatre of Blood, Tombs of Amascut | Setup and rooms marked done; bosses and loot marked in progress |
| Summoning | No |
| Dungeoneering | No |
| The 317 / Simplicity look | No, it is made to look like today's Old School |

`src/combat` holds our own version of the three weapons, written before we found
TSPS. TSPS has its own, so ours is not needed there.

## Running it on a PC

From TSPS's own instructions, not yet tried by us:

1. Install [Node.js](https://nodejs.org/en/download) 22.16 or later, and Git.
2. In a terminal:

   ```
   git clone https://github.com/RSPSApp/tsps
   cd tsps
   npm run setup
   yarn start
   ```

3. Open <http://localhost:3000>. The first start downloads the game files.

Don't add a `WEBRTC_WORLD_TOKEN`: that token is what lists a world publicly. The
server also answers other devices on the same network unless `WEBSOCKET_BIND_HOST`
is set in `.env`.

## Build order

Each step ends with something to play.

1. **Get it running.** Log in, walk around, fight something.
2. **The look.** 317 interface, login screen and colours, with the detail kept.
3. **Our world.** Home area, shops, teleports, XP and drop rates.
4. **Summoning.** A new skill: pouches, familiars that follow and fight, special
   moves. TSPS already lets add-ons create pets, items and models to build on.
5. **Dungeoneering.** A new skill: random floors, keys, binding, bosses, rewards.
   The biggest piece by far.
6. **Raids.** Play each one and fix what is still missing.

Summoning and Dungeoneering were never in Old School, so most of their monsters
and items are not in its game files. They need models of our own.
