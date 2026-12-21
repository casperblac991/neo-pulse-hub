#!/usr/bin/env python3
"""V2: Commons multi-query + Wikipedia pageimage, title-exact ranking, variant guard."""
import json, re, sys, time, urllib.parse
import find_exact_images as base

VARIANT = {"classic","ultra","max","plus","mini","lite","slim","fold","flip","note","fe","se","pro","air","digital","kids","junior","jr"}
GENERIC = {"smart","wireless","edition","inch","series","gaming","headset","headphones","earbuds","camera","monitor","tablet","laptop","charger","speaker","watch","pro"}

def norm(s): return re.sub(r"[^a-z0-9]", "", s.lower())
def toks(s): return re.findall(r"[a-z0-9]+", s.lower())

def title_rank(name, cand):
    title = re.sub(r"\.(jpg|jpeg|png|webp)$", "", cand["title"], flags=re.I)
    nt, tt = toks(name), toks(title)
    # every distinctive name token must be in title (joined form allowed)
    joined = norm(title)
    missing = [t for t in nt if t not in tt and norm(t) not in joined]
    if missing: return None
    extra_variant = [t for t in tt if t in VARIANT and t not in nt]
    if extra_variant: return None
    # reject logos/diagrams/screenshots/branding
    if re.search(r"logo|diagram|branding|screenshot|icon|map|chart|box art|cover art", title, re.I): return None
    # prefer short clean titles, larger images
    return (len(tt), -(cand.get("width") or 0))

def wiki_pageimage(name):
    q = urllib.parse.quote(name)
    url = ("https://en.wikipedia.org/w/api.php?action=query&generator=search"
           f"&gsrsearch={q}&gsrlimit=3&prop=pageimages&piprop=name|original&pithumbsize=800&format=json&formatversion=2")
    try: data = base.get_json(url)
    except Exception: return []
    out = []
    for p in data.get("query", {}).get("pages", []):
        img = (p.get("pageimage") or "")
        if not img: continue
        # article title must match product tokens
        if title_rank(name, {"title": p.get("title",""), "width": 0}) is None and norm(p.get("title","")) != norm(name):
            continue
        # license via Commons
        t = urllib.parse.quote("File:" + img)
        u2 = ("https://commons.wikimedia.org/w/api.php?action=query&titles=" + t +
              "&prop=imageinfo&iiprop=url|size|mime|extmetadata&iiurlwidth=800&format=json&formatversion=2")
        try: d2 = base.get_json(u2)
        except Exception: continue
        for pg in d2.get("query", {}).get("pages", []):
            ii = (pg.get("imageinfo") or [{}])[0]
            if not ii: continue
            md = ii.get("extmetadata") or {}
            lic = base.strip_html((md.get("LicenseShortName") or {}).get("value",""))
            out.append({"source":"wikipedia/commons","title":img.replace("_"," "),
                "exact_tokens":True,"missing":[],"license":lic,
                "license_ok":bool(base.ALLOWED_LICENSE.match(lic)),
                "credit":base.strip_html((md.get("Artist") or {}).get("value",""))[:120],
                "desc":"Wikipedia article: "+p.get("title",""),
                "image":ii.get("thumburl") or ii.get("url"),
                "page":"https://commons.wikimedia.org/wiki/File:"+urllib.parse.quote(img),
                "width":ii.get("width"),"height":ii.get("height"),"mime":ii.get("mime")})
    return out

def queries(name):
    qs = [name]
    clean = re.sub(r"\(.*?\)", "", name).strip()
    if clean != name: qs.append(clean)
    qs.append("intitle:" + name)
    return qs

def main():
    catalog = json.load(open(sys.argv[1]))
    prev = {}
    try: prev = json.load(open("candidates.json"))
    except Exception: pass
    results = {}
    for x in catalog:
        if x.get("image_exact"): continue
        name = x["name"]["en"] if isinstance(x.get("name"), dict) else x.get("name")
        seen, cands = set(), []
        for q in queries(name):
            cs, _ = base.commons_search(q)
            time.sleep(0.3)
            for c in cs:
                if c["page"] not in seen:
                    seen.add(c["page"]); cands.append(c)
            if any(title_rank(name,c) is not None and c["license_ok"] for c in cands):
                break
        cands += wiki_pageimage(name)
        time.sleep(0.3)
        good = []
        for c in cands:
            r = title_rank(name, c)
            if r is not None and c["license_ok"] and c.get("mime") in ("image/jpeg","image/png","image/webp"):
                c = dict(c); c["rank"] = r; good.append(c)
        good.sort(key=lambda c: c["rank"])
        results[name] = {"candidates": good[:4], "all_seen": len(cands)}
        print(f"{name}: {len(good)} title-exact", flush=True)
        for c in good[:2]:
            print(f"   [{c['source']}] {c['title'][:90]} | {c['license']}", flush=True)
    json.dump(results, open("candidates_v2.json","w"), ensure_ascii=False, indent=1)
    print("TOTAL", sum(1 for v in results.values() if v["candidates"]), "/", len(results))

if __name__ == "__main__":
    main()
