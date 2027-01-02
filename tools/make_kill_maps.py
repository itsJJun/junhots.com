"""Draws the battlegrounds for the kill map (public/data/kill-maps/<map>.json) from replays.

    pip install numpy scipy scikit-image heroprotocol
    python tools/make_kill_maps.py "C:/.../Heroes of the Storm/Accounts" ["Sky Temple" ...]

The drawings are our own, not game art: where ten players click and where hurt units stood in a handful of games shows
the ground and the walls, where minions died shows the lanes, and the replay says where the buildings and camps are.
Every map is the same on both sides, so each game counts twice. Four games of a map are enough; up to 9 of the newest
are used. Run it again only for a new or changed map, then add its name to KILL_MAPS in public/games.js.

Each file: x0 y0 x1 y1 = the picture's edges in game units (y goes up), then outline, ground and lanes as SVG paths with
0,0 at the top left of the picture, and buildings [kind, team 1|2, x, y], camps [x, y], objective [x, y] and
labels [text, x, y] in game units.
"""

import io
import json
import re
import sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import numpy as np
from scipy.ndimage import binary_closing, binary_fill_holes, binary_opening, label
from scipy.ndimage import gaussian_filter as blur
from skimage.measure import approximate_polygon, find_contours
from skimage.morphology import disk

OUT = Path(__file__).resolve().parent.parent / "public" / "data" / "kill-maps"
S = 2  # grid cells per game unit
W = H = 256
CORES = (
    "KingsCore",
    "VanndarStormpike",
    "DrekThar",
)  # Alterac Pass has a general instead of a core
TOWNS = {
    "TownTownHallL2": "fort",
    "TownTownHallL3": "keep",
    **dict.fromkeys(CORES, "core"),
}
OBJECTIVES = {
    "LuxoriaTemple", "ScoringAltar", "RavenLordTribute", "DragonShireShrineMoon", "DragonShireShrineSun", "DiabloShrine",
    "ZergHiveControlBeacon", "ControlPointMinimapIconA", "ControlPointMinimapIconB", "ControlPointMinimapIconC",
    "SoulCage", "GhostShipBeacon",
}  # fmt: skip
# Forts and cores that stand a few steps from where the replay puts them: where they are in the picture from above
SEEN = {
    "Blackheart's Bay": {
        (95, 64): (93, 64),
        (158, 64): (160.5, 64),
    },
    "Dragon Shire": {
        (95, 89): (95, 88),
        (152, 89): (154, 88),
    },
    "Garden of Terror": {
        (91, 105): (93.5, 105.5),
    },
    "Hanamura Temple": {
        (46, 129): (43, 129.5),
        (93, 170): (93, 171),
        (94, 85): (94, 84),
        (162, 171): (162.5, 172),
        (163, 86): (163.5, 85),
        (210, 128): (211.5, 128),
    },
    "Tomb of the Spider Queen": {
        (93, 101): (95.5, 101.5),
    },
    "Sky Temple": {(93, 101): (95, 98)},
    "Towers of Doom": {
        (83, 135): (87, 137),
        (88, 47): (90, 45),
        (159, 47): (158, 45),
        (164, 135): (161, 137),
    },
}
MINE = (
    144,
    63.5,
    125,
)  # the middle of the mine under Haunted Mines, and the y it stays under
LABELS = {
    "Haunted Mines": [["The mine", 144, 114]]
}  # the mine lies under the map, so the game keeps it below


def read(path):
    """One replay's points: clicks (x, y, player), hurt units (x, y), minion deaths (x, y), units (x, y, name, owner, loop)."""
    import mpyq
    from heroprotocol.versions import latest

    protocol, archive = latest(), mpyq.MPQArchive(str(path))
    text = lambda v: v.decode("utf-8", "replace") if isinstance(v, bytes) else str(v)
    clicks, hurt, minions, units, names = [], [], [], [], {}
    for event in protocol.decode_replay_game_events(
        archive.read_file("replay.game.events")
    ):
        point = None
        if event["_event"].endswith("SCmdEvent"):
            point = event["m_data"].get("TargetPoint")
        elif event["_event"].endswith("SCmdUpdateTargetPointEvent"):
            point = event["m_target"]
        if point:
            clicks.append(
                (point["x"] / 4096, point["y"] / 4096, event["_userid"]["m_userId"])
            )
    for event in protocol.decode_replay_tracker_events(
        archive.read_file("replay.tracker.events")
    ):
        kind = event["_event"].split(".")[-1]
        if kind in ("SUnitBornEvent", "SUnitDiedEvent"):
            tag = (event["m_unitTagIndex"], event["m_unitTagRecycle"])
            if kind == "SUnitBornEvent":
                names[tag] = text(event["m_unitTypeName"])
                units.append(
                    (
                        event["m_x"],
                        event["m_y"],
                        names[tag],
                        event["m_controlPlayerId"],
                        event["_gameloop"],
                    )
                )
            elif names.get(tag, "").endswith("Minion"):
                minions.append((event["m_x"] + 0.25, event["m_y"] + 0.25))
        elif kind == "SUnitPositionsEvent":
            items = event["m_items"]
            rows = (
                items
                if isinstance(items[0], (list, tuple))
                else zip(*[iter(items)] * 3)
            )
            hurt += [(x + 0.25, y + 0.25) for _, x, y in rows]
    return np.array(clicks), np.array(hurt), np.array(minions), units


def grid(points):
    return np.histogram2d(
        points[:, 1], points[:, 0], bins=[H * S, W * S], range=[[0, H], [0, W]]
    )[0]


def symmetry(units, name):
    """The map's two sides: a mirror, or half a turn around the middle. Returns fold(grid), which adds the other side."""
    towns = {
        team: sorted(
            {
                (x, y, TOWNS[name])
                for x, y, name, owner, _ in units
                if owner == team and name in TOWNS
            }
        )
        for team in (11, 12)
    }
    core = {
        team: next((x, y) for x, y, kind in towns[team] if kind == "core")
        for team in towns
    }
    cx, cy = (core[11][0] + core[12][0]) / 2, (core[11][1] + core[12][1]) / 2

    def miss(turn):
        moved = [(2 * cx - x, 2 * cy - y if turn else y) for x, y, _ in towns[11]]
        return sum(
            min(abs(x - u) + abs(y - v) for u, v, _ in towns[12]) for x, y in moved
        )

    turn = miss(True) < miss(False)
    yy, xx = np.mgrid[0 : H * S, 0 : W * S]
    px = np.round(2 * cx * S - xx).astype(int)
    py = np.round(2 * cy * S - yy).astype(int) if turn else yy
    if name == "Haunted Mines":  # the map is a mirror, the mine under it half a turn
        mine = yy < MINE[2] * S
        px = np.where(mine, 2 * MINE[0] * S - xx, px).astype(int)
        py = np.where(mine, 2 * MINE[1] * S - yy, py).astype(int)
    ok = (px >= 0) & (px < W * S) & (py >= 0) & (py < H * S)

    def fold(cells):
        other = np.zeros_like(cells)
        other[ok] = cells[py[ok], px[ok]]
        return cells + other

    return fold


def big(mask, smallest):
    """Only the pieces of a mask with more cells than smallest(size of the biggest piece)."""
    pieces, _ = label(mask)
    size = np.bincount(pieces.ravel())
    size[0] = 0
    return size[pieces] > smallest(size.max())


def close(mask, radius):
    pad = radius + 20
    return binary_closing(np.pad(mask, pad), disk(radius))[pad:-pad, pad:-pad]


def path_of(mask, x0, y1, soft, detail, smallest=6):
    """A mask's edges as smooth closed SVG curves, in picture coordinates."""
    number = lambda v: f"{v:.1f}".rstrip("0").rstrip(".")
    out = []
    for edge in find_contours(np.pad(blur(mask.astype(float), soft), 1), 0.5):
        if len(edge) < 8:
            continue
        p = np.c_[(edge[:, 1] - 0.5) / S - x0, y1 - (edge[:, 0] - 0.5) / S]
        if (
            abs(np.dot(p[:-1, 0], p[1:, 1]) - np.dot(p[1:, 0], p[:-1, 1])) / 2
            < smallest
        ):
            continue
        q = approximate_polygon(p, detail)[:-1]
        if len(q) < 4:
            continue
        mid = (q + np.roll(q, -1, 0)) / 2
        out.append(f"M{number(mid[-1][0])} {number(mid[-1][1])}")
        out += [
            f"Q{number(a[0])} {number(a[1])} {number(b[0])} {number(b[1])}"
            for a, b in zip(q, mid, strict=True)
        ]
        out.append("Z")
    return "".join(out)


def draw(name, games):
    units = games[0][3]
    fold = symmetry(units, name)
    clicks, hurt, minions = (np.zeros((H * S, W * S)) for _ in range(3))
    for where, stood, died, _ in games:
        for player in np.unique(where[:, 2]):
            clicks += np.minimum(grid(where[where[:, 2] == player]), 2)
        hurt += grid(stood)
        minions += grid(died)
    clicks, hurt, minions = fold(clicks), fold(np.minimum(hurt, 3)), fold(minions)

    camps = {
        (x, y)
        for x, y, n, _, loop in units
        if n == "TownMercCampCaptureBeacon" and loop < 700
    }
    objective = {
        (x, y) for game in games for x, y, n, _, _ in game[3] if n in OBJECTIVES
    }

    # Ground: clicked about as often as what's around it. Walls are the holes in that.
    d = blur(clicks, S)
    usual = np.percentile(d[d > 0.02 * d.max()], 50)
    yy, xx = np.ogrid[: H * S, : W * S]
    spots = np.zeros_like(
        d, dtype=bool
    )  # camps and objectives: fewer clicks are enough, some are used once a game
    for x, y in camps | objective:
        spots |= (xx - x * S) ** 2 + (yy - y * S) ** 2 < (18 * S) ** 2
    spots = fold(spots.astype(float)) > 0
    rough = d > np.where(spots, 0.03, 0.16) * usual
    rough = binary_opening(rough, disk(3))
    rough = binary_fill_holes(big(rough, lambda top: 0.06 * top) | (rough & spots))
    around = blur(np.where(rough, d, 0), S * 8) / (
        blur(rough.astype(float), S * 8) + 1e-6
    )
    walk = binary_opening((d / (around + 1e-9) > 0.6) & rough, disk(3))
    walk = big(walk, lambda top: 0.05 * top) | (walk & spots)
    for x, y, unit, owner, _ in units:
        if owner in (11, 12) and unit in TOWNS:
            walk |= (xx - x * S) ** 2 + (yy - y * S) ** 2 < (5 * S) ** 2
    walk |= binary_opening(blur(hurt, S * 1.6) * (S * 1.6) ** 2 * 6.28 > 1.6, disk(4))
    # Every camp and objective can be walked to, also where the way there is hardly ever clicked
    main = np.argwhere(big(walk & ~spots, lambda top: top - 1))
    for x, y in camps | objective:
        gap = main - (y * S, x * S)
        room = 6 if walk[y * S, x * S] else 9
        for way in np.linspace(0, 1, 30):
            at = np.array((y * S, x * S)) + way * gap[np.argmin((gap**2).sum(1))]
            walk |= (xx - at[1]) ** 2 + (yy - at[0]) ** 2 < (
                (4 if way else room) * S
            ) ** 2
    walk = big(walk, lambda top: 0.05 * top)
    whole = binary_fill_holes(close(walk, 5))
    walls = big(binary_opening(whole & ~walk, disk(2)), lambda _: 7 * S * S)

    dead = blur(minions, S * 1.5)
    lane = (dead > 0.03 * np.percentile(dead[dead > 0.05 * dead.max()], 60)) & (
        dead / (blur(dead, S * 12) + 1e-9) > 0.9
    )
    if name == "Haunted Mines":
        lane[: MINE[2] * S] = False  # no lanes in the mine
    lane = binary_opening(big(close(lane, 11), lambda _: 200 * S * S) & whole, disk(3))

    cells = np.argwhere(whole)
    (y0, x0), (y1, x1) = np.floor(cells.min(0) / S - 3), np.ceil(cells.max(0) / S + 4)
    buildings = {
        (x, y): [TOWNS[n], owner - 10, x, y]
        for x, y, n, owner, _ in reversed(units)
        if n in TOWNS and owner in (11, 12)
    }
    return {
        "name": name,
        **dict(zip(("x0", "y0", "x1", "y1"), map(int, (x0, y0, x1, y1)), strict=True)),
        "outline": path_of(whole, x0, y1, 2.5, 0.25),
        "ground": path_of(whole & ~walls, x0, y1, 1.3, 0.3),
        "lanes": path_of(lane, x0, y1, 3, 0.2),
        "buildings": [
            buildings[at][:2] + list(SEEN.get(name, {}).get(at, at))
            for at in sorted(buildings)
        ],
        "camps": sorted(map(list, camps)),
        "objective": sorted(map(list, objective)),
        **({"labels": LABELS[name]} if name in LABELS else {}),
    }


def main():
    sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8")
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    wanted, by_map = set(sys.argv[2:]), {}
    for path in sorted(Path(sys.argv[1]).rglob("*.StormReplay"), reverse=True):
        # "2026-12-03 21.29.36 Sky Temple.StormReplay"
        named = re.match(r"\d{4}-\d\d-\d\d \d\d\.\d\d\.\d\d ([^()]+)$", path.stem)
        if named and (not wanted or named[1] in wanted):
            by_map.setdefault(named[1], []).append(path)
    OUT.mkdir(parents=True, exist_ok=True)
    with ProcessPoolExecutor() as pool:
        for name, paths in sorted(by_map.items()):
            games = list(pool.map(read, paths[:9]))
            slug = re.sub(r"[^a-z0-9]+", "-", name.lower().replace("'", ""))
            text = json.dumps(
                draw(name, games), ensure_ascii=False, separators=(",", ":")
            )
            (OUT / f"{slug}.json").write_text(
                text + "\n", encoding="utf-8", newline="\n"
            )
            print(f"{name}: {len(games)} games, {len(text) // 1024} KB")


if __name__ == "__main__":
    main()
