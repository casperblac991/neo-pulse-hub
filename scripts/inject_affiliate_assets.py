#!/usr/bin/env python3
"""
NEO PULSE HUB — Affiliate Injection Script
Automatically injects into every public HTML page (root + blog/ar + blog/en)
at deploy time:
  1. Affiliate disclosure notice (required by Amazon Associates ToS / FTC)
  2. Self-hosted affiliate click tracker (scripts/affiliate-tracker.js)
Safe: idempotent (skips already-injected pages), no external calls, no secrets.

Usage:
  python3 scripts/inject_affiliate_assets.py          # inject
  python3 scripts/inject_affiliate_assets.py --check  # verify only, exit 1 if missing
"""
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]

# Tracker path must be relative to each page's own location:
# root pages use scripts/..., blog pages use ../../scripts/...
def tracker_snippet_for(depth: int) -> str:
    prefix = "../" * depth
    return f'<script src="{prefix}scripts/affiliate-tracker.js" defer></script>'


DISCLOSURE_AR = "يحتوي هذا الموقع على روابط تسويق بالعمولة (أفيليت) — انقر هنا للإفصاح الكامل"
DISCLOSURE_EN = "This site contains affiliate links — click for full disclosure"


def disclosure_snippet(lang: str) -> str:
    # Bilingual pages (lang="ar" with an EN mode) translate via data-ar/data-en;
    # static EN pages link straight to the English disclosure.
    # Clean URL always: language lives in localStorage nph_lang, and a
    # ?lang=en href only creates a duplicate for Google to consolidate.
    href = "/affiliate-disclosure"
    text = DISCLOSURE_EN if lang == "en" else DISCLOSURE_AR
    return (
        '<div id="nph-affiliate-disclosure" style="position:static;'
        'z-index:auto;background:rgba(2,5,16,.95);backdrop-filter:blur(10px);'
        'border-top:1px solid rgba(99,179,237,.25);padding:.55rem 1rem;text-align:center;'
        'font-size:.72rem;line-height:1.5;">'
        f'<a href="{href}" data-ar="{DISCLOSURE_AR}" data-en="{DISCLOSURE_EN}" '
        'style="color:#60a5fa;text-decoration:underline;">'
        f"{text}</a>"
        "</div>"
    )


SKIP_FILES = {
    "affiliate-disclosure.html",  # already a disclosure page
    "404.html",                   # not a public revenue page
}

# Directories to process, with their depth relative to repo root.
PAGE_DIRS = [
    (ROOT, 0),
    (ROOT / "blog" / "ar", 2),
    (ROOT / "blog" / "en", 2),
]


def page_language(html: str) -> str:
    match = re.search(r'<html[^>]*\blang\s*=\s*["\']?([a-zA-Z]{2})', html[:200])
    return match.group(1).lower() if match else "ar"


def process_html(path: Path, depth: int) -> bool:
    """Inject tracker + disclosure banner. Returns True if file changed."""
    try:
        html = path.read_text(encoding="utf-8")
    except (OSError, UnicodeDecodeError):
        return False

    original = html
    changed = False
    tracker = tracker_snippet_for(depth)

    # Normalise tracker to the depth-correct path (blog pages need
    # ../../scripts/...; a wrong-depth src silently breaks affiliate_click).
    stripped = re.sub(
        r'<script[^>]+src="(?:\.\./|/)*scripts/affiliate-tracker\.js"[^>]*></script>\s*',
        "",
        html,
    )
    if stripped != html or "affiliate-tracker.js" not in html:
        html = stripped.replace("</body>", tracker + "\n</body>", 1)
        changed = True
    # GA consent loader on every page (qualify_lead/affiliate_click live in
    # consent.js + tracker); add depth-correct copy where missing.
    if "consent.js" not in html:
        prefix = "../" * depth
        consent = f'<script defer src="{prefix}scripts/consent.js"></script>'
        html = html.replace("</body>", consent + "\n</body>", 1)
        changed = True

    # Disclosure must precede the first affiliate link (FTC / Amazon ToS):
    # relocate any existing banner to right after <body>, else insert there.
    match = re.search(r'<div id="nph-affiliate-disclosure".*?</div>\s*', html, re.S)
    if match:
        snippet = match.group(0).strip()
        snippet = snippet.replace(
            'style="position:fixed;bottom:0;left:0;right:0;z-index:999;',
            'style="position:static;z-index:auto;',
        ).replace('href="/affiliate-disclosure.html"', 'href="/affiliate-disclosure"')\
         .replace('href="/affiliate-disclosure?lang=en"', 'href="/affiliate-disclosure"')
        html = html[:match.start()] + html[match.end():]
    else:
        snippet = disclosure_snippet(page_language(html))
    relocated = re.sub(r'(<body[^>]*>)', lambda m: m.group(1) + "\n" + snippet + "\n", html, count=1)
    if relocated != original:
        html = relocated
        changed = True

    if changed:
        path.write_text(html, encoding="utf-8")
    return html != original


def main() -> int:
    check_mode = "--check" in sys.argv
    changed_files = []
    missing = []
    total = 0

    for directory, depth in PAGE_DIRS:
        if not directory.is_dir():
            continue
        for path in sorted(directory.glob("*.html")):
            if path.name in SKIP_FILES:
                continue
            total += 1
            try:
                html = path.read_text(encoding="utf-8")
            except (OSError, UnicodeDecodeError):
                continue
            disc = html.find("nph-affiliate-disclosure")
            aff = re.search(r'href=["\'][^"\']*(?:amazon\.|aliexpress\.)', html, re.I)
            first_aff = aff.start() if aff else -1
            has_assets = ("affiliate-tracker.js" in html and "consent.js" in html and disc >= 0
                          and (first_aff < 0 or disc < first_aff))
            if check_mode and not has_assets:
                missing.append(str(path.relative_to(ROOT)))
            if not check_mode and process_html(path, depth):
                changed_files.append(str(path.relative_to(ROOT)))

    if check_mode:
        if missing:
            print(f"X {len(missing)} page(s) missing affiliate assets:")
            for name in missing:
                print(f"  ! {name}")
            return 1
        print(f"OK: all {total} public pages carry disclosure + tracker.")
        return 0

    print(f"Processed {total} HTML files (root + blog).")
    if changed_files:
        print(f"Injected affiliate assets into {len(changed_files)} file(s):")
        for name in changed_files:
            print(f"  + {name}")
    else:
        print("No changes needed — all pages already carry disclosure + tracker.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
