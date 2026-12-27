"""Cuts the picture on the welcome page from one of the loading screen's and puts the logo on it.

    pip install pillow && python rsps/title/banner.py
"""
from pathlib import Path

from PIL import Image, ImageEnhance

here = Path(__file__).parent
WIDTH, HEIGHT, TOP = 699, 191, 70
scene = Image.open(here / "art/islands.jpg").convert("RGBA")
high = round(scene.width * HEIGHT / WIDTH)
picture = scene.crop((0, TOP, scene.width, TOP + high)).resize((WIDTH, HEIGHT), Image.LANCZOS)
# Dusk, so that the logo stands out.
picture = ImageEnhance.Brightness(picture).enhance(0.55)
logo = Image.open(here / "art/logo.png").convert("RGBA")
logo = logo.resize((390, round(390 * logo.height / logo.width)), Image.LANCZOS)
picture.alpha_composite(logo, ((WIDTH - logo.width) // 2, (HEIGHT - logo.height) // 2 + 6))
(here / "sprites").mkdir(exist_ok=True)
picture.convert("RGB").save(here / "sprites/30106-welcome.png", optimize=True)
