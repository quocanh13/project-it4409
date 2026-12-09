"""Shared contract for the map pipeline. READ-ONLY for agents: import it, do not edit it.

Coordinates: (x, y) are tile cells, x to the right, y downward, origin top-left.
Heights: -1 water, 0 flat ground, 1 plateau, 2 high plateau, 3 summit.
"""
import json
import os

TILE = 64
WATER = -1
MAX_LEVEL = 3
CHAR_TO_HEIGHT = {"~": -1, "0": 0, "1": 1, "2": 2, "3": 3}
# A map has 2 or 4 players, numbered 1..n. Spawns come in left-right mirror pairs.
PLAYER_COUNTS = (2, 4)
# Water may only touch ground of these heights (a cliff rising straight out of the sea is at most one level).
MAX_SHORE_LEVEL = 1
HEIGHT_TO_CHAR = {v: k for k, v in CHAR_TO_HEIGHT.items()}

HERE = os.path.dirname(os.path.abspath(__file__))
PROJECT_ROOT = os.path.dirname(os.path.dirname(HERE))
ASSETS_DIR = os.path.join(PROJECT_ROOT, "public", "assets")
MAPS_DIR = os.path.join(ASSETS_DIR, "maps")

# ---------------------------------------------------------------- tileset
# tilemap_color1.png is 576x384 = 9 columns x 6 rows of 64px tiles.
# frame index = row * 9 + col (0-based). Tiled gid = frame + firstgid.
TILESET_NAME = "tilemap_color1"
TILESET_IMAGE = "terrain/tileset/tilemap_color1.png"  # relative to ASSETS_DIR
TILESET_COLUMNS = 9
# Terrain colour per height level: every colour sheet has the same layout as tilemap_color1.
# Level L ground, the cliff under level L and the stairs leading up to level L use LEVEL_TILESET[L].
LEVEL_TILESET = {0: "tilemap_color1", 1: "tilemap_color3", 2: "tilemap_color2", 3: "tilemap_color4"}
# Patches of other grass on the flat ground, for contrast: teal near the water, a deeper green inland.
SHORE_GRASS = "tilemap_patch_teal"      # made by make_patch_sheets.py
INLAND_GRASS = "tilemap_patch_green"


def tileset_image(name):
    """Image path (relative to ASSETS_DIR) of a terrain colour sheet."""
    return f"terrain/tileset/{name}.png"

TILESET_TILECOUNT = 54

CLIFF_ON_GROUND = {"left": 41, "mid": 42, "right": 43, "single": 44}
CLIFF_ON_WATER = {"left": 50, "mid": 51, "right": 52, "single": 53}
STAIR_FRAMES = {"left": (36, 45), "right": (39, 48)}  # (top tile, bottom tile)
UNWALKABLE_FRAMES = [41, 42, 43, 44, 50, 51, 52, 53]
STAIR_FRAME_LIST = [36, 45, 39, 48]


def autotile_frame(mask, x, y, elevated):
    """Frame for cell (x, y) of a boolean mask (list of rows).

    elevated=False -> flat grass block (tileset columns 0..3), used for level 0.
    elevated=True  -> plateau grass block (tileset columns 5..8), used for level >= 1.
    """
    h, w = len(mask), len(mask[0])

    def on(cx, cy):
        return 0 <= cx < w and 0 <= cy < h and mask[cy][cx]

    left, right, up, down = on(x - 1, y), on(x + 1, y), on(x, y - 1), on(x, y + 1)
    if left and right:
        col = 1
    elif right:
        col = 0
    elif left:
        col = 2
    else:
        col = 3
    if up and down:
        row = 1
    elif down:
        row = 0
    elif up:
        row = 2
    else:
        row = 3
    return row * TILESET_COLUMNS + col + (5 if elevated else 0)


# ---------------------------------------------------------------- data loading
def load_heightmap(data_dir):
    """Returns list of rows, each a list of ints (-1..MAX_LEVEL). Raises ValueError if malformed."""
    path = os.path.join(data_dir, "heightmap.txt")
    with open(path) as f:
        lines = [ln.rstrip("\n") for ln in f if ln.strip()]
    if not lines:
        raise ValueError("heightmap.txt is empty")
    width = len(lines[0])
    grid = []
    for i, ln in enumerate(lines):
        if len(ln) != width:
            raise ValueError(f"row {i} has length {len(ln)}, expected {width}")
        try:
            grid.append([CHAR_TO_HEIGHT[c] for c in ln])
        except KeyError as e:
            raise ValueError(f"row {i}: invalid char {e}")
    return grid


def save_heightmap(data_dir, grid):
    os.makedirs(data_dir, exist_ok=True)
    with open(os.path.join(data_dir, "heightmap.txt"), "w") as f:
        for row in grid:
            f.write("".join(HEIGHT_TO_CHAR[v] for v in row) + "\n")


def load_list(data_dir, name):
    """Loads data_dir/name (a JSON list). Missing file -> []."""
    path = os.path.join(data_dir, name)
    if not os.path.exists(path):
        return []
    with open(path) as f:
        return json.load(f)


def save_list(data_dir, name, items):
    os.makedirs(data_dir, exist_ok=True)
    with open(os.path.join(data_dir, name), "w") as f:
        json.dump(items, f, indent=1)
        f.write("\n")


# ---------------------------------------------------------------- terrain logic
def height_at(grid, x, y):
    if 0 <= y < len(grid) and 0 <= x < len(grid[0]):
        return grid[y][x]
    return WATER


def is_cliff_cell(grid, x, y):
    """A cliff face is drawn on (x, y) when the cell directly north is higher (and is land >= 1)."""
    north = height_at(grid, x, y - 1)
    return north >= 1 and north > height_at(grid, x, y)


def stair_cells(stair):
    """Returns dict with the 3 cells of a stair: top, bottom (both lower level), upper (plateau cell).

    stair = {"x": int, "y": int, "side": "left"|"right", "to": level}
    (x, y) is the TOP stair tile. The bottom stair tile is (x, y+1).
    side "left": the stair sits LEFT of the plateau, plateau cell is (x+1, y).
    side "right": the stair sits RIGHT of the plateau, plateau cell is (x-1, y).
    """
    x, y = stair["x"], stair["y"]
    px = x + 1 if stair["side"] == "left" else x - 1
    return {"top": (x, y), "bottom": (x, y + 1), "upper": (px, y)}


def stair_error(grid, stair):
    """None if the stair is validly placed, else a string describing the problem."""
    if stair.get("side") not in ("left", "right"):
        return "side must be 'left' or 'right'"
    lvl = stair.get("to")
    if lvl not in range(1, MAX_LEVEL + 1):
        return f"'to' must be 1..{MAX_LEVEL}"
    c = stair_cells(stair)
    (tx, ty), (bx, by), (px, py) = c["top"], c["bottom"], c["upper"]
    if height_at(grid, tx, ty) != lvl - 1:
        return f"top stair cell {c['top']} must have height {lvl - 1}"
    if height_at(grid, bx, by) != lvl - 1:
        return f"bottom stair cell {c['bottom']} must have height {lvl - 1}"
    if height_at(grid, px, py) != lvl:
        return f"plateau cell {c['upper']} must have height {lvl}"
    if height_at(grid, px, py + 1) >= lvl:
        return f"plateau cell {c['upper']} must be on the SOUTH edge of the plateau"
    if is_cliff_cell(grid, tx, ty) or is_cliff_cell(grid, bx, by):
        return "stair cells overlap a cliff"
    return None


def walkable_grid(grid, stairs):
    """bool grid: True where a unit can stand. Water and cliff cells are not walkable.
    Stair cells are walkable."""
    h, w = len(grid), len(grid[0])
    out = [[grid[y][x] >= 0 and not is_cliff_cell(grid, x, y) for x in range(w)] for y in range(h)]
    for s in stairs:
        c = stair_cells(s)
        for (cx, cy) in (c["top"], c["bottom"]):
            if 0 <= cy < h and 0 <= cx < w:
                out[cy][cx] = True
    return out


def neighbors(grid, stairs, x, y):
    """Cells reachable in one step from (x, y) (4-directional). Movement rules:
    - between two walkable cells of the SAME height, except through a stair TOP cell;
    - a stair TOP cell connects ONLY to its stair bottom cell and to its plateau ('upper') cell.
    """
    walk = walkable_grid(grid, stairs)
    tops = {}
    for s in stairs:
        c = stair_cells(s)
        tops[c["top"]] = c
    result = []
    if (x, y) in tops:
        c = tops[(x, y)]
        return [c["bottom"], c["upper"]]
    for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
        nx, ny = x + dx, y + dy
        if not (0 <= ny < len(grid) and 0 <= nx < len(grid[0])) or not walk[ny][nx]:
            continue
        if (nx, ny) in tops:
            c = tops[(nx, ny)]
            if (x, y) in (c["bottom"], c["upper"]):
                result.append((nx, ny))
            continue
        if grid[ny][nx] == grid[y][x]:
            result.append((nx, ny))
    return result


# ---------------------------------------------------------------- object registry
# image: relative to ASSETS_DIR. fw/fh: size of ONE frame (sheets are horizontal strips; frame 0 is used).
# blocks: True if the base cell becomes unwalkable. foot: (w, h) cells blocked, anchored at the base cell
#         (base cell = bottom-centre cell of the footprint).
# on: where the base cell may be: "land" (height >= 0, walkable) or "water" (height == -1) or "any".
# The sprite is drawn with its bottom-centre at the bottom-centre of the base cell, shifted by (ox, oy) px.
def _t(image, fw, fh, blocks=False, foot=(1, 1), on="land", ox=0, oy=0, category="decor"):
    return {"image": image, "fw": fw, "fh": fh, "blocks": blocks, "foot": foot, "on": on,
            "ox": ox, "oy": oy, "category": category}


OBJECT_TYPES = {
    # resources
    "tree1": _t("terrain/resources/wood/trees/tree1.png", 192, 256, True, oy=18, category="resource"),
    "tree2": _t("terrain/resources/wood/trees/tree2.png", 192, 256, True, oy=18, category="resource"),
    "tree3": _t("terrain/resources/wood/trees/tree3.png", 192, 192, True, oy=20, category="resource"),
    "tree4": _t("terrain/resources/wood/trees/tree4.png", 192, 192, True, oy=20, category="resource"),
    "gold_stone1": _t("terrain/resources/gold/gold stones/gold_stone_1.png", 128, 128, True, oy=30, category="resource"),
    "gold_stone2": _t("terrain/resources/gold/gold stones/gold_stone_2.png", 128, 128, True, oy=30, category="resource"),
    "gold_stone3": _t("terrain/resources/gold/gold stones/gold_stone_3.png", 128, 128, True, oy=30, category="resource"),
    "gold_stone4": _t("terrain/resources/gold/gold stones/gold_stone_4.png", 128, 128, True, oy=30, category="resource"),
    "gold_stone5": _t("terrain/resources/gold/gold stones/gold_stone_5.png", 128, 128, True, oy=30, category="resource"),
    "gold_stone6": _t("terrain/resources/gold/gold stones/gold_stone_6.png", 128, 128, True, oy=30, category="resource"),
    "goldmine": _t("resources/gold mine/goldmine_inactive.png", 192, 128, True, foot=(3, 1), oy=10, category="resource"),
    "sheep": _t("terrain/resources/meat/sheep/sheep_idle.png", 128, 128, False, oy=35, category="resource"),
    # decorations
    "bush1": _t("terrain/decorations/bushes/bushe1.png", 128, 128, oy=35),
    "bush2": _t("terrain/decorations/bushes/bushe2.png", 128, 128, oy=35),
    "bush3": _t("terrain/decorations/bushes/bushe3.png", 128, 128, oy=35),
    "bush4": _t("terrain/decorations/bushes/bushe4.png", 128, 128, oy=35),
    "rock1": _t("terrain/decorations/rocks/rock1.png", 64, 64),
    "rock2": _t("terrain/decorations/rocks/rock2.png", 64, 64),
    "rock3": _t("terrain/decorations/rocks/rock3.png", 64, 64),
    "rock4": _t("terrain/decorations/rocks/rock4.png", 64, 64),
    "water_rock1": _t("terrain/decorations/rocks in the water/water_rocks_01.png", 64, 64, on="water", category="water_decor"),
    "water_rock2": _t("terrain/decorations/rocks in the water/water_rocks_02.png", 64, 64, on="water", category="water_decor"),
    "water_rock3": _t("terrain/decorations/rocks in the water/water_rocks_03.png", 64, 64, on="water", category="water_decor"),
    "water_rock4": _t("terrain/decorations/rocks in the water/water_rocks_04.png", 64, 64, on="water", category="water_decor"),
    "duck": _t("terrain/decorations/rubber duck/rubber_duck.png", 32, 32, on="water", oy=-16, category="water_decor"),
    # the soft shadow under the edges of a plateau, centred on the cell below the edge
    "shadow": _t("terrain/tileset/shadow.png", 192, 192, on="any", oy=64, category="shadow"),
    "cloud1": _t("terrain/decorations/clouds/clouds_01.png", 576, 256, on="any", category="cloud"),
    "cloud2": _t("terrain/decorations/clouds/clouds_02.png", 576, 256, on="any", category="cloud"),
    "cloud3": _t("terrain/decorations/clouds/clouds_03.png", 576, 256, on="any", category="cloud"),
    "cloud4": _t("terrain/decorations/clouds/clouds_04.png", 576, 256, on="any", category="cloud"),
}


def footprint_cells(obj):
    """Cells blocked by an object {"type", "x", "y"} (empty list if the type does not block)."""
    t = OBJECT_TYPES[obj["type"]]
    if not t["blocks"]:
        return []
    fw, fh = t["foot"]
    x0 = obj["x"] - (fw - 1) // 2
    return [(x0 + i, obj["y"] - j) for i in range(fw) for j in range(fh)]
