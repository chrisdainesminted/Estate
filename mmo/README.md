# Little Realm (working title)

A third-person 3D online RPG that runs in the browser, set in a painted
fantasy valley. It is separate from the Squarely
site in the parent folder: its own Worker, its own settings, nothing shared.

```bash
cd mmo
npm install
npm run dev          # http://localhost:8787, open it in two windows
npm test             # the game rules
npm run test:live    # two real browsers in one valley (needs dev running, and Playwright)
npm run build:solo   # dist/: playable alone, no game server (serve it over http)
```

| File | What it does |
|---|---|
| `public/world.js` | The land, what is solid, and movement, in metres. Shared by server and browser. |
| `public/zone.js` | The rules of a zone: joining, moving, chat. No networking. |
| `src/server.js` | Connects players to a zone (a Cloudflare Durable Object). |
| `public/client.js` | Controls, camera, chat box, connection. |
| `public/place.js` | Sky, light, ground, grass, trees, rocks. |
| `public/homestead.js` | The cottage, stall, lamps, oven, logs, fence and walls, built in code. |
| `public/castle.js` | The castle on the hill (a view for now). |
| `public/minimap.js` | The round map in the corner. |
| `public/people.js` | The people and how they stand, walk and run. |
| `public/gear.js` | Knight, ranger, fighter and mage: armour, robes, capes, weapons. |
| `tools/` | Makes the files in `public/assets/`. Only needed to change them. |

The server decides everything that matters. Browsers send "I want to go left",
never "I am here", so cheating has to beat the server and not just the page.

PCs get the full picture; phones get a lighter one. Add `?q=high` or `?q=low`
to the address to choose.

## Where the pictures come from

All CC0 (free to use, no credit required). three.js is MIT.

- Ground, rock, bark and wood scans and the sky, run through a paint filter: Poly Haven and ambientCG, from
  the npm package `aframe-enviropacks`. `tools/build_place.py`, `tools/build_rock.mjs`.
- People: MakeHuman data, from the npm package `ara3d-data`. `tools/build_people.py`.

The style takes after classic fantasy MMOs, but every model, name and picture must
be our own or free to use. Never add files taken from another game.

See [ROADMAP.md](ROADMAP.md) for what comes next.
