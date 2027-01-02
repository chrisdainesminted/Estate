# RSPS

A private server for playing on your own PC: old RuneScape's simple world with
sharper light and models, the 2010 game frame, old school's newest gear and raids,
and the Summoning and Dungeoneering skills from the 2010 era.

This folder holds only our own work. RuneScape's models, maps, music and client
belong to Jagex: they stay on the PC that plays the game, and are never added
here, put online or sold.

## The base: TSPS

We build on [TSPS](https://github.com/RSPSApp/tsps), the project that took over
from Elvarg. Its code is open (BSD 2-Clause), it is actively maintained, and it is
played in a web browser. Checked on 25 December 2026 at commit `c6eb235`. The
table comes from its code and its own progress record; what we have seen working
is listed below it.

| Wanted | In TSPS already? |
| --- | --- |
| Twisted bow, scythe of vitur, Osmumten's fang | Yes, all three |
| Bosses | 53 listed, 195 of 212 parts marked done |
| The Gauntlet | Marked done |
| Chambers of Xeric, Theatre of Blood, Tombs of Amascut | Setup and rooms marked done; bosses and loot marked in progress |
| Summoning | No. Ours, in `skills/` and `summoning/`: charms, pouches, scrolls and 78 familiars |
| Dungeoneering | No. Ours, in `skills/` and `dungeoneering/`: floors, monsters, bosses, familiars and rewards |
| No Sailing | It has Sailing. `install.mjs` takes it out |
| The look | Partly: it has an HD add-on, off until `install.mjs` sets it up. Its frames are the 2005 one and today's; the 2010 one is ours, in `frame/` |

Seen working, on Linux with a test character: logging in, the character creator,
Lumbridge, spawning and wearing gear, General Graardor fighting back, the scythe
landing three hits on him, all three raids and both Gauntlets from the way in to
the loot (see Raids).

`src/combat` holds our own version of the three weapons, written before we found
TSPS. TSPS has its own, so ours is not needed there.

## Running it on a PC

The easy way, on Windows: open the private preview of the website on the PC, press Download, and open `DominionSetup.exe` in the zip. It is made by `setup/make.mjs`, which needs
NSIS (`apt install nsis`). It carries the launcher (`launcher/`), fetches Electron, checks it, and puts the launcher on the desktop and in the Start menu; Windows' list of
installed apps removes it again, without the players made on that PC. It needs no administrator. It isn't signed, so Windows asks once whether to run it. From then on the
launcher does everything: it gets Node.js, TSPS and this branch, starts the world and opens the game in a window of its own
(F11 fills the screen). Everything stands in `%LOCALAPPDATA%\DominionPS`; `launcher.log` there says what happened. Closing the launcher asks the world to save everybody and stop
(`launcher/stop.cjs`), because a world that is cut off loses what its players did since the last save, up to ten minutes. The launcher was tried on Linux and the setup in Wine;
neither yet on Windows itself. The downloads stand only in the preview that its owner can see: the real pages have none.

### The owner's console

**Console** in the launcher, or F10 while playing on the PC with the world, opens a list of all players, also those who are offline (`launcher/console.mjs`). Pick a rank beside a name to make somebody staff. A click on the name shows
that player, with Kick, Ban and Mute under Actions. The line at the top sends a message to everybody. It is the players' page of TSPS's own control page, which only answers on the PC
with the world; its other pages are left out, because they can stop or change the world behind the launcher's back. In the game, an Administrator or higher opens a panel with `::admin`.

| Rank | What they can do (`staff/`) |
| --- | --- |
| Moderator | `::kick name`, `::mute name`, `::permamute name`, `::unmute name` |
| Administrator | The same, `::ban name`, `::unban name`, and what an Administrator could already do, like making items |
| Owner, Developer | Everything, also `::ipmute`, `::ipban` and their undoing |

Nobody can use these on themselves or on somebody of the same rank or higher; the console in the launcher has no such limit. Each use is a `[staff]` line in the server's log.
A mute and a ban stay until they are undone, also over a relog and a restart. `::mute` stops public chat, friends chat, yelling and private messages, not clan chat or a Group Ironman group's own chat; `::permamute` stops those as well. `::unmute` lifts either.
`::ban` closes one account, with all its characters when its first character's name is used. It does not block the PC, so a new account can still be made there; **Friends** in the launcher can remove that PC.

**Updates** beside Players lists what is ready to go out with what it does, and what is already in. **Update now** saves everybody, puts it in and turns the server on again; with friends playing it can wait a minute.
A red number on **Console** says how many wait. Nothing new goes in before that, also not when the launcher opens. Only a first install, an update that was cut off, and **Try again** after something went wrong go on by themselves (`update` in `launcher/setup.mjs`).
A friend's launcher still keeps itself new, so it may be newer than the world: a change to it has to work with worlds from before.
The words come from `launcher/updates.json`. **Every push gets an entry there**, newest first with the next number, in words a player understands. Without one the console only says that small things are ready.

### Turning the server off and on

**Shut down** in the launcher saves everybody, signs them out and turns the server off; the launcher stays open. With friends playing it can wait a minute, and they are told. **Start** turns
it on again. A friend's launcher asks every five seconds (`watch` in `launcher/launcher.mjs`): while the server is off it waits, and Play lights up by itself when it's back. A server
left on by a launcher that was cut off is asked to save and stop, and ended after 40 seconds if it doesn't listen (`clear` in `launcher/world.mjs`). Only programs run by the Node in our own folder are ended.

### What an update does

Only what changed (`launcher/setup.mjs`): the base game is kept as it came (`base-....tar.gz`) and only files that differ from it are put back; the world and its page are built only when something they're made from is new, and
`launcher/page.cjs` builds the page without checking the code again and keeps what's ready. So **check the code before pushing**: `npx tsc --noEmit` in `client` and `server`. `made.json` in the game's folder holds the sums.

### For friends

The world stands on one PC, and friends play in it while the launcher there is open. In the launcher, **Friends** and then **Open to friends** gives one link. Who opens it sees
the website with a download, and the setup they get there already holds the link, so they only choose a name and a password. Their accounts are saved with the world.

| File in `launcher/` | |
| --- | --- |
| `funnel.mjs` | The address. [Tailscale Funnel](https://tailscale.com/docs/features/tailscale-funnel) gives the PC one for free, without changing the router. Only the PC with the world needs Tailscale. Funnel has a speed limit of its own that isn't published |
| `door.mjs` | The only way in, on `127.0.0.1:8433`. The link opens the website and the download. The launcher gets a secret for its own PC with the link, once, and only that secret opens the game. Everybody else gets "nothing here" |
| `friends.mjs` | The list, `friends.json`. It holds a hash of each secret. Who is removed is out at once, and the link changes with it. Every PC has an address of its own in the world (`10.66.x.y`), so a ban meets one PC |
| `join.mjs` | The friend's side |

The game uses RuneScape's files, so the link is for people you know; please don't put it where anyone can find it. The setup for friends is kept in the repository as
`setup/DominionSetup.exe` (`node setup/make.mjs setup/DominionSetup.exe friend`), and does nothing without a link in its end. All players are copied into `backups` once a day,
and 14 copies are kept.

### On a rented server, later

`host/install.sh` does the same on a fresh Ubuntu server (ARM or x64, 6 GB of memory or more), so that the world is always on. It uses Tailscale Funnel as well: when the server
takes over the PC's name in Tailscale, the friends' launchers find it by themselves. Put the PC's `tsps/server/data/saves` and `friends.json` in `/opt/dominion` at the same
places. The installer was tried before it used Tailscale, and not since. On the server, `sudo dominion` knows `link`, `new-link`, `friends`, `remove NUMBER`, `update`, `backup`,
`status` and `log`.

### By hand

1. Install [Node.js](https://nodejs.org/en/download) 22.16 or later, and Git.
2. In a terminal:

   ```
   git clone https://github.com/RSPSApp/tsps
   cd tsps
   npm run setup
   npm exec --yes --package @yarnpkg/cli-dist@4.12.0 -- yarn start
   ```

   TSPS says `yarn start`, but a new PC has no `yarn` command. The long line does
   the same without it.

3. Open <http://localhost:3000>. The game files are downloaded once.

Before starting it, put our settings and look in place. From the folder that holds
`tsps`:

```
git clone -b claude/inspiring-ptolemy-3cmzpg https://github.com/chrisdainesminted/estate
node estate/rsps/install.mjs tsps
```

Run it again whenever this folder or TSPS is updated. It:

- adds the 2010 frame and fetches its pictures from the OpenRS2 archive, which
  takes a few seconds and only happens once;
- opens each player in that frame the first time they log in;
- turns Tutorial Island off;
- puts the world's name, login screen and loading screen in place;
- puts Summoning and Dungeoneering among the skills and takes Sailing out;
- sets each new player's graphics to the look below, leaving alone anything a
  player has already chosen (but see "every player gets it once" under the look);
- downloads the game's files if they aren't there yet, and builds a copy of them with
  the dungeons and familiars in it, which takes a few minutes the first time;
- lets only this computer connect, unless TSPS already has an `.env` file.

Don't add a `WEBRTC_WORLD_TOKEN`: that token is what lists a world publicly.

## The look

**The frame** is RuneScape's from December 2010: bronze rings around the minimap,
round hitpoints, prayer, run and Summoning orbs, a slim-edged side panel over one row of
square tabs, and a plain parchment chatbox. Spell, prayer, skill and emote pictures,
scrollbars and window borders are the 2010 ones too.

- `frame/art.mjs` fetches the 2010 pictures and puts them together. They belong to
  Jagex, so the result stays in the TSPS folder on the PC and is never added here.
- `frame/bars.mjs` gives the bars over heads (health, shields, charges) the rounded, glossy shape they had
  from the end of 2010 on. Health uses that game's own two pictures, also fetched on the PC; the other lengths
  and colours of today's bars are drawn in the same shape. They go into the copy of the game's files that
  `dungeoneering/build.mjs` makes.
- `frame/Frame2010Plugin.ts` is the part inside the game. It takes today's
  "Resizable - Modern" layout, moves each part to its 2010 place and swaps the
  pictures. Everything keeps working because it is still the same layout underneath.
- `frame/Frame2010.plugin.js` is the part on the server. It opens the frame the first
  time a player logs in.
- Type `::2010` to come back to it from another layout. Other layouts are in the
  game's display settings, and look as they normally do.
- The account tab had no 2010 picture, so it keeps today's. Special attack
  had no orb in 2010, so it stands after the Summoning one.

**The skills panel** is 2010's too: Summoning after Hunter, then Dungeoneering and the
total level in a ninth row.

**The world** gets its look from `look/look.js`, which holds the graphics settings.
The old plain coloured ground and models stay, and HD adds shadows, lighting, smooth
edges and a longer view on top. It is always a clear summer day; left alone, HD turns
the world to snow every winter.

- HD and its animation smoothing come with the game (`addons/`, with their licences). TSPS downloads them from a list
  online, and when that list went away new players silently got no HD.
- HD needs a browser with WebGPU (today's Chrome and Edge have it). With only WebGL its shader
  can't be read and the whole screen stayed black, so there it stays off and the plain look is used.
- A world can't switch HD on by itself. TSPS lets a world require add-ons, but that
  applies at login and HD has to be on before the game starts drawing. That is why
  the settings load with the page.
- **UHD** is a switch in the list of add-ons, on for everyone until they switch it off (`uhd/`). It adds detailed ground, walls
  and roofs, softer shadows and richer light to HD, with blades of grass, and leaves out mist and blur. Switched off, every
  setting goes back to what the player had. It is made for a good graphics card; on a slow one the sharpness below
  helps, and the switch is there.
- Every player gets it once, new or not, at their next start, with HD on and its **Ambient light** slider at 50%
  (half the background light; `once` in `look/look.js`). After that their own choices stay.
- UHD has pictures of its own for ground, walls, roofs, wood and leaves (`uhd/textures/`). `draw.py` and `paint.py` make
  them; `uhd/textures.ts` puts them in the place of the game's and HD's. The grain in them comes from photographs by
  [Poly Haven](https://polyhaven.com) (CC0: free for any use). Those named `fine-…` are pictures of
  [117 HD](https://github.com/117HD/RLHD) (BSD 2-Clause), made sharper.
- A golden evening sun (`uhd/golden.ts`) and water that mirrors the world (`uhd/mirror.ts`) come with UHD, and so do soft beams of light around the sun (`uhd/rays.ts`) (`uhd/evening.ts`), not with HD alone. At home the light comes from the sun painted in its sky, and the sky keeps its painted colours, but smooth and with soft clouds (`SMOOTH_SKY` in `home/sky.mjs`). The grass is fuller as well, and steep slopes, which the game paints almost black, keep some light (`uhd/grass.ts`). Fallen leaves and tufts keep their own colour; HD would paint them in that of the ground (`recolorGroundObjects` in `uhd/settings.ts`).
- In HD home's stone, wood and leaves have a real surface each, picked by their colour (`home/surfaces.mjs`). Without HD they are as they were.
- **UHD x16** is a second switch, also off: edges as smooth as 16 dots for each one on the screen. Browsers give 4 at
  most, so the world is drawn at twice the size. That is about three times the work.
- To run smoothly, HD's shadows are drawn a few things at a time, not all in one frame
  (`uhd/shadows.ts`), and the frame rate follows the screen instead of stopping at 60. With UHD on, the world is drawn
  a little smaller while frames take too long (`uhd/sharpness.ts`); the interface always stays sharp.
- TSPS makes creatures' poses in the background, and showed the bare model, arms out, until one was ready: on a busy PC for
  seconds, in HD longer. The first pose of a movement is now made at once, within a time limit per frame (`uhd/firstpose.ts`).
- `::speedtest` in the chat measures 20 seconds of play: frames a second, the slowest moments and the stutters.
- How far you can see depends on the PC. TSPS rates the graphics card at start-up
  and limits a slow one to 12 or 20 tiles.
- The strip of add-on buttons on the right starts hidden. Point at the right edge of
  the game for an arrow that shows it, or press Ctrl+F11.

## The name, the login screen and the loading screen

The server is called DominionPS, and its logo says Dominion. The name is `"name"` in
`world/world.local.json`. After changing it, run the installer again: it goes on the page,
the login, loading and welcome screens and the list of worlds. The logo is a picture, so it
has to be drawn again:

```
pip install bpy pillow numpy scipy
python rsps/title/logo.py Dominion <CinzelDecorative-Black.ttf> rsps/title/art/name.png 960 48
node rsps/title/mark.mjs && python rsps/title/dragon.py   # the dragon's head: art/mark.svg, and art/dragon.png in black metal
python rsps/title/crest.py   # the two together: the logos and the server's icon
python rsps/title/banner.py
```

Everything in `title/` is our own work, apart from the two open fonts from Google Fonts:
Cinzel for the loading text (`art/text.woff2`) and Cinzel Decorative for the logo.

- `title/scene.py` takes the pictures: home from the sky for the login screen, and home from the sky,
  the rune ring at night and the square for the loading screen. `title/home.mjs` hands it the land and the pieces
  that home is made of, so they show what is really there; trees, water, clouds and people are its own. The two bowls
  of the login picture stand where the game draws its flames. To take them all again:
  `for s in login islands ring square; do python rsps/title/scene.py $s rsps/title/art/$s.jpg 2178 32; done`
- `title/Title2010.ts` draws the login screen: picture, logo, box, buttons, and blue flames.
- `title/loading.js` is the loading screen. It covers the page from the moment it opens
  until the login screen is ready, and again while the world loads after logging in. Its three pictures take turns, and
  twelve rune stones light up one by one as the loading goes on.
- `title/server/` dresses the welcome page after login: our picture (cut by `banner.py`),
  how the player plays, and how many are online.

## Game modes

Everybody chooses once, right after making their character: Normal, Ironman, Hardcore,
Ultimate, Group or Hardcore Group Ironman, and an XP rate. Easy is 100 times the usual XP,
Normal 50 times and Hard 10 times. The numbers are in `modes/server/Choices.Modes.js`.
The figures of its window (`modes/figures.mjs`) breathe and sway a little, slowly, and keep the size and the pose they stand in: `cache/calm.mjs`
moves any body like that, by where its points are.

Adventurer Jon, by the fountain at home, changes either one later, but only to something easier,
so an Ironman or a Hard rate always means what it says. `::mode` opens the same window. Jon
also replaces lost Ironman armour. A Group Ironman starts on The Node and forms the group there.

## Prestige

With 99 in all 25 skills, King Roald in the temple at home (or `::prestige`, to look) lets a
player start every skill over, three times at most. They keep their bank, things, quests and
unlocks. They must have taken off what they wear and sent their familiar away.

| Prestige | What it brings | Gem | Easy | Normal | Hard |
|---|---|---|---|---|---|
| Start | | | 100 x | 50 x | 10 x |
| First | A pet: monkey, imp or gargoyle, by the rate | Orange | 83 x | 42 x | 7 x |
| Second | A pick of three: loot ring, quick gloves or Slayer gem | Blue | 67 x | 34 x | 4 x |
| Third | Dominion weapon | Pink | 50 x | 25 x | 2 x |

- **Pet:** a monkey on Easy (T1), an imp on Normal (T2) or a gargoyle on Hard (T3). Drop it and it follows, and
  the first time it asks for a name: everybody sees that name over it, and Name on its menu changes it.
  - **Bag:** put what you like in it: 14, 21 or 28 things. Bank on its menu sends all of it to the bank, and
    then it rests for 20, 10 or 2 minutes (`PETS` in `prestige/server/Ranks.Prestige.js`). An Ultimate Ironman gets
    bank notes in the pack. What the bank has no room for stays in the bag.
    When its owner dies they lose all of it, however many things that death lets them keep.
  - **Tools:** it also keeps up to 30 plain tools, one of each kind: use one on it, or open Tools. Skills find
    them as if they were in the pack. Use logs, a gem and the like on it and it lends the knife, chisel or needle for them.
  - Where pets can't go, such as the dungeons and the Gauntlet, it's no help.
- **Ring, gloves or gem:** black with blue on Easy (T1), red on Normal (T2) and gold on Hard (T3), which do more each:
  - **Loot ring:** while it's worn, drops go straight to the bank: on T1 those that stack, on T2 all that
    monsters drop and what stacks from bosses, on T3 everything. An Ultimate Ironman gets it in the
    pack, as bank notes where there are any. What doesn't fit stays on the ground.
  - **Quick gloves:** while they're worn, chopping, mining and fishing go 10%, 25% or 50% faster (`FASTER` in
    `prestige/server/Boons.Prestige.js`).
  - **Slayer gem:** T1 teleports to the monster of a task. T2 also skips tasks for nothing, three until its owner
    finishes one. T3 skips as often as they like, and its window lists every task to choose from, with the kills and
    points of the best Slayer master who'd give it to them (`prestige/server/Haunts.Prestige.js`).
- **Royal seal:** King Roald swaps the ring, gloves or gem for another of the three for one. One boss kill in
  1,000 brings one (`oneIn` in `SEAL`), whatever the Boss Kill Log counts as a kill, and the bosses of the dungeons.
  Its shape is our own: `prestige/seal.mjs`.
- **Weapon:** pick one of three, once: a longsword, a bow or a staff. Each hits every 1.2 seconds, where a
  whip takes 2.4 (the bow on Rapid). The bow needs no arrows and the staff no runes. They are black, with
  the colour of the XP rate their owner plays, and the harder the rate, the stronger they are:

  | Rate | Name | Colour | Accuracy | Strength | The staff's magic damage |
  |---|---|---|---|---|---|
  | Easy | (T1) | Blue | +95 | +70 | +5% |
  | Normal | (T2) | Red | +105 | +80 | +12% |
  | Hard | (T3) | Gold | +115 | +90 | +20% |

  A weapon changes with its owner's rate. The longsword and the bow have the 3rd age ones' shapes, with a handle for the longsword to be held by (`prestige/sword.mjs`). The
  staff's shape is our own: `prestige/staff.mjs` makes it, twisted wood with a crown of blades,
  and `prestige/shots.mjs` gives its spell the same colour.

The window shows the three times as steps in the temple, with what each brings standing on it as the game's own models and light on
the next one. The pet on its step breathes slowly: `prestige/pets.mjs` (`prestige/server/Window.Prestige.js`, drawings in `windows/prestige.mjs`, the temple itself in `windows/temple.py`). The windows to pick in show the same temple, with the three steps as high as each other (`prestige/server/Picker.Prestige.js`);
how each thing stands on a step is in `prestige/server/Steps.Prestige.js`.

Names and rules are in `prestige/server/Ranks.Prestige.js`, the XP rates in `modes/server/Choices.Modes.js`.
`prestige/items.mjs` makes the items, gives them their colours and sets how
strong the weapons are; `prestige/server/Tools.Prestige.js` lists the tools a pet keeps. Still to come: perks.

Dominion weapons can't be upgraded. They steal souls instead (`prestige/server/Souls.Prestige.js`): one for every kill of a monster of level
300 or more and of any boss, at most 500 of one kind and 10,000 in all. They stay on the weapon, whose name shows them, and
at 1,000, 2,500, 5,000, 7,500 and 10,000 it gets stronger. All of it waits for the last relic of the relic tree, which
answers `relics2010:has`.

## The skills

`skills/` puts Summoning and Dungeoneering in as real skills: levels, experience,
saving, the level-up box and total level all work as they do for the others. Neither has
a skill guide yet, and experience lamps don't offer them yet.

Sailing is out: the skill, its boats and ports, and the seven quests that need a boat
(Pandemonium, Prying Times, Current Affairs, Troubled Tortugans, The Red Reef, Crab
Quest and Fallen From Grace). Lamps still show its picture, and a few drinks still name it.

## The dungeons

`dungeoneering/` is Daemonheim: 60 floors in five themes and three sizes, laid out anew
each time, with parties, keys, skill doors, challenge rooms, 30 bosses, gathering and
making, binding, the smuggler, tokens and the reward shop. The six kinds of familiar
fight, heal, carry or find things. They can't be attacked themselves, and their scrolls
are used from the pack.

- `cache/` reads RuneScape's 2010 files and merges the rooms, monsters, items and
  movements the dungeons need into a copy of the game's own. Some maps come from 2013,
  because the 2010 set lacks them. The original files are left as they were.
- The first click on a door shows the room behind it, the next one goes in. The game page builds the
  picture of the whole floor again for each new room, which takes a moment, so it says when it's done
  (`dungeoneering/edits.mjs`) and the room's monsters stay out of sight until then.
- Monsters are picked room by room for the party's combat level: 70% of it on floor 1, growing to all of it
  on floor 60. Medium and large floors are 5% and 10% harder, and complexity 1 to 6 is 60 to 100%. The leader can
  make a floor for fewer players than there are; each one fewer costs 10% of the XP. Complexity takes off 50, 45, 40, 35, 30 and 0%.
- `dungeoneering/build.mjs` runs that and puts the plugin in place. `content.mjs` lists
  what goes in; raise `VERSION` after changing it, and installing again rebuilds the copy.
- All of these files belong to Jagex. They stay in the TSPS folder on the PC and are
  never added here.
- The merged objects use nearly every number the game has room for, so custom objects
  can't be added with the world editor.

Room layouts, drop rates and other facts were checked against the open-source
[Darkan world server](https://gitlab.com/darkanrs/world-server). None of its code is used.

Tests: `node --test "rsps/test/*.test.mjs"`

## Summoning

`summoning/` is the skill out in the world. Monsters leave charms. At an obelisk, at home or
in Taverley, a charm, spirit shards, a pouch and one more thing make a familiar's pouch, and a
pouch makes ten scrolls. Pikkupstix, beside each obelisk, sells what nothing drops.

There are 78 familiars, from the spirit wolf at level 1 to the steel titan at 99. They follow,
teleport along, fight what their owner fights, and wait outside a dungeon or a logout. Each
has its scroll; some carry things, find things or heal. Clicking one, or the orb by the
minimap, brings up all it can do. The obelisk gives Summoning points back.

What is simpler than in 2010:

- Familiars also fight where only one-on-one fights are allowed, and never fight players.
- They don't raise their owner's other skills unseen, as some did.
- In a private boss room a familiar fights, but can't take or hand over things.
- A few scrolls do something close to the original: trees give logs instead of growing
  back, compost goes in empty buckets instead of a bin, and the phoenix breathes fire.
- Charm rates are the right size for well-known monsters, and by level for the rest.

It needs the files that the dungeons' build brings in. Levels, costs and effects were checked
against the same open-source server; none of its code is used.

## Home and teleports

Home is five islands in the sky, among the ruins of a temple: new players start there, and Home
Teleport of every spellbook goes there at once.

- The square in the middle has a fountain, two Slayer masters, Adventurer Jon and, in each corner, an exchange
  stand with a clerk and a banker.
- North is the temple, with King Roald inside.
- West is the upgrading station, a broken ring of rune stones, with the Dark mage beside it (see Upgrading).
- South is the shop temple with seven keepers (armour, weapons, archery, magic, food and potions, jewellery,
  tools). They sell gear up to rune and the easier dragon weapons; what bosses give has to be won.
- East are an altar, an altar to change spellbooks (each book still needs its quest), a pool that restores
  everything, Pikkupstix with an obelisk, four stalls to steal from, and the Eternal spots.

A bridge in a circle joins the four outer islands. The circle of light on the square is the
portal: it opens the teleport window.

The Eternal spots (`home/server/Eternal.Home.js`) train a skill after one click until the player does something
else: tree, rock, pond, stall, flame (Cooking or Firemaking), anvil (Smithing or Crafting) and rift (Runecraft).
They give about half the experience an hour of the normal way at that level, and no items. The tool a skill needs
may be in the pack, worn, or kept by the prestige pet.

New accounts get a small starter kit. The land, the ruins, the sky and the pictures on them are our own, made
by code: `home/server/Islands.Home.js` says where everything stands, `home/land.mjs` lays the ground,
`home/pieces.mjs` shapes the ruins, `home/stations.mjs` what players use, `home/store.mjs` puts them in the game's files, and
`home/server/Home.plugin.js` brings the people. `home/Home2010Plugin.ts` lets players see all the islands
while they are there; elsewhere their own draw distance counts.

In the standard spellbook four city teleports are now symbols, free and from level 1:
a skull for bosses, a pickaxe for skilling, swords for training, a flame for the Wilderness. Each opens the teleport window
on its list; dungeons and the old cities have a list there too. Wilderness places ask first.
`::teleports` opens the window from any spellbook and `::home` goes home.
The places are listed in `teleports/server/Places.Teleports.js`, and the monster shown for each in
`Beasts.Teleports.js`. `Crevices.Teleports.js` opens the rooms of the Lizardman Caves.
`dungeoneering/server/Panels.Dungeoneering.js` puts all our windows together from the pictures that
`windows/art.mjs` draws. A window is dark steel, dark brown (the dungeon ones and the pet's), red and gold
(Dungeon Complete and what a prestige lets you pick) white marble (the Completionist cape) or the temple at dusk (Prestige): its `LOOKS`.

## The Dominion Guide

The old Lumbridge Guide stands at home under a new name (npc 40013, made by `guide/store.mjs`). They show new
players around, point the way with an arrow, and say how to get stronger and what is special here. Nobody has
to listen. `::guide` opens six first steps, in any order, each with its reward: open your bank (50 lobsters),
gain a level (adamant pickaxe and axe), beat a monster (adamant scimitar, maple shortbow, 500 mithril arrows,
1,000 fire and 250 chaos runes), get a task from Turael (5 combat and 5 prayer potions), enter Daemonheim (an
amulet of glory) and open the Collection Log (25,000 coins). All six give 200,000 coins and 2,500 XP in a skill
you pick. Rewards go into your pack at home and your bank elsewhere; with room in neither, the Guide keeps them.
Ultimate Ironmen have no bank, so their first step is a drink from the pool; their rewards only go in the pack.
`guide/server/` has `Steps.Guide.js` (the steps and rewards), `Talk.Guide.js` (the words and arrow),
`Window.Guide.js` (the window, drawn by `windows/guide.mjs`) and `Guide.plugin.js` (joins them to the game).

## The Daily Oath

A notice board on the square at home, west of the portal (`::oath` opens it from anywhere), with three tasks a
day and a bigger one a week, picked to fit the player's levels: one of skilling, one of monsters, and a boss or a
floor of Daemonheim. A task pays 25 upgrade tokens by itself when it is done, the week's 200 tokens and 5 rune
shards: into the pack at home, into the bank elsewhere. With room in neither they stay owed (Ultimate Ironmen only
get them in the pack, at home). New tasks come at midnight by the server's clock and a new week's on Monday; there
is no streak to lose. `oath/server/` has `Rules.Oath.js` (the tasks and counting), `Window.Oath.js` and
`Oath.plugin.js` (hears what players do).

## Golden Rush and the Blood Moon

Two events of 30 minutes for the whole server, which take turns. One starts at 12, 3, 6 and 9 o'clock by the
server's clock. With nobody online then, it waits for the next of those times. While one is on, the sky over home is
gold or red, and a small timer stands at the top of the screen.

- **Golden Rush**: 1 in 4 ores, logs and fish comes double, with no extra experience. With the Double Haul relic it is
  one roll with the relic's better chance, not two.
- **Blood Moon**: bosses give twice the rune shards, and each boss kill counts twice to wake Solgrim and Skarn. With
  Shard Finder it is still never more than double.

The owner can start one with `::goldenrush` or `::bloodmoon`. All of it is in `events/`.

## The Gilded Vein

Every 2 hours a vein of gold breaks out of the ground at one of eight mines where no shooting star lands. Everybody
gets a hint, and works it together: mine the gold rocks, smelt the gold in the furnace beside them and carve it at the
table. No level or tool is needed, and there is no experience. One click does up to 25 pieces of work. A bar at the top
shows the gold that is left, and a list who did the most. With nobody online it waits, and there are never two.

It is over after 15 minutes, or when all of it is carved. It holds 500 gold, and 250 more for each helper. Each is paid
for their own work: coins, gold ore, coal and uncut gems, into the pack, else the bank, else it waits. 1 in 40 who did
20 pieces or more also finds a piece of the gold miner's outfit, which is the golden prospector set for looks only.
The owner can start one with `::gildedvein`. All of it is in `vein/`.

## The Hollow Oak

A dead giant tree that is beaten with an axe and fire by one to three players. It takes level 60 Woodcutting and 50 Firemaking, an
axe and a tinderbox; what the pet keeps counts. The hollow trunk in the Ent Dungeon leads to a clearing that each group has to itself
(`Area.Oak.js`, a copy of the Enchanted Valley). One player goes in, and until they wake the oak with a first chop, friends click Join at
the trunk and type their name.

A fight has five parts and takes about five minutes: chop the bark, burn the roots, and so on until the last of the bark is gone. A bar
at the top says what to do. Where a dark circle with a gold rim shows, a branch falls 2.4 seconds later; it takes up to a fifth of
somebody's health. Each helper brings more bark and roots, and whoever goes takes their part along. A death costs nothing. Dying,
logging out or a restart puts somebody beside the trunk, and a teleport simply takes them away.

It pays experience for every piece, and when it is down logs, a seed, with 1 in 4 a nest and with 1 in 300 the Little oak, a pet: each
by their own work, for a quarter of a fair share or more. Somebody who had to go gets theirs when they come back. What has no room in
the pack goes to the bank, or waits. `Owed.Oak.js` says how nothing is lost or given twice. It is no boss kill and gives no souls,
seals or shards. All numbers are in `oak/server/Rules.Oak.js`.

The tree, its roots and their movements are RuneScape's own of 2010: `oak/tree.mjs` takes them from the archive while installing, paints
them black and cuts the gold cracks out of their faces. They aren't in here.

## The Ashen Outposts

Three burnt ruins in the Wilderness: by the ditch (level 6), a ruined temple (16) and beside the bandit camp (24, where the game lets
several fight at once). Each has two gold, mithril and adamantite rocks, two burnt yews, a pool with two shark spots, three ash
skeletons (levels 45, 63 and 87) and a chest. Mining, woodcutting and fishing are the game's own, but the ore, yew logs and sharks got
here come as bank notes, doubles too; an Ultimate Ironman gets notes like everyone. There is no runite: the Resource Area stays the
better place. Each chest is one for the whole world and full again ten minutes after somebody emptied it: 2,000 to 6,000 coins, sharks,
prayer potions or super restores, and 1 in 5 a rune shard. The teleports are under Wilderness.

`ashen/land.mjs` paints their ash and pools onto the map that is there while installing and stands the game's own ruins on it;
`ashen/server/Rules.Ashen.js` says where everything is. The yews are the game's dead yew, stood there by the server so that its option
reads Chop down.

## Ground: how all of our land is made

Everything we lay ourselves (home, the hidden cave, the sun court) goes through `ground/`, and so should anything new:

1. **Pick or add a ground** in `ground/grounds.mjs`. A new kind is one line: a name, its picture from
   `ground/pictures.mjs`, how many tiles the picture covers, and what HD takes it for. Its numbers, its files, the colour
   on the map, the game's drawing of it and HD all follow from that line.
2. **Paint tiles by name**: `tile.ground = "grass"`. No numbers, shapes or turns. `tile.firm` keeps a floor's straight
   edge, as in a building; `tile.cut` is a corner in the air.
3. **Call `smooth(at, wide, deep)`** (`ground/smooth.mjs`) when all is painted. It rounds off corners, turns steps into
   slanting lines, clears up stray tiles, and lays the later ground of the list over the earlier one.

The game itself only has pictures for floors that lie on others, one tile each. `ground/ground.ts` gives them to ground
of ours of every kind, as big as we like. Ground with `mixed` colours, like home's grass, is coloured without a picture, the way
the rest of the game's grass is. After a change to the list or a map, raise `VERSION` in
`dungeoneering/build.mjs`.

## Player stores

The exchange clerks, at home and everywhere else, open a wall of player stores, in the look the exchange had in 2010. Nothing is
for sale there but what players sell.

- A store has room for 32 things. Its owner clicks something in the pack, says how many and for how much, and it sells also
  while they're away. The coins wait in the store until they collect them.
- A search shows every price anybody asks for an item, cheapest first.
- Buyers pay from the pack first and then from the bank. An Ironman may look, but neither buy nor sell.

`stores/server/Rules.Stores.js` has the rules, `stores/art.py` draws the window, and all stores are kept in one file,
`server/data/saves/player-stores.json`. What the game's old exchange still owes somebody can be collected as before.

## Upgrading

The rune ring at home makes a weapon or a piece of armour stronger: 4% more on all its bonuses with every level, from I
to V, which goes behind its name: Abyssal whip (II). It takes what is as good as an abyssal whip or better: worn things that ask for level 70, raid drops and the best
rings and amulets. Everything keeps its special attack or set effect.

Dragon weapons and armour, Barrows and the dragon, infernal and crystal pickaxes, axes and harpoons stop at III and cost half as much: 10, 20 and then 30 tokens.
Barrows pieces that had IV or V before keep it. Dragon claws, the dragon warhammer, the dragon hunter lance and crossbow and the dragonfire shields go to V. A tool gets 5% faster with each
level and nothing else: it tries for an ore, a log or a fish that much more often, wielded or carried, with the same chance and XP (`Tools.Upgrade.js`). Rocks
and minigames that set their own pace for everybody, as the salt mine does, stay as slow as they are.

- The success rate is 90, 75, 60, 45 and then 30%. A wheel shows it, green as large as the chance: it turns for four
  seconds and stops where the chance fell, and a second click stops it at once. `windows/wheel.mjs` draws it and `upgrade/wheel.ts` turns it.
  It is settled the moment somebody clicks, so leaving halfway changes nothing. One that fails takes what it cost; the item stays as it was.
- It costs upgrade tokens, rune shards and supplies: runite bars for melee, magic logs for ranged, blood runes for magic,
  dragonstones for rings and amulets. The better the item and the higher the level, the more.
- The Dark mage gives 10 to 200 tokens for such an item, if players can trade it and it is worth at least 50,000 coins.
  He gives none for dragon gear that stops at III, as shops sell some of it, nor for tools.
- Bosses have the shards: one in every three kills, one every time from harder bosses, three from the hardest and from raids.
  A boss below Daemonheim has one in 25 kills, which goes straight to the bank.

`upgrade/server/Rules.Upgrade.js` has all the numbers and says which item is in which group. The level is kept on the item
itself, so it goes along to the bank or to another player. `Levels.Upgrade.js` moves it when the game makes something
anew, as charging or repairing can; what grows into something dearer keeps as much as its tokens would have paid for. Shops refuse
upgraded items, as they would pay for plain ones, and so do
player stores. A pet can't keep an upgraded tool, as it only remembers which one it was. The Dark mage makes an item plain again and gives back 75% of the tokens its level took, but no shards or supplies. `upgrade/Upgrade2010Plugin.ts` puts the level in the item's name.

An upgraded item stays with whoever upgraded it: it can't be traded or staked, nobody else ever sees it on the ground, and
somebody who takes it off a dead player gets it plain.

## Slayer contracts

One in three new tasks from a Slayer master comes with a contract (`contracts/`). The master offers it once the talk
is over: **Yes, I'll take it** or **No, just the task**. It asks for one thing: no prayer while fighting the task's
monsters, one fighting style only, or a finish within a number of minutes of play (at least 10, more for longer and
tougher tasks). Finishing it gives half again the task's Slayer points and 2 rune shards. Breaking it loses only the
bonus. Checking the task (gem, ring, helmet or a master) says how it stands.

- A task that is cancelled, skipped, blocked, stored or swapped ends its contract.
- After a skip with the Slayer gem, or a swap by Turael, there is no new contract until a task is finished. Tasks
  picked with the gem and tasks shared with a Slayer partner have none.
- Only your own attacks count for the style: burns, poison, thralls and familiars don't. A cannon counts as ranged.
- Nothing impossible is asked: bosses only get the time limit, Jad and Zuk get none.
Weapons from raids and bosses, those of group 3 and up, can be ascended at V (not chaotic ones or Arclight: `NO_BOSS`): 8% more on all bonuses, which makes 28%, and
the name becomes Ascended Zaryte Crossbow. It always works. It takes a core and what the try for V takes. A Melee, Ranged or Magic Core
comes from 1 in 50 raids and 1 in 150 kills of Nex, the Nightmare, Yama or Sol Heredit. The twisted bow, the scythe and Tumeken's shadow each have a core of their own instead, 1 in 100 from
their raid. Entry modes have none. In a team everybody has their own roll. It is for good: the Dark mage can't undo it, and an ascended weapon can't be reverted or dismantled. On the
item it is level 6, `ASCENDED` in `Rules.Upgrade.js`, so all that keeps, moves or blocks a level does the same for it.

An ascended weapon has room for two different perks, small bonuses that stay forever: accuracy +10, defence +15 (all five), prayer +3, and strength +6, ranged strength +4 or
magic damage +2% by its kind. Each takes a Perk Stone, 20 rune shards, 100 crimson charms and 20,000 dungeon tokens. The stone comes from 1 in 40 of the raids and 1 in 120 kills of the bosses
that have cores, on a roll of its own. `::perks`, the journal and the station's own button show them all; they only go on at the station, after two questions. Tumeken's shadow triples what its wearer's gear gives, but never its own perks: those count once (`SHADOW_EDITS` in `install.mjs`). `Perks.Upgrade.js` and `PerkWindow.Upgrade.js` do this.
On the item they are `upgrade2010:perks`, which goes wherever the level goes.

## Achievements and relics

379 achievements in eight groups give points, 13,495 in all, and points open a tree of relics (`::achievements` and
`::relics`). Players pick one relic in each of seven columns, at 250 points up to 10,000; the eighth, Soul Steal at 12,500,
comes by itself. A Royal seal swaps one relic for another of the same column. A prestige takes none of it away. The journal's
fourth tab, the orange star, shows the points, the picked relics and the four achievements somebody is closest to. In the base
game that tab is a guide to beginners who come from Tutorial Island, which is off here.
Its second page has the icons (below).

`relics/server/List.Relics.js` has the achievements, `Tree.Relics.js` the relics, `Watch.Relics.js` hears what players do,
`Progress.Relics.js` counts it and `Perks.Relics.js` has what the relics do. A few things are changed in the game's own files
(`relics/edits.mjs`), which ask with `Has.Relics.js`; our other folders tell what somebody did with the event
`relics2010:did`. `node relics/art.mjs` draws the badges. Pictures of our own go on numbers above 31,005, or from 30,000 to 30,199:
between those is the 2010 frame.

## The Completionist cape

King Roald gives the cape (`::cape` shows what is still missing) to a player with all three prestiges, all 379 achievements and a
relic in each column. It is free, comes in five colours that can be changed at any time from the cape itself, and a lost one is
replaced. It has the best numbers of every style's best cape and saves shots like Ava's assembler. Ironmen can't use a store, so
five achievements "with your own hands" stand in for the five of the store.

The Golden Spring is the quest that trims it. King Roald tells of three keepers who sealed a spring under his temple, and gives a
lantern that shows their ghosts and the way to them. Any order will do:

- The Keeper of Life, in the graveyard and swamp of Lumbridge, has to be caught three times (`Life`).
- The Keeper of Blood, in the graveyard near Canifis, has to be kept alive through one night in a private copy of the place (`Blood`).
- The Keeper of Light lies in a court under the ruins of Uzer: mirrors lead the sun to his tomb, three times (`Light`, and `Mirrors`
  for the light itself).

Each gives a rune and teaches the words that wake it. With all three the stone lid opens. At the pedestals in the cave the player picks
the right words out of four; a wrong choice costs health. A dark figure mocks them, until the light of all three shows that it is the
player's own shadow, with their looks and their style of fighting; dying to it is safe. Then the spring takes 10,000 souls of one
Dominion weapon, and the cape is dipped. While the trimmed cape is worn, one more relic works.

All of it is in `completionist/server`: `Rules` has the numbers, the words and the steps, `Place` every place and number, `Folk` the
ghosts and how they talk, `Area` the private places, `Cave` and `Shadow` the cave and the fight, `Window` the king's window. `Film` makes
the short films (black bars, large words, a camera that moves; the client hides everything else while one runs, see
`frame/Frame2010Plugin.ts`), and `Scenes` has the five of this quest. `completionist/cave.mjs`, `court.mjs` and `runes.mjs` draw the cave,
the sun court and the runes, our own work. The shape of the cape is RuneScape's: `completionist/cape.mjs` fetches it from the archive while
installing, and it isn't in here.

## Seren, the Discord bot

`seren/post.mjs` puts an update in a Discord channel: a poster (`seren/poster.py`, a picture of the game with the update's name on it) and
the notes below it. It shows what it would send, and only sends with `send CHANNEL` behind it; a second picture after that goes below the poster. `node seren/post.mjs hello` gives the bot its
name and picture and lists the channels. The bot's key is never kept in here: it is a network secret for `discord.com`, or `DISCORD_TOKEN`.
`seren/server.mjs` makes the channels and roles: `link` gives the address that adds Seren to a server, `look` lists what a server has and what
is missing, and `make SERVER` adds only that. It never changes or deletes what is there. Seren herself is our own drawing (`seren/draw.py`), and so is the server's icon (`title/crest.py`).

## The website

The server brings its own website, at `http://localhost:8080` while the game runs (`WEBSITE_PORT` changes the number). Like the game
it only answers on its own computer, unless `WEBSOCKET_BIND_HOST` says otherwise. Skilling is the gold half and bossing the red one.

| Page | What it does |
|---|---|
| Home | One picture of Solgrim and Skarn. Under it the ground cracks open as you scroll, and behind it are the newest updates of both sides, gold and red. Then the best five of every game mode, and what players do right now |
| Leaderboard | Levels, one skill or achievements on the left; all bosses, one boss, raids or world bosses on the right. By game mode and XP speed |
| A player | Skills, relics, bosses, achievements and ranks, and two players side by side |
| Sign up | For now it says that early access goes through the Discord, and nobody can make an account. With `WEBSITE_ACCOUNTS=1` in `.env` it makes the account, with the game mode and XP speed. The character itself is made as it first logs in |
| News | The updates posted in the Discord (`seren/updates`) |
| Guides | A relic planner with a link to share, how many logs or fish to a level, and the upgrade wheel with its real chances |

Signing up takes an invite code. The server writes it in its window as it starts, and staff see it in the game with `::invite`
(`::invite new` makes another one, and the old one stops working). `::discord https://discord.gg/...` sets where the Discord button goes.
Staff are in no list. The lists read the saves every 15 seconds and never write them.

`website/server` is the server's part, `website/page` the pages and `website/make` puts both in the game's folder as it is installed.
An update with `"side": "world"` or `"side": "boss"` and a short `line` (`seren/updates`) also stands on its side of the home page, the newest six.
The picture shows bosses of RuneScape in colours of our own; only the finished picture is in here, never their shapes.
`website/make/preview.mjs` makes a copy to look at without the game, with made-up players.
The letters are Cinzel Decorative and Barlow, both free under the SIL Open Font License.

## Chat icons

Players earn icons for their name in the chat and choose one of them in the journal, under the orange star and then Icons, or
none. An Ironman's helmet and a staff member's crown always show, before it. There are four (`ICONS` in
`icons/server/List.Icons.js`), and the highest step somebody has is the one that shows:

| Icon | What it counts | Steps |
|---|---|---|
| Veteran: a pair of wings | All hours online, as the journal's Time Played | Silver at 1,000, gold at 2,500 |
| Prestige: a gem between black wings | Times prestiged | A wing on each side for each time. The gem is blue on Easy, red on Normal and gold on Hard |
| Boss Slayer: a horned skull with a ruby | Bosses killed, as the achievements count them | 5,000 |
| Achiever: a star in a wreath | Achievements done | All 379 |

Before somebody chooses, their prestige shows. The wings nobody has yet are sent as an outline (`Pictures.Icons.js`), and the rest are
pictures of our own (`icons/art`, drawn by `icons/draw.py`), which the game page itself makes smaller and keeps crisp (`icons/crisp.ts`); `icons/edits.mjs` teaches it that. Icons show in public chat, as the game's own do, and
not in channel or clan chat.

## World bosses

There are two (`worldboss/`). What they share is in `Fight.WorldBoss.js`, `Vault.WorldBoss.js` and `Loot.WorldBoss.js`, and
`WorldBoss.plugin.js` says what makes each different. Solgrim is a dragon of our own colours on an island of his own, the Fallen throne, under World bosses in the B
teleports. All players' boss kills together wake him: 25, and 10 more for each player online (35 with one player; computer
players don't count). The bar at the top shows his health, and the list beside it the five who did the most damage.

When he dies, a staircase opens under him for five minutes. It leads down to a vault with a casket like a dragon's jaws, which everybody who
did 500 damage can open once: 3 rune shards, 50 upgrade tokens, coins and supplies, and with 1 in 25 "Solgrim's casket", a chest to keep,
sell or open. That one holds a big pile of coins and supplies, and with 1 in 5 a piece of his gear. His pet comes by itself, with 1 in 500.
What nobody fetched goes to the bank; an Ultimate Ironman with no room gets the shards and tokens as soon as there is some. All
numbers of both bosses stand in `worldboss/server/Rules.WorldBoss.js`; `vault.mjs` builds the vault and paints both caskets.

The best three get the kill counted, and at 25 the title Sunbreaker: "Chris the Sunbreaker", behind the name in the chat and nowhere
else. Only the title has a colour, his own for each boss (`title` in the rules). It is switched off in the journal, under Icons, and whoever has two titles picks one there.

Skarn is a beast of bone and blood under the Wilderness, twice the size of the largest in the game. Only bosses killed in the Wilderness wake him: 10, and 5 more for each
player online. The mouth
of his cave then opens at one of twelve places there (`MOUTHS` in `Den.WorldBoss.js`), never the same one twice in a row, and everybody reads a hint such as "The ground
shakes near old graves". Every mouth leads to the same cave. Players can't attack each other in it, and outside they can; nobody can teleport out of it. He comes three
minutes later. He drags whoever is furthest away to him, breaks the floor open along cracks, marks one player whose blood bursts over
all who stand near, and below a quarter of his health he turns red and is faster and harder. The stairs under him lead to a chained crypt with a
skull casket, and all the rest goes as with Solgrim: his own chest to keep, five pieces of ranged armour, a bow that needs no arrows, and Little Skarn.
His title is the Untamed, in red.

`den.mjs` builds the cave and its mouth, `crypt.mjs` the crypt and both caskets, `skarn.mjs` his colours and the lights of his fight, and `items.mjs` the gear of both. The letters on the casket's window are Cinzel (SIL Open Font License).

Every player's name stands over their head in bold (`names/`), except in films.

## Raids

The three raids and the Gauntlet are in the base game; here they are played through and eased for
a small server. For the Chambers of Xeric nobody has to set up a chat-channel first: walking in
alone, or "Make party" at the board, does it (`raids/server/`). The Theatre of Blood's board works
at once, without its stranger's introduction. The pyramid over the Tombs of Amascut stands open without
its quest, and the Gauntlet lets anyone in without theirs, but no familiars; the Corrupted one still asks for one win first. `raids/edits.mjs` keeps the game
page from building the Olm's room over and over, which left the screen black for minutes afterwards.

## Build order

Each step ends with something to play.

1. **Get it running.** Done here; still to do on the PC it will be played on.
2. **The look.** 2010 frame over the old plain world with HD light: done here,
   still to be seen on the PC.
3. **Dungeoneering.** Every floor and theme, its monsters and bosses, keys, binding,
   tokens and rewards: done here.
4. **Home and teleports.** Done here.
5. **Summoning.** Charms, pouches, scrolls and 78 familiars: done here.
6. **Game modes, XP rates, login and loading screens.** Done here.
7. **Upgrading.** Done here.
8. **Raids.** All three raids played through here (the Tombs in Entry mode), and both Gauntlets. Not tried
   yet: the Tombs in Normal and Expert, and any raid with two players.

Summoning and Dungeoneering were never in Old School, so their monsters, items and
rooms are not in its game files. The installer fetches RuneScape's own from 2010.
