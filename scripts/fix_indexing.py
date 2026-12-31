#!/usr/bin/env python3
"""Indexing consolidation for NEO PULSE HUB (idempotent, 2026-12-22).

Search Console (indexed 153 / not indexed 98: Discovered 55, Crawled 21,
alternate-canonical 10, duplicate-no-canonical 4, redirect 4, 5xx 2,
noindex 1, 404 1) traced to fixable on-site signals:

  * Internal <a> links still used .html / duplicate-shell URLs
    (blog_index_ar x40 pages, blog_index_en x38, /blog/ar/ x26,
    /store, /affiliate-products), so Google kept discovering redirect /
    alternate-canonical copies instead of the canonical final URLs.
    -> Rewrite every internal anchor in indexable pages to the canonical
       extensionless URL (query/fragment preserved).
  * Key root pages (price-drop-checker, price-comparison,
    latest-technologies, explore, guides...) had 1-2 inlinks.
    -> Add a marked key-pages strip to the AR/EN blog indexes and a
       key-tools group to the site-index hub (itself now indexable and
       in the sitemap; see generate_sitemap.py).
  * Dead GSC URLs /privacy-policy.html and
    /blog/ar/market-intelligence/ai-translation... are handled by 301s
    in _redirects (maintained by this script too).

Related-article inlink balance lives in auto_internal_links.py.
Canonical/hreflang/sitemap live in fix_international_seo.py +
generate_sitemap.py. Run all three, in that order, after adding pages.

Usage: python3 scripts/fix_indexing.py --write | --check
"""
from __future__ import annotations

import re
import sys
from pathlib import Path
from urllib.parse import parse_qsl, quote, unquote, urlencode, urljoin, urlparse

ROOT = Path(__file__).resolve().parents[1]
HOSTS = {"neo-pulse-hub.it.com", "www.neo-pulse-hub.it.com"}
ASSET_RE = re.compile(r"\.(css|js|mjs|png|jpe?g|gif|svg|webp|ico|xml|txt|json|woff2?|mp4|pdf)$", re.I)
ANCHOR_RE = re.compile(r'(<a\b[^>]*?\bhref=)(["\'])(.*?)\2', re.I | re.S)

# Duplicate / dead URL -> canonical final URL.
PATH_MAP = {
    "/index": "/", "/index.html": "/",
    "/blog_index_ar": "/blog", "/blog_index_ar.html": "/blog",
    "/blog_index_en": "/blog/en/", "/blog_index_en.html": "/blog/en/",
    "/blog/ar": "/blog", "/blog/ar/": "/blog", "/blog/ar/index.html": "/blog",
    "/blog/en": "/blog/en/", "/blog/en/index.html": "/blog/en/",
    "/store": "/products", "/store.html": "/products",
    "/affiliate-products": "/products", "/affiliate-products.html": "/products",
    "/privacy-policy": "/privacy", "/privacy-policy.html": "/privacy",
    "/product": "/products", "/product/": "/products",
    "/review": "/blog", "/review.html": "/blog",
    "/products_rebuilt": "/products", "/products_rebuilt.html": "/products",
    "/blog/": "/blog",
    "/improvements/best-smartwatches-guide": "/best-smartwatches-guide",
    "/improvements/best-smartwatches-guide.html": "/best-smartwatches-guide",
}

# Every rule that must exist in _redirects (synced to the live file
# 2026-12-31 + duplicate-shell rules). main() appends only missing rules,
# never duplicates, and never re-adds a stale partial block.
REDIRECT_RULES = [
    "/favicon.ico /favicon.svg 200",
    "/privacy-policy /privacy 301",
    "/privacy-policy.html /privacy 301",
    "/blog/ar/market-intelligence/* /blog 301",
    "/blog_index_ar /blog 301",
    "/blog_index_ar.html /blog 301",
    "/blog_index_en /blog/en/ 301",
    "/blog_index_en.html /blog/en/ 301",
    "/blog/ar /blog 301",
    "/blog/ar/ /blog 301",
    "/blog/ar/index.html /blog 301",
    "/blog/ar/index /blog 301",
    "/blog/en/index /blog/en/ 301",
    "/blog/en/index.html /blog/en/ 301",
    "/blog/en/sony-wh-1000xm5-vs-bose-qc-ultra.html /blog/en/ 301",
    "/blog/en/sony-wh-1000xm5-vs-bose-qc-ultra /blog/en/ 301",
    "/store /products 301",
    "/store.html /products 301",
    "/affiliate-products /products 301",
    "/affiliate-products.html /products 301",
    "/dashboard /app 200",
    "/dashboard/ /app 200",
    "/copilot /app 200",
    "/copilot/ /app 200",
    "/product /products 301",
    "/product/ /products 301",
    "/review /blog 301",
    "/review.html /blog 301",
    "/products_rebuilt /products 301",
    "/products_rebuilt.html /products 301",
    "/improvements/* /best-smartwatches-guide 301",
    "/docs/* /site-index 301",
    "/platform-audit /site-index 301",
    "/platform-audit/* /site-index 301",
]

# Duplicate shells outside every generator scan: keep the files, kill
# indexation with noindex + a clean canonical (static files may shadow
# the _redirects rules above on Cloudflare Pages).
SHELLS = {
    "improvements/best-smartwatches-guide.html":
        "https://neo-pulse-hub.it.com/best-smartwatches-guide",
    "docs/reports/EMAIL_TEMPLATE_CAMPAIGN.html":
        "https://neo-pulse-hub.it.com/site-index",
    "platform-audit/index.html":
        "https://neo-pulse-hub.it.com/site-index",
}

AR_STRIP = """<nav data-nph-key-pages="1" aria-label="أدوات وأدلة أساسية" style="max-width:1100px;margin:2rem auto;padding:1.2rem 1.4rem;background:#0a0d1a;border:1px solid rgba(99,179,237,.2);border-radius:14px;line-height:2">
<h2 style="font-size:1.05rem;font-weight:800;margin:0 0 .5rem">أدوات وأدلة أساسية</h2>
<p style="margin:0">
<a href="/price-drop-checker">متتبع انخفاض الأسعار</a> ·
<a href="/price-comparison">مقارنة الأسعار</a> ·
<a href="/latest-technologies">أحدث التقنيات</a> ·
<a href="/explore">استكشف حسب هدفك</a> ·
<a href="/guides">أدلة الشراء</a> ·
<a href="/best-smartwatches-guide">دليل الساعات الذكية</a> ·
<a href="/smartwatch-buying-guide">كيف تختار ساعة ذكية</a> ·
<a href="/how-to-choose-smartwatch-2026">دليل الساعات 2026</a> ·
<a href="/how-we-test">كيف نختبر</a> ·
<a href="/products">المنتجات</a> ·
<a href="/site-index">فهرس الموقع</a>
</p></nav>
"""

EN_STRIP = """<nav data-nph-key-pages="1" aria-label="Key English guides" style="max-width:1100px;margin:2rem auto;padding:1.2rem 1.4rem;background:#0a0d1a;border:1px solid rgba(99,179,237,.2);border-radius:14px;line-height:2">
<h2 style="font-size:1.05rem;font-weight:800;margin:0 0 .5rem">Key English guides</h2>
<p style="margin:0">
<a href="/blog/en/best-smartwatches-2026-global-guide">Best smartwatches 2026</a> ·
<a href="/blog/en/best-wireless-earbuds-2026-global-guide">Best wireless earbuds 2026</a> ·
<a href="/blog/en/best-gan-chargers-2026-global-guide">Best GaN chargers 2026</a> ·
<a href="/blog/en/best-power-bank-for-travel-2026-global-guide">Best travel power banks 2026</a> ·
<a href="/blog/en/gan-fast-charger-buying-guide">GaN charger buying guide</a> ·
<a href="/blog/en/robot-vacuum-buying-guide">Robot vacuum buying guide</a> ·
<a href="/products">Products</a> ·
<a href="/site-index">Site index</a>
</p></nav>
"""

SITE_INDEX_GROUP = """<section class="groups" data-nph-key-pages="1" style="margin-top:1rem"><article class="group"><h2>أدوات الأسعار والأدلة</h2><p>صفحات أساسية للقرار قبل الشراء.</p><a href="/price-drop-checker"><span>متتبع انخفاض الأسعار</span><small>أداة</small></a><a href="/price-comparison"><span>مقارنة الأسعار</span><small>أداة</small></a><a href="/latest-technologies"><span>أحدث التقنيات</span><small>مقال</small></a><a href="/how-we-test"><span>كيف نختبر</span><small>منهجية</small></a><a href="/acer-ohw355"><span>Acer OHW355 سماعات أطفال</span><small>دليل</small></a><a href="/acer-ohr815"><span>Acer OHR815 Cat Ear</span><small>دليل</small></a><a href="/soundcore-q20i"><span>Soundcore Q20i ANC</span><small>دليل</small></a><a href="/blog"><span>المدونة العربية</span><small>مقالات</small></a><a href="/blog/en/"><span>English blog</span><small>Articles</small></a></article></section>
"""


def page_url_path(rel: str) -> str:
    if rel == "index.html":
        return "/"
    if rel.endswith("/index.html"):
        return "/" + rel[: -len("index.html")]
    return "/" + rel[: -len(".html")]


def canonical_href(href: str, base_path: str) -> str | None:
    href = href.strip()
    if not href or href.startswith(("#", "mailto:", "tel:", "javascript:", "data:")):
        return None
    if "${" in href.split("?")[0] or "{{" in href:
        return None  # JS template path segment; leave untouched
    if "'" in href or '"' in href or " + " in href or href.startswith("$"):
        return None  # JS string-concat href (' + AL.escapeHtml(url) + '), not a URL
    joined = urljoin("https://neo-pulse-hub.it.com" + base_path, href)
    u = urlparse(joined)
    if u.netloc not in HOSTS:
        return None
    path = unquote(u.path)
    if ASSET_RE.search(path):
        return None
    path = PATH_MAP.get(path, path)
    if path.endswith(".html"):
        path = path[: -len(".html")]
    if path == "/index":
        path = "/"
    # Trailing slash only survives on the home page and the EN blog index;
    # every other final URL is slash-free (a slash link is a redirect).
    if path not in ("/", "/blog/en/") and path.endswith("/"):
        path = path.rstrip("/") or "/"
    out = quote(path, safe="/-._~")
    # lang/v only duplicate the same page (language lives in localStorage
    # nph_lang); drop them, keep any other query params.
    query = urlencode([(k, v) for k, v in parse_qsl(u.query, keep_blank_values=True)
                       if k not in ("lang", "v")])
    if query:
        out += "?" + query
    if u.fragment:
        out += "#" + u.fragment
    return out


def iter_pages() -> list[Path]:
    pages = []
    # checkout/thanks/track/black-friday/blog_index_* stay in scope so their
    # internal links keep canonical extensionless form (2026-12-27 audit).
    skip = {"404.html", "blog_template.html", "clicks-analytics.html",
            "email-collector.html", "affiliate-products.html", "products_rebuilt.html",
            "store.html", "product-detail.html", "review.html"}
    for p in sorted(ROOT.glob("*.html")):
        if p.name not in skip and not p.name.startswith("google"):
            pages.append(p)
    for d in (ROOT / "blog" / "ar", ROOT / "blog" / "en", ROOT / "product"):
        if d.is_dir():
            pages.extend(sorted(d.glob("*.html")))
    return pages


def fix_page(path: Path) -> tuple[str, int]:
    rel = path.relative_to(ROOT).as_posix()
    base = page_url_path(rel)
    text = path.read_text(encoding="utf-8", errors="ignore")
    count = 0

    def repl(m: re.Match) -> str:
        nonlocal count
        new = canonical_href(m.group(3), base)
        # Already-canonical absolute URLs (e.g. related-article links from
        # auto_internal_links.py) stay as they are: idempotent, no ping-pong.
        if new is None or new == m.group(3) or m.group(3) == "https://neo-pulse-hub.it.com" + new:
            return m.group(0)
        count += 1
        return f"{m.group(1)}{m.group(2)}{new}{m.group(2)}"

    text = ANCHOR_RE.sub(repl, text)

    # Duplicate blog-index variants and thin utility shells must stay
    # noindex,follow: their static files shadow the _redirects 301s, so
    # without this they return 200 duplicates (alternate-canonical in GSC).
    if rel in {"blog_index_ar.html", "blog_index_en.html", "blog/ar/index.html",
               "checkout.html", "thanks.html"} and 'name="robots"' not in text:
        text = re.sub(r"(<meta charset[^>]*>)",
                      r'\1\n<meta name="robots" content="noindex,follow">',
                      text, count=1, flags=re.I)
        count += 1

    strip = None
    if rel == "blog.html":
        strip = AR_STRIP
    elif rel == "blog/en/index.html":
        strip = EN_STRIP
    if strip and 'data-nph-key-pages' not in text:
        if "</main>" in text:
            text = text.replace("</main>", strip + "</main>", 1)
        elif "</body>" in text:
            text = text.replace("</body>", strip + "</body>", 1)
        count += 1
    if rel == "site-index.html":
        if 'data-nph-key-pages' not in text:
            if '<p class="foot">' in text:
                text = text.replace('<p class="foot">', SITE_INDEX_GROUP + '<p class="foot">', 1)
                count += 1
        else:
            # Group already injected by an older run: ensure the weak
            # creator-guide pages are linked from it (2-5 inlinks each).
            for href, label in (("/acer-ohw355", "Acer OHW355 سماعات أطفال"),
                                ("/acer-ohr815", "Acer OHR815 Cat Ear"),
                                ("/soundcore-q20i", "Soundcore Q20i ANC"),
                                ("/price-comparison", "مقارنة الأسعار")):
                if f'href="{href}"' not in text.split('data-nph-key-pages', 1)[1].split("</section>", 1)[0]:
                    anchor = f'<a href="{href}"><span>{label}</span><small>دليل</small></a>'
                    gi = text.find("data-nph-key-pages")
                    close = text.find("</article></section>", gi)
                    if close != -1:
                        text = text[:close] + anchor + text[close:]
                        count += 1
    return text, count


def fix_shells(write: bool) -> int:
    """noindex + clean canonical on duplicate shells; client og:url fix."""
    changed = 0
    for rel, canon in SHELLS.items():
        path = ROOT / rel
        if not path.exists():
            continue
        text = path.read_text(encoding="utf-8", errors="ignore")
        new = text
        if not re.search(r'<meta[^>]*name=["\']robots["\']', new, re.I):
            new = re.sub(r"(<meta charset[^>]*>)",
                         r'\1\n<meta name="robots" content="noindex,follow">',
                         new, count=1, flags=re.I)
            if 'name="robots"' not in new:  # no charset meta: after <head>
                new = re.sub(r"(<head[^>]*>)",
                             r'\1\n<meta name="robots" content="noindex,follow">',
                             new, count=1, flags=re.I)
        if re.search(r'<link[^>]*rel=["\']canonical["\']', new, re.I):
            new = re.sub(r'(<link[^>]*rel=["\']canonical["\'][^>]*href=["\'])[^"\']*(["\'])',
                         lambda m: m.group(1) + canon + m.group(2), new, count=1, flags=re.I)
        else:
            new = re.sub(r'(<meta name="robots" content="noindex,follow">)',
                         r'\1\n<link rel="canonical" href="' + canon + '">',
                         new, count=1)
        if new != text:
            changed += 1
            if write:
                path.write_text(new, encoding="utf-8")
    client = ROOT / "client" / "index.html"
    if client.exists():
        text = client.read_text(encoding="utf-8", errors="ignore")
        new = re.sub(r'(<meta[^>]*property=["\']og:url["\'][^>]*content=["\'])[^"\']*(["\'])',
                     r"\g<1>https://neo-pulse-hub.it.com/client/\g<2>", text, count=1, flags=re.I)
        if new != text:
            changed += 1
            if write:
                client.write_text(new, encoding="utf-8")
    return changed


def main() -> int:
    args = set(sys.argv[1:])
    if not ({"--write", "--check"} & args):
        print("Usage: fix_indexing.py --write | --check")
        return 2
    write = "--write" in args
    changed_files = 0
    total = 0
    for path in iter_pages():
        new_text, count = fix_page(path)
        if count:
            changed_files += 1
            total += count
            if write:
                path.write_text(new_text, encoding="utf-8")
    shell_changes = fix_shells(write)
    changed_files += shell_changes
    total += shell_changes
    redirects_path = ROOT / "_redirects"
    current = redirects_path.read_text(encoding="utf-8") if redirects_path.exists() else ""
    existing = {line.strip() for line in current.splitlines()}
    missing = [rule for rule in REDIRECT_RULES if rule not in existing]
    if missing:
        changed_files += 1
        total += len(missing)
        if write:
            block = "\n# Indexing consolidation: duplicate shells + legacy URLs.\n" + "\n".join(missing) + "\n"
            redirects_path.write_text(current.rstrip("\n") + "\n" + block, encoding="utf-8")
    print(f"{'wrote' if write else 'would change'}: {changed_files} files, {total} link/strip/redirect fixes")
    return 0 if write or changed_files == 0 else 1


if __name__ == "__main__":
    sys.exit(main())
