#!/usr/bin/env python3
"""Build data/geo/cities.json from GeoNames cities15000 (CC BY 4.0).
Usage: build_cities.py <dir with cities15000.txt, countryInfo.txt, admin1CodesASCII.txt, alternateNamesV2.zip> <out.json>
Output: {"countries": {"RU": "Россия"}, "cities": [[id, name, cc, region, lat, lon, tz, pop], ...]}
"""
import sys, io, json, zipfile, os, re
src, out = sys.argv[1], sys.argv[2]
cities = []
for line in open(os.path.join(src, "cities15000.txt"), encoding="utf-8"):
    f = line.rstrip("\n").split("\t")
    cities.append(dict(id=int(f[0]), ascii=f[2], lat=float(f[4]), lon=float(f[5]), cc=f[8], a1=f[10], tz=f[17], pop=int(f[14] or 0)))
countries = {}
for line in open(os.path.join(src, "countryInfo.txt"), encoding="utf-8"):
    if line.startswith("#") or not line.strip(): continue
    f = line.split("\t")
    countries[f[0]] = int(f[16]) if f[16] else 0
a1 = {}
for line in open(os.path.join(src, "admin1CodesASCII.txt"), encoding="utf-8"):
    f = line.rstrip("\n").split("\t")
    a1[f[0]] = int(f[3])
want = {c["id"] for c in cities} | set(countries.values()) | set(a1.values())
ru = {}
with zipfile.ZipFile(os.path.join(src, "alternateNamesV2.zip")) as z:
    with z.open("alternateNamesV2.txt") as fh:
        for raw in io.TextIOWrapper(fh, encoding="utf-8"):
            f = raw.split("\t")
            if len(f) < 8 or f[2] != "ru": continue
            gid = int(f[1])
            if gid not in want: continue
            if f[6] == "1" and f[7] != "1" and gid in ru and ru[gid][1]:
                pass
            if f[4] == "1" or f[5] == "1" or True:
                pref = f[4] == "1"
                old = ru.get(gid)
                if old is None or (pref and not old[1]):
                    ru[gid] = (f[3], pref)
def rn(gid): return ru.get(gid, (None,))[0]
cmap = {cc: (rn(g) or cc) for cc, g in countries.items()}
res = []
for c in sorted(cities, key=lambda c: -c["pop"]):
    name = rn(c["id"]) or c["ascii"]
    region = rn(a1.get(f'{c["cc"]}.{c["a1"]}', -1)) or ""
    if region == name: region = ""
    res.append([c["id"], name, c["cc"], region, round(c["lat"], 3), round(c["lon"], 3), c["tz"], c["pop"]])
json.dump({"countries": {k: v for k, v in cmap.items() if any(r[2] == k for r in res)}, "cities": res}, open(out, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
print(len(res), os.path.getsize(out))
