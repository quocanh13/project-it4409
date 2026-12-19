#!/usr/bin/env python3
"""Makes the sheets of the grass patches (see build.grass_patches) from two terrain colour sheets: the same
tiles without the pale rim of the flat block, which is meant for a shore and shows as a white line on grass.

    python3 tools/mapgen/make_patch_sheets.py
"""
import os
import struct
import zlib

import game.tools.mapgen.common as common

SOURCES = {"tilemap_patch_teal": "tilemap_color5", "tilemap_patch_green": "tilemap_color2"}


def read_png(path):
    """(width, height, rows of RGBA bytes) of an 8-bit RGBA PNG."""
    with open(path, "rb") as f:
        data = f.read()
    at, compressed = 8, b""
    while at < len(data):
        length = struct.unpack(">I", data[at:at + 4])[0]
        kind, body = data[at + 4:at + 8], data[at + 8:at + 8 + length]
        at += 12 + length
        if kind == b"IHDR":
            width, height, depth, colour = struct.unpack(">IIBB", body[:10])
            assert (depth, colour, body[12]) == (8, 6, 0), "expected a plain 8-bit RGBA PNG"
        elif kind == b"IDAT":
            compressed += body
    raw, stride = zlib.decompress(compressed), width * 4
    rows, previous = [], bytearray(stride)
    for y in range(height):
        start = y * (stride + 1)
        method, line = raw[start], bytearray(raw[start + 1:start + 1 + stride])
        for x in range(stride):
            a = line[x - 4] if x >= 4 else 0
            b = previous[x]
            c = previous[x - 4] if x >= 4 else 0
            if method == 4:
                p = a + b - c
                pa, pb, pc = abs(p - a), abs(p - b), abs(p - c)
                predicted = a if pa <= pb and pa <= pc else b if pb <= pc else c
            else:
                predicted = (0, a, b, (a + b) // 2)[method]
            line[x] = (line[x] + predicted) & 255
        rows.append(line)
        previous = line
    return width, height, rows


def write_png(path, width, height, rows):
    def chunk(kind, body):
        return struct.pack(">I", len(body)) + kind + body + struct.pack(">I", zlib.crc32(kind + body))

    raw = b"".join(b"\0" + bytes(row) for row in rows)
    with open(path, "wb") as f:
        f.write(b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", width, height, 8, 6, 0, 0, 0))
                + chunk(b"IDAT", zlib.compress(raw, 9)) + chunk(b"IEND", b""))


def main():
    for target, source in SOURCES.items():
        width, height, rows = read_png(os.path.join(common.ASSETS_DIR, common.tileset_image(source)))
        removed = 0
        for row in rows:
            for x in range(0, width * 4, 4):
                r, g, b, a = row[x:x + 4]
                if a and g > 205 and b > 150:       # the pale rim; the grass itself is much darker
                    row[x:x + 4] = bytes(4)
                    removed += 1
        write_png(os.path.join(common.ASSETS_DIR, common.tileset_image(target)), width, height, rows)
        print(f"{target}: {removed} rim pixels removed")


if __name__ == "__main__":
    main()
