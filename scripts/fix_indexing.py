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
from urllib.parse import quote, unquote, urljoin, urlparse

ROOT = Path(__file__).resolve().parents[1]
HOSTS = {"neo-pulse-hub.it.com", "neo-pulse-hub.it.com"}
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
}

REDIRECTS = """# Indexing consolidation 2026-12-22: dead/duplicate GSC URLs -> canonical.
# (Cloudflare Pages: rules for paths with a static file may be shadowed by
# the file, whose canonical already points at the same target; rules for
# dead paths - privacy-policy, market-intelligence - always apply.)
/privacy-policy /privacy 301
/privacy-policy.html /privacy 301
/blog/ar/market-intelligence/* /blog 301
/blog_index_ar /blog 301
/blog_index_ar.html /blog 301
/blog_index_en /blog/en/ 301
/blog_index_en.html /blog/en/ 301
/blog/ar /blog 301
/blog/ar/ /blog 301
/blog/ar/index.html /blog 301
/store /products 301
/store.html /products 301
/affiliate-products /products 301
/affiliate-products.html /products 301
"""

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

SITE_INDEX_GROUP = """<section class="groups" data-nph-key-pages="1" style="margin-top:1rem"><article class="group"><h2>أدوات الأسعار والأدلة</h2><p>صفحات أساسية للقرار قبل الشراء.</p><a href="/price-drop-checker"><span>متتبع انخفاض الأسعار</span><small>أداة</small></a><a href="/price-comparison"><span>مقارنة الأسعار</span><small>أداة</small></a><a href="/latest-technologies"><span>أحدث التقنيات</span><small>مقال</small></a><a href="/how-we-test"><span>كيف نختبر</span><small>منهجية</small></a><a href="/blog"><span>المدونة العربية</span><small>مقالات</small></a><a href="/blog/en/"><span>English blog</span><small>Articles</small></a></article></section>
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
    out = quote(path, safe="/-._~")
    if u.query:
        out += "?" + u.query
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
    if rel == "site-index.html" and 'data-nph-key-pages' not in text:
        if '<p class="foot">' in text:
            text = text.replace('<p class="foot">', SITE_INDEX_GROUP + '<p class="foot">', 1)
            count += 1
    return text, count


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
    redirects_path = ROOT / "_redirects"
    current = redirects_path.read_text(encoding="utf-8") if redirects_path.exists() else ""
    if "/privacy-policy" not in current:
        changed_files += 1
        total += 1
        if write:
            redirects_path.write_text(current.rstrip("\n") + "\n" + REDIRECTS, encoding="utf-8")
    print(f"{'wrote' if write else 'would change'}: {changed_files} files, {total} link/strip/redirect fixes")
    return 0 if write or changed_files == 0 else 1


if __name__ == "__main__":
    sys.exit(main())
