#!/usr/bin/env python3
"""Image hygiene for products.json (runs during catalog normalization).

Exact-photo rule: a product image may only be shown when it is a documented
exact photo of that product (image_exact is True). Generic/stock photos
(e.g. Unsplash category pools) must never be presented as the product, so
non-exact products get the clearly branded NEO PULSE HUB placeholder and
any generic URLs are stripped from their galleries. Exact products keep
their single documented photo.
"""
from __future__ import annotations

import json
import re
import sys
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parents[1]
CATALOG_PATH = ROOT / "products.json"
PLACEHOLDER = "https://placehold.co/800x800/0a0d1a/60a5fa?text=NEO+PULSE+HUB"
GENERIC_PATTERNS = re.compile(r"unsplash|placehold\.co|via\.placeholder", re.IGNORECASE)


def is_generic(url: str) -> bool:
    return bool(url and GENERIC_PATTERNS.search(url))


def fix_product_gallery(product: dict[str, Any], index: int) -> dict[str, Any]:
    image = str(product.get("image", "") or "")
    if product.get("image_exact") is True and image and not is_generic(image):
        product["gallery"] = [image]
        return product
    # Not a documented exact photo: keep only non-generic gallery entries
    # (they stay hidden from the storefront until verified exact), and use
    # the branded placeholder as the visible image. Never invent a photo.
    gallery = product.get("gallery") if isinstance(product.get("gallery"), list) else []
    kept = [str(u) for u in gallery if str(u).strip() and not is_generic(str(u))]
    if image and not is_generic(image) and image not in kept:
        kept = [image] + kept
    product["image"] = PLACEHOLDER
    product["gallery"] = [PLACEHOLDER] + [u for u in kept if u != PLACEHOLDER]
    return product


def main() -> int:
    data = json.loads(CATALOG_PATH.read_text(encoding="utf-8"))
    if not isinstance(data, list):
        print("products.json must contain a JSON array", file=sys.stderr)
        return 1
    fixed = 0
    for index, product in enumerate(data):
        if not isinstance(product, dict):
            continue
        before = json.dumps([product.get("image"), product.get("gallery")], ensure_ascii=False)
        fix_product_gallery(product, index)
        after = json.dumps([product.get("image"), product.get("gallery")], ensure_ascii=False)
        if before != after:
            fixed += 1
    CATALOG_PATH.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(json.dumps({"products_total": len(data), "galleries_fixed": fixed}, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    sys.exit(main())
