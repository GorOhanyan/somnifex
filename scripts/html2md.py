#!/usr/bin/env python3
"""Convert data/entries.jsonl: field `html` -> `text` (Markdown subset: ## ### ####, **b**, *i*, > quote, - list, [link](slug))."""
import json, os, re, sys
from html.parser import HTMLParser

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
F = os.path.join(ROOT, "data", "entries.jsonl")

class MD(HTMLParser):
    BLOCK = {"p", "div", "article", "header", "section", "pre", "ul", "ol"}
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.out = []; self.quote = 0; self.lists = []; self.href = None; self.skip = 0
    def nl(self, n=2):
        self.out.append("\n" * n)
    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag in ("script", "style", "img"): 
            if tag != "img": self.skip += 1
            return
        if tag in ("h2", "h3", "h4", "h1", "h5"):
            lvl = {"h1": 2, "h2": 2, "h3": 3, "h4": 4, "h5": 4}[tag]
            cls = a.get("class", "")
            if "dream-h3" in cls: lvl = 3
            self.nl(); self.out.append("#" * lvl + " ")
        elif tag in self.BLOCK:
            if tag in ("ul", "ol"): self.lists.append(tag)
            self.nl()
        elif tag == "blockquote":
            self.quote += 1; self.nl()
        elif tag == "li":
            self.nl(1); self.out.append("1. " if self.lists and self.lists[-1] == "ol" else "- ")
        elif tag in ("strong", "b"):
            self.out.append("**")
        elif tag == "em":
            self.out.append("*")
        elif tag == "br":
            self.nl(1)
        elif tag == "hr":
            self.nl(); self.out.append("---"); self.nl()
        elif tag == "a":
            m = re.match(r"^/?(erazahan-[a-z0-9-]+)/?$", a.get("href", "") or "")
            self.href = m.group(1) if m else None
            if self.href: self.out.append("[")
    def handle_endtag(self, tag):
        if tag in ("script", "style"): self.skip -= 1; return
        if tag in ("h1", "h2", "h3", "h4", "h5"): self.nl()
        elif tag in self.BLOCK:
            if tag in ("ul", "ol") and self.lists: self.lists.pop()
            self.nl()
        elif tag == "blockquote":
            self.quote -= 1; self.nl()
        elif tag in ("strong", "b"):
            self.out.append("**")
        elif tag == "em":
            self.out.append("*")
        elif tag == "a" and self.href:
            self.out.append(f"]({self.href})"); self.href = None
    def handle_data(self, d):
        if self.skip: return
        d = re.sub(r"[ \t\r\n\xa0]+", " ", d)
        if self.quote: d = d.replace("\n", " ")
        self.out.append(("\x00Q" if self.quote else "") + d)

def convert(html, title):
    p = MD(); p.feed(html); p.close()
    raw = "".join(p.out)
    lines = []
    for ln in raw.split("\n"):
        q = "\x00Q" in ln
        ln = ln.replace("\x00Q", "").strip()
        ln = re.sub(r"\*\*\s*\*\*", "", ln)            # empty bold
        ln = re.sub(r"\*\*(\s+)", r"\1**", ln) if False else ln
        ln = re.sub(r"\s{2,}", " ", ln)
        if ln.startswith("#"):
            ln = re.sub(r"\*\*", "", ln).strip()
            if re.fullmatch(r"#+", ln): ln = ""
        if ln in ("**", "*", "-", "- **"): ln = ""
        if q and ln and not ln.startswith(("#", "- ")): ln = "> " + ln
        lines.append(ln)
    md = "\n".join(lines)
    md = re.sub(r"\n{3,}", "\n\n", md).strip()
    # merge consecutive quote paragraphs into one quote block
    md = re.sub(r"(^> .*)\n\n(?=> )", r"\1\n>\n", md, flags=re.M)
    # drop a leading heading that only repeats the title
    m = re.match(r"^#+ (.*)\n", md)
    if m:
        norm = lambda s: re.sub(r"[^\w]+", "", re.sub(r"\[([^\]]*)\]\([^)]*\)", r"\1", s)).lower()
        h = norm(m.group(1)); tt = norm(title)
        if h and (h in tt or tt in h) and len(re.sub(r"\[([^\]]*)\]\([^)]*\)", r"\1", m.group(1))) < len(title) + 15:
            md = md[m.end():].lstrip()
    md = md.replace("<<", "«").replace(">>", "»")
    return md

L = [json.loads(l) for l in open(F, encoding="utf8")]
for x in L:
    if "html" in x:
        x["text"] = convert(x.pop("html"), x["title"])
open(F, "w", encoding="utf8").write("".join(json.dumps(x, ensure_ascii=False) + "\n" for x in L))
print("converted", len(L), "empty", sum(1 for x in L if not x.get("text")))
