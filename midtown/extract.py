"""Regenerate midtown/map.json with python3 midtown/extract.py [overpass.json]."""
import json
import math
import sys
import urllib.parse
import urllib.request
from pathlib import Path

# © OpenStreetMap contributors, ODbL 1.0. See README for sources and units.
query = """[out:json][timeout:40];(
way[building](33.758,-84.401,33.796,-84.379);
way["building:part"](33.758,-84.401,33.796,-84.379);
way[highway~"^(motorway|motorway_link|primary|secondary|tertiary|residential)$"](33.758,-84.401,33.796,-84.379);
);out geom;"""
if len(sys.argv) > 1:
    source = Path(sys.argv[1]).open()
else:
    params = urllib.parse.urlencode({"data": query})
    req = urllib.request.Request("https://overpass-api.de/api/interpreter?" + params,
                                 headers={"User-Agent": "HanabiMidtown/1.0 (local 3D visualization)"})
    source = urllib.request.urlopen(req, timeout=180)
with source:
    data = json.load(source)
if "remark" in data:
    raise RuntimeError(data["remark"])

# Keep distinct towers where an outline encloses multiple volumes.
parts = {886033995, 886033999, 1427404721, 1427404722, 1427404726, 791850320,
         791850321, 885777456, 536841834, 536892275, 1430110667, 1431517736,
         536787107, 192939493, 536728182, 536885263, 1344630055, 536895715,
         1344870475, 1344870476, 235009103, 235009104, 234935281, 1456370858}
# Podiums, landmarks with missing heights and anomalous tags. Metres, storeys.
overrides = {
    26795281: (21, 5), 886033995: (88, 21), 886033999: (60, 14),
    1001565075: (26, 6), 1427404721: (133.2, 31), 949064440: (96, 28),
    1292463852: (70, 20), 269843407: (90, 20), 1464967906: (23, 6),
    1427534504: (16, 4), 536895716: (16, 4), 234939892: (17, 4),
    42726641: (24, 3), 1300589921: (82, 23), 536885864: (20, 5),
    885660351: (200, 41), 269637575: (211, 40), 41390676: (265, 60),
}
roads = []
buildings = []
for e in data["elements"]:
    tags = e["tags"]
    way = e["id"]
    points = [(round((p["lon"] + 84.39) * 92600), round((p["lat"] - 33.78) * 110920))
              for p in e["geometry"]]
    if "highway" in tags:
        kind = tags["highway"]
        road = 3 if kind == "motorway" else 2 if kind in ("motorway_link", "primary", "secondary") else 1
        for (x,y),(u,v) in zip(points, points[1:]):
            if max(x,u) > -560 and min(x,u) < 650 and min(y,v) < 1250 and math.dist((x,y),(u,v)) > 3:
                roads.append([road, x, y, u, v])
        continue
    if ("building" not in tags and way not in parts) or points[0] != points[-1]:
        continue
    xs, ys = zip(*points)
    w, d = max(xs)-min(xs), max(ys)-min(ys)
    x, y = min(xs)+w/2, min(ys)+d/2
    if x < -570 or y > 1510 or math.degrees(math.atan2(y-175, x+730)) > 49:
        continue
    residential = tags.get("building") in ("apartments","residential","hotel","dormitory") or way in (791850320,791850321,536892275,885777456)
    pitch = 3.45 if residential else 4.1
    levels = tags.get("building:levels", "")
    floors = int(levels) if levels.isdigit() else 0
    height = tags.get("height", "").split(" ")[0].rstrip("m")
    height = float(height) if height.replace(".", "").isdigit() else (floors or (3 if w*d>850 else 2))*pitch
    height, floors = overrides.get(way, (height, floors or round(height / pitch)))
    if w*d < 230 or min(w,d)<7 or height < 5 or (height<17 and (x>450 or y < -1450)):
        continue
    # Remove redundant vertices, retaining the footprint's corners.
    ring = list(dict.fromkeys(points))
    for p in ring.copy():
        if len(ring) <= 3: break
        j = ring.index(p)
        (a,b),(c,f) = ring[j-1], ring[(j+1)%len(ring)]
        if abs((c-a)*(p[1]-b)-(f-b)*(p[0]-a)) < 1.8*math.hypot(c-a,f-b):
            ring.remove(p)
    if len(ring) >= 3:
        buildings.append([way, round(height,1), floors, int(residential), [k for pt in ring for k in pt]])

print(len(buildings), "footprints,", len(roads), "road segments")
with Path(__file__).with_name("map.json").open("w") as out:
    for name, items in [("buildings",buildings),("roads",roads)]:
        out.write(('{' if name == "buildings" else ',') + '"' + name + '":[\n')
        out.write(',\n'.join(json.dumps(row, separators=(',',':')) for row in items) + ']')
    out.write('}\n')
