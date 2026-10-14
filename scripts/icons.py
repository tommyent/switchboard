"""Render the simple two-switch mark without image dependencies."""
from pathlib import Path
import struct
import zlib

def inside(x, y, left, top, width, height, radius):
    dx = max(left + radius - x, 0, x - (left + width - radius))
    dy = max(top + radius - y, 0, y - (top + height - radius))
    return dx * dx + dy * dy <= radius * radius

def pixel(x, y):
    if not inside(x, y, 0, 0, 128, 128, 32):
        return (0, 0, 0, 0)
    color = (37, 101, 68, 255)
    if inside(x, y, 28, 30, 72, 26, 13): color = (215, 239, 223, 255)
    if (x - 86) ** 2 + (y - 43) ** 2 <= 81: color = (37, 101, 68, 255)
    if inside(x, y, 28, 72, 72, 26, 13): color = (130, 183, 152, 255)
    if (x - 42) ** 2 + (y - 85) ** 2 <= 81: color = (29, 72, 49, 255)
    return color

def chunk(kind, data):
    return struct.pack('!I', len(data)) + kind + data + struct.pack('!I', zlib.crc32(kind + data))

root = Path(__file__).resolve().parent.parent / 'images'
for size in (16, 32, 48, 128):
    rows = bytearray()
    for y in range(size):
        rows.append(0)
        for x in range(size):
            samples = [pixel((x + (sx + .5) / 4) * 128 / size,
                             (y + (sy + .5) / 4) * 128 / size)
                       for sy in range(4) for sx in range(4)]
            rows.extend(round(sum(p[c] for p in samples) / 16) for c in range(4))
    png = b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('!2I5B', size, size, 8, 6, 0, 0, 0))
    png += chunk(b'IDAT', zlib.compress(rows)) + chunk(b'IEND', b'')
    (root / f'icon{size}.png').write_bytes(png)
    assert struct.unpack('!2I', png[16:24]) == (size, size)
