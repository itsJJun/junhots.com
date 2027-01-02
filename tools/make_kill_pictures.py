"""Makes the real battleground pictures under the kill map (public/img/kill-maps/<map>.webp and <map>-s.webp).

    pip install numpy opencv-python-headless pillow
    python tools/make_kill_pictures.py <work folder> [sky-temple ...]

The battlegrounds seen from above come from nexuscompendium.com (the same place as public/img/maps), in the work folder
or downloaded into it. They are Blizzard's own maps. FIT says where a game position is in each picture: found by laying
the game's small map over the picture, then checked against forts, camps and real deaths.

Each picture is cut to the edges printed at the end (game units, y up); PICTURES in public/kill-map.js holds them. The
art around the island is cleared, and everything is darker and greyer so the faces stand out. The four one-lane maps
(ARAM) have no such picture, so they keep their drawing.
"""

import json
import re
import sys
import urllib.request
from pathlib import Path

import cv2
import numpy as np
from PIL import Image

PUBLIC = Path(__file__).resolve().parent.parent / "public"
SOURCE = "https://nexuscompendium.com/images/battlegrounds/{}/map-full.jpg"
NAMES = {"hanamura-temple": "hanamura"}
AROUND = 9  # game units shown around the ground heroes walk on
WIDE = {"": 1280, "-s": 720}  # the phone's picture ends in -s
# Pieces of each picture: pixels per game unit across and down, then the pixel where x = 0 and y = 0 would be. A second
# piece (the mine) is for game positions under the y in its last number.
FIT = json.loads((Path(__file__).with_suffix(".json")).read_text())


def source(slug, work):
    path = work / f"{NAMES.get(slug, slug)}-map-full.jpg"
    if not path.exists():
        ask = urllib.request.Request(
            SOURCE.format(NAMES.get(slug, slug)), headers={"User-Agent": "Mozilla/5.0"}
        )
        path.write_bytes(urllib.request.urlopen(ask, timeout=60).read())
    return cv2.imread(str(path))


def island(im):
    """1 on the island, 0 on the blurred art behind it (the only part with nothing sharp in it)."""
    k = 1000 / im.shape[1]
    g = cv2.cvtColor(
        cv2.resize(im, None, fx=k, fy=k, interpolation=cv2.INTER_AREA),
        cv2.COLOR_BGR2GRAY,
    ).astype(np.float32)
    sharp = cv2.GaussianBlur(np.abs(g - cv2.GaussianBlur(g, (0, 0), 2)), (0, 0), 2.5)
    on = (sharp > 1.3).astype(np.uint8)
    on = cv2.morphologyEx(
        on, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (15, 15))
    )
    shapes, _ = cv2.findContours(on, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
    out = np.zeros_like(on)
    cv2.drawContours(out, [s for s in shapes if cv2.contourArea(s) > 2500], -1, 1, -1)
    out = cv2.erode(
        out, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (7, 7))
    )  # the sharpness reaches past the edge
    out = cv2.GaussianBlur(out.astype(np.float32), (0, 0), 2)
    return cv2.resize(
        out, (im.shape[1], im.shape[0]), interpolation=cv2.INTER_LINEAR
    ).clip(0, 1)


def cut(im, piece, edges, px):
    """The part of the picture between these game positions, px pixels per unit."""
    sx, sy, ox, oy = piece[:4]
    x0, y0, x1, y1 = edges
    size = (round((x1 - x0) * px), round((y1 - y0) * px))
    # picture pixel for each output pixel, averaged well: shrink first when the source is much bigger
    k = min(1, 1.5 * px / sx)
    if k < 1:
        im = cv2.resize(im, None, fx=k, fy=k, interpolation=cv2.INTER_AREA)
    m = np.float32(
        [
            [sx * k / px, 0, (x0 * sx + ox) * k],
            [0, sy * k / px, (-y1 * sy + oy) * k],
        ]
    )
    return cv2.warpAffine(
        im,
        m,
        size,
        flags=cv2.INTER_CUBIC | cv2.WARP_INVERSE_MAP,
        borderMode=cv2.BORDER_CONSTANT,
    )


def arena(d, x0, y1, px, size):
    """1 where heroes walk, 0 on the scenery around it, softly: the ground's shapes with their dents filled."""
    on = np.zeros(size[::-1], np.uint8)
    marks = [b[2:] for b in d["buildings"]] + d["camps"] + d["objective"]
    for shape in d["outline"].split("M")[1:]:
        points = [
            (float(x) + d["x0"], d["y1"] - float(y))
            for x, y in re.findall(r"(-?[\d.]+) (-?[\d.]+)", shape)
        ]
        ys = [y for _, y in points]
        points += [(x, y) for x, y in marks if min(ys) - 5 < y < max(ys) + 5]
        at = np.int32([((x - x0) * px, (y1 - y) * px) for x, y in points])
        cv2.fillConvexPoly(on, cv2.convexHull(at), 1)
    reach = cv2.distanceTransform(1 - on, cv2.DIST_L2, 5) / px
    return 1 - ((reach - 4) / 9).clip(0, 1), reach


def make(slug, work):
    d = json.loads((PUBLIC / "data" / "kill-maps" / f"{slug}.json").read_text())
    x0, y0, x1, y1 = (
        d["x0"] - AROUND,
        d["y0"] - AROUND,
        d["x1"] + AROUND,
        d["y1"] + AROUND,
    )
    im = source(slug, work)
    im = np.dstack([im.astype(np.float32), island(im) * 255])
    px = WIDE[""] / (x1 - x0)
    pic = cut(im, FIT[slug][0], (x0, y0, x1, y1), px)
    walked, reach = arena(d, x0, y1, px, pic.shape[1::-1])
    for piece in FIT[slug][1:]:
        row = round((y1 - piece[4]) * px)
        pic[row:] = cut(im, piece, (x0, y0, x1, y1), px)[row:]
        pic[row:, :, 3] *= (14 - reach[row:]).clip(0, 1)  # not what lies next to it
    rgb, a = pic[..., :3].clip(0, 255) / 255, pic[..., 3:].clip(0, 255) / 255
    grey = rgb @ np.float32([0.114, 0.587, 0.299])
    rgb = grey[..., None] + (rgb - grey[..., None]) * 0.62
    # bright snow comes down the most, dark ground hardly: every map ends up about as dark. The dark mine comes up.
    rows = [0, *(round((y1 - piece[4]) * px) for piece in FIT[slug][1:]), len(rgb)]
    for top, end in zip(rows, rows[1:], strict=False):
        level = np.percentile(grey[top:end][walked[top:end] > 0.9], 60)
        rgb[top:end] *= min(0.85 if top == 0 else 1.7, 0.235 / level)
    rgb = np.where(rgb > 0.37, 0.37 + (rgb - 0.37) * 0.35, rgb)
    rgb *= 0.5 + 0.5 * walked[..., None]
    # soft at the picture's own edges, where the island goes on
    h, w = a.shape[:2]
    fade = AROUND * 0.9 * px
    side = lambda n: np.minimum(np.arange(n) + 0.5, n - np.arange(n) - 0.5) / fade
    edge = np.minimum.outer(side(h).clip(0, 1), side(w).clip(0, 1))
    a = a[..., 0] * (edge * edge * (3 - 2 * edge))
    out = Image.fromarray(
        (np.dstack([rgb[..., ::-1], a]) * 255).round().clip(0, 255).astype(np.uint8),
        "RGBA",
    )
    folder = PUBLIC / "img" / "kill-maps"
    folder.mkdir(parents=True, exist_ok=True)
    sizes = []
    for end, wide in WIDE.items():
        small = (
            out if wide == w else out.resize((wide, round(h * wide / w)), Image.LANCZOS)
        )
        small.save(folder / f"{slug}{end}.webp", quality=62, alpha_quality=70, method=6)
        sizes.append((folder / f"{slug}{end}.webp").stat().st_size // 1024)
    print(f'  "{slug}": [{x0}, {y0}, {x1}, {y1}], // {sizes} KB', flush=True)


if __name__ == "__main__":
    for slug in sys.argv[2:] or FIT:
        make(slug, Path(sys.argv[1]))
