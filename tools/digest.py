"""Print, per quarter, a compact digest of Ibn Kathir (headings + opening sentences) used to write content/summaries."""
import json, re, sys
A = "app/data"
idx = json.load(open(f"{A}/index.json"))
rubs, chs = idx["rubs"], idx["chapters"]
def rng(q):
    s, v = map(int, rubs[q-1][1].split(":"))
    if q == 240: return (s, v), (114, 6)
    ns, nv = map(int, rubs[q][1].split(":"))
    return (s, v), ((ns, nv-1) if nv > 1 else (ns-1, chs[ns-2][5]))
arabic = re.compile(r"[؀-ۿ]")
def first_sentences(ps, n=1):
    for p in ps:
        if len(arabic.findall(p)) > len(p) * .3 or len(p) < 40: continue
        s = re.split(r"(?<=[.!?])\s+", p)
        return " ".join(s[:n])[:240]
    return ""
lo, hi = int(sys.argv[1]), int(sys.argv[2])
for q in range(lo, hi + 1):
    (s1, v1), (s2, v2) = rng(q)
    print(f"### Q{q} {s1}:{v1} -> {s2}:{v2}")
    for s in range(s1, s2 + 1):
        a = v1 if s == s1 else 1; b = v2 if s == s2 else chs[s-1][5]
        for g in json.load(open(f"{A}/detailed/{s}.json")):
            if g[1] < a or g[0] > b: continue
            hs = [t for k, t in g[2] if k == "h"]
            ps = [t for k, t in g[2] if k == "p"]
            print(f"{s}:{g[0]}-{g[1]} | " + "; ".join(hs)[:240] + " || " + first_sentences(ps))
