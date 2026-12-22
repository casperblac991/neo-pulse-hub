#!/usr/bin/env python3
"""Self-generating sitemap for NEO PULSE HUB.

Scans indexable pages and regenerates sitemap.xml. Canonical rules:
root index is listed as /, directory indexes as their directory URL,
every other page in its final extensionless form (Cloudflare Pages
308-redirects *.html to the extensionless URL), and duplicate/generic
utility pages are excluded so Search Console does not receive
alternate-canonical or duplicate URLs from the sitemap. Real AR/EN
pairs (see fix_international_seo.PAIRS) carry xhtml:link hreflang
alternates (ar / en / x-default=en); unpaired pages carry none.
"""
from __future__ import annotations

import json
import re
import subprocess
import sys
from datetime import datetime, timezone
from pathlib import Path
from xml.sax.saxutils import escape
sys.path.insert(0, str(Path(__file__).resolve().parent))
from fix_international_seo import final_url, pair_map  # noqa: E402

ROOT = Path(__file__).resolve().parents[1]
SITEMAP_PATH = ROOT / "sitemap.xml"
BASE_URL = "https://neo-pulse-hub.it.com"

EXCLUDE = {
    "404.html", "thank-you.html", "test.html", "blog_template.html",
    "checkout.html", "clicks-analytics.html", "email-collector.html",
    "affiliate-products.html", "products_rebuilt.html", "store.html",
    "thanks.html", "track.html",
    # Duplicate or generic shells: blog.html and blog/ar|en/ are canonical
    # indexes; product-detail needs a query/id; review/site-index are thin
    # duplicate utility pages that compete with real guides.
    # site-index.html is the indexable hub linking key pages (2026-12-22).
    "blog_index_ar.html", "blog_index_en.html", "product-detail.html",
    "review.html",
    # Duplicate of the Arabic blog index (/blog); canonicalises there.
    "blog/ar/index.html",
}
CHANGEFREQ = {"index.html": "daily", "deals-of-the-hour.html": "hourly", "black-friday.html": "daily"}
PRIORITY = {"index.html": "1.0", "products.html": "0.9", "black-friday.html": "0.9", "blog.html": "0.8", "blog/en/index.html": "0.8",
            "buying-checklist.html": "0.9", "travel-kit.html": "0.9", "price-drop-checker.html": "0.9", "guides.html": "0.8"}


def git_lastmod(path: Path) -> str | None:
    try:
        result = subprocess.run(
            ["git", "log", "-1", "--format=%cI", "--", str(path.relative_to(ROOT))],
            cwd=ROOT, capture_output=True, text=True, timeout=5,
        )
        if result.returncode == 0 and result.stdout.strip():
            return result.stdout.strip()[:10]
    except (subprocess.SubprocessError, OSError):
        pass
    return None


def file_lastmod(path: Path) -> str:
    try:
        stamp = path.stat().st_mtime
        return datetime.fromtimestamp(stamp, tz=timezone.utc).strftime("%Y-%m-%d")
    except OSError:
        return datetime.now(timezone.utc).strftime("%Y-%m-%d")


def is_noindex(path: Path) -> bool:
    try:
        text = path.read_text(encoding="utf-8", errors="ignore")
        return bool(re.search(r'<meta[^>]+name=["\']robots["\'][^>]*content=["\'][^"\']*noindex', text, re.I))
    except OSError:
        return False


def iter_pages() -> list[Path]:
    pages = []
    for path in sorted(ROOT.glob("*.html")):
        if path.name in EXCLUDE or path.name.startswith("google") or is_noindex(path):
            continue
        pages.append(path)
    for blog_dir in (ROOT / "blog" / "ar", ROOT / "blog" / "en"):
        if blog_dir.is_dir():
            for path in sorted(blog_dir.glob("*.html")):
                rel = path.relative_to(ROOT).as_posix()
                if rel not in EXCLUDE and not is_noindex(path):
                    pages.append(path)
    return pages


def canonical_loc(rel: str) -> str:
    # Final extensionless URL (see fix_international_seo.final_url).
    return final_url(rel)


def dirty_paths() -> set[str]:
    """Repo-relative paths modified in the working tree (not yet committed)."""
    try:
        # -z: NUL-delimited, paths unquoted (Arabic filenames stay intact).
        result = subprocess.run(
            ["git", "status", "--porcelain", "-z"],
            cwd=ROOT, capture_output=True, text=True, timeout=10,
        )
    except (subprocess.SubprocessError, OSError):
        return set()
    paths = set()
    entries = result.stdout.split("\0")
    index = 0
    while index < len(entries):
        line = entries[index]
        index += 1
        if len(line) < 4:
            continue
        status, entry = line[:2], line[3:]
        if "R" in status or "C" in status:
            index += 1  # rename/copy source path follows as its own field
        if entry:
            paths.add(entry)
    return paths


def build_sitemap() -> str:
    urls: list[str] = []
    seen: set[str] = set()
    pairs = pair_map()
    dirty = dirty_paths()
    today = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    for path in iter_pages():
        rel = path.relative_to(ROOT).as_posix()
        loc = canonical_loc(rel)
        if loc in seen:
            continue
        seen.add(loc)
        # A page edited in this working tree changed today, even though
        # its last commit is older.
        lastmod = today if rel in dirty else (git_lastmod(path) or file_lastmod(path))
        changefreq = CHANGEFREQ.get(path.name, "weekly")
        priority = PRIORITY.get(rel, "0.7")
        alternates = ""
        pair = pairs.get(rel)
        if pair:
            ar_rel, en_rel = pair
            for hreflang, target in (("ar", ar_rel), ("en", en_rel), ("x-default", en_rel)):
                alternates += (
                    f'    <xhtml:link rel="alternate" hreflang="{hreflang}" '
                    f'href="{escape(final_url(target))}"/>\n'
                )
        urls.append(
            "  <url>\n"
            f"    <loc>{escape(loc)}</loc>\n"
            + alternates
            + f"    <lastmod>{lastmod}</lastmod>\n"
            f"    <changefreq>{changefreq}</changefreq>\n"
            f"    <priority>{priority}</priority>\n"
            "  </url>"
        )
    return (
        '<?xml version="1.0" encoding="UTF-8"?>\n'
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" '
        'xmlns:xhtml="http://www.w3.org/1999/xhtml">\n'
        + "\n".join(urls)
        + "\n</urlset>\n"
    )


def main() -> int:
    args = set(sys.argv[1:])
    check_mode = "--check" in args
    write_mode = "--write" in args
    if not (check_mode or write_mode):
        print("Usage: generate_sitemap.py --write | --check")
        return 2
    content = build_sitemap()
    count = content.count("<loc>")
    if check_mode:
        current = SITEMAP_PATH.read_text(encoding="utf-8") if SITEMAP_PATH.exists() else ""
        if current != content:
            print(f"X sitemap.xml is stale ({current.count('<loc>')} urls, expected {count})")
            return 1
        print(f"OK: sitemap.xml current with {count} urls.")
        return 0
    SITEMAP_PATH.write_text(content, encoding="utf-8")
    print(json.dumps({"sitemap_urls": count, "output": str(SITEMAP_PATH)}, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    sys.exit(main())
