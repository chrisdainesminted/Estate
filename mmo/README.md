# Little Realm (working title)

A third-person 3D online RPG that runs in the browser. Right now it is one
character on an empty floor, while we get his movement right. It is separate from the Squarely
site in the parent folder: its own Worker, its own settings, nothing shared.

```bash
cd mmo
npm install
npm run dev          # http://localhost:8787, open it in two windows
npm test             # the game rules
npm run test:live    # two real browsers in one world (needs dev running, and Playwright)
npm run build:solo   # dist/: playable alone, no game server (serve it over http)
```

| File | What it does |
|---|---|
| `public/world.js` | How people speed up, turn and stop, in metres. Shared by server and browser. |
| `public/zone.js` | The rules of a zone: joining, moving, chat. No networking. |
| `src/server.js` | Connects players to a zone (a Cloudflare Durable Object). |
| `public/client.js` | Controls, camera, chat box, connection. |
| `public/moves.js` | The body's movement: blends the recordings, plants the feet, leans. |
| `public/person.js` | The character's body and clothes, built in code. |
| `public/head.json` | His head: face, eyes, brows and hair. Made by `tools/build_head.py`. |
| `public/place.js` | The floor and the light. |
| `public/motion.json` | Standing, walking, jogging and running. Made by `tools/build_motion.py`. |

The server decides everything that matters. Browsers send "I want to go left",
never "I am here", so cheating has to beat the server and not just the page.

## Where things come from

- Face: starts from the MakeHuman base head (CC0, public domain), reshaped and
  painted by us. The hair, brows and eyes are our own.
- Movement: recordings of real people from the Carnegie Mellon motion capture
  database (mocap.cs.cmu.edu), free to copy, change and share. The database was
  created with funding from NSF EIA-0196217. We use the copy DeepMind hosts for dm_control.
- The character is our own model. three.js is MIT.

The style takes after early RuneScape, but every model, name and picture must be
our own or free to use. Never add files taken from another game.

See [ROADMAP.md](ROADMAP.md) for what comes next.
