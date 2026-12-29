"""Puts the dragon and the golden name together: the logo of the login and loading screens, the website's and the icon.

    pip install pillow && python rsps/title/crest.py
"""
from pathlib import Path

from PIL import Image, ImageFilter

here = Path(__file__).parent
word = Image.open(here / "art/name.png").convert("RGBA")
dragon = Image.open(here / "art/dragon.png").convert("RGBA")
BLADES, NAME = (0, 30, word.width, 96), (0, 122, word.width, 262)


def at(size):
    return dragon.resize((size, size), Image.LANCZOS)


def put(picture, thing, x, y, shadow=0):
    if shadow:
        dark = Image.new("RGBA", picture.size)
        dark.paste((0, 0, 0, 150), (x, y + shadow // 2), thing.getchannel("A"))
        picture.alpha_composite(dark.filter(ImageFilter.GaussianBlur(shadow)))
    picture.alpha_composite(thing, (x, y))


# One above the other, with the blades to each side of its head.
logo = Image.new("RGBA", (word.width, 372))
logo.alpha_composite(word.crop(BLADES), (0, 88))
logo.alpha_composite(word.crop(NAME), (0, 230))
put(logo, at(236), (word.width - 236) // 2, 0, 5)
logo.save(here / "art/logo.png", optimize=True)

# Side by side, for the top of a page.
name = word.crop(NAME).resize((732, round(732 * 140 / 960)), Image.LANCZOS)
wide = Image.new("RGBA", (984, 248))
wide.alpha_composite(name, (252, (248 - name.height) // 2 + 4))
put(wide, at(264).crop((10, 8, 254, 256)), 0, 0)
wide.save(here / "art/logo-wide.png", optimize=True)

# Discord cuts a circle out of an icon: the horns stay inside it.
icon = Image.new("RGBA", (1024, 1024))
icon.alpha_composite(at(900), (62, 40))
icon.save(here.parent / "seren/server-icon.png", optimize=True)
