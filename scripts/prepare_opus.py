#!/usr/bin/env python3
"""Collect Sonnet translations that carry a doubt (or failed checks) into batches for Opus review: data/tr/opus/in/NN.jsonl."""
import glob, json, os, re
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
D = os.path.join(ROOT, "work", "tr")
src = {}
for f in sorted(glob.glob(os.path.join(D, "in", "*.jsonl"))):
    for l in open(f, encoding="utf8"):
        o = json.loads(l); src[o["slug"]] = o
items = []
seen = set()
for f in sorted(glob.glob(os.path.join(D, "out2", "*.jsonl"))):
    if os.path.basename(f).startswith("._"): continue
    for l in open(f, encoding="utf8"):
        if not l.strip(): continue
        o = json.loads(l); s = o["slug"]; seen.add(s)
        bad = re.search(r"[Ա-֏]", o.get("title", "") + o.get("text", "")) or not o.get("text")
        if (o.get("doubt") or "").strip() or bad:
            items.append({"slug": s, "hy_title": src[s]["title"], "hy_text": src[s]["text"],
                          "ru_title": o.get("title", ""), "ru_text": o.get("text", ""), "doubt": o.get("doubt") or "check failed"})
for s, o in src.items():  # entries Sonnet never produced
    if s not in seen:
        items.append({"slug": s, "hy_title": o["title"], "hy_text": o["text"], "ru_title": "", "ru_text": "", "doubt": "not translated"})
for f in glob.glob(os.path.join(D, "opus", "in", "*.jsonl")): os.remove(f)
B = 25
for i in range(0, len(items), B):
    with open(os.path.join(D, "opus", "in", f"{i//B:03d}.jsonl"), "w", encoding="utf8") as f:
        for it in items[i:i+B]: f.write(json.dumps(it, ensure_ascii=False) + "\n")
print(f"{len(items)} entries for Opus in {(len(items)+B-1)//B} batches")
