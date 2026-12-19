#!/usr/bin/env python3
"""Render a Tiled JSON map (orthogonal, embedded tilesets) to a PNG preview.

Usage (from the project root):
    <python with Pillow> tools/mapgen/render.py [--map PATH] [--out PATH] [--scale auto|FLOAT]
                         [--region X0,Y0,X1,Y1] [--grid] [--logic]

The image is composed directly at the output scale: every cell is tp x ph pixels (integers), tiles and
sprites are pre-scaled once (LANCZOS, alpha kept) and pasted on integer positions, so there are no seams
and no full-size intermediate. --scale auto picks the largest scale <= 1 whose longer side is <= 4096 px.
--region renders only the given inclusive cell rectangle; grid labels show absolute cell coordinates.
Layers are drawn in array order (invisible ones skipped), honouring Tiled's flip flags, layer opacity,
layer offsets and object draw order. Rectangle objects (spawns, stairs, ...) are outlines with a label.
"""
import argparse
import bisect
import json
import os
import sys

from PIL import Image, ImageDraw, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import game.tools.mapgen.common as common  # noqa: E402  read-only shared contract; only used for PROJECT_ROOT

FLIP_H = 0x80000000
FLIP_V = 0x40000000
FLIP_D = 0x20000000
GID_MASK = 0x0FFFFFFF
RESAMPLE = Image.Resampling.LANCZOS
MAX_SIDE = 4096

DEFAULT_BG = (0x47, 0xAB, 0xA9)
COLOR_SPAWN = (235, 40, 40, 255)
COLOR_STAIR = (255, 215, 0, 255)
COLOR_OTHER = (255, 255, 255, 255)
COLOR_BLOCKED = (255, 0, 0, 95)


def parse_color(s, default=DEFAULT_BG):
    """Tiled colours are '#RRGGBB' or '#AARRGGBB'; alpha is ignored (the canvas is opaque)."""
    if not s:
        return default
    h = s.lstrip("#")
    if len(h) == 8:
        h = h[2:]
    if len(h) != 6:
        raise ValueError(f"unsupported backgroundcolor {s!r}")
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))


def parse_scale(s):
    if s == "auto":
        return "auto"
    try:
        v = float(s)
    except ValueError:
        raise argparse.ArgumentTypeError("--scale must be 'auto' or a number")
    if v <= 0:
        raise argparse.ArgumentTypeError("--scale must be > 0")
    return v


def parse_region(s):
    parts = s.split(",")
    try:
        x0, y0, x1, y1 = (int(p) for p in parts)
    except ValueError:
        raise argparse.ArgumentTypeError("--region must be X0,Y0,X1,Y1 (integers)")
    if len(parts) != 4 or x0 > x1 or y0 > y1:
        raise argparse.ArgumentTypeError("--region must be X0,Y0,X1,Y1 with X0<=X1 and Y0<=Y1")
    return (x0, y0, x1, y1)


def load_font(size):
    try:
        return ImageFont.load_default(size=size)
    except TypeError:  # Pillow without FreeType/size support
        return ImageFont.load_default()


def props_of(obj):
    """Tiled properties as a dict (accepts the JSON list form)."""
    return {p.get("name"): p.get("value") for p in obj.get("properties", []) or []}


def paste_over(canvas, img, x, y, opacity=1.0, opaque=False):
    """Alpha-composite img onto canvas with its top-left at integer (x, y), clipping to the canvas."""
    if opacity < 1.0:
        img = img.copy()
        img.putalpha(img.getchannel("A").point(lambda v: int(round(v * opacity))))
        opaque = False
    cx0, cy0 = max(0, -x), max(0, -y)
    cx1 = min(img.width, canvas.width - x)
    cy1 = min(img.height, canvas.height - y)
    if cx1 <= cx0 or cy1 <= cy0:
        return
    if (cx0, cy0, cx1, cy1) != (0, 0, img.width, img.height):
        img = img.crop((cx0, cy0, cx1, cy1))
    dx, dy = x + cx0, y + cy0
    if opaque:
        canvas.paste(img, (dx, dy))
    else:
        region = canvas.crop((dx, dy, dx + img.width, dy + img.height))
        canvas.paste(Image.alpha_composite(region, img), (dx, dy))


class MapRenderer:
    def __init__(self, map_path, data, region, tp, ph):
        self.map_dir = os.path.dirname(os.path.abspath(map_path))
        if data.get("orientation") != "orthogonal":
            raise ValueError(f"unsupported orientation {data.get('orientation')!r}")
        self.w, self.h = data["width"], data["height"]
        self.tw, self.th = data["tilewidth"], data["tileheight"]
        self.tilesets = sorted(data.get("tilesets", []), key=lambda t: t["firstgid"])
        for ts in self.tilesets:
            if "source" in ts:
                raise ValueError("external tilesets (.tsx) are not supported; embed them in the map")
        self.firstgids = [t["firstgid"] for t in self.tilesets]
        self.rx0, self.ry0, self.rx1, self.ry1 = region
        self.tp, self.ph = tp, ph
        self.eff = tp / self.tw
        self.images = {}
        self.ts_cache = {}
        self.sprites = {}
        self.warned = set()
        self.font = load_font(14)
        self.label_font = load_font(16)

    def warn(self, msg):
        if msg not in self.warned:
            self.warned.add(msg)
            print(f"warning: {msg}", file=sys.stderr)

    def load_image(self, rel):
        path = os.path.normpath(os.path.join(self.map_dir, rel))
        if path not in self.images:
            self.images[path] = Image.open(path).convert("RGBA")
        return self.images[path]

    def tileset_for(self, gid):
        """(tileset, local id) for an unmasked gid, or None."""
        if gid in self.ts_cache:
            return self.ts_cache[gid]
        i = bisect.bisect_right(self.firstgids, gid) - 1
        res = None
        if i >= 0:
            ts = self.tilesets[i]
            res = (ts, gid - ts["firstgid"])
        else:
            self.warn(f"gid {gid} has no tileset")
        self.ts_cache[gid] = res
        return res

    def sprite(self, raw, W, H):
        """(RGBA image, opaque) of a gid with flip flags, pre-scaled to W x H, cached."""
        key = (raw, W, H)
        hit = self.sprites.get(key)
        if hit is not None:
            return hit
        info = self.tileset_for(raw & GID_MASK)
        ts, lid = info
        tw, th = ts["tilewidth"], ts["tileheight"]
        margin, spacing = ts.get("margin", 0), ts.get("spacing", 0)
        sheet = self.load_image(ts["image"])
        cols = ts.get("columns") or max(1, (sheet.width - 2 * margin + spacing) // (tw + spacing))
        sx = margin + (lid % cols) * (tw + spacing)
        sy = margin + (lid // cols) * (th + spacing)
        img = sheet.crop((sx, sy, sx + tw, sy + th))
        if img.size != (W, H):
            img = img.resize((W, H), RESAMPLE)
        # Tiled applies diagonal (transpose) first, then horizontal, then vertical flips.
        flags = raw & ~GID_MASK
        if flags & FLIP_D:
            img = img.transpose(Image.Transpose.TRANSPOSE)
        if flags & FLIP_H:
            img = img.transpose(Image.Transpose.FLIP_LEFT_RIGHT)
        if flags & FLIP_V:
            img = img.transpose(Image.Transpose.FLIP_TOP_BOTTOM)
        opaque = img.getchannel("A").getextrema()[0] == 255
        self.sprites[key] = (img, opaque)
        return img, opaque

    def to_canvas(self, px, py):
        """Map pixel position -> canvas pixel position (rounded)."""
        return (round((px - self.rx0 * self.tw) * self.eff),
                round((py - self.ry0 * self.th) * self.eff))

    def draw_tile_layer(self, canvas, layer, opacity):
        data = layer.get("data")
        if not isinstance(data, list):
            raise ValueError(f"tile layer {layer.get('name')!r}: only plain array data is supported")
        lw, lh = layer["width"], layer["height"]
        if len(data) != lw * lh:
            raise ValueError(f"tile layer {layer.get('name')!r}: data length {len(data)} != {lw}x{lh}")
        ox = round(layer.get("offsetx", 0) * self.eff)
        oy = round(layer.get("offsety", 0) * self.eff)
        for y in range(self.ry0, min(self.ry1, lh - 1) + 1):
            row = y * lw
            for x in range(self.rx0, min(self.rx1, lw - 1) + 1):
                raw = data[row + x]
                if not raw:
                    continue
                info = self.tileset_for(raw & GID_MASK)
                if info is None:
                    continue
                ts = info[0]
                W = max(1, round(ts["tilewidth"] * self.eff))
                H = max(1, round(ts["tileheight"] * self.eff))
                img, opaque = self.sprite(raw, W, H)
                # Cell-sized tiles fill the cell; taller tiles are bottom-aligned to the cell.
                dx = (x - self.rx0) * self.tp + ox
                dy = (y - self.ry0 + 1) * self.ph - H + oy
                paste_over(canvas, img, dx, dy, opacity, opaque)

    def draw_object_layer(self, canvas, layer, opacity):
        ox, oy = layer.get("offsetx", 0), layer.get("offsety", 0)
        objs = [o for o in layer.get("objects", []) if o.get("visible", True)]
        if layer.get("draworder", "topdown") == "topdown":
            objs.sort(key=lambda o: o.get("y", 0))  # stable: ties keep array order
        for o in objs:
            if "gid" in o:
                self.draw_tile_object(canvas, o, ox, oy, opacity)
            else:
                self.draw_marker(canvas, o, ox, oy)

    def draw_tile_object(self, canvas, o, ox, oy, opacity):
        info = self.tileset_for(o["gid"] & GID_MASK)
        if info is None:
            self.warn(f"tile object {o.get('name')!r} has an unknown gid {o['gid']}")
            return
        ts = info[0]
        if o.get("rotation", 0):
            self.warn("rotated tile objects are not supported (none in the current maps)")
        w = o.get("width") or ts["tilewidth"]
        h = o.get("height") or ts["tileheight"]
        W = max(1, round(w * self.eff))
        H = max(1, round(h * self.eff))
        # Tiled anchors tile objects at the bottom-left corner.
        bx, by = self.to_canvas(o["x"] + ox, o["y"] + oy)
        x0, y0 = bx, by - H
        if x0 >= canvas.width or y0 >= canvas.height or x0 + W <= 0 or y0 + H <= 0:
            return
        img, opaque = self.sprite(o["gid"], W, H)
        paste_over(canvas, img, x0, y0, opacity, opaque)

    def marker_style(self, o):
        props = props_of(o)
        kind = o.get("type", "")
        if kind == "spawn" or "player" in props:
            return COLOR_SPAWN
        if kind in ("stair", "stairs") or "side" in props:
            return COLOR_STAIR
        return COLOR_OTHER

    def draw_marker(self, canvas, o, ox, oy):
        x, y = self.to_canvas(o.get("x", 0) + ox, o.get("y", 0) + oy)
        w = round(o.get("width", 0) * self.eff)
        h = round(o.get("height", 0) * self.eff)
        color = self.marker_style(o)
        d = ImageDraw.Draw(canvas)
        label = o.get("name") or o.get("type") or ""
        props = props_of(o)
        if o.get("type") in ("stair", "stairs") and "from" in props and "to" in props:
            label = f"{label} {props['from']}>{props['to']} {props.get('side', '')}".rstrip()
        if o.get("width", 0) == 0 and o.get("height", 0) == 0:  # point object
            r = 8
            d.line([(x - r, y), (x + r, y)], fill=color, width=3)
            d.line([(x, y - r), (x, y + r)], fill=color, width=3)
            top = y - r
        else:
            d.rectangle([x, y, x + w - 1, y + h - 1], outline=color, width=3)
            top = y
        if label:
            d.text((x + 4, top + 4), label, fill=color, font=self.font,
                   stroke_width=2, stroke_fill=(0, 0, 0, 255))

    def draw_layers(self, canvas, layers, parent_opacity=1.0):
        for layer in layers:
            if not layer.get("visible", True):
                continue
            opacity = parent_opacity * layer.get("opacity", 1.0)
            kind = layer.get("type")
            if kind == "tilelayer":
                self.draw_tile_layer(canvas, layer, opacity)
            elif kind == "objectgroup":
                self.draw_object_layer(canvas, layer, opacity)
            elif kind == "group":
                self.draw_layers(canvas, layer.get("layers", []), opacity)
            else:
                self.warn(f"layer type {kind!r} ({layer.get('name')!r}) is not rendered")

    def draw_grid(self, canvas):
        W, H = canvas.size
        ov = Image.new("RGBA", canvas.size, (0, 0, 0, 0))
        d = ImageDraw.Draw(ov)
        dense = self.tp >= 8
        line_step = 1 if dense else 10
        label_step = 5 if dense else (10 if self.tp >= 4 else 25)
        for c in range(self.rx0, self.rx1 + 2):
            if c % line_step == 0:
                x = (c - self.rx0) * self.tp
                d.line([(x, 0), (x, H)], fill=(0, 0, 0, 110), width=1)
        for r in range(self.ry0, self.ry1 + 2):
            if r % line_step == 0:
                y = (r - self.ry0) * self.ph
                d.line([(0, y), (W, y)], fill=(0, 0, 0, 110), width=1)
        stroke = dict(stroke_width=3, stroke_fill=(0, 0, 0, 255))
        white = (255, 255, 255, 255)
        for c in range(self.rx0, self.rx1 + 1):
            if c % label_step == 0:
                d.text(((c - self.rx0) * self.tp + 4, 2), str(c), fill=white, font=self.label_font, **stroke)
        for r in range(self.ry0, self.ry1 + 1):
            if r % label_step == 0:
                d.text((4, (r - self.ry0) * self.ph + 2), str(r), fill=white, font=self.label_font, **stroke)
        canvas.alpha_composite(ov)

    def draw_logic(self, canvas, logic_path):
        with open(logic_path) as f:
            logic = json.load(f)
        walk, heights = logic["walkable"], logic["heights"]
        if len(walk) != self.h or len(walk[0]) != self.w:
            raise ValueError(f"{logic_path}: walkable grid does not match the map size")
        ov = Image.new("RGBA", canvas.size, (0, 0, 0, 0))
        d = ImageDraw.Draw(ov)
        blocked = 0
        for y in range(self.ry0, self.ry1 + 1):
            for x in range(self.rx0, self.rx1 + 1):
                if walk[y][x] == 0 and heights[y][x] >= 0:
                    blocked += 1
                    x0, y0 = (x - self.rx0) * self.tp, (y - self.ry0) * self.ph
                    d.rectangle([x0, y0, x0 + self.tp - 1, y0 + self.ph - 1], fill=COLOR_BLOCKED)
        canvas.alpha_composite(ov)
        print(f"logic overlay: {blocked} blocked land cells in region")


def main():
    default_map = os.path.join(common.PROJECT_ROOT, "public", "assets", "maps", "highlands.json")
    ap = argparse.ArgumentParser(description="Render a Tiled JSON map to a PNG preview.")
    ap.add_argument("--map", default=default_map, help="Tiled JSON map (default: highlands.json)")
    ap.add_argument("--out", default=None,
                    help="output PNG (default: tools/mapgen/out/<map name>[_rX0-Y0-X1-Y1].png)")
    ap.add_argument("--scale", type=parse_scale, default="auto",
                    help="'auto' (longer side <= 4096 px) or a number (default: auto)")
    ap.add_argument("--region", type=parse_region, default=None,
                    help="render only inclusive cell rectangle X0,Y0,X1,Y1")
    ap.add_argument("--grid", action="store_true", help="draw cell grid with absolute index labels")
    ap.add_argument("--logic", action="store_true", help="overlay blocked land from <map>.logic.json")
    args = ap.parse_args()

    map_path = os.path.abspath(args.map)
    if not os.path.isfile(map_path):
        print(f"error: map not found: {map_path}", file=sys.stderr)
        return 1
    with open(map_path) as f:
        data = json.load(f)
    mw, mh = data["width"], data["height"]
    tw, th = data["tilewidth"], data["tileheight"]

    name = os.path.splitext(os.path.basename(map_path))[0]
    if args.region:
        X0, Y0, X1, Y1 = args.region
        if X0 < 0 or Y0 < 0 or X1 >= mw or Y1 >= mh:
            print(f"warning: region clipped to map bounds 0,0,{mw - 1},{mh - 1}", file=sys.stderr)
        X0, Y0, X1, Y1 = max(0, X0), max(0, Y0), min(mw - 1, X1), min(mh - 1, Y1)
        if X0 > X1 or Y0 > Y1:
            print("error: region lies outside the map", file=sys.stderr)
            return 1
        region = (X0, Y0, X1, Y1)
        default_name = f"{name}_r{X0}-{Y0}-{X1}-{Y1}"
    else:
        region = (0, 0, mw - 1, mh - 1)
        default_name = name
    rw, rh = region[2] - region[0] + 1, region[3] - region[1] + 1

    if args.scale == "auto":
        tp = tw
        while tp > 1 and max(rw * tp, rh * max(1, round(th * tp / tw))) > MAX_SIDE:
            tp -= 1
    else:
        tp = max(1, round(tw * args.scale))
    ph = max(1, round(th * tp / tw))
    eff = tp / tw
    W, H = rw * tp, rh * ph
    print(f"effective scale {eff:.4f} (cell {tp}x{ph} px, region {rw}x{rh} cells, canvas {W}x{H} px)")

    out_path = os.path.abspath(args.out or os.path.join(HERE, "out", f"{default_name}.png"))

    r = MapRenderer(map_path, data, region, tp, ph)
    bg = parse_color(data.get("backgroundcolor")) + (255,)
    canvas = Image.new("RGBA", (W, H), bg)

    r.draw_layers(canvas, data.get("layers", []))

    if args.logic:
        logic_path = os.path.join(os.path.dirname(map_path), name + ".logic.json")
        if os.path.isfile(logic_path):
            r.draw_logic(canvas, logic_path)
        else:
            print(f"warning: no logic file at {logic_path}; --logic skipped", file=sys.stderr)
    if args.grid:
        r.draw_grid(canvas)

    os.makedirs(os.path.dirname(out_path), exist_ok=True)
    canvas.save(out_path)
    print(f"wrote {out_path}")
    print(f"size {canvas.width}x{canvas.height} px")
    return 0


if __name__ == "__main__":
    sys.exit(main())
