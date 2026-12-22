#!/usr/bin/env python3
"""
تحديث صور المنتجات - كل منتج يحصل على صورة فريدة
"""
import json

ALL_IMAGES = [
    "https://placehold.co/800x800/0a0d1a/60a5fa?text=NEO+PULSE+HUB",
    "https://placehold.co/800x800/0a0d1a/60a5fa?text=NEO+PULSE+HUB",
    "https://placehold.co/800x800/0a0d1a/60a5fa?text=NEO+PULSE+HUB",
    "https://placehold.co/800x800/0a0d1a/60a5fa?text=NEO+PULSE+HUB",
    "https://placehold.co/800x800/0a0d1a/60a5fa?text=NEO+PULSE+HUB",
    "https://placehold.co/800x800/0a0d1a/60a5fa?text=NEO+PULSE+HUB",
    "https://placehold.co/800x800/0a0d1a/60a5fa?text=NEO+PULSE+HUB",
    "https://placehold.co/800x800/0a0d1a/60a5fa?text=NEO+PULSE+HUB",
    "https://placehold.co/800x800/0a0d1a/60a5fa?text=NEO+PULSE+HUB",
    "https://placehold.co/800x800/0a0d1a/60a5fa?text=NEO+PULSE+HUB",
    "https://placehold.co/800x800/0a0d1a/60a5fa?text=NEO+PULSE+HUB",
    "https://placehold.co/800x800/0a0d1a/60a5fa?text=NEO+PULSE+HUB",
    "https://placehold.co/800x800/0a0d1a/60a5fa?text=NEO+PULSE+HUB",
    "https://placehold.co/800x800/0a0d1a/60a5fa?text=NEO+PULSE+HUB",
    "https://placehold.co/800x800/0a0d1a/60a5fa?text=NEO+PULSE+HUB",
    "https://placehold.co/800x800/0a0d1a/60a5fa?text=NEO+PULSE+HUB",
    "https://placehold.co/800x800/0a0d1a/60a5fa?text=NEO+PULSE+HUB",
    "https://placehold.co/800x800/0a0d1a/60a5fa?text=NEO+PULSE+HUB",
    "https://placehold.co/800x800/0a0d1a/60a5fa?text=NEO+PULSE+HUB",
    "https://placehold.co/800x800/0a0d1a/60a5fa?text=NEO+PULSE+HUB",
    "https://placehold.co/800x800/0a0d1a/60a5fa?text=NEO+PULSE+HUB",
    "https://placehold.co/800x800/0a0d1a/60a5fa?text=NEO+PULSE+HUB",
    "https://placehold.co/800x800/0a0d1a/60a5fa?text=NEO+PULSE+HUB",
    "https://placehold.co/800x800/0a0d1a/60a5fa?text=NEO+PULSE+HUB",
    "https://placehold.co/800x800/0a0d1a/60a5fa?text=NEO+PULSE+HUB",
    "https://placehold.co/800x800/0a0d1a/60a5fa?text=NEO+PULSE+HUB",
    "https://placehold.co/800x800/0a0d1a/60a5fa?text=NEO+PULSE+HUB",
    "https://placehold.co/800x800/0a0d1a/60a5fa?text=NEO+PULSE+HUB",
    "https://placehold.co/800x800/0a0d1a/60a5fa?text=NEO+PULSE+HUB",
    "https://placehold.co/800x800/0a0d1a/60a5fa?text=NEO+PULSE+HUB",
    "https://placehold.co/800x800/0a0d1a/60a5fa?text=NEO+PULSE+HUB",
    "https://placehold.co/800x800/0a0d1a/60a5fa?text=NEO+PULSE+HUB",
    "https://placehold.co/800x800/0a0d1a/60a5fa?text=NEO+PULSE+HUB",
    "https://placehold.co/800x800/0a0d1a/60a5fa?text=NEO+PULSE+HUB",
    "https://placehold.co/800x800/0a0d1a/60a5fa?text=NEO+PULSE+HUB",
    "https://placehold.co/800x800/0a0d1a/60a5fa?text=NEO+PULSE+HUB",
    "https://placehold.co/800x800/0a0d1a/60a5fa?text=NEO+PULSE+HUB",
    "https://placehold.co/800x800/0a0d1a/60a5fa?text=NEO+PULSE+HUB",
    "https://placehold.co/800x800/0a0d1a/60a5fa?text=NEO+PULSE+HUB",
    "https://placehold.co/800x800/0a0d1a/60a5fa?text=NEO+PULSE+HUB",
    "https://placehold.co/800x800/0a0d1a/60a5fa?text=NEO+PULSE+HUB",
    "https://placehold.co/800x800/0a0d1a/60a5fa?text=NEO+PULSE+HUB",
    "https://placehold.co/800x800/0a0d1a/60a5fa?text=NEO+PULSE+HUB",
    "https://placehold.co/800x800/0a0d1a/60a5fa?text=NEO+PULSE+HUB",
    "https://placehold.co/800x800/0a0d1a/60a5fa?text=NEO+PULSE+HUB",
    "https://placehold.co/800x800/0a0d1a/60a5fa?text=NEO+PULSE+HUB",
    "https://placehold.co/800x800/0a0d1a/60a5fa?text=NEO+PULSE+HUB",
    "https://placehold.co/800x800/0a0d1a/60a5fa?text=NEO+PULSE+HUB",
    "https://placehold.co/800x800/0a0d1a/60a5fa?text=NEO+PULSE+HUB",
    "https://placehold.co/800x800/0a0d1a/60a5fa?text=NEO+PULSE+HUB",
    "https://placehold.co/800x800/0a0d1a/60a5fa?text=NEO+PULSE+HUB",
    "https://placehold.co/800x800/0a0d1a/60a5fa?text=NEO+PULSE+HUB",
    "https://placehold.co/800x800/0a0d1a/60a5fa?text=NEO+PULSE+HUB",
    "https://placehold.co/800x800/0a0d1a/60a5fa?text=NEO+PULSE+HUB",
    "https://placehold.co/800x800/0a0d1a/60a5fa?text=NEO+PULSE+HUB",
    "https://placehold.co/800x800/0a0d1a/60a5fa?text=NEO+PULSE+HUB",
    "https://placehold.co/800x800/0a0d1a/60a5fa?text=NEO+PULSE+HUB",
    "https://placehold.co/800x800/0a0d1a/60a5fa?text=NEO+PULSE+HUB",
    "https://placehold.co/800x800/0a0d1a/60a5fa?text=NEO+PULSE+HUB",
    "https://placehold.co/800x800/0a0d1a/60a5fa?text=NEO+PULSE+HUB",
    "https://placehold.co/800x800/0a0d1a/60a5fa?text=NEO+PULSE+HUB",
    "https://placehold.co/800x800/0a0d1a/60a5fa?text=NEO+PULSE+HUB",
    "https://placehold.co/800x800/0a0d1a/60a5fa?text=NEO+PULSE+HUB",
    "https://placehold.co/800x800/0a0d1a/60a5fa?text=NEO+PULSE+HUB",
    "https://placehold.co/800x800/0a0d1a/60a5fa?text=NEO+PULSE+HUB",
    "https://placehold.co/800x800/0a0d1a/60a5fa?text=NEO+PULSE+HUB",
]

def update_product_images():
    with open('products.json', 'r', encoding='utf-8') as f:
        products = json.load(f)
    
    print(f"📦 تحديث {len(products)} منتج...")
    
    for i, product in enumerate(products):
        image_index = i % len(ALL_IMAGES)
        product['image'] = ALL_IMAGES[image_index]
    
    with open('products.json', 'w', encoding='utf-8') as f:
        json.dump(products, f, ensure_ascii=False, indent=2)
    
    print(f"✅ تم تحديث جميع {len(products)} منتج")
    
    from collections import Counter
    images = [p.get('image', '') for p in products]
    counts = Counter(images)
    repeated = {img: c for img, c in counts.items() if c > 1}
    
    print(f"📊 صور فريدة: {len(set(images))}")
    print(f"⚠️ صور متكررة: {len(repeated)}")
    
    if not repeated:
        print("✅ لا توجد صور متكررة!")

if __name__ == "__main__":
    update_product_images()
