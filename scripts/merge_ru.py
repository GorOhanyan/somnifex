#!/usr/bin/env python3
"""Merge data/tr/out/*.jsonl into data/ru.jsonl and report problems (missing slugs, leftover Armenian, broken links)."""
import glob, json, os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
D = os.path.join(ROOT, "data")
src = {json.loads(l)["slug"]: json.loads(l) for l in open(os.path.join(D, "entries.jsonl"), encoding="utf8")}
out, bad = {}, []
ARM = re.compile(r"[Ա-֏]")
for f in sorted(glob.glob(os.path.join(ROOT, "work", "tr", os.environ.get("TR_OUT", "out2"), "*.jsonl"))) + sorted(glob.glob(os.path.join(ROOT, "work", "tr", "opus", "out", "*.jsonl"))):  # Opus fixes override Sonnet
    if os.path.basename(f).startswith("._"):
        continue
    for n, l in enumerate(open(f, encoding="utf8"), 1):
        if not l.strip():
            continue
        try:
            o = json.loads(l)
        except Exception as e:
            bad.append((os.path.basename(f), n, "json", str(e)[:60])); continue
        s = o.get("slug")
        if s not in src:
            bad.append((os.path.basename(f), n, "unknown slug", s)); continue
        t, x = (o.get("title") or "").strip(), (o.get("text") or "").strip()
        problems = []
        if not t or not x: problems.append("empty")
        if ARM.search(t + x): problems.append("armenian")
        if set(re.findall(r"\]\(([a-z0-9-]+)\)", src[s]["text"])) - set(re.findall(r"\]\(([a-z0-9-]+)\)", x)): problems.append("links")
        if len(x) < 0.35 * len(re.sub(r"\s+", " ", src[s]["text"])): problems.append("short")
        if problems:
            bad.append((os.path.basename(f), n, ",".join(problems), s))
            if "empty" in problems or "armenian" in problems: continue
        out[s] = {"slug": s, "title": t, "text": x}
with open(os.path.join(D, "ru.jsonl"), "w", encoding="utf8") as f:
    for s in src:
        if s in out: f.write(json.dumps(out[s], ensure_ascii=False) + "\n")
missing = [s for s in src if s not in out]
print(f"translated {len(out)}/{len(src)}, missing {len(missing)}, flagged {len(bad)}")
for b in bad[:15]: print("  ", *b)
if "--missing" in sys.argv: print("\n".join(missing))
