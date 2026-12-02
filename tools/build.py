"""Turn data/raw (quran.com downloads) + content/summaries into the app's data files in app/data/.

All HTML from quran.com is converted to plain [kind, text] blocks so the app never injects markup.
"""
import glob, html, json, os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RAW = os.path.join(ROOT, "data", "raw")
OUT = os.path.join(ROOT, "app", "data")

def text(s):
    s = re.sub(r"<sup[^>]*>.*?</sup>", "", s, flags=re.S)
    s = html.unescape(re.sub(r"<[^>]+>", " ", s))
    s = re.sub(r"\s+", " ", s).strip()
    return re.sub(r"\s+([,.;:!?)])", r"\1", s).replace("( ", "(")

def blocks(h):
    """quran.com HTML -> [["h"|"p", text], ...]"""
    out = []
    for tag, body in re.findall(r"<(h[1-6]|p|li|div|blockquote)[^>]*>(.*?)</\1>", h, flags=re.S | re.I):
        t = text(body)
        if t: out.append(["h" if tag.lower().startswith("h") else "p", t])
    if not out and text(h):
        out = [["p", p] for p in (text(x) for x in re.split(r"<br\s*/?>|\n\s*\n", h)) if p]
    return out

def sections(bl):
    secs = []
    for kind, t in bl:
        if kind == "h" or not secs: secs.append([t if kind == "h" else "Introduction", []])
        if kind == "p": secs[-1][1].append(t)
    return [s for s in secs if s[1]]

def groups(entries, count):
    """Return [[from, to, blocks]] passages, verse numbers within the surah."""
    starts = [(int(e["verse_key"].split(":")[1]), e["text"]) for e in entries if e["text"].strip()]
    out = []
    for i, (v, h) in enumerate(starts):
        to = starts[i + 1][0] - 1 if i + 1 < len(starts) else count
        out.append([v, to, blocks(h)])
    return out

def groups_end_keyed(entries, count):
    """Same output, for tafsirs whose per-chapter entries are keyed by the passage's LAST verse
    (Tazkirul Quran: 2:5 holds the passage for 2:2-5)."""
    ends = sorted((int(e["verse_key"].split(":")[1]), e["text"]) for e in entries if e["text"].strip())
    out, prev = [], 0
    for v, h in ends:
        out.append([prev + 1, v, blocks(h)])
        prev = v
    return out  # verses after the last entry have no brief note; the app falls back to Ibn Kathir

def check_summaries(summaries, rubs, chapters):
    """Every summary point must cite verses inside its own quarter, within one surah."""
    starts = [tuple(map(int, k.split(":"))) for _, k, *_ in rubs]
    errors = []
    for q, items in summaries.items():
        qi = int(q)
        lo = starts[qi - 1]
        if qi < 240:
            s, v = starts[qi]
            hi = (s, v - 1) if v > 1 else (s - 1, chapters[s - 2]["verses_count"])
        else:
            hi = (114, 6)
        for it in items:
            if not it.get("t") or not it.get("src"):
                errors.append(f"Q{q}: missing text or source"); continue
            m = re.fullmatch(r"(\d+):(\d+)(?:-(\d+))?", it["r"])
            if not m:
                errors.append(f"Q{q}: bad range {it['r']}"); continue
            s, a, b = int(m[1]), int(m[2]), int(m[3] or m[2])
            if a > b or not (lo <= (s, a) and (s, b) <= hi):
                errors.append(f"Q{q}: {it['r']} is outside {lo[0]}:{lo[1]}-{hi[0]}:{hi[1]}")
    if errors:
        sys.exit("Summary errors:\n" + "\n".join(errors))

def dump(path, obj):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    json.dump(obj, open(path, "w"), ensure_ascii=False, separators=(",", ":"))

def main():
    chapters = json.load(open(os.path.join(RAW, "chapters.json")))
    rubs = json.load(open(os.path.join(RAW, "rubs.json")))
    rub_start = {tuple(map(int, k.split(":"))): i for i, k, *_ in rubs}

    summaries = {}
    for f in sorted(glob.glob(os.path.join(ROOT, "content", "summaries", "*.json"))):
        summaries.update(json.load(open(f)))
    check_summaries(summaries, rubs, chapters)

    index = {
        "chapters": [[c["id"], c["name_simple"], c["name_arabic"], c["translated_name"]["name"],
                      c["revelation_place"], c["verses_count"]] for c in chapters],
        "rubs": rubs,  # [quarter, startKey, hizb, juz]
        "summaries": summaries,
        "sources": {
            "brief": "Tazkirul Quran, Maulana Wahiduddin Khan",
            "detailed": "Tafsir Ibn Kathir (abridged English)",
            "translation": "Muhammad Hamidullah",
        },
    }
    dump(os.path.join(OUT, "index.json"), index)

    rub = 0
    for n in range(1, 115):
        d = json.load(open(os.path.join(RAW, f"{n}.json")))
        count = chapters[n - 1]["verses_count"]
        verses = []
        for i, (a, f) in enumerate(zip(d["arabic"], d["french"]), 1):
            rub = rub_start.get((n, i), rub)
            verses.append([a["text_uthmani"].strip(), text(f["text"]), rub])
        dump(os.path.join(OUT, "s", f"{n}.json"), {
            "info": {"source": d["info"]["source"], "sections": sections(blocks(d["info"]["text"]))},
            "v": verses,
        })
        dump(os.path.join(OUT, "brief", f"{n}.json"), groups_end_keyed(d["tafsir"]["brief"], count))
        dump(os.path.join(OUT, "detailed", f"{n}.json"), groups(d["tafsir"]["detailed"], count))

    print("summaries for", len(summaries), "quarters")

if __name__ == "__main__":
    main()
