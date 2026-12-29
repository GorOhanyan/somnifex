#!/usr/bin/env python3
"""Apply data/tr/fix/out/*.jsonl to data/ru.jsonl: accept a fixed text only if it differs from the old one by links alone."""
import glob, json, os, re
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
D = os.path.join(ROOT, "data")
strip = lambda t: re.sub(r"\[([^\]]*)\]\([a-z0-9-]+\)", r"\1", t)
rows = [json.loads(l) for l in open(os.path.join(D, "ru.jsonl"), encoding="utf8")]
by = {r["slug"]: r for r in rows}
ok = rejected = 0
for f in sorted(glob.glob(os.path.join(ROOT, "work", "tr", "fix", "out", "*.jsonl"))):
    if os.path.basename(f).startswith("._"):
        continue
    for l in open(f, encoding="utf8"):
        if not l.strip():
            continue
        o = json.loads(l)
        r = by.get(o.get("slug"))
        if r and strip(o["text"]) == strip(r["text"]):
            r["text"] = o["text"]; ok += 1
        else:
            rejected += 1
with open(os.path.join(D, "ru.jsonl"), "w", encoding="utf8") as f:
    for r in rows:
        f.write(json.dumps(r, ensure_ascii=False) + "\n")
print(f"applied {ok}, rejected {rejected}")
