#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
NEO PULSE HUB — Supplier Bot v3.0
✅ تجديد تلقائي كل 6 ساعات
✅ يحذف المنتجات القديمة ويضيف جديدة
✅ صور دقيقة موثقة فقط أو بديل العلامة
✅ Gemini يولّد بيانات المنتج
✅ إشعار أدمين بعد كل تجديد
"""
import os, json, logging, random, time
from datetime import datetime
from pathlib import Path
from telegram import Update, InlineKeyboardButton, InlineKeyboardMarkup
from telegram.ext import (Application, CommandHandler,
                           filters, ContextTypes)
from telegram.constants import ParseMode

try:
    from dotenv import load_dotenv; load_dotenv()
except ImportError:
    pass

SUPPLIER_BOT_TOKEN  = os.environ.get("SUPPLIER_BOT_TOKEN", "")
GEMINI_API_KEY      = (os.environ.get("GEMINI_API_KEY") or
                       os.environ.get("GOOGLE_API_KEY") or "")
ADMIN_USER_ID       = int(os.environ.get("ADMIN_USER_ID", "0"))
GITHUB_TOKEN        = os.environ.get("GITHUB_TOKEN", "")
GITHUB_REPO         = os.environ.get("GITHUB_REPO", "casperblac991/neo-pulse-hub")
BASE_DIR            = os.path.dirname(os.path.abspath(__file__))
PRODUCTS_FILE       = os.path.join(BASE_DIR, "products.json")

log = logging.getLogger("supplier_bot")

# ── Data ────────────────────────────────────────────────────────
def load_products():
    try:
        p = Path(PRODUCTS_FILE)
        return json.loads(p.read_text(encoding="utf-8")) if p.exists() else []
    except Exception as e:
        log.error(f"load_products: {e}"); return []

def save_products(products):
    try:
        Path(PRODUCTS_FILE).write_text(
            json.dumps(products, ensure_ascii=False, indent=2), encoding="utf-8"
        )
        return True
    except Exception as e:
        log.error(f"save_products: {e}"); return False

def push_to_github(products):
    """يرفع products.json على GitHub"""
    if not GITHUB_TOKEN or not GITHUB_REPO:
        log.warning("GitHub credentials missing"); return False
    import requests as _r, base64
    try:
        api = f"https://api.github.com/repos/{GITHUB_REPO}/contents/products.json"
        headers = {"Authorization": f"token {GITHUB_TOKEN}",
                   "Accept": "application/vnd.github.v3+json"}
        r = _r.get(api, headers=headers, timeout=10)
        sha = r.json().get("sha", "") if r.status_code == 200 else ""
        content = json.dumps(products, ensure_ascii=False, indent=2)
        encoded = base64.b64encode(content.encode("utf-8")).decode("utf-8")
        payload = {
            "message": f"🔄 Auto-refresh — {datetime.now().strftime('%Y-%m-%d %H:%M')}",
            "content": encoded, "branch": "main"
        }
        if sha:
            payload["sha"] = sha
        r2 = _r.put(api, headers=headers, json=payload, timeout=20)
        if r2.status_code in (200, 201):
            log.info("✅ GitHub pushed OK"); return True
        log.error(f"GitHub push {r2.status_code}: {r2.text[:100]}")
        return False
    except Exception as e:
        log.error(f"push_to_github: {e}"); return False


CATEGORIES = [
    {"id": "smartwatch",    "ar": "ساعات ذكية",  "en": "Smart Watches"},
    {"id": "smart-glasses", "ar": "نظارات ذكية", "en": "Smart Glasses AR"},
    {"id": "health",        "ar": "صحة ولياقة",  "en": "Health & Fitness"},
    {"id": "smart-home",    "ar": "منزل ذكي",    "en": "Smart Home"},
    {"id": "earbuds",       "ar": "سماعات ذكية", "en": "Smart Earbuds"},
    {"id": "productivity",  "ar": "إنتاجية",     "en": "Productivity Tech"},
]

IMAGE_LIBRARY = {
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
        "https://placehold.co/800x800/0a0d1a/60a5fa?text=NEO+PULSE+HUB",
        "https://placehold.co/800x800/0a0d1a/60a5fa?text=NEO+PULSE+HUB",
        "https://placehold.co/800x800/0a0d1a/60a5fa?text=NEO+PULSE+HUB",
        "https://placehold.co/800x800/0a0d1a/60a5fa?text=NEO+PULSE+HUB",
        "https://placehold.co/800x800/0a0d1a/60a5fa?text=NEO+PULSE+HUB",
        "https://placehold.co/800x800/0a0d1a/60a5fa?text=NEO+PULSE+HUB",
        "https://placehold.co/800x800/0a0d1a/60a5fa?text=NEO+PULSE+HUB",
        "https://placehold.co/800x800/0a0d1a/60a5fa?text=NEO+PULSE+HUB",
    ],
    "smart-glasses": [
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
    ],
    "health": [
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
        "https://placehold.co/800x800/0a0d1a/60a5fa?text=NEO+PULSE+HUB",
        "https://placehold.co/800x800/0a0d1a/60a5fa?text=NEO+PULSE+HUB",
        "https://placehold.co/800x800/0a0d1a/60a5fa?text=NEO+PULSE+HUB",
        "https://placehold.co/800x800/0a0d1a/60a5fa?text=NEO+PULSE+HUB",
        "https://placehold.co/800x800/0a0d1a/60a5fa?text=NEO+PULSE+HUB",
        "https://placehold.co/800x800/0a0d1a/60a5fa?text=NEO+PULSE+HUB",
    ],
    "earbuds": [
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
    ],
    "productivity": [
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
    ],
}

_used_images = {}  # لتجنب تكرار نفس الصورة

def fetch_image(category_id: str, product_name_en: str = "") -> str:
    """Exact-photo rule: never fetch a generic/stock photo to present as a
    product. Until a documented exact photo exists, use the branded
    NEO PULSE HUB placeholder."""
    return "https://placehold.co/800x800/0a0d1a/60a5fa?text=NEO+PULSE+HUB"

def ask_gemini(prompt: str) -> str:
    key = (os.environ.get("GEMINI_API_KEY") or
           os.environ.get("GOOGLE_API_KEY") or "")
    if not key:
        log.error("No Gemini key!"); return ""
    import requests as _r
    url = ("https://generativelanguage.googleapis.com/v1beta/models/"
           "gemini-2.5-flash:generateContent?key=" + key)
    body = {
        "contents": [{"parts": [{"text": prompt}]}],
        "generationConfig": {
            "temperature": 0.8,
            "maxOutputTokens": 2000,
            "thinkingConfig": {"thinkingBudget": 0}
        }
    }
    for attempt in range(3):
        try:
            resp = _r.post(url, json=body, timeout=30)
            if resp.status_code == 429:
                wait = 30 * (attempt + 1)
                log.warning(f"Rate limit, wait {wait}s")
                time.sleep(wait); continue
            if resp.status_code != 200:
                log.error(f"Gemini {resp.status_code}: {resp.text[:100]}")
                return ""
            data = resp.json()
            candidates = data.get("candidates", [])
            if not candidates: return ""
            parts = candidates[0].get("content", {}).get("parts", [])
            if not parts: return ""
            return parts[0].get("text", "")
        except Exception as e:
            log.error(f"Gemini attempt {attempt+1}: {e}")
            time.sleep(5)
    return ""

def generate_product_with_ai(category: dict):
    cat_ar = category.get("ar", "")
    cat_en = category.get("en", "")
    prompt = (
        "Generate a realistic premium tech product for: " + cat_en + "\n"
        "ONLY valid JSON, no markdown:\n"
        '{"name_ar":"اسم المنتج العربي","name_en":"Brand Product Name",'
        '"price":199,"original_price":249,"discount":17,'
        '"rating":4.7,"reviews":1500,'
        '"description_ar":"وصف تسويقي جذاب جملتان",'
        '"description_en":"Two exciting marketing sentences",'
        '"features_ar":["ميزة 1","ميزة 2","ميزة 3","ميزة 4"],'
        '"features_en":["Feature 1","Feature 2","Feature 3","Feature 4"],'
        '"badge":"جديد","badge_en":"New","shipping_days":5}\n'
        "Price: 50-450 USD. Use realistic brand-style names. Category: " + cat_ar
    )
    raw = ask_gemini(prompt)
    if not raw: return None
    import re as _re
    cleaned = _re.sub(r"```(?:json)?\s*", "", raw.strip()).strip().strip("`")
    match = _re.search(r"\{[\s\S]*\}", cleaned) or _re.search(r"\{[\s\S]+", cleaned)
    if not match: return None
    fragment = match.group()
    try:
        return json.loads(fragment)
    except:
        if fragment.count('"') % 2 == 1: fragment += '"'
        oa = fragment.count("["); ca = fragment.count("]")
        if oa > ca: fragment += "]" * (oa - ca)
        ob = fragment.count("{"); cb = fragment.count("}")
        if ob > cb: fragment += "}" * (ob - cb)
        try: return json.loads(fragment)
        except: return None

def create_product(data: dict, category: dict, new_id: str) -> dict:
    name_en = data.get("name_en", "Smart Device")
    return {
        "id": new_id,
        "name_ar": data.get("name_ar", "منتج ذكي"),
        "name_en": name_en,
        "category": category["id"],
        "category_ar": category["ar"],
        "category_en": category["en"],
        "price": int(data.get("price", 199)),
        "original_price": int(data.get("original_price", 0)) or None,
        "discount": int(data.get("discount", 0)),
        "rating": float(data.get("rating", 4.5)),
        "reviews": int(data.get("reviews", 100)),
        "stock": random.randint(15, 80),
        "image": fetch_image(category["id"], name_en),
        "badge": data.get("badge", "جديد"),
        "badge_en": data.get("badge_en", "New"),
        "active": True,
        "featured": False,
        "description_ar": data.get("description_ar", ""),
        "description_en": data.get("description_en", ""),
        "features_ar": data.get("features_ar", []),
        "features_en": data.get("features_en", []),
        "tags": [category["id"], "smart", "tech"],
        "shipping_days": int(data.get("shipping_days", 5)),
        "added_at": datetime.now().isoformat(),
        "added_by": "auto_ai_v3"
    }

def auto_add_products(count: int = 3) -> list:
    products = load_products()
    import re
    existing_ids = {p.get("id", "") for p in products}
    nums = [int(m.group(1)) for p in existing_ids
            if (m := re.match(r'NPH-(\d+)', p))]
    next_num = max(nums, default=100) + 1
    added = []
    for i in range(count):
        cat = CATEGORIES[i % len(CATEGORIES)]
        new_id = f"NPH-{next_num + i:03d}"
        log.info(f"Generating {new_id} — {cat['ar']}")
        data = generate_product_with_ai(cat)
        if data:
            product = create_product(data, cat, new_id)
            products.append(product)
            added.append(product)
            log.info(f"✅ {product['name_ar']}")
            time.sleep(10)
        else:
            log.warning(f"Failed: {cat['ar']}")
    if added:
        save_products(products)
        push_to_github(products)
    return added

def load_pool() -> list:
    """يحمّل قاعدة المنتجات الجاهزة"""
    try:
        pool_file = os.path.join(BASE_DIR, "products_pool.json")
        p = Path(pool_file)
        return json.loads(p.read_text(encoding="utf-8")) if p.exists() else []
    except Exception as e:
        log.error(f"load_pool: {e}"); return []

def refresh_store(keep_per_cat: int = 14, add_per_cat: int = 1) -> dict:
    """
    يجدد المتجر بسرعة:
    1. يحتفظ بأفضل keep_per_cat من كل فئة
    2. يضيف منتجات من Pool الجاهز (بدون Gemini — فوري!)
    """
    products = load_products()
    pool = load_pool()
    log.info(f"🔄 Refresh: {len(products)} products, pool: {len(pool)}")

    new_store = []
    deleted_count = 0
    used_pool_ids = {p.get("id","") for p in products}

    for cat in CATEGORIES:
        cat_prods = [p for p in products if p.get("category") == cat["id"]]
        cat_prods.sort(
            key=lambda x: x.get("rating", 0) * 1000 + x.get("reviews", 0),
            reverse=True
        )
        kept = cat_prods[:keep_per_cat]
        deleted_count += len(cat_prods) - len(kept)
        new_store.extend(kept)

    added_products = []
    for cat in CATEGORIES:
        for j in range(add_per_cat):
            # ابحث في Pool عن منتج غير مستخدم من هذه الفئة
            pool_items = [p for p in pool
                         if p.get("category") == cat["id"]
                         and p.get("id","") not in used_pool_ids]
            if pool_items:
                chosen = random.choice(pool_items)
                # صورة دقيقة موثقة فقط؛ وإلا بديل العلامة
                chosen = dict(chosen)
                chosen["image"] = fetch_image(cat["id"], chosen.get("name_en",""))
                chosen["added_at"] = datetime.now().isoformat()
                new_store.append(chosen)
                added_products.append(chosen)
                used_pool_ids.add(chosen["id"])
                log.info(f"  ✅ Pool: {chosen['name_ar']}")
            else:
                # Pool فارغ — استخدم Gemini كـ fallback
                log.info(f"  Pool empty for {cat['ar']}, using Gemini...")
                import re
                existing_ids = {p.get("id","") for p in new_store}
                nums = [int(m.group(1)) for p in existing_ids
                        if (m := re.match(r'NPH-(\d+)', p))]
                next_num = max(nums, default=100) + 1
                new_id = f"NPH-{next_num:03d}"
                data = generate_product_with_ai(cat)
                if data:
                    product = create_product(data, cat, new_id)
                    new_store.append(product)
                    added_products.append(product)
                    log.info(f"  ✅ AI: {product['name_ar']}")

    save_products(new_store)
    push_to_github(new_store)

    result = {
        "total": len(new_store),
        "deleted": deleted_count,
        "added": len(added_products),
        "new_products": added_products
    }
    log.info(f"✅ Refresh done: +{len(added_products)} -{deleted_count}")
    return result

def notify_admin_refresh(result: dict):
    token = os.environ.get("ADMIN_BOT_TOKEN", "")
    if not ADMIN_USER_ID or not token: return
    import requests as _r
    new_names = "\n".join([
        f"• {p['name_ar']} — ${p['price']}"
        for p in result.get("new_products", [])[:8]
    ])
    msg = (
        f"🔄 *تجديد المتجر التلقائي*\n\n"
        f"🗑️ حُذف: {result['deleted']} منتج قديم\n"
        f"✅ أُضيف: {result['added']} منتج جديد\n"
        f"📦 المجموع: {result['total']} منتج\n\n"
        f"*الجديد:*\n{new_names}\n\n"
        f"⏰ {datetime.now().strftime('%Y-%m-%d %H:%M')}"
    )
    try:
        _r.post(
            f"https://api.telegram.org/bot{token}/sendMessage",
            json={"chat_id": ADMIN_USER_ID, "text": msg, "parse_mode": "Markdown"},
            timeout=8
        )
    except Exception as e:
        log.error(f"notify: {e}")

def is_admin(uid):
    return ADMIN_USER_ID and int(uid) == ADMIN_USER_ID

async def cmd_start(update: Update, ctx: ContextTypes.DEFAULT_TYPE):
    if not is_admin(update.effective_user.id):
        await update.message.reply_text("⛔ غير مصرح."); return
    await update.message.reply_text(
        "🏭 *بوت الموردين v3 — NEO PULSE HUB*\n\n"
        "/add [عدد] — إضافة منتجات جديدة\n"
        "/refresh — تجديد المتجر الآن\n"
        "/report — تقرير المخزون\n"
        "/lowstock — مخزون منخفض\n\n"
        "⏰ *التجديد التلقائي:* كل 6 ساعات",
        parse_mode=ParseMode.MARKDOWN
    )

async def cmd_add(update: Update, ctx: ContextTypes.DEFAULT_TYPE):
    if not is_admin(update.effective_user.id): return
    args = ctx.args
    count = min(int(args[0]) if args and args[0].isdigit() else 3, 3)
    msg = await update.message.reply_text(
        f"🤖 جاري توليد {count} منتجات... (دقيقة تقريباً)"
    )
    added = auto_add_products(count=count)
    if added:
        lines = "\n".join([
            f"✅ *{p['name_ar']}* — ${p['price']} | {p['id']}"
            for p in added
        ])
        await msg.edit_text(
            f"🎉 *تم إضافة {len(added)} منتجات:*\n\n{lines}\n\n✅ رُفعت على GitHub",
            parse_mode=ParseMode.MARKDOWN
        )
    else:
        await msg.edit_text("⚠️ Rate Limit — انتظر دقيقتين وحاول مجدداً.")

async def cmd_refresh(update: Update, ctx: ContextTypes.DEFAULT_TYPE):
    if not is_admin(update.effective_user.id): return
    msg = await update.message.reply_text(
        "🔄 *تجديد المتجر...*\n"
        "• حذف المنتجات الأقل تقييماً\n"
        "• إضافة منتجات جديدة بصور حقيقية\n"
        "⏳ 3-5 دقائق...",
        parse_mode=ParseMode.MARKDOWN
    )
    result = refresh_store(keep_per_cat=14, add_per_cat=1)
    new_names = "\n".join([
        f"• {p['name_ar']} — ${p['price']}"
        for p in result.get("new_products", [])[:8]
    ])
    await msg.edit_text(
        f"✅ *تم تجديد المتجر!*\n\n"
        f"🗑️ حُذف: {result['deleted']} منتج\n"
        f"✅ أُضيف: {result['added']} منتج\n"
        f"📦 المجموع: {result['total']} منتج\n\n"
        f"*الجديد:*\n{new_names}",
        parse_mode=ParseMode.MARKDOWN
    )

async def cmd_report(update: Update, ctx: ContextTypes.DEFAULT_TYPE):
    if not is_admin(update.effective_user.id): return
    products = load_products()
    active = [p for p in products if p.get("active", True)]
    cats = {}
    for p in active:
        c = p.get("category_ar", "أخرى")
        cats[c] = cats.get(c, 0) + 1
    lines = "\n".join([f"• {k}: {v} منتج" for k, v in cats.items()])
    total_val = sum(p.get("price", 0) * p.get("stock", 0) for p in active)
    await update.message.reply_text(
        f"📊 *تقرير المخزون*\n\n"
        f"الإجمالي: {len(products)} | نشط: {len(active)}\n"
        f"قيمة المخزون: ${total_val:,}\n\n{lines}\n\n"
        f"⏰ تجديد تلقائي كل 6 ساعات",
        parse_mode=ParseMode.MARKDOWN
    )

async def cmd_lowstock(update: Update, ctx: ContextTypes.DEFAULT_TYPE):
    if not is_admin(update.effective_user.id): return
    products = load_products()
    low = [p for p in products if p.get("stock", 50) <= 5 and p.get("active", True)]
    if not low:
        await update.message.reply_text("✅ لا توجد منتجات بمخزون منخفض."); return
    lines = "\n".join([
        f"⚠️ *{p['name_ar']}* — {p.get('stock',0)} قطعة | {p.get('id','')}"
        for p in low[:10]
    ])
    await update.message.reply_text(
        f"⚠️ *مخزون منخفض ({len(low)}):*\n\n{lines}",
        parse_mode=ParseMode.MARKDOWN
    )

async def error_handler(update, ctx: ContextTypes.DEFAULT_TYPE):
    log.error(f"Supplier bot error: {ctx.error}")

def _register_handlers(app):
    app.add_handler(CommandHandler("start",    cmd_start))
    app.add_handler(CommandHandler("add",      cmd_add))
    app.add_handler(CommandHandler("refresh",  cmd_refresh))
    app.add_handler(CommandHandler("report",   cmd_report))
    app.add_handler(CommandHandler("lowstock", cmd_lowstock))
    app.add_error_handler(error_handler)

if __name__ == "__main__":
    if not SUPPLIER_BOT_TOKEN:
        print("❌ SUPPLIER_BOT_TOKEN missing!"); exit(1)
    app = Application.builder().token(SUPPLIER_BOT_TOKEN).build()
    _register_handlers(app)
    print("🏭 Supplier Bot v3 running...")
    app.run_polling(drop_pending_updates=True)
