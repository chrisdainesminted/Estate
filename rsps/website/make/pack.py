"""Packs the pictures of a film for the website: python pack.py <folder of pictures> <out.json> [quality] [folder of what comes just before]

A pack is { "frames": [...] }, each a WebP in base64. `page/frames.js` shows them.
"""
import base64
import io
import json
import sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from PIL import Image

folder, out = sys.argv[1:3]
quality = int(sys.argv[3]) if len(sys.argv) > 3 else 62
files = sorted(Path(folder).glob("*.jpg"))
before = sorted(Path(sys.argv[4]).glob("*.jpg"))[-6:] if len(sys.argv) > 4 else []


def webp(i):
    data = io.BytesIO()
    picture = Image.open(files[i]).convert("RGB")
    # The end melts into what comes before the start, so that the film can go round.
    late = i - len(files) + len(before)
    if late >= 0:
        picture = Image.blend(picture, Image.open(before[late]).convert("RGB"), (late + 1) / (len(before) + 1))
    picture.save(data, "WEBP", quality=quality, method=6)
    return base64.b64encode(data.getvalue()).decode()


with ThreadPoolExecutor(4) as pool:
    frames = list(pool.map(webp, range(len(files))))
Path(out).parent.mkdir(parents=True, exist_ok=True)
Path(out).write_text(json.dumps({"frames": frames}, separators=(",", ":")))
print(f"{out}: {len(frames)} pictures, {Path(out).stat().st_size / 1e6:.1f} MB")
