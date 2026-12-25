# Little Realm (working title)

A small online RPG that runs in the browser. It is separate from the Squarely
site in the parent folder: its own Worker, its own settings, nothing shared.

```bash
cd mmo
npm install
npm run dev          # http://localhost:8787, open it in two windows
npm test             # the game rules
npm run test:live    # two real browsers in one town (needs dev running, and Playwright)
npm run build:solo   # dist/index.html: one file, playable alone, no server
```

| File | What it does |
|---|---|
| `public/world.js` | The map, walls and movement. Shared by server and browser. |
| `public/zone.js` | The rules of a zone: joining, moving, chat. No networking. |
| `src/server.js` | Connects players to a zone (a Cloudflare Durable Object). |
| `public/client.js` | Controls, drawing, chat box. |
| `public/art.js` | All the pictures, drawn in code. |

The server decides everything that matters. Browsers send "I want to go left",
never "I am here", so cheating has to beat the server and not just the page.

See [ROADMAP.md](ROADMAP.md) for what comes next.
