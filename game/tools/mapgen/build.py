#!/usr/bin/env python3
"""Compile map source data into a Tiled JSON map plus a pathfinding logic file.

Usage (from the project root):
  python3 tools/mapgen/build.py [--data DIR] [--name NAME]

Defaults: DIR = tools/mapgen/data, NAME = highlands.
Outputs: public/assets/maps/NAME.json and public/assets/maps/NAME.logic.json
"""
import argparse
import json
import os
import random
import struct
import sys
import zlib

import game.tools.mapgen.common as common

T = common.TILE
PNG_MAGIC = b"\x89PNG\r\n\x1a\n"
TERRAIN_IMAGEWIDTH = 576
TERRAIN_IMAGEHEIGHT = 384
TERRAIN_FIRSTGID = 1

# object category -> object layer name (bottom to top order is handled in build())
CATEGORY_LAYER = {
    "water_decor": "water_decor",
    "resource": "resources",
    "decor": "decor",
    "cloud": "clouds",
}


class BuildError(Exception):
    pass


def png_size(path):
    """(width, height) from the PNG IHDR chunk."""
    try:
        with open(path, "rb") as f:
            head = f.read(24)
    except OSError as e:
        raise BuildError(f"cannot read image {path}: {e}")
    if len(head) < 24 or head[:8] != PNG_MAGIC:
        raise BuildError(f"not a PNG file: {path}")
    return struct.unpack(">II", head[16:24])


def check_cell(x, y, W, H, what):
    if not (isinstance(x, int) and isinstance(y, int)):
        raise BuildError(f"{what}: x and y must be integers (got {x!r}, {y!r})")
    if not (0 <= x < W and 0 <= y < H):
        raise BuildError(f"{what}: cell ({x},{y}) lies outside the {W}x{H} map")


def terrain_tile_properties():
    props = {}
    for i in common.UNWALKABLE_FRAMES:
        props.setdefault(i, []).append({"name": "walkable", "type": "bool", "value": False})
    for i in common.STAIR_FRAME_LIST:
        props.setdefault(i, []).append({"name": "stair", "type": "bool", "value": True})
    return [{"id": i, "properties": props[i]} for i in sorted(props)]


def build_tilesets(used_types, top_level, extra_sheets=()):
    """Returns (tilesets, level_gid, sheet_gid, gid_of).

    One embedded terrain tileset per distinct colour sheet in common.LEVEL_TILESET (level order),
    then one tileset per used object type. level_gid[L] is the firstgid of level L's sheet.
    Only levels 0..top_level get a sheet, so a map without summits does not load the summit colour.
    """
    levels = [level for level in sorted(common.LEVEL_TILESET) if level <= top_level]
    sheets = []
    for level in levels:
        name = common.LEVEL_TILESET[level]
        if name not in sheets:
            sheets.append(name)
    for name in extra_sheets:
        if name not in sheets:
            sheets.append(name)
    tilesets = []
    sheet_gid = {}
    next_gid = TERRAIN_FIRSTGID
    for name in sheets:
        tilesets.append({
            "firstgid": next_gid,
            "name": name,
            "image": "../" + common.tileset_image(name),
            "imagewidth": TERRAIN_IMAGEWIDTH,
            "imageheight": TERRAIN_IMAGEHEIGHT,
            "tilewidth": T,
            "tileheight": T,
            "tilecount": common.TILESET_TILECOUNT,
            "columns": common.TILESET_COLUMNS,
            "margin": 0,
            "spacing": 0,
            "tiles": terrain_tile_properties(),
        })
        sheet_gid[name] = next_gid
        next_gid += common.TILESET_TILECOUNT
    level_gid = {level: sheet_gid[common.LEVEL_TILESET[level]] for level in levels}
    gid_of = {}
    for name in sorted(used_types):
        t = common.OBJECT_TYPES[name]
        w, h = png_size(os.path.join(common.ASSETS_DIR, t["image"]))
        columns = w // t["fw"]
        rows = h // t["fh"]
        if columns < 1 or rows < 1:
            raise BuildError(f"type {name}: frame {t['fw']}x{t['fh']} does not fit image {w}x{h}")
        count = columns * rows
        tilesets.append({
            "firstgid": next_gid,
            "name": name,
            "image": "../" + t["image"],
            "imagewidth": w,
            "imageheight": h,
            "tilewidth": t["fw"],
            "tileheight": t["fh"],
            "tilecount": count,
            "columns": columns,
            "margin": 0,
            "spacing": 0,
        })
        gid_of[name] = next_gid
        next_gid += count
    return tilesets, level_gid, sheet_gid, gid_of


def ground_layer(grid, L, W, H, stairs, base_gid):
    """Tile data for L{L}_ground. L=0 is the flat block on every land/shallow cell (height >= 0).
    base_gid is the firstgid of the colour sheet used by this level."""
    mask = [[h >= L for h in row] for row in grid]
    data = [0] * (W * H)
    for y in range(H):
        for x in range(W):
            if grid[y][x] >= L:
                data[y * W + x] = base_gid + common.autotile_frame(mask, x, y, elevated=(L > 0))
    # The plateau runs on into its stair: no grass edge between the two.
    for s in stairs:
        if s["to"] != L:
            continue
        cells = common.stair_cells(s)
        (tx, ty), (px, py) = cells["top"], cells["upper"]
        mask[ty][tx] = True
        data[py * W + px] = base_gid + common.autotile_frame(mask, px, py, elevated=True)
        mask[ty][tx] = False
    for s in stairs:
        if s["to"] != L:
            continue
        top_frame, bottom_frame = common.STAIR_FRAMES[s["side"]]
        cells = common.stair_cells(s)
        (tx, ty), (bx, by) = cells["top"], cells["bottom"]
        data[ty * W + tx] = base_gid + top_frame
        data[by * W + bx] = base_gid + bottom_frame
    return data


def cliff_layer(grid, L, W, H, stairs, base_gid):
    """Tile data for L{L}_cliff. A cliff is drawn where the cell north is >= L and this cell is < L.
    A side of a cliff face is a rounded end only where nothing of level L goes on: next to another face,
    a plateau cell or a stair up to L the rock runs straight on, so no gap opens between them.
    The cell's own height picks the water or ground frame set."""
    def is_cliff(x, y):
        return common.height_at(grid, x, y - 1) >= L and common.height_at(grid, x, y) < L

    stair_cells = set()
    for s in stairs:
        if s["to"] == L:
            cells = common.stair_cells(s)
            stair_cells.update((cells["top"], cells["bottom"]))

    def goes_on(x, y):
        return common.height_at(grid, x, y) >= L or is_cliff(x, y) or (x, y) in stair_cells

    data = [0] * (W * H)
    for y in range(H):
        for x in range(W):
            if not is_cliff(x, y):
                continue
            left, right = goes_on(x - 1, y), goes_on(x + 1, y)
            pos = "mid" if left and right else "left" if right else "right" if left else "single"
            table = common.CLIFF_ON_WATER if grid[y][x] == common.WATER else common.CLIFF_ON_GROUND
            data[y * W + x] = base_gid + table[pos]
    return data


def shadow_cells(grid, L, W, H):
    """Cells that get a shadow of level L: one below every cell on the edge of the area of height >= L."""
    def on(x, y):
        return common.height_at(grid, x, y) >= L

    return [(x, y + 1) for y in range(H - 1) for x in range(W)
            if on(x, y) and not (on(x - 1, y) and on(x + 1, y) and on(x, y + 1)
                                 and on(x - 1, y + 1) and on(x + 1, y + 1))]


# Grass patches: share of the noise above which a cell gets one, the area around a base they keep clear
# (an ellipse: half width, half height and downward shift in cells), and the share of a clump that has to be
# within SHORE_REACH cells of water for the clump to be teal.
PATCH_THRESHOLD = 0.63
PATCH_FREE_BASE = (12, 13, 2)
SHORE_REACH = 3
SHORE_SHARE = 0.5


def grass_patches(grid, W, H, seed, shore_gid, inland_gid, spawns=()):
    """Tile data of L0_patch: clumps of other grass on the flat ground, picked by smooth noise. The bases stay
    plain grass, so that every player starts on the same ground."""
    rng = random.Random(seed)
    rx, ry, shift = PATCH_FREE_BASE

    def near_base(x, y):
        return any(((x - sp["x"]) / rx) ** 2 + ((y - sp["y"] - shift) / ry) ** 2 <= 1 for sp in spawns)

    def by_water(x, y):
        return any(common.height_at(grid, x + dx, y + dy) == common.WATER
                   for dx in range(-SHORE_REACH, SHORE_REACH + 1, SHORE_REACH)
                   for dy in range(-SHORE_REACH, SHORE_REACH + 1, SHORE_REACH))

    def noise(step):
        lattice = [[rng.random() for _ in range(W // step + 2)] for _ in range(H // step + 2)]

        def at(x, y):
            gx, gy, fx, fy = x // step, y // step, x % step / step, y % step / step
            top = lattice[gy][gx] * (1 - fx) + lattice[gy][gx + 1] * fx
            bottom = lattice[gy + 1][gx] * (1 - fx) + lattice[gy + 1][gx + 1] * fx
            return top * (1 - fy) + bottom * fy
        return at

    coarse, fine = noise(11), noise(4)
    wanted = [[grid[y][x] == 0 and coarse(x, y) * 0.7 + fine(x, y) * 0.3 > PATCH_THRESHOLD and not near_base(x, y)
               for x in range(W)] for y in range(H)]
    # Only cells that are part of a 2x2 block: no thin threads of grass.
    mask = [[False] * W for _ in range(H)]
    for y in range(H - 1):
        for x in range(W - 1):
            block = ((x, y), (x + 1, y), (x, y + 1), (x + 1, y + 1))
            if all(wanted[cy][cx] for cx, cy in block):
                for cx, cy in block:
                    mask[cy][cx] = True
    data = [0] * (W * H)
    seen = set()
    for y in range(H):
        for x in range(W):
            if not mask[y][x] or (x, y) in seen:
                continue
            clump, todo = [], [(x, y)]
            seen.add((x, y))
            while todo:
                cx, cy = todo.pop()
                clump.append((cx, cy))
                for n in ((cx + 1, cy), (cx - 1, cy), (cx, cy + 1), (cx, cy - 1)):
                    if 0 <= n[0] < W and 0 <= n[1] < H and mask[n[1]][n[0]] and n not in seen:
                        seen.add(n)
                        todo.append(n)
            # one colour for the whole clump: teal if most of it lies by the water
            shore = sum(by_water(cx, cy) for cx, cy in clump) >= SHORE_SHARE * len(clump)
            for cx, cy in clump:
                data[cy * W + cx] = (shore_gid if shore else inland_gid) + common.autotile_frame(mask, cx, cy, False)
    return data


def tile_layer(name, W, H, data, elevation):
    return {
        "name": name,
        "type": "tilelayer",
        "width": W,
        "height": H,
        "x": 0,
        "y": 0,
        "opacity": 1,
        "visible": True,
        "data": data,
        "properties": [{"name": "elevation", "type": "int", "value": elevation}],
    }


def object_layer(name, objects):
    return {
        "name": name,
        "type": "objectgroup",
        "draworder": "topdown",
        "x": 0,
        "y": 0,
        "opacity": 1,
        "visible": True,
        "objects": objects,
    }


def tile_object(o, grid, gid_of):
    t = common.OBJECT_TYPES[o["type"]]
    x, y = o["x"], o["y"]
    dx, dy = o.get("dx", 0), o.get("dy", 0)
    px = x * T + T // 2 - t["fw"] // 2 + t["ox"] + dx
    py = (y + 1) * T + t["oy"] + dy  # bottom edge of the sprite
    obj = {
        "name": o["type"],
        "type": o["type"],
        "gid": gid_of[o["type"]],
        "x": px,
        "y": py,
        "width": t["fw"],
        "height": t["fh"],
        "rotation": 0,
        "visible": True,
        "properties": [
            {"name": "elevation", "type": "int", "value": grid[y][x]},
            {"name": "cellX", "type": "int", "value": x},
            {"name": "cellY", "type": "int", "value": y},
        ],
    }
    return py, obj


def build(data_dir, name):
    grid = common.load_heightmap(data_dir)
    H = len(grid)
    W = len(grid[0])
    stairs = common.load_list(data_dir, "stairs.json")
    spawns = common.load_list(data_dir, "spawns.json")
    resources = common.load_list(data_dir, "resources.json")
    decor = common.load_list(data_dir, "decor.json")

    for s in stairs:
        err = common.stair_error(grid, s)
        if err:
            raise BuildError(f"stair {s}: {err}")
    for sp in spawns:
        check_cell(sp["x"], sp["y"], W, H, f"spawn player {sp.get('player')}")
    all_objects = resources + decor
    for o in all_objects:
        if o.get("type") not in common.OBJECT_TYPES:
            raise BuildError(f"unknown object type {o.get('type')!r}: {o}")
        check_cell(o["x"], o["y"], W, H, f"object {o['type']}")

    used_types = {o["type"] for o in all_objects} | {"shadow"}
    # Highest level on the map (at least 2, the layer set every map had before summits were added).
    top_level = max(2, max(max(row) for row in grid))
    tilesets, level_gid, sheet_gid, gid_of = build_tilesets(
        used_types, top_level, (common.SHORE_GRASS, common.INLAND_GRASS))

    # bucket tile objects by layer, each bucket sorted by py (lower objects draw on top)
    buckets = {layer: [] for layer in CATEGORY_LAYER.values()}
    for o in all_objects:
        category = common.OBJECT_TYPES[o["type"]]["category"]
        if category not in CATEGORY_LAYER:
            raise BuildError(f"object type {o['type']} has unknown category {category!r}")
        buckets[CATEGORY_LAYER[category]].append(tile_object(o, grid, gid_of))
    for entries in buckets.values():
        entries.sort(key=lambda e: e[0])
    objs = {k: [obj for _, obj in v] for k, v in buckets.items()}

    spawn_objs = []
    for sp in spawns:
        x, y, p = sp["x"], sp["y"], sp["player"]
        spawn_objs.append({
            "name": f"player{p}",
            "type": "spawn",
            "x": x * T,
            "y": y * T,
            "width": T,
            "height": T,
            "rotation": 0,
            "visible": True,
            "properties": [
                {"name": "player", "type": "int", "value": p},
                {"name": "elevation", "type": "int", "value": grid[y][x]},
            ],
        })

    stair_objs = []
    for s in stairs:
        stair_objs.append({
            "name": "stair",
            "type": "stair",
            "x": s["x"] * T,
            "y": s["y"] * T,
            "width": T,
            "height": 2 * T,
            "rotation": 0,
            "visible": True,
            "properties": [
                {"name": "from", "type": "int", "value": s["to"] - 1},
                {"name": "to", "type": "int", "value": s["to"]},
                {"name": "side", "type": "string", "value": s["side"]},
            ],
        })

    layers = [
        tile_layer("L0_ground", W, H, ground_layer(grid, 0, W, H, [], level_gid[0]), 0),
        object_layer("water_decor", objs["water_decor"]),
        tile_layer("L0_patch", W, H, grass_patches(grid, W, H, zlib.crc32(name.encode()),
                                                   sheet_gid[common.SHORE_GRASS],
                                                   sheet_gid[common.INLAND_GRASS], spawns), 0),
    ]
    for L in range(1, top_level + 1):
        shadows = [tile_object({"type": "shadow", "x": x, "y": y}, grid, gid_of)[1]
                   for x, y in shadow_cells(grid, L, W, H)]
        layers.append(object_layer(f"L{L}_shadow", shadows))
        layers.append(tile_layer(f"L{L}_cliff", W, H, cliff_layer(grid, L, W, H, stairs, level_gid[L]), L))
        layers.append(tile_layer(f"L{L}_ground", W, H, ground_layer(grid, L, W, H, stairs, level_gid[L]), L))
    layers += [
        object_layer("resources", objs["resources"]),
        object_layer("decor", objs["decor"]),
        object_layer("spawns", spawn_objs),
        object_layer("stairs", stair_objs),
        object_layer("clouds", objs["clouds"]),
    ]

    # unique ids: layers 1..n, objects 1..m in output order
    next_obj = 1
    for i, layer in enumerate(layers):
        layer["id"] = i + 1
        for obj in layer.get("objects", []):
            obj["id"] = next_obj
            next_obj += 1

    doc = {
        "type": "map",
        "version": "1.10",
        "tiledversion": "1.10.2",
        "orientation": "orthogonal",
        "renderorder": "right-down",
        "infinite": False,
        "width": W,
        "height": H,
        "tilewidth": T,
        "tileheight": T,
        "backgroundcolor": "#47aba9",
        "compressionlevel": -1,
        "nextlayerid": len(layers) + 1,
        "nextobjectid": next_obj,
        "layers": layers,
        "tilesets": tilesets,
    }

    walk = common.walkable_grid(grid, stairs)
    for o in all_objects:
        for cx, cy in common.footprint_cells(o):
            if 0 <= cx < W and 0 <= cy < H:
                walk[cy][cx] = False
    logic = {
        "width": W,
        "height": H,
        "tile": T,
        "heights": grid,
        "walkable": [[1 if c else 0 for c in row] for row in walk],
        "stairs": stairs,
        "spawns": spawns,
        "resources": resources,
    }

    os.makedirs(common.MAPS_DIR, exist_ok=True)
    map_path = os.path.join(common.MAPS_DIR, f"{name}.json")
    logic_path = os.path.join(common.MAPS_DIR, f"{name}.logic.json")
    with open(map_path, "w") as f:
        json.dump(doc, f, separators=(",", ":"))
    with open(logic_path, "w") as f:
        json.dump(logic, f, separators=(",", ":"))

    print(f"map size: {W}x{H} cells ({W * T}x{H * T} px)")
    print("tile layers (non-empty cells):")
    for layer in layers:
        if layer["type"] == "tilelayer":
            filled = sum(1 for g in layer["data"] if g)
            print(f"  {layer['name']:<14} {filled}")
    print("object layers (objects):")
    for layer in layers:
        if layer["type"] == "objectgroup":
            print(f"  {layer['name']:<14} {len(layer['objects'])}")
    print(f"tilesets: {len(tilesets)} (terrain sheets: {len(tilesets) - len(used_types)}, object types: {len(used_types)})")
    print(f"wrote {map_path}")
    print(f"wrote {logic_path}")


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--data", default=os.path.join(common.HERE, "data"),
                        help="source data dir (default: tools/mapgen/data)")
    parser.add_argument("--name", default="highlands", help="output base name (default: highlands)")
    args = parser.parse_args(argv)
    try:
        build(os.path.abspath(args.data), args.name)
    except BuildError as e:
        print(f"error: {e}", file=sys.stderr)
        return 1
    except KeyError as e:
        print(f"error: missing key {e} in source data", file=sys.stderr)
        return 1
    except (ValueError, OSError) as e:
        print(f"error: {e}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
