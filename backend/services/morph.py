# Shared CC0 MakeHuman topology and skin weights, documented in docs/ASSETS.md.
import json
import math
import struct
from pathlib import Path

from backend.models import Measurements, StyleContext


class Profile(StyleContext):
    measurements: Measurements


def avatar_glb(profile: Profile):
    data = (Path(__file__).parents[2] / "src/salon/form.bin").read_bytes()
    count, triangles = struct.unpack_from("<HH", data)
    male = profile.gender == "male"
    m = profile.measurements
    height = m.height or 180
    build = math.sqrt((m.weight or (75 if male else 65)) / (75 if male else 65))
    age = min(.055, max(-.025, (profile.age - 30) * .001))
    hip = 84 if male else 88
    anchors = [(24, height / 180), (36, (m.shoulders or (45 if male else 40)) / (45 if male else 40)),
               (50, (m.chest or (100 if male else 92) * build) / (100 if male else 92)),
               (64, (m.waist or (84 if male else 74) * (build + age)) / (84 if male else 74)),
               (hip, (m.hips or (100 if male else 98) * build) / (100 if male else 98)),
               (120, build + age), (200, build + age)]
    leg = min(height * .6, max(height * .34, m.leg or height * (180 - hip) / 180))
    base, delta = [], []
    for i in range(count):
        x, y, z = (v / 128 for v in struct.unpack_from("<hhh", data, 4 + 6 * (count * male + i)))
        arm = data[4 + count * 12 + 4 * i] / 255
        width = anchors[0][1]
        for (a, start), (b, end) in zip(anchors, anchors[1:]):
            if y <= b:
                width = start + (end - start) * max(0, (y - a) / (b - a))
                break
        width += arm * (anchors[1][1] - width)
        h = height - y * (height - leg) / hip if y < hip else (180 - y) * leg / (180 - hip)
        base.append((x / 100, (180 - y) / 100, z / 100))
        delta.append((x * (width - 1) / 100, (h - 180 + y) / 100, z * (width - 1) / 100))

    buf, views, accessors = bytearray(), [], []
    for vertices in (base, delta):
        views.append(dict(buffer=0, byteOffset=len(buf), byteLength=12 * count))
        accessors.append(dict(bufferView=len(views)-1, componentType=5126, type="VEC3", count=count,
                              min=list(map(min, zip(*vertices))), max=list(map(max, zip(*vertices)))))
        for vertex in vertices:
            buf.extend(struct.pack("<fff", *vertex))
    views.append(dict(buffer=0, byteOffset=len(buf), byteLength=triangles * 6))
    accessors.append(dict(bufferView=2, componentType=5123, type="SCALAR", count=triangles * 3))
    # Flipping the rig's downward Y axis reverses triangle winding.
    for a, b, c in struct.iter_unpack("<HHH", data[4 + count * 16:]):
        buf.extend(struct.pack("<HHH", a, c, b))
    doc = {"asset": {"version": "2.0"}, "scene": 0, "scenes": [{"nodes": [0]}], "nodes": [{"mesh": 0}],
           "meshes": [{"weights": [1], "extras": {"targetNames": ["Profile"]},
                       "primitives": [{"attributes": {"POSITION": 0}, "targets": [{"POSITION": 1}], "indices": 2}]}],
           "buffers": [{"byteLength": len(buf)}], "bufferViews": views, "accessors": accessors}
    header = json.dumps(doc).encode()
    header += b" " * (-len(header) % 4)
    return (struct.pack("<4sIIII", b"glTF", 2, 28 + len(header) + len(buf), len(header), 0x4E4F534A)
            + header + struct.pack("<I4s", len(buf), b"BIN\0") + buf)
