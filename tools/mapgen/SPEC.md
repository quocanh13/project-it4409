# Map pipeline contract ("Highlands", 1v1 RTS map)

Everything lives in `tools/mapgen/`. `common.py` is the shared library: **import it, never edit it**.
Each role owns exactly the files listed for it and must not touch any other file.

Run scripts from the project root with `python3 tools/mapgen/<script>.py`. Python 3 standard library only
(only `render.py` may use Pillow).

## Source data (a "data dir", default `tools/mapgen/data/`, sample in `tools/mapgen/sample/`)

| File | Owner | Content |
|---|---|---|
| `heightmap.txt` | level designer | one text row per map row, chars `~` water, `0` flat ground, `1` plateau, `2` high plateau |
| `stairs.json` | level designer | list of `{"x","y","side","to"}` — see `common.stair_cells` |
| `spawns.json` | level designer | list of `{"player": 1\|2, "x", "y"}` |
| `resources.json` | resource designer | list of `{"type","x","y"}`, types with category `resource` |
| `decor.json` | decoration artist | list of `{"type","x","y"}` (+ optional `"dx","dy"` pixel nudge), other categories |

`x`,`y` are integer tile cells, origin top-left, y down. An object's `(x, y)` is its **base cell**
(where it stands). Object types and their rules are in `common.OBJECT_TYPES`.

## Terrain rules (already implemented in common.py)

- Level `L` ground is drawn on every cell with height `>= L`, autotiled with `common.autotile_frame`
  (flat block for L=0, elevated block for L>=1).
- **Cliff**: when the cell north of `(x, y)` is higher (and >= 1), a cliff face is drawn on `(x, y)`.
  That cell is NOT walkable (`common.is_cliff_cell`). So the row just south of every plateau is lost.
- **Stairs** are the only way to change level. A stair is 2 tiles tall and sits beside the bottom-left
  (`side: "left"`) or bottom-right (`side: "right"`) corner of a plateau. `common.stair_error` validates one.
  Movement through stairs: `common.neighbors`.
- Height rules: 4-neighbour cells may differ by at most 1 level, except water: water may touch 0 or 1, never 2.
- Every land feature and every water feature must be at least 2 cells thick in both axes
  (so autotiling never needs a 1-wide strip), except stairs.

## Compiled output

`public/assets/maps/highlands.json` — Tiled JSON map (orthogonal, 64px tiles, embedded tilesets, layer data as
plain arrays, no compression) that opens in Tiled and loads in Phaser. Layers bottom to top:

1. `L0_ground` (tile)
2. `water_decor` (object)
3. `L1_cliff`, `L1_ground` (tile; stair tiles for `to: 1` go in `L1_ground`)
4. `L2_cliff`, `L2_ground` (tile; stair tiles for `to: 2` go in `L2_ground`)
5. `resources` (object), `decor` (object) — tile objects sorted by y
6. `spawns` (object, points/rectangles), `stairs` (object, rectangles with properties `from`, `to`, `side`)
7. `clouds` (object)

`public/assets/maps/highlands.logic.json` — `{"width","height","tile":64,"heights":[[...]],"walkable":[[...]],
"stairs":[...],"spawns":[...],"resources":[...]}` for pathfinding.
