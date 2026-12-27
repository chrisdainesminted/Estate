"""Draws the player stores' window, its buttons and its signs, all our own, into `windows/sprites`.

    pip install pillow && python rsps/stores/art.py
"""
import random
from pathlib import Path

from PIL import Image, ImageDraw

OUT = Path(__file__).parent.parent / "windows/sprites"
FRAME, WALL, BOX = (76, 69, 53), (72, 61, 53), (60, 51, 42)
BLACK, LIGHT = (18, 14, 10), (119, 108, 94)
# The buttons' sizes: `LOOKS.exchange.plates` in Panels.Dungeoneering.js has the same.
PLATES = [(36, 23), (20, 18), (60, 18), (102, 18), (89, 20), (62, 23), (160, 32), (110, 28)]
random.seed(4)


def stone(width, height, colour):
    """Smooth stone with a little dust."""
    patches = Image.new("L", (width // 9 + 2, height // 9 + 2))
    patches.putdata([random.randint(0, 255) for _ in range(patches.width * patches.height)])
    patches = patches.resize((width, height), Image.BICUBIC).load()
    image = Image.new("RGB", (width, height))
    dots = image.load()
    for x in range(width):
        for y in range(height):
            light = (patches[x, y] - 128) // 45 + random.randint(-1, 1)
            dots[x, y] = tuple(max(0, min(255, part + light)) for part in colour)
    return image


def window(width, height):
    image = stone(width, height, FRAME)
    image.paste(stone(width - 14, height - 36, WALL), (7, 29))
    pen = ImageDraw.Draw(image)
    pen.rectangle((0, 0, width - 1, height - 1), outline=BLACK)
    pen.rectangle((1, 1, width - 2, height - 2), outline=(104, 97, 80))
    pen.rectangle((2, 2, width - 3, height - 3), outline=(88, 80, 63))
    pen.rectangle((6, 28, width - 7, height - 7), outline=(38, 32, 24))
    pen.line((6, height - 6, width - 7, height - 6), fill=(98, 90, 72))
    for x, y in ((0, 0), (width - 1, 0), (0, height - 1), (width - 1, height - 1)):
        right, down = (1 if x == 0 else -1), (1 if y == 0 else -1)
        for i in range(6):
            pen.line((x, y + down * i, x + right * (5 - i), y + down * i), fill=(150, 144, 130) if i else BLACK)
    return image


def plate(width, height):
    """Lies over a button's colour: round black edges, light from above, and the box's own colour in the corners."""
    image = Image.new("RGBA", (width, height))
    pen = ImageDraw.Draw(image)
    for y in range(1, height - 1):
        light = 1 - 2 * y / height
        pen.line((1, y, width - 2, y), fill=(255, 240, 210, round(26 * light)) if light > 0 else (0, 0, 0, round(-70 * light)))
    pen.line((3, 1, width - 4, 1), fill=(255, 240, 210, 90))
    pen.line((1, 3, 1, height - 4), fill=(255, 240, 210, 50))
    pen.line((3, 0, width - 4, 0), fill=(*BLACK, 255))
    pen.line((3, height - 1, width - 4, height - 1), fill=(*BLACK, 255))
    pen.line((0, 3, 0, height - 4), fill=(*BLACK, 255))
    pen.line((width - 1, 3, width - 1, height - 4), fill=(*BLACK, 255))
    for right in (False, True):
        for down in (False, True):
            def at(x, y, colour):
                image.putpixel((width - 1 - x if right else x, height - 1 - y if down else y), (*colour, 255))
            for x, y in ((0, 0), (1, 0), (2, 0), (0, 1), (0, 2)):
                at(x, y, BOX)
            for x, y in ((1, 1), (2, 1), (1, 2)):
                at(x, y, BLACK)
    return image


def big(size, draw):
    """Something drawn four times as large and made smaller, for smooth edges."""
    image = Image.new("RGBA", (size[0] * 4, size[1] * 4))
    draw(ImageDraw.Draw(image))
    return image.resize(size, Image.LANCZOS)


def arrow(pen):
    shape = [(4, 48), (52, 6), (52, 30), (112, 26), (112, 68), (52, 66), (52, 92)]
    pen.polygon([(x + 5, y + 5) for x, y in shape], fill=(20, 15, 10, 200))
    pen.polygon(shape, fill=(176, 170, 160, 255))
    pen.polygon([(4, 48), (52, 6), (52, 30), (112, 26), (112, 44), (30, 48)], fill=(226, 221, 211, 255))


def sign(plus):
    def draw(pen):
        pen.rectangle((0, 0, 55, 55), fill=(*BLACK, 255))
        pen.rectangle((4, 4, 51, 51), fill=(128, 118, 102, 255))
        pen.rectangle((4, 4, 51, 9), fill=(158, 148, 130, 255))
        pen.rectangle((12, 25, 43, 31), fill=(48, 41, 32, 255))
        if plus:
            pen.rectangle((25, 12, 31, 43), fill=(48, 41, 32, 255))
    return draw


def coins(pen):
    for x, y in ((14, 44), (40, 44), (27, 34), (27, 24)):
        pen.ellipse((x - 2, y - 2, x + 30, y + 16), fill=(60, 36, 8, 255))
        pen.ellipse((x, y, x + 28, y + 13), fill=(222, 164, 40, 255))
        pen.ellipse((x + 4, y + 2, x + 20, y + 8), fill=(250, 214, 104, 255))


def mark(up):
    colour, light = ((196, 58, 40), (236, 120, 90)) if up else ((86, 168, 44), (164, 224, 92))

    def draw(pen):
        points = [(28, 60), (6, 34), (20, 34), (20, 6), (36, 6), (36, 34), (50, 34)]
        shape = [(x, 66 - y) for x, y in points] if up else points
        pen.polygon([(x + 3, y + 3) for x, y in shape], fill=(20, 15, 10, 220))
        pen.polygon(shape, fill=(*colour, 255))
        pen.line([shape[2], shape[3]], fill=(*light, 255), width=5)
    return draw


PICTURES = {
    "30176-window-exchange": window(508, 330), "30177-exchange-back": big((30, 25), arrow), "30178-exchange-less": big((14, 14), sign(False)),
    "30179-exchange-more": big((14, 14), sign(True)), "30180-exchange-guide": big((20, 16), coins), "30181-exchange-buying": big((14, 17), mark(False)),
    "30182-exchange-selling": big((14, 17), mark(True)), **{f"{30183 + i}-exchange-button-{w}x{h}": plate(w, h) for i, (w, h) in enumerate(PLATES)},
}
for name, picture in PICTURES.items():
    picture.save(OUT / f"{name}.png", optimize=True)
