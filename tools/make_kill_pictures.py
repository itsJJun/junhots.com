"""Makes the real battleground pictures under the kill map (public/img/kill-maps/<map>.webp, <map>-s.webp for
phones and <map>-l.webp for zooming in).

    pip install numpy opencv-python-headless pillow
    python tools/make_kill_pictures.py <work folder> [sky-temple ...]

The battlegrounds seen from above come from nexuscompendium.com (the same place as public/img/maps), in the work folder
or downloaded into it. They are Blizzard's own maps. FIT says where a game position is in each picture: found by laying
the game's small map over the picture, then checked against forts, camps and real deaths.

It prints what PICTURES in public/kill-map.js holds (game units, y up). The art around the island is cleared, and every
map's ground ends up about as light, so the faces stand out the same on snow and in a cave. The four one-lane maps (ARAM)
have no such picture, so they keep their drawing.
"""

import json
import re
import sys
import urllib.request
from itertools import pairwise
from pathlib import Path

import cv2
import numpy as np
from PIL import Image, ImageFilter

PUBLIC = Path(__file__).resolve().parent.parent / "public"
SOURCE = "https://nexuscompendium.com/images/battlegrounds/{}/map-full.jpg"
NAMES = {"hanamura-temple": "hanamura"}
AROUND = 9  # game units shown around the drawing's own edges, on every side
SIDES = 16  # and up to so many more left and right, to have all of the towers there
SOFT = 6  # game units over which the picture's own edges fade
# The art behind this one is nearly as sharp as the island: more comes off its edge, and no small pieces stay
TRIM = {"hanamura-temple": (15, 30000)}
BIG = 18  # pixels per game unit in the picture for zooming in, when the source has them
# Pixels across and quality of each file: the computer's, the phone's, and the one for zooming in
WIDE = {"": (1800, 80), "-s": (960, 76), "-l": (0, 70)}
GROUND = 0.32  # how light the ground is, from 0 to 1, on every map
GREY = np.float32([0.114, 0.587, 0.299])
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


def island(im, trim, loose):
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
    cv2.drawContours(out, [s for s in shapes if cv2.contourArea(s) > loose], -1, 1, -1)
    out = cv2.erode(
        out, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (trim, trim))
    )  # the sharpness reaches past the edge
    out = cv2.GaussianBlur(out.astype(np.float32), (0, 0), 2)
    return cv2.resize(
        out, (im.shape[1], im.shape[0]), interpolation=cv2.INTER_LINEAR
    ).clip(0, 1)


def ramp(n, over):
    """From 0 at both ends of n pixels to 1, softly."""
    t = (np.minimum(np.arange(n) + 0.5, n - np.arange(n) - 0.5) / over).clip(0, 1)
    return (t * t * (3 - 2 * t)).astype(np.float32)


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
    """1 where heroes walk, 0 on the scenery around it, softly: the ground's shapes with their dents filled. Then how
    far away the arena is, in game units, and the ground itself (always shown, also where the floor is so smooth that
    it looks like the art behind the island)."""
    on, ground = np.zeros(size[::-1], np.uint8), np.zeros(size[::-1], np.uint8)
    marks = [b[2:] for b in d["buildings"]] + d["camps"] + d["objective"]
    for shape in d["outline"].split("M")[1:]:
        points = [
            (float(x) + d["x0"], d["y1"] - float(y))
            for x, y in re.findall(r"(-?[\d.]+) (-?[\d.]+)", shape)
        ]
        ys = [y for _, y in points]
        cv2.fillPoly(
            ground, [np.int32([((x - x0) * px, (y1 - y) * px) for x, y in points])], 1
        )
        points += [(x, y) for x, y in marks if min(ys) - 5 < y < max(ys) + 5]
        at = np.int32([((x - x0) * px, (y1 - y) * px) for x, y in points])
        cv2.fillConvexPoly(on, cv2.convexHull(at), 1)
    reach = cv2.distanceTransform(1 - on, cv2.DIST_L2, 5) / px
    return 1 - ((reach - 4) / 9).clip(0, 1), reach, soften(ground, px)


def soften(mask, px):
    return cv2.GaussianBlur(mask.astype(np.float32), (0, 0), 0.7 * px)


def make(slug, work):
    d = json.loads((PUBLIC / "data" / "kill-maps" / f"{slug}.json").read_text())
    x0, y0, x1, y1 = play = (
        d["x0"] - AROUND,
        d["y0"] - AROUND,
        d["x1"] + AROUND,
        d["y1"] + AROUND,
    )
    im = source(slug, work)
    full = im.shape[1]
    sx, sy, ox, oy = FIT[slug][0][:4]
    under = FIT[slug][1:]
    if not under:  # all there is, also past what fits the frame: a wide screen shows it
        mid, half = (x0 + x1) / 2, (y1 - y0) * 0.95  # as far as the widest screen can see
        x0 = min(x0, max(-ox / sx, mid - half))
        x1 = max(x1, min((im.shape[1] - ox) / sx, mid + half))
        y0, y1 = min(y0, (oy - im.shape[0]) / sy), max(y1, oy / sy)
    else:  # the surface's part of its picture; the mine lies to the right of it there
        x0, x1 = 0, 254
    x0, y0, x1, y1 = round(x0), round(y0), round(x1), round(y1)
    # never more pixels than the source has
    wide = round((x1 - x0) * min(BIG, sx))
    px = wide / (x1 - x0)
    im = np.dstack(
        [im.astype(np.float32), island(im, *TRIM.get(slug, (7, 2500))) * 255]
    )
    im[..., 3] *= np.minimum.outer(
        ramp(im.shape[0], SOFT * sy), ramp(im.shape[1], SOFT * sx)
    )
    pic = cut(im, FIT[slug][0], (x0, y0, x1, y1), px)
    walked, reach, ground = arena(d, x0, y1, px, pic.shape[1::-1])
    for piece in under:
        row = round((y1 - piece[4]) * px)
        pic[:row, :, 3] *= ramp(2 * row, SOFT * px)[row:, None]
        pic[row:] = cut(im, piece, (x0, y0, x1, y1), px)[row:]
        pic[row:, :, 3] *= (14 - reach[row:]).clip(0, 1)  # not what lies next to it
    land = np.maximum(pic[..., 3] / 255, ground).clip(0, 1)
    there = land * np.minimum.outer(ramp(len(land), 3 * px), ramp(land.shape[1], 3 * px))
    # always in view: where heroes go, and the towers left and right of it, nothing empty above or below
    wide = np.flatnonzero((land[round((y1 - play[3]) * px) :] > 0.5).mean(0) > 0.02) / px + x0
    high = y1 - np.flatnonzero((land > 0.5).mean(1) > 0.02) / px
    play = (
        round(max(play[0] - SIDES, min(play[0], wide[0] - 2))),
        round(max(play[1], min(d["y0"], high[-1] - 2))),
        round(min(play[2] + SIDES, max(play[2], wide[-1] + 2))),
        round(min(play[3], max(d["y1"], high[0] + 2))),
    )
    rgb = pic[..., :3].clip(0, 255) / 255
    grey = rgb @ GREY
    rows = [0, *(round((y1 - piece[4]) * px) for piece in under), len(rgb)]
    for top, end in pairwise(rows):
        level = np.percentile(grey[top:end][walked[top:end] > 0.9], 60)
        rgb[top:end] *= np.clip(GROUND / level, 0.55, 1.5 if top == 0 else 1.9)
    # one half in heaven, one in hell: the bright one comes down towards the other
    few = 8  # a soft light needs no more than every eighth pixel
    lit = cv2.resize(rgb @ GREY, None, fx=1 / few, fy=1 / few, interpolation=cv2.INTER_AREA)
    on = cv2.resize(walked, lit.shape[::-1], interpolation=cv2.INTER_AREA)
    near = cv2.GaussianBlur(lit * on, (0, 0), 14 * px / few) / (
        cv2.GaussianBlur(on, (0, 0), 14 * px / few) + 1e-3
    )
    near = cv2.resize(near, rgb.shape[1::-1], interpolation=cv2.INTER_LINEAR)
    rgb *= ((GROUND * 1.05) / near.clip(GROUND * 1.05))[..., None] ** 0.7
    rgb = np.where(rgb > 0.62, 0.62 + (rgb - 0.62) * 0.4, rgb)  # no glare behind a face
    grey = (rgb @ GREY)[..., None]
    rgb = grey + (rgb - grey) * 0.88
    rgb *= (0.74 + 0.26 * walked)[..., None]  # where nobody walks a little darker
    folder = PUBLIC / "img" / "kill-maps"
    folder.mkdir(parents=True, exist_ok=True)
    sizes = []
    h, w = rgb.shape[:2]
    flat = (np.dstack([rgb[..., ::-1], there]) * 255).round().clip(0, 255).astype(np.uint8)
    for end, (to, quality) in WIDE.items():
        out = Image.fromarray(flat, "RGBA")
        if to and to < w:
            out = out.resize((to, round(h * to / w)), Image.LANCZOS)
            see = out.getchannel("A")
            out = out.convert("RGB").filter(ImageFilter.UnsharpMask(0.7, 60, 1))
            out.putalpha(see)
        out.save(folder / f"{slug}{end}.webp", quality=quality, alpha_quality=70, method=6)
        sizes.append((folder / f"{slug}{end}.webp").stat().st_size // 1024)
    print(
        f'  "{slug}": [{list(play)}, {[x0, y0, x1, y1]}, {w}], // {sizes} KB, source {full}',
        flush=True,
    )


if __name__ == "__main__":
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    Path(sys.argv[1]).mkdir(parents=True, exist_ok=True)
    for slug in sys.argv[2:] or FIT:
        make(slug, Path(sys.argv[1]))
