"""Download everything the app needs from the quran.com public API into data/raw/."""
import json, os, sys, time, urllib.request
from concurrent.futures import ThreadPoolExecutor

B = "https://api.quran.com/api/v4"
OUT = sys.argv[1] if len(sys.argv) > 1 else "data/raw"
TAFSIRS = {"brief": 817, "detailed": 169}   # Tazkirul Quran, Ibn Kathir (abridged)
TRANSLATION = 31                             # Muhammad Hamidullah (French)

def get(path, tries=5):
    for i in range(tries):
        try:
            req = urllib.request.Request(B + path, headers={"User-Agent": "quran-context-fetch"})
            with urllib.request.urlopen(req, timeout=60) as r:
                return json.load(r)
        except Exception as e:
            if i == tries - 1: raise
            time.sleep(2 * (i + 1))

def paged(path, key):
    out, page = [], 1
    while page:
        d = get(f"{path}{'&' if '?' in path else '?'}per_page=50&page={page}")
        out += d[key]
        page = d["pagination"]["next_page"]
    return out

def chapter(n):
    f = os.path.join(OUT, f"{n}.json")
    if os.path.exists(f): return n
    d = {
        "info": get(f"/chapters/{n}/info?language=en")["chapter_info"],
        "arabic": get(f"/quran/verses/uthmani?chapter_number={n}")["verses"],
        "french": get(f"/quran/translations/{TRANSLATION}?chapter_number={n}")["translations"],
        "tafsir": {k: paged(f"/tafsirs/{tid}/by_chapter/{n}", "tafsirs") for k, tid in TAFSIRS.items()},
    }
    json.dump(d, open(f + ".tmp", "w"), ensure_ascii=False)
    os.replace(f + ".tmp", f)
    return n

os.makedirs(OUT, exist_ok=True)
json.dump(get("/chapters?language=fr")["chapters"], open(os.path.join(OUT, "chapters.json"), "w"), ensure_ascii=False)
rubs = []
def rub(i): v = get(f"/verses/by_rub_el_hizb/{i}?per_page=1")["verses"][0]; return [i, v["verse_key"], v["hizb_number"], v["juz_number"]]
with ThreadPoolExecutor(8) as ex: rubs = list(ex.map(rub, range(1, 241)))
json.dump(rubs, open(os.path.join(OUT, "rubs.json"), "w"))
with ThreadPoolExecutor(6) as ex:
    for n in ex.map(chapter, range(1, 115)): print("done", n, flush=True)
