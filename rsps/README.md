# RSPS

A private server for playing on your own PC: the simple 317 look with sharper,
more detailed models, old school's newest gear and raids, and the Summoning and
Dungeoneering skills from the 2010 era. The look to aim for is Simplicity.

This folder holds only our own server code. RuneScape's models, maps, music and
client belong to Jagex: they stay on the PC that plays the game, and are never
added here, put online or sold.

## Done

- Twisted bow, scythe of vitur and Osmumten's fang: how each one hits.
  `src/combat/Weapon.java`, checked by `./test.sh` (needs Java 21).

## Build order

Each step ends with something to play.

1. **Log in and walk around.** An open 317 server and client running on the PC, with a home area.
2. **The look.** Longer view distance, smooth shading, resizable window, clean 317 interface.
3. **Fighting.** Gear, prayers, food, drops, bank. The three weapons above plugged in.
4. **First bosses.** A handful to get the boss system right, then the rest in batches.
5. **Summoning.** Pouches, familiars, special moves.
6. **The Gauntlet**, normal and corrupted. One player, one boss, so it comes before the raids.
7. **Raids.** Tombs of Amascut, Theatre of Blood, Chambers of Xeric, one at a time.
8. **Dungeoneering.** Random floors, keys, binding, its own bosses and rewards.

Raids and Dungeoneering are the biggest pieces by far. Each is close to a game of its own.
