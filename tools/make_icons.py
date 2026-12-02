"""Draw the app icon (emerald square, gold eight-point star) as PNGs, with no dependencies."""
import math, os, struct, sys, zlib

GREEN, GOLD, INNER = (14, 107, 85), (226, 180, 75), (14, 107, 85)

def star_inside(x, y, r):
    # two squares rotated 45deg from each other = eight-point star (rub el hizb)
    a = max(abs(x), abs(y)) <= r
    rx, ry = (x + y) / math.sqrt(2), (y - x) / math.sqrt(2)
    return a or max(abs(rx), abs(ry)) <= r

def pixel(px, py, size):
    c = size / 2
    x, y = (px - c) / size, (py - c) / size
    if math.hypot(x, y) < 0.13: return INNER
    if star_inside(x, y, 0.25): return GOLD
    return GREEN

def png(size, path, ss=3):
    rows = []
    for py in range(size):
        row = bytearray([0])
        for px in range(size):
            acc = [0, 0, 0]
            for sy in range(ss):
                for sx in range(ss):
                    p = pixel(px + (sx + .5) / ss, py + (sy + .5) / ss, size)
                    for i in range(3): acc[i] += p[i]
            row += bytes(v // (ss * ss) for v in acc)
        rows.append(bytes(row))
    raw = zlib.compress(b"".join(rows), 9)
    chunk = lambda t, d: struct.pack(">I", len(d)) + t + d + struct.pack(">I", zlib.crc32(t + d) & 0xffffffff)
    data = b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", size, size, 8, 2, 0, 0, 0)) + chunk(b"IDAT", raw) + chunk(b"IEND", b"")
    open(path, "wb").write(data)

out = sys.argv[1]
os.makedirs(out, exist_ok=True)
for size, name in ((192, "icon-192.png"), (512, "icon-512.png"), (180, "apple-touch-icon.png")):
    png(size, os.path.join(out, name))
