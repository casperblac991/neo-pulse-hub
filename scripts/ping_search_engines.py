#!/usr/bin/env python3
"""Notify search engines of changed URLs via IndexNow (Bing/Yandex et al.).

Google/Bing sitemap ping endpoints were retired (2023); IndexNow is the
supported push channel. The key file is served at the site root:
https://neo-pulse-hub.it.com/3afde1708dfb8afcf51b373d8a62d2b9.txt
Usage: ping_search_engines.py [url ...]  (default: priority pages)
"""
import json
import sys
import urllib.request

HOST = "neo-pulse-hub.it.com"
KEY = "3afde1708dfb8afcf51b373d8a62d2b9"
DEFAULT_URLS = [
    "https://neo-pulse-hub.it.com/",
    "https://neo-pulse-hub.it.com/products",
    "https://neo-pulse-hub.it.com/blog",
    "https://neo-pulse-hub.it.com/buying-checklist",
    "https://neo-pulse-hub.it.com/travel-kit",
    "https://neo-pulse-hub.it.com/price-drop-checker",
    "https://neo-pulse-hub.it.com/sitemap.xml",
]


def main() -> int:
    urls = sys.argv[1:] or DEFAULT_URLS
    payload = json.dumps({
        "host": HOST,
        "key": KEY,
        "keyLocation": f"https://{HOST}/{KEY}.txt",
        "urlList": urls,
    }).encode()
    req = urllib.request.Request(
        "https://api.indexnow.org/indexnow",
        data=payload,
        headers={"Content-Type": "application/json; charset=utf-8"},
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=15) as resp:
            print(f"IndexNow: {resp.status} for {len(urls)} URL(s)")
            return 0 if resp.status in (200, 202) else 1
    except Exception as exc:  # noqa: BLE001 - report, never fail the pipeline
        print(f"IndexNow failed: {exc}")
        return 0


if __name__ == "__main__":
    sys.exit(main())
