#!/usr/bin/env python3
"""Scrape all dream entries from erazahan.info into data/entries.jsonl (resumable)."""
import json, re, sys, os, html, time, urllib.request
from concurrent.futures import ThreadPoolExecutor
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'data', 'entries.jsonl')
slugs = [re.search(r'/(erazahan-[a-z0-9-]+)/', l).group(1) for l in open(os.path.join(ROOT,'data','slugs.txt')) if l.strip()]
done = set()
if os.path.exists(OUT):
    for l in open(OUT, encoding='utf8'):
        try: done.add(json.loads(l)['slug'])
        except: pass
todo = [s for s in slugs if s not in done]
def get(url):
    for i in range(3):
        try:
            r = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0'})
            return urllib.request.urlopen(r, timeout=40).read().decode('utf8')
        except Exception as e:
            err = e; time.sleep(1+i)
    raise err
def one(slug):
    try:
        t = get(f'https://erazahan.info/{slug}/')
    except Exception as e:
        return {'slug': slug, 'error': str(e)}
    h1 = re.search(r'<h1[^>]*>(.*?)</h1>', t, re.S)
    if not h1: return {'slug': slug, 'error': 'no h1'}
    c = re.search(r'<div class="dream-content[^"]*">(.*?)</article>', t, re.S)
    body = c.group(1) if c else ''
    body = re.sub(r'<script[\s\S]*?</script>', '', body)
    # cut off the trailing "not found" CTA / related blocks if present
    m = re.search(r'<(section|aside)[^>]*>', body)
    letter = re.search(r'gold-semantic-label[^>]*>([^<]*)<', t)
    date = re.search(r'</span><span>(\d{4}-\d\d-\d\d)</span>', t)
    img = re.search(r'<img src="(/uploads/[^"]+)"', t)
    rel = re.findall(r'href="/(erazahan-[a-z0-9-]+)/"[^>]*>', t[t.find('Առնչվող'):]) if 'Առնչվող' in t else []
    return {'slug': slug, 'title': html.unescape(re.sub(r'<[^>]+>','',h1.group(1))).strip(),
            'letter': html.unescape(letter.group(1)).strip() if letter else '',
            'date': date.group(1) if date else '', 'image': img.group(1) if img else '',
            'html': body.strip(), 'related': list(dict.fromkeys(rel))}
n = 0
with open(OUT, 'a', encoding='utf8') as f, ThreadPoolExecutor(8) as ex:
    for r in ex.map(one, todo):
        f.write(json.dumps(r, ensure_ascii=False) + '\n'); f.flush(); n += 1
        if n % 200 == 0: print(n, '/', len(todo), flush=True)
print('done', n)
