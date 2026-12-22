import json
import os
import random
from pathlib import Path

# بديل العلامة فقط — لا صور عامة تُعرض كمنتج (قاعدة الصورة الدقيقة)
TECH_IMAGES = {
    "smartwatch": [
        "https://placehold.co/800x800/0a0d1a/60a5fa?text=NEO+PULSE+HUB",
        "https://placehold.co/800x800/0a0d1a/60a5fa?text=NEO+PULSE+HUB",
        "https://placehold.co/800x800/0a0d1a/60a5fa?text=NEO+PULSE+HUB",
        "https://placehold.co/800x800/0a0d1a/60a5fa?text=NEO+PULSE+HUB",
        "https://placehold.co/800x800/0a0d1a/60a5fa?text=NEO+PULSE+HUB",
        "https://placehold.co/800x800/0a0d1a/60a5fa?text=NEO+PULSE+HUB",
        "https://placehold.co/800x800/0a0d1a/60a5fa?text=NEO+PULSE+HUB",
        "https://placehold.co/800x800/0a0d1a/60a5fa?text=NEO+PULSE+HUB",
        "https://placehold.co/800x800/0a0d1a/60a5fa?text=NEO+PULSE+HUB",
        "https://placehold.co/800x800/0a0d1a/60a5fa?text=NEO+PULSE+HUB"
    ],
    "headphones": [
        "https://placehold.co/800x800/0a0d1a/60a5fa?text=NEO+PULSE+HUB",
        "https://placehold.co/800x800/0a0d1a/60a5fa?text=NEO+PULSE+HUB",
        "https://placehold.co/800x800/0a0d1a/60a5fa?text=NEO+PULSE+HUB",
        "https://placehold.co/800x800/0a0d1a/60a5fa?text=NEO+PULSE+HUB",
        "https://placehold.co/800x800/0a0d1a/60a5fa?text=NEO+PULSE+HUB",
        "https://placehold.co/800x800/0a0d1a/60a5fa?text=NEO+PULSE+HUB",
        "https://placehold.co/800x800/0a0d1a/60a5fa?text=NEO+PULSE+HUB",
        "https://placehold.co/800x800/0a0d1a/60a5fa?text=NEO+PULSE+HUB",
        "https://placehold.co/800x800/0a0d1a/60a5fa?text=NEO+PULSE+HUB",
        "https://placehold.co/800x800/0a0d1a/60a5fa?text=NEO+PULSE+HUB"
    ],
    "smart-home": [
        "https://placehold.co/800x800/0a0d1a/60a5fa?text=NEO+PULSE+HUB",
        "https://placehold.co/800x800/0a0d1a/60a5fa?text=NEO+PULSE+HUB",
        "https://placehold.co/800x800/0a0d1a/60a5fa?text=NEO+PULSE+HUB",
        "https://placehold.co/800x800/0a0d1a/60a5fa?text=NEO+PULSE+HUB",
        "https://placehold.co/800x800/0a0d1a/60a5fa?text=NEO+PULSE+HUB",
        "https://placehold.co/800x800/0a0d1a/60a5fa?text=NEO+PULSE+HUB",
        "https://placehold.co/800x800/0a0d1a/60a5fa?text=NEO+PULSE+HUB",
        "https://placehold.co/800x800/0a0d1a/60a5fa?text=NEO+PULSE+HUB",
        "https://placehold.co/800x800/0a0d1a/60a5fa?text=NEO+PULSE+HUB",
        "https://placehold.co/800x800/0a0d1a/60a5fa?text=NEO+PULSE+HUB"
    ],
    "laptop": [
        "https://placehold.co/800x800/0a0d1a/60a5fa?text=NEO+PULSE+HUB",
        "https://placehold.co/800x800/0a0d1a/60a5fa?text=NEO+PULSE+HUB",
        "https://placehold.co/800x800/0a0d1a/60a5fa?text=NEO+PULSE+HUB",
        "https://placehold.co/800x800/0a0d1a/60a5fa?text=NEO+PULSE+HUB",
        "https://placehold.co/800x800/0a0d1a/60a5fa?text=NEO+PULSE+HUB",
        "https://placehold.co/800x800/0a0d1a/60a5fa?text=NEO+PULSE+HUB",
        "https://placehold.co/800x800/0a0d1a/60a5fa?text=NEO+PULSE+HUB",
        "https://placehold.co/800x800/0a0d1a/60a5fa?text=NEO+PULSE+HUB"
    ],
    "camera": [
        "https://placehold.co/800x800/0a0d1a/60a5fa?text=NEO+PULSE+HUB",
        "https://placehold.co/800x800/0a0d1a/60a5fa?text=NEO+PULSE+HUB",
        "https://placehold.co/800x800/0a0d1a/60a5fa?text=NEO+PULSE+HUB",
        "https://placehold.co/800x800/0a0d1a/60a5fa?text=NEO+PULSE+HUB",
        "https://placehold.co/800x800/0a0d1a/60a5fa?text=NEO+PULSE+HUB"
    ],
    "other": [
        "https://placehold.co/800x800/0a0d1a/60a5fa?text=NEO+PULSE+HUB",
        "https://placehold.co/800x800/0a0d1a/60a5fa?text=NEO+PULSE+HUB",
        "https://placehold.co/800x800/0a0d1a/60a5fa?text=NEO+PULSE+HUB",
        "https://placehold.co/800x800/0a0d1a/60a5fa?text=NEO+PULSE+HUB"
    ]
}

# إضافة روابط الصور المحلية المكتشفة سابقاً
LOCAL_IMAGES = [
    "images/products/5AjtpPKrp8e3.jpg",
    "images/products/Gq2JNMnegXco.jpg",
    "images/products/kgRdLhjYdmul.jpg",
    "images/products/z3EeMLnHoL92.jpg",
    "images/products/Lf6rD7HuugSb.jpg",
    "images/products/Nwz8VU3re2bv.jpg",
    "images/products/TvEXUBnP9BjG.jpg",
    "images/products/NLsOdopfrsBX.jpg",
    "images/products/rL6yuZKQseW1.jpg"
]

def get_category_key(category_str):
    c = str(category_str).lower()
    if "watch" in c or "wearable" in c: return "smartwatch"
    if "headphone" in c or "earbud" in c or "audio" in c: return "headphones"
    if "home" in c or "living" in c: return "smart-home"
    if "laptop" in c or "pc" in c or "computer" in c: return "laptop"
    if "camera" in c or "security" in c: return "camera"
    return "other"

def fix_images():
    p_path = Path("products.json")
    if not p_path.exists():
        print("❌ products.json not found")
        return

    with open(p_path, "r", encoding="utf-8") as f:
        products = json.load(f)

    print(f"🔄 Processing {len(products)} products...")
    
    used_images = set()
    
    for i, p in enumerate(products):
        cat = get_category_key(p.get("category", "other"))
        pool = TECH_IMAGES.get(cat, TECH_IMAGES["other"])
        
        # محاولة العثور على صورة فريدة من المسبح
        available = [img for img in pool if img not in used_images]
        if not available:
            # إذا نفدت الصور الفريدة، نستخدم مولد صور عالي الجودة مع نص فريد
            name_en = p.get("name", {}).get("en", f"Product {i}")
            image_url = f"https://placehold.co/800x800/0a0d1a/60a5fa?text={name_en.replace(' ', '+')}"
        else:
            image_url = random.choice(available)
        
        # أحياناً نستخدم الصور المحلية لزيادة المصداقية
        if i < len(LOCAL_IMAGES) and LOCAL_IMAGES[i] not in used_images:
            image_url = LOCAL_IMAGES[i]
            
        p["image"] = image_url
        used_images.add(image_url)
        
        # تحديث المعرض أيضاً ليكون فريداً
        p["gallery"] = [
            image_url,
            f"https://placehold.co/800x800/0a0d1a/60a5fa?text={cat.replace('-', '+')}+View+1",
            f"https://placehold.co/800x800/0a0d1a/60a5fa?text={cat.replace('-', '+')}+View+2"
        ]

    with open(p_path, "w", encoding="utf-8") as f:
        json.dump(products, f, ensure_ascii=False, indent=2)

    # تحديث مجمع المنتجات أيضاً
    pool_path = Path("products_pool.json")
    if pool_path.exists():
        with open(pool_path, "r", encoding="utf-8") as f:
            pool_data = json.load(f)
        
        for p in pool_data:
            cat = get_category_key(p.get("category", "other"))
            p["image"] = random.choice(TECH_IMAGES.get(cat, TECH_IMAGES["other"]))
            
        with open(pool_path, "w", encoding="utf-8") as f:
            json.dump(pool_data, f, ensure_ascii=False, indent=2)
        print("✅ products_pool.json updated")

    print(f"✅ Finished. Assigned {len(used_images)} unique images.")

if __name__ == "__main__":
    fix_images()
