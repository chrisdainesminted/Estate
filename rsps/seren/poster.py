"""An update's poster: a picture of the game with the update's name on it.
python3 poster.py <picture> <title> <kind> <font.ttf> <out.png> [left,top,right,bottom] [picture of a window]   (needs Pillow; the font is Cinzel, SIL Open Font License)
The four numbers cut a piece out of the picture. With another picture behind them they cut that one instead: it stands whole
above the name, with the first one dimmed behind it.
SHADE=90 before the command darkens the bottom less than usual (235), for a picture that should show there too.
"""
import os
import sys
from PIL import Image, ImageDraw, ImageEnhance, ImageFilter, ImageFont

picture, title, kind, font, out = sys.argv[1:6]
W, H = 1280, 720
cut = [int(one) for one in sys.argv[6].split(",")] if len(sys.argv) > 6 else None
window = Image.open(sys.argv[7]).convert("RGB").crop(cut) if len(sys.argv) > 7 else None
game = Image.open(picture).convert("RGB")
if cut and not window: game = game.crop(cut)
grow = max(W / game.width, H / game.height)
game = game.resize((round(game.width * grow), round(game.height * grow)), Image.LANCZOS)
left, top = (game.width - W) // 2, (game.height - H) // 2
game = game.crop((left, top, left + W, top + H))
if window:
    game = ImageEnhance.Brightness(game.filter(ImageFilter.GaussianBlur(9))).enhance(.45)
    fits = min(1180 / window.width, 462 / window.height)
    window = window.resize((round(window.width * fits), round(window.height * fits)), Image.LANCZOS)
    left, top = (W - window.width) // 2, 24 + (462 - window.height) // 2
    game.paste((0, 0, 0), (left - 3, top - 3, left + window.width + 3, top + window.height + 3))
dark = Image.new("L", (1, H))
dark.putdata([round(int(os.environ.get("SHADE", 235)) * max(0, (y / H - .42) / .58) ** 1.3) for y in range(H)])
game.paste(Image.new("RGB", (W, H), (3, 10, 16)), (0, 0), dark.resize((W, H)))
if window: game.paste(window, (left, top))


def face(size, weight):
    one = ImageFont.truetype(font, size)
    try: one.set_variation_by_axes([weight])
    except OSError: pass
    return one


size = 118
while face(size, 800).getlength(title) > W - 120: size -= 4
big, small = face(size, 800), face(38, 600)
letters = Image.new("L", (W, H))
ImageDraw.Draw(letters).text((W / 2, H - 118), title, font=big, fill=255, anchor="ms")
game.paste((0, 0, 0), (0, 5), letters.filter(ImageFilter.GaussianBlur(9)))
game.paste((0, 0, 0), (0, 4), letters)
# Gold, light at the top and deep at the bottom.
gold, box = Image.new("RGB", (1, H)), letters.getbbox()
gold.putdata([tuple(round(a + (b - a) * min(1, max(0, (y - box[1]) / (box[3] - box[1])))) for a, b in zip((255, 240, 176), (214, 146, 40))) for y in range(H)])
game.paste(gold.resize((W, H)), (0, 0), letters)
draw = ImageDraw.Draw(game)
draw.text((W / 2, H - 52), kind, font=small, fill=(214, 250, 248), anchor="ms", stroke_width=2, stroke_fill=(0, 0, 0))
half = small.getlength(kind) / 2 + 26
for side in (-1, 1):
    a = W / 2 + side * half
    draw.line((a, H - 65, a + side * 170, H - 65), fill=(214, 146, 40), width=3)
    draw.polygon([(a - 8, H - 65), (a, H - 75), (a + 8, H - 65), (a, H - 55)], fill=(79, 240, 230))
game.save(out)
