export const meta = {
  name: 'opus-review-sonnik',
  description: 'Opus 5.5 resolves words the Sonnet translators did not understand and corrects those dream-book entries',
  phases: [{ title: 'Opus review', detail: 'one Opus agent per 25 doubtful entries', model: 'opus' }],
}

const ROOT = '/Volumes/SSD_m2/personal/erazahan-next/data/tr/opus'
const batches = args // ["000", "001", ...] from prepare_opus.py

const prompt = (id) => `You are the senior expert the dream-book translators consult when they do not understand an Armenian word. You know modern Eastern Armenian, 19th–20th-century Western (Constantinople) Armenian, old orthography, dialects and Armenian realia.

First read the translation rules in /Volumes/SSD_m2/personal/erazahan-next/scripts/translate_prompt.md — they still apply.

Input: ${ROOT}/in/${id}.jsonl — JSON lines {"slug","hy_title","hy_text","ru_title","ru_text","doubt"}. hy_* is the Armenian original, ru_* the translator's Russian version (may be empty), doubt says which word or phrase the translator did not understand or what failed.

For every entry:
1. Resolve the doubt: work out the real meaning of the word or phrase (old spelling, Western forms, shifted consonants, compounds, typos in the original, idioms, realia). Use the context of the entry and any gloss the entry itself gives.
2. Re-read the whole original against the Russian and correct every meaning error, not only the doubted word. If ru_text is empty, translate the entry yourself.
3. Keep links [text](slug) with the same slugs, keep the irony of the old prophecies, no Armenian letters in the result.

Output: ${ROOT}/out/${id}.jsonl — JSON lines {"slug","title","text","note"} in the same order. "note": one short Russian line saying what the word means and what you changed, or "" if the translation was already right. Write it with the Write tool; write nowhere else, never chmod anything. Escape quotes and newlines in JSON.

Validate with Bash:
python3 -c "import json,re;a=[json.loads(l)['slug'] for l in open('${ROOT}/in/${id}.jsonl',encoding='utf8')];b=[json.loads(l) for l in open('${ROOT}/out/${id}.jsonl',encoding='utf8')];print(len(a),len(b),a==[x['slug'] for x in b],[x['slug'] for x in b if re.search('[\\u0531-\\u058F]',x['title']+x['text']) or not x['text']])"
It must print equal counts, True and []. Fix and re-run if not.

Return only the number of entries written.`

return await pipeline(batches, (id) =>
  agent(prompt(id), { label: `opus ${id}`, phase: 'Opus review', model: 'opus' })
    .then((r) => ({ id, r }), (e) => ({ id, error: String(e) })),
)
