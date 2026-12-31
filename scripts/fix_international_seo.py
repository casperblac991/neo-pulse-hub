#!/usr/bin/env python3
"""International SEO fixer for NEO PULSE HUB (idempotent).

Rules (verified live 2026-12-22, Cloudflare Pages):
  * Final URLs are extensionless: /about.html 308-redirects to /about,
    /blog.html -> /blog, directory indexes keep their trailing slash
    (/blog/en/), and the home page is /. Canonicals, hreflang alternates,
    og:url and sitemap <loc> values must use the final form.
  * hreflang is emitted ONLY for real Arabic/English page pairs
    (reciprocal ar + en + x-default=en). There is no indexable English
    version of the home/products pages, so the old ?lang=en alternates
    (server HTML stayed lang=ar) are removed, never re-added.
  * /blog/ar/ duplicates the Arabic blog index /blog, so it canonicalises
    to /blog, carries no hreflang, and is excluded from the sitemap.
  * Structured data carries inLanguage matching the page language
    (Article/WebPage/FAQPage/WebSite/WebApplication graph); indexable
    pages with no eligible entity get a minimal truthful WebPage block.

Pair list: exact-slug pairs plus same-product AR/EN template reviews
(same product, same publication date in articles_data.json / page dates,
verified 2026-12-22). Future daily articles are picked up automatically
when articles_data.json holds exactly one AR and one EN article for a
date and neither file is already paired.

Usage: python3 scripts/fix_international_seo.py --write | --check
"""
from __future__ import annotations

import html
import json
import re
import sys
from pathlib import Path
from urllib.parse import quote

ROOT = Path(__file__).resolve().parents[1]
BASE_URL = "https://neo-pulse-hub.it.com"

# (arabic_rel_path, english_rel_path) — real pairs only.
PAIRS: list[tuple[str, str]] = [
    # Blog indexes (/blog/ar/ is a duplicate of the Arabic index).
    ("blog.html", "blog/en/index.html"),
    # Exact-slug article pairs.
    ("blog/ar/2026-06-07-fossil-gen-6-smartwatch.html", "blog/en/2026-06-07-fossil-gen-6-smartwatch.html"),
    ("blog/ar/2026-06-08-label-maker.html", "blog/en/2026-06-08-label-maker.html"),
    ("blog/ar/gan-fast-charger-buying-guide.html", "blog/en/gan-fast-charger-buying-guide.html"),
    ("blog/ar/review-apple-watch.html", "blog/en/review-apple-watch.html"),
    ("blog/ar/review-earbuds.html", "blog/en/review-earbuds.html"),
    ("blog/ar/review-glasses.html", "blog/en/review-glasses.html"),
    ("blog/ar/robot-vacuum-buying-guide.html", "blog/en/robot-vacuum-buying-guide.html"),
    ("blog/ar/65w-vs-100w-gan-charger.html", "blog/en/65w-vs-100w-gan-charger.html"),
    ("blog/ar/best-earbuds-for-phone-calls-noisy-workplace.html", "blog/en/best-earbuds-for-phone-calls-noisy-workplace.html"),
    ("blog/ar/best-earbuds-for-small-ears-under-50.html", "blog/en/best-earbuds-for-small-ears-under-50.html"),
    ("blog/ar/best-smartwatch-for-iphone-under-100-no-subscription.html", "blog/en/best-smartwatch-for-iphone-under-100-no-subscription.html"),
    # Same-product template review pairs (Arabic slug <-> English slug).
    ("blog/ar/جهاز-air-doctor-review.html", "blog/en/Air-Doctor-Pro-Air-Purifier-review.html"),
    ("blog/ar/جراب-AirPods-برو-review.html", "blog/en/AirPods-Pro-Case-review.html"),
    ("blog/ar/سماعات-أبل-إيربودز-برو-review.html", "blog/en/Apple-AirPods-Pro-review.html"),
    ("blog/ar/سماعة-جاك-Lightning-review.html", "blog/en/Apple-EarPods-Lightning-review.html"),
    ("blog/ar/قلم-أبل-بنسل-برو-review.html", "blog/en/Apple-Pencil-Pro-review.html"),
    ("blog/ar/آيباد-أبل-اير-10.9-review.html", "blog/en/Apple-iPad-Air-10.9-inch-review.html"),
    ("blog/ar/قفل-August-Smart-Lock-Pro-review.html", "blog/en/August-Smart-Lock-Pro-review.html"),
    ("blog/ar/سماعات-Beats-Studio-3-review.html", "blog/en/Beats-Studio3-Wireless-review.html"),
    ("blog/ar/سماعات-Bose-QuietComfort-Ultra-review.html", "blog/en/Bose-QuietComfort-Ultra-Earbuds-review.html"),
    ("blog/ar/قهوة-Barista-Express-review.html", "blog/en/Breville-Barista-Express-review.html"),
    ("blog/ar/إضاءة-LED-سيارة-review.html", "blog/en/Car-LED-Interior-Lights-review.html"),
    ("blog/ar/حامل-هاتف-كويل-review.html", "blog/en/Coil-Phone-Stand-review.html"),
    ("blog/ar/مقلاة-هوائية-Cosori-review.html", "blog/en/Cosori-Air-Fryer-5.8qt-review.html"),
    ("blog/ar/شاحن-سيارة-ESR-HaloLock-مع-CryoBoost-review.html", "blog/en/ESR-HaloLock-Wireless-Car-Charger-with-CryoBoost-review.html"),
    ("blog/ar/ساعة-Fossil-Gen-6-review.html", "blog/en/Fossil-Gen-6-Smartwatch-review.html"),
    ("blog/ar/مرتبة-يوغا-Gaiam-review.html", "blog/en/Gaiam-Premium-Yoga-Mat-review.html"),
    ("blog/ar/ساعة-Garmin-Fenix-7X-برو-review.html", "blog/en/Garmin-Fenix-7X-Pro-review.html"),
    ("blog/ar/سماعات-HyperX-Cloud-III-review.html", "blog/en/HyperX-Cloud-III-review.html"),
    ("blog/ar/كاميرا-insta360-X4-review.html", "blog/en/Insta360-X4-review.html"),
    ("blog/ar/راديو-اندرويد-Joying-review.html", "blog/en/Joying-Android-Car-Radio-review.html"),
    ("blog/ar/لعبة-ليغو-Spike-review.html", "blog/en/LEGO-Education-Spike-review.html"),
    ("blog/ar/كاميرا-ويب-لوجيتك-Brio-4K-review.html", "blog/en/Logitech-Brio-4K-Webcam-review.html"),
    ("blog/ar/ماوس-جيمينج-لوجيتك-G-Pro-review.html", "blog/en/Logitech-G-Pro-X-Superlight-2-review.html"),
    ("blog/ar/جهاز-تدليك-الرقبة-review.html", "blog/en/Neck-Massager-with-Heat-review.html"),
    ("blog/ar/مسجل-بيانات-OBD2-review.html", "blog/en/OBD2-Bluetooth-Scanner-review.html"),
    ("blog/ar/فرشاة-أسنان-ألكسا-review.html", "blog/en/Oral-B-iO-Series-9-review.html"),
    ("blog/ar/إضاءة-فيليبس-هيو-review.html", "blog/en/Philips-Hue-Starter-Kit-review.html"),
    ("blog/ar/جهاز-بلاي-ستيشن-5-review.html", "blog/en/PlayStation-5-review.html"),
    ("blog/ar/دراجة-كهربائية-للأطفال-review.html", "blog/en/Razor-Power-Core-E100-review.html"),
    ("blog/ar/مرتبة-CPAP-ResMed-review.html", "blog/en/ResMed-AirMini-CPAP-review.html"),
    ("blog/ar/ساعة-سامسونج-جالكسي-واتش-5-review.html", "blog/en/Samsung-Galaxy-Watch-5-review.html"),
    ("blog/ar/ثلاجة-ذكية-Samsung-review.html", "blog/en/Samsung-Smart-Fridge-review.html"),
    ("blog/ar/شاشة-تلفزيون-سامسونج-ذكي-55-review.html", "blog/en/Samsung-Smart-TV-55-inch-review.html"),
    ("blog/ar/طاولة-لعب-Steam-Deck-review.html", "blog/en/Steam-Deck-OLED-review.html"),
    ("blog/ar/سماعات-SteelSeries-Arctis-Nova-Pro-review.html", "blog/en/SteelSeries-Arctis-Nova-Pro-review.html"),
    ("blog/ar/جهاز-ماساج-Theragun-review.html", "blog/en/Theragun-Prime-review.html"),
    ("blog/ar/شنطة-رياضة-Under-Armour-review.html", "blog/en/Under-Armour-Storm-Bag-review.html"),
    ("blog/ar/ميزان-ذكي-Withings-review.html", "blog/en/Withings-Body-Smart-Scale-review.html"),
    ("blog/ar/amazfit-gtr-4---ساعة-ذكية-review.html", "blog/en/amazfit-gtr-4-smartwatch-gps-review.html"),
    ("blog/ar/نظارات-ray-ban-meta-الذكية-review.html", "blog/en/ray-ban-meta-smart-glasses-gen-2-review.html"),
    ("blog/ar/tile-mate-4-pack---متتبع-بلوتوث-review.html", "blog/en/tile-mate-bluetooth-tracker-4-pack-review.html"),
    ("blog/ar/tp-link-kasa---مقبس-ذكي-4-قطع-review.html", "blog/en/tp-link-kasa-smart-plug-4-pack-review.html"),
    ("blog/ar/xiaomi-mi-band-8-pro---سوار-ذكي-review.html", "blog/en/xiaomi-smart-band-8-pro-review.html"),
]

# Pages whose canonical points at another page (duplicates / shells).
CANONICAL_OVERRIDE = {
    "blog/ar/index.html": "blog.html",
    "blog_index_ar.html": "blog.html",
    "blog_index_en.html": "blog/en/index.html",
}

# Utility / non-indexable pages: never invent a canonical or WebPage
# block for them; only normalise one that already exists.
EXCLUDE = {
    "404.html", "thank-you.html", "test.html", "blog_template.html",
    "checkout.html", "clicks-analytics.html", "email-collector.html",
    "affiliate-products.html", "products_rebuilt.html", "store.html",
    "thanks.html", "track.html",
    "blog_index_ar.html", "blog_index_en.html", "product-detail.html",
    "review.html",
    # Duplicate of the Arabic blog index; canonicalises to /blog.
    "blog/ar/index.html",
}

ELIGIBLE_TYPES = {
    "Article", "BlogPosting", "NewsArticle", "WebPage", "CollectionPage",
    "FAQPage", "WebSite", "WebApplication",
}

LINK_TAG_RE = re.compile(r"(?:^[ \t]*)?<link\b[^>]*>(?:[ \t]*\r?\n)?", re.IGNORECASE | re.MULTILINE)
LD_JSON_RE = re.compile(
    r'(<script\b[^>]*type=["\']application/ld\+json["\'][^>]*>)(.*?)(</script>)',
    re.IGNORECASE | re.DOTALL,
)


def final_url(rel: str) -> str:
    """Final (post-redirect) absolute URL for a repo-relative .html path."""
    rel = rel.replace("\\", "/")
    if rel == "index.html":
        return f"{BASE_URL}/"
    if rel.endswith("/index.html"):
        return f"{BASE_URL}/{quote(rel[: -len('index.html')])}"
    if rel.endswith(".html"):
        rel = rel[: -len(".html")]
    return f"{BASE_URL}/{quote(rel)}"


def canonical_url(rel: str) -> str:
    return final_url(CANONICAL_OVERRIDE.get(rel, rel))


def all_pairs(root: Path = ROOT) -> list[tuple[str, str]]:
    """Static verified pairs + future unique-date daily-article pairs."""
    pairs = list(PAIRS)
    paired = {rel for pair in pairs for rel in pair}
    data_path = root / "articles_data.json"
    try:
        data = json.loads(data_path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError):
        return pairs
    by_date: dict[str, dict[str, list[str]]] = {}
    for lang in ("ar", "en"):
        entries = data.get(lang) if isinstance(data, dict) else None
        if not isinstance(entries, list):
            continue
        for entry in entries:
            if not isinstance(entry, dict):
                continue
            date = str(entry.get("date") or "").strip()
            filename = str(entry.get("file") or "").strip()
            # Only a full ISO date identifies one daily pair unambiguously.
            if not re.fullmatch(r"\d{4}-\d{2}-\d{2}", date) or not filename:
                continue
            by_date.setdefault(date, {"ar": [], "en": []})[lang].append(filename)
    for date in sorted(by_date):
        ar_files = by_date[date]["ar"]
        en_files = by_date[date]["en"]
        if len(ar_files) != 1 or len(en_files) != 1:
            continue
        ar_rel = f"blog/ar/{ar_files[0]}"
        en_rel = f"blog/en/{en_files[0]}"
        if ar_rel in paired or en_rel in paired:
            continue
        if (root / ar_rel).exists() and (root / en_rel).exists():
            pairs.append((ar_rel, en_rel))
            paired.update({ar_rel, en_rel})
    return pairs


def pair_map(root: Path = ROOT) -> dict[str, tuple[str, str]]:
    """rel path -> (arabic_rel, english_rel) for every paired page."""
    mapping: dict[str, tuple[str, str]] = {}
    for ar_rel, en_rel in all_pairs(root):
        mapping[ar_rel] = (ar_rel, en_rel)
        mapping[en_rel] = (ar_rel, en_rel)
    return mapping


def page_language(rel: str, content: str) -> str:
    if rel.startswith("blog/en/"):
        return "en"
    if rel.startswith("blog/ar/"):
        return "ar"
    match = re.search(r'<html\b[^>]*\blang=["\']([a-zA-Z-]+)', content, re.IGNORECASE)
    if match:
        return match.group(1).split("-")[0].lower()
    return "ar"


def is_indexable(rel: str, content: str) -> bool:
    name = Path(rel).name
    if rel in EXCLUDE or name in EXCLUDE:
        return False
    # Search Console verification file lives at the root only; a blog
    # article slug may legitimately start with "google-".
    if "/" not in rel and name.startswith("google"):
        return False
    # Robots meta only: the word "noindex" in body copy is not a directive.
    return not re.search(
        r'<meta[^>]*name=["\' ]robots["\' ][^>]*content=["\' ][^"\']*noindex',
        content, re.IGNORECASE)


def _strip_seo_links(content: str) -> str:
    def repl(match: re.Match) -> str:
        tag = match.group(0)
        if re.search(r"\bhreflang\s*=", tag, re.IGNORECASE):
            return ""
        if re.search(r'\brel\s*=\s*["\']canonical["\']', tag, re.IGNORECASE):
            return ""
        return tag

    return LINK_TAG_RE.sub(repl, content)


def _fix_ld_json(content: str, lang: str, canon: str) -> tuple[str, bool]:
    """Set inLanguage on eligible entities; return (content, has_eligible)."""
    has_eligible = False

    block_changed = False

    def fix_entity(entity, top: bool = True):
        nonlocal has_eligible, block_changed
        if isinstance(entity, dict):
            graph = entity.get("@graph")
            if isinstance(graph, list):
                for item in graph:
                    fix_entity(item)
            if entity.get("@type") in ELIGIBLE_TYPES:
                if top:
                    has_eligible = True
                if entity.get("inLanguage") != lang:
                    entity["inLanguage"] = lang
                    block_changed = True
                url = entity.get("url")
                if isinstance(url, str) and url.startswith(BASE_URL):
                    # Point self-references at the final canonical URL;
                    # leave genuinely different URLs (products etc.) alone.
                    path = url[len(BASE_URL):].split("?")[0].split("#")[0]
                    if path in ("", "/") and canon == f"{BASE_URL}/" and url != canon:
                        entity["url"] = canon
                        block_changed = True
                    elif path.endswith(".html") and final_url(path.lstrip("/")) == canon:
                        entity["url"] = canon
                        block_changed = True
            for key, value in entity.items():
                if key != "@graph" and isinstance(value, (dict, list)):
                    fix_entity(value, top=False)
            return entity
        if isinstance(entity, list):
            for item in entity:
                fix_entity(item, top=top)
        return entity

    def repl(match: re.Match) -> str:
        opening, body, closing = match.group(1), match.group(2), match.group(3)
        try:
            data = json.loads(body)
        except json.JSONDecodeError:
            return match.group(0)
        nonlocal block_changed
        block_changed = False
        fix_entity(data)
        if not block_changed:
            return match.group(0)
        if "\n" in body.strip():
            rendered = json.dumps(data, ensure_ascii=False, indent=2)
        else:
            rendered = json.dumps(data, ensure_ascii=False, separators=(", ", ": "))
        return f"{opening}{rendered}{closing}"

    return LD_JSON_RE.sub(repl, content), has_eligible


def fix_page(rel: str, content: str, pairs: dict[str, tuple[str, str]]) -> str:
    lang = page_language(rel, content)
    canon = canonical_url(rel)
    indexable = is_indexable(rel, content)
    if indexable:
        # html lang/dir must match the page language (6 AR articles shipped
        # without dir="rtl"); daily generator regressions stop here.
        direction = "rtl" if lang == "ar" else "ltr"
        def _html_tag(m: re.Match) -> str:
            tag = m.group(0)
            if re.search(r"\blang\s*=", tag, re.I):
                tag = re.sub(r'\blang\s*=\s*["\'][^"\']*["\']', f'lang="{lang}"', tag, count=1, flags=re.I)
            else:
                tag = tag[:-1] + f' lang="{lang}">'
            if re.search(r"\bdir\s*=", tag, re.I):
                tag = re.sub(r'\bdir\s*=\s*["\'][^"\']*["\']', f'dir="{direction}"', tag, count=1, flags=re.I)
            else:
                tag = tag[:-1] + f' dir="{direction}">'
            return tag
        content = re.sub(r"<html\b[^>]*>", _html_tag, content, count=1, flags=re.I)
    if rel.startswith("product/"):
        # Canonical-only guard: product pages carry a Product graph, so
        # never inject the WebPage block; if canonical + og:url already
        # agree with the final URL, leave the page byte-stable.
        canon_m = re.search(r'<link[^>]*rel=["\']canonical["\'][^>]*href=["\']([^"\']*)', content, re.I)
        og_m = re.search(r'<meta[^>]*property=["\']og:url["\'][^>]*content=["\']([^"\']*)', content, re.I)
        if canon_m and canon_m.group(1) == canon and (not og_m or og_m.group(1) == canon):
            return content
    had_canonical = bool(
        re.search(r'\brel\s*=\s*["\']canonical["\']', content, re.IGNORECASE)
    )

    content = _strip_seo_links(content)

    # og:url / twitter:url must agree with the canonical final URL.
    def fix_meta(match: re.Match) -> str:
        tag = match.group(0)
        if re.search(r'(?:property|name)\s*=\s*["\'](?:og:url|twitter:url)["\']', tag, re.IGNORECASE):
            tag = re.sub(
                r'(\bcontent\s*=\s*["\'])[^"\']*(["\'])',
                lambda m: f"{m.group(1)}{canon}{m.group(2)}",
                tag,
                count=1,
                flags=re.IGNORECASE,
            )
        return tag

    content = re.sub(r"<meta\b[^>]*>", fix_meta, content, flags=re.IGNORECASE)

    content, has_eligible = _fix_ld_json(content, lang, canon)

    head_close = re.search(r"</head\s*>", content, re.IGNORECASE)
    if not head_close:
        return content

    inserts: list[str] = []
    if indexable and not has_eligible and not rel.startswith("product/"):
        title_match = re.search(r"<title>(.*?)</title>", content, re.IGNORECASE | re.DOTALL)
        title = html.unescape(re.sub(r"<[^>]+>", "", title_match.group(1))).strip() if title_match else "NEO PULSE HUB"
        webpage = {
            "@context": "https://schema.org",
            "@type": "WebPage",
            "name": title,
            "url": canon,
            "inLanguage": lang,
            "isPartOf": {"@type": "WebSite", "name": "NEO PULSE HUB", "url": f"{BASE_URL}/", "inLanguage": lang},
        }
        inserts.append(
            '<script type="application/ld+json" data-nph-seo="1">'
            + json.dumps(webpage, ensure_ascii=False)
            + "</script>"
        )
    if indexable or had_canonical:
        inserts.append(f'<link rel="canonical" href="{canon}">')
    pair = pairs.get(rel)
    if pair and indexable:
        ar_rel, en_rel = pair
        inserts.append(f'<link rel="alternate" hreflang="ar" href="{final_url(ar_rel)}">')
        inserts.append(f'<link rel="alternate" hreflang="en" href="{final_url(en_rel)}">')
        inserts.append(f'<link rel="alternate" hreflang="x-default" href="{final_url(en_rel)}">')
    if not inserts:
        return content
    block = "\n".join(inserts) + "\n"
    start = head_close.start()
    # Drop indentation before </head> so strip+reinsert is byte-stable.
    while start > 0 and content[start - 1] in " \t":
        start -= 1
    if start == 0 or content[start - 1] != "\n":
        start = head_close.start()
    return content[:start] + block + content[head_close.start():]


def iter_page_paths(root: Path = ROOT) -> list[Path]:
    paths = [p for p in sorted(root.glob("*.html")) if not p.name.startswith("google")]
    for blog_dir in (root / "blog" / "ar", root / "blog" / "en"):
        if blog_dir.is_dir():
            paths.extend(sorted(blog_dir.glob("*.html")))
    # Product pages: canonical/lang enforcement (canonical-only guard in
    # fix_page keeps the Product graph untouched).
    product_dir = root / "product"
    if product_dir.is_dir():
        paths.extend(sorted(product_dir.glob("*.html")))
    return paths


def main() -> int:
    args = set(sys.argv[1:])
    check_mode = "--check" in args
    write_mode = "--write" in args
    if not (check_mode or write_mode):
        print("Usage: fix_international_seo.py --write | --check")
        return 2
    pairs = pair_map()
    changed: list[str] = []
    for path in iter_page_paths():
        rel = path.relative_to(ROOT).as_posix()
        content = path.read_text(encoding="utf-8", errors="ignore")
        fixed = fix_page(rel, content, pairs)
        if fixed != content:
            changed.append(rel)
            if write_mode:
                path.write_text(fixed, encoding="utf-8")
    print(json.dumps(
        {"pairs": len(all_pairs()), "pages_changed": len(changed), "changed": changed},
        ensure_ascii=False,
    ))
    return 1 if check_mode and changed else 0


if __name__ == "__main__":
    sys.exit(main())
