#!/usr/bin/env python3
"""NEO exact product image pipeline.

Legal sources only:
 1. Wikimedia Commons (per-file license checked: CC0/PD/CC BY/CC BY-SA, no NC/ND)
 2. Openverse API filtered license_type=commercial (CC0/BY/BY-SA etc.)
Amazon images are NOT used: SiteStripe image links were removed (Dec 2023) and
Amazon product images may only be served via the Creators API, which requires
10 qualifying sales in the trailing 30 days. Downloading/hosting Amazon photos
violates the Associates Operating Agreement.

A candidate is only a CANDIDATE: title/description must contain the exact model
tokens, and a human/agent must visually verify the thumbnail before
image_exact=true is set in the catalog. Generic/similar models are rejected.
"""
import json, re, sys, time, urllib.parse, urllib.request, html

UA = "NEO-Pulse-Hub-exact-images/1.0 (https://neo-pulse-hub.it.com; affiliate catalog image licensing check)"
ALLOWED_LICENSE = re.compile(r"^(cc0|public domain|cc by(?!-nc|-nd)|cc by-sa)", re.I)
STOP = {"the","a","an","with","for","and","inch","edition","wireless","smart","pro"}  # pro kept separately below

def get_json(url):
    req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept": "application/json"})
    with urllib.request.urlopen(req, timeout=30) as r:
        return json.load(r)

def tokens(name):
    return re.findall(r"[a-z0-9]+", name.lower())

def score(name, title, desc=""):
    """Exact-model score: every distinctive token of the product name must
    appear in title+description. Returns (ok, missing)."""
    hay = " " + " ".join(tokens(title + " " + desc)) + " "
    need = tokens(name)
    missing = [t for t in need if f" {t} " not in hay and t not in hay.replace(" ", "")]
    # allow joined forms e.g. wh1000xm5 vs wh-1000xm5, series9
    joined = "".join(tokens(title + " " + desc))
    missing = [t for t in missing if t not in joined]
    return (len(missing) == 0, missing)

def strip_html(s):
    return html.unescape(re.sub(r"<[^>]+>", " ", s or "")).strip()

def commons_search(name, limit=30):
    q = urllib.parse.quote(f'{name} filetype:bitmap')
    url = ("https://commons.wikimedia.org/w/api.php?action=query&generator=search"
           f"&gsrsearch={q}&gsrnamespace=6&gsrlimit={limit}&prop=imageinfo"
           "&iiprop=url|size|mime|extmetadata&iiurlwidth=800&format=json&formatversion=2")
    try:
        data = get_json(url)
    except Exception as e:
        return [], f"commons error: {e}"
    out = []
    for p in data.get("query", {}).get("pages", []):
        ii = (p.get("imageinfo") or [{}])[0]
        md = ii.get("extmetadata") or {}
        lic = strip_html((md.get("LicenseShortName") or {}).get("value", ""))
        artist = strip_html((md.get("Artist") or {}).get("value", ""))
        desc = strip_html((md.get("ImageDescription") or {}).get("value", ""))[:400]
        title = p.get("title", "").replace("File:", "")
        ok, missing = score(name, title, desc)
        out.append({
            "source": "wikimedia", "title": title, "exact_tokens": ok, "missing": missing,
            "license": lic, "license_ok": bool(ALLOWED_LICENSE.match(lic)),
            "credit": artist[:120], "desc": desc,
            "image": ii.get("thumburl") or ii.get("url"),
            "page": "https://commons.wikimedia.org/wiki/" + urllib.parse.quote(p.get("title", "").replace(" ", "_")),
            "width": ii.get("width"), "height": ii.get("height"), "mime": ii.get("mime"),
        })
    return out, None

def openverse_search(name, limit=10):
    q = urllib.parse.quote(name)
    url = (f"https://api.openverse.org/v1/images/?q={q}&license_type=commercial"
           f"&page_size={limit}&filter_dead=true")
    try:
        data = get_json(url)
    except Exception as e:
        return [], f"openverse error: {e}"
    out = []
    for r in data.get("results", []):
        lic = (r.get("license") or "").lower()
        title = r.get("title") or ""
        ok, missing = score(name, title, " ".join(r.get("tags", [{}])[0].keys()) if r.get("tags") else "")
        out.append({
            "source": "openverse/" + (r.get("source") or ""), "title": title,
            "exact_tokens": ok, "missing": missing,
            "license": lic, "license_ok": lic in ("cc0", "by", "by-sa", "pdm"),
            "credit": (r.get("creator") or "")[:120], "desc": "",
            "image": r.get("url"), "page": r.get("foreign_landing_url"),
            "width": r.get("width"), "height": r.get("height"), "mime": None,
        })
    return out, None

def main():
    catalog = json.load(open(sys.argv[1]))
    only = sys.argv[2:]  # optional name substrings
    results = {}
    hidden = [x for x in catalog if not x.get("image_exact")]
    for x in hidden:
        name = x["name"]["en"] if isinstance(x.get("name"), dict) else x.get("name")
        if only and not any(o.lower() in name.lower() for o in only):
            continue
        cands, err1 = commons_search(name)
        time.sleep(0.4)
        good = [c for c in cands if c["exact_tokens"] and c["license_ok"] and c["mime"] in ("image/jpeg", "image/png", "image/webp")]
        if not good:
            ov, err2 = openverse_search(name)
            time.sleep(0.4)
            good = [c for c in ov if c["exact_tokens"] and c["license_ok"]]
            cands = cands + ov
        results[name] = {"candidates": good[:5], "all_seen": len(cands)}
        print(f"{name}: {len(good)} exact+licensed candidates")
        for c in good[:3]:
            print(f"   [{c['source']}] {c['title'][:90]} | {c['license']} | {c['credit'][:40]}")
    json.dump(results, open("candidates.json", "w"), ensure_ascii=False, indent=1)
    solved = sum(1 for v in results.values() if v["candidates"])
    print(f"\nTOTAL with candidate: {solved}/{len(results)}")

if __name__ == "__main__":
    main()
