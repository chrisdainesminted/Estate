// Written by paint.py: which picture goes in the place of which.

/** One of our pictures: its name, and over how many tiles it goes. `world`: laid over the ground as one piece. */
export type Entry = { picture: string; tiles: number; world?: boolean };

/** `game`: by the game's own number of a picture. `prints`: by the print of one of HD's. */
export const game: Record<string, Entry> = {
  "2": {
    "picture": "wall-grey",
    "tiles": 1
  },
  "23": {
    "picture": "wall-brown",
    "tiles": 1
  },
  "120": {
    "picture": "wall-brown-flat",
    "tiles": 1
  },
  "35": {
    "picture": "wall-sand",
    "tiles": 1
  },
  "44": {
    "picture": "roof-brown",
    "tiles": 1
  },
  "3": {
    "picture": "bricks",
    "tiles": 1
  },
  "125": {
    "picture": "cave-blocks",
    "tiles": 1
  },
  "126": {
    "picture": "cave-blocks",
    "tiles": 1
  },
  "46": {
    "picture": "cobbles",
    "tiles": 1
  },
  "6": {
    "picture": "roof-red",
    "tiles": 1
  },
  "45": {
    "picture": "roof-slate",
    "tiles": 1
  },
  "50": {
    "picture": "roof-moss",
    "tiles": 1
  },
  "55": {
    "picture": "roof-dark",
    "tiles": 1
  },
  "27": {
    "picture": "roof-scales",
    "tiles": 1
  },
  "22": {
    "picture": "planks-red",
    "tiles": 1
  },
  "51": {
    "picture": "planks-floor",
    "tiles": 1
  },
  "16": {
    "picture": "wood",
    "tiles": 1
  },
  "60": {
    "picture": "leaves-green",
    "tiles": 1
  },
  "8": {
    "picture": "leaves-green-edge",
    "tiles": 1
  },
  "33": {
    "picture": "leaves-autumn-edge",
    "tiles": 1
  },
  "41": {
    "picture": "leaves-olive-edge",
    "tiles": 1
  },
  "123": {
    "picture": "leaves-moss-edge",
    "tiles": 1
  },
  "124": {
    "picture": "leaves-bright-edge",
    "tiles": 1
  },
  "128": {
    "picture": "leaves-teal",
    "tiles": 1
  },
  "127": {
    "picture": "leaves-teal-edge",
    "tiles": 1
  },
  "89": {
    "picture": "leaves-dead",
    "tiles": 1
  },
  "90": {
    "picture": "leaves-dead-edge",
    "tiles": 1
  },
  "212": {
    "picture": "leaves-yellow",
    "tiles": 1
  },
  "211": {
    "picture": "leaves-yellow-edge",
    "tiles": 1
  },
  "214": {
    "picture": "leaves-brown",
    "tiles": 1
  },
  "213": {
    "picture": "leaves-brown-edge",
    "tiles": 1
  },
  "300": {
    "picture": "grass-home",
    "tiles": 2,
    "world": true
  },
  "301": {
    "picture": "grass-home",
    "tiles": 2,
    "world": true
  },
  "302": {
    "picture": "grass-home",
    "tiles": 2,
    "world": true
  },
  "303": {
    "picture": "grass-home",
    "tiles": 2,
    "world": true
  },
  "304": {
    "picture": "grass-home",
    "tiles": 2,
    "world": true
  },
  "305": {
    "picture": "grass-home",
    "tiles": 2,
    "world": true
  },
  "306": {
    "picture": "grass-home",
    "tiles": 2,
    "world": true
  },
  "307": {
    "picture": "grass-home",
    "tiles": 2,
    "world": true
  },
  "308": {
    "picture": "grass-home",
    "tiles": 2,
    "world": true
  },
  "309": {
    "picture": "grass-home",
    "tiles": 2,
    "world": true
  },
  "310": {
    "picture": "grass-home",
    "tiles": 2,
    "world": true
  },
  "311": {
    "picture": "grass-home",
    "tiles": 2,
    "world": true
  },
  "312": {
    "picture": "grass-home",
    "tiles": 2,
    "world": true
  },
  "313": {
    "picture": "grass-home",
    "tiles": 2,
    "world": true
  },
  "314": {
    "picture": "grass-home",
    "tiles": 2,
    "world": true
  },
  "315": {
    "picture": "grass-home",
    "tiles": 2,
    "world": true
  }
};

export const prints: Record<string, Entry> = {
  "50715-48d40cf4": {
    "picture": "ground-1",
    "tiles": 2
  },
  "23539-2b6e47ee": {
    "picture": "ground-2",
    "tiles": 2
  },
  "33139-a3c47185": {
    "picture": "ground-3",
    "tiles": 2
  },
  "26915-9160dfc0": {
    "picture": "ground-4",
    "tiles": 2
  },
  "32123-8cb05121": {
    "picture": "ground-5",
    "tiles": 2
  },
  "36387-bd68849e": {
    "picture": "ground-6",
    "tiles": 2
  },
  "14295-0ae31ad4": {
    "picture": "fine-1",
    "tiles": 1
  },
  "8595-2d09b0da": {
    "picture": "fine-2",
    "tiles": 1
  },
  "16671-cf3050f5": {
    "picture": "fine-3",
    "tiles": 1
  },
  "19431-a5f1526e": {
    "picture": "fine-4",
    "tiles": 1
  },
  "18315-a7c2b4c3": {
    "picture": "fine-5",
    "tiles": 1
  },
  "24435-77410013": {
    "picture": "fine-6",
    "tiles": 1
  },
  "37759-3b043378": {
    "picture": "fine-7",
    "tiles": 1
  },
  "26607-1e44a84d": {
    "picture": "fine-8",
    "tiles": 1
  },
  "29143-e3288d89": {
    "picture": "fine-9",
    "tiles": 1
  },
  "33959-965be529": {
    "picture": "fine-10",
    "tiles": 1
  },
  "17715-e354604f": {
    "picture": "fine-11",
    "tiles": 1
  },
  "37399-c214d46e": {
    "picture": "fine-12",
    "tiles": 1
  },
  "19983-3548bc78": {
    "picture": "fine-13",
    "tiles": 1
  },
  "40311-6658762f": {
    "picture": "fine-14",
    "tiles": 1
  },
  "12763-36d4eba8": {
    "picture": "fine-15",
    "tiles": 1
  },
  "36487-863844bc": {
    "picture": "fine-16",
    "tiles": 1
  },
  "22947-edc6dabc": {
    "picture": "fine-17",
    "tiles": 1
  },
  "27883-fba9ee3a": {
    "picture": "fine-18",
    "tiles": 1
  },
  "16615-c69ccf9a": {
    "picture": "fine-19",
    "tiles": 1
  },
  "34931-1b8c5da5": {
    "picture": "fine-20",
    "tiles": 1
  },
  "25755-5b78194d": {
    "picture": "fine-21",
    "tiles": 1
  },
  "47179-c9c01218": {
    "picture": "fine-22",
    "tiles": 1
  },
  "27755-881152d2": {
    "picture": "fine-23",
    "tiles": 1
  },
  "18315-40d70014": {
    "picture": "fine-24",
    "tiles": 1
  },
  "25927-287c40d8": {
    "picture": "fine-25",
    "tiles": 1
  },
  "21743-57d8ec54": {
    "picture": "fine-26",
    "tiles": 1
  }
};
